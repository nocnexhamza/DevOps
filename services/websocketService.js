const WebSocket = require('ws');
const { Client: SSHClient } = require('ssh2');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');

// Session tracking helper
class SessionTracker {
    constructor(serverId, userId, ipAddress, userAgent) {
        this.sessionId = null;
        this.sessionUuid = uuidv4();
        this.serverId = serverId;
        this.userId = userId;
        this.ipAddress = ipAddress;
        this.userAgent = userAgent;
        this.startTime = Date.now();
        this.bytesSent = 0;
        this.bytesReceived = 0;
        this.commandCount = 0;
        this.commandBuffer = '';
    }

    async startSession() {
        try {
            const [result] = await db.query(`
                INSERT INTO ssh_sessions (server_id, user_id, session_uuid, ip_address, user_agent, status)
                VALUES (?, ?, ?, ?, ?, 'active')
            `, [this.serverId, this.userId, this.sessionUuid, this.ipAddress, this.userAgent]);
            this.sessionId = result.insertId;
            console.log(`[Session] Started session ${this.sessionUuid} (ID: ${this.sessionId})`);
            return this.sessionId;
        } catch (error) {
            console.error('[Session] Failed to create session:', error.message);
            return null;
        }
    }

    async logCommand(command) {
        if (!this.sessionId || !command.trim()) return;

        try {
            await db.query(`
                INSERT INTO ssh_command_logs (session_id, server_id, user_id, command)
                VALUES (?, ?, ?, ?)
            `, [this.sessionId, this.serverId, this.userId, command.trim()]);
            this.commandCount++;
            console.log(`[Session] Command logged: ${command.substring(0, 50)}...`);
        } catch (error) {
            console.error('[Session] Failed to log command:', error.message);
        }
    }

    // Process input to extract commands (handles Enter key detection)
    processInput(data) {
        this.bytesSent += data.length;

        // Add to buffer
        this.commandBuffer += data;

        // Check for Enter key (carriage return or newline)
        if (data.includes('\r') || data.includes('\n')) {
            // Clean up the command (remove control characters)
            let command = this.commandBuffer
                .replace(/\r\n/g, '')
                .replace(/\r/g, '')
                .replace(/\n/g, '')
                .replace(/[\x00-\x1F\x7F]/g, ''); // Remove control chars

            if (command.trim()) {
                this.logCommand(command);
            }
            this.commandBuffer = '';
        }
    }

    trackOutput(data) {
        this.bytesReceived += data.length;
    }

    async endSession(status = 'closed', errorMessage = null) {
        if (!this.sessionId) return;

        const duration = Math.floor((Date.now() - this.startTime) / 1000);

        try {
            await db.query(`
                UPDATE ssh_sessions
                SET ended_at = NOW(), duration_seconds = ?, status = ?,
                    bytes_sent = ?, bytes_received = ?, command_count = ?, error_message = ?
                WHERE id = ?
            `, [duration, status, this.bytesSent, this.bytesReceived, this.commandCount, errorMessage, this.sessionId]);
            console.log(`[Session] Ended session ${this.sessionUuid} - Duration: ${duration}s, Commands: ${this.commandCount}`);
        } catch (error) {
            console.error('[Session] Failed to end session:', error.message);
        }
    }
}

// Decryption helper
const decryptPassword = (encrypted) => {
    if (!encrypted) return null;
    try {
        const decipher = crypto.createDecipheriv('aes-256-cbc',
            crypto.scryptSync(process.env.SESSION_SECRET || 'default-secret-key', 'salt', 32),
            Buffer.alloc(16, 0));
        let decrypted = decipher.update(encrypted, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    } catch (e) {
        console.error('Decryption error:', e);
        return null;
    }
};

/**
 * Initialize WebSocket server for SSH terminal
 * @param {http.Server} server - HTTP server instance
 */
function initWebSocketServer(server) {
    const wss = new WebSocket.Server({ noServer: true });
    const dockerWss = new WebSocket.Server({ noServer: true });

    // Handle upgrade requests manually to support dynamic paths
    server.on('upgrade', (request, socket, head) => {
        const pathname = request.url.split('?')[0];

        if (pathname.startsWith('/ws/docker-terminal/')) {
            // Docker container terminal - /ws/docker-terminal/serverId/containerId
            dockerWss.handleUpgrade(request, socket, head, (ws) => {
                dockerWss.emit('connection', ws, request);
            });
        } else if (pathname.startsWith('/ws/terminal/')) {
            wss.handleUpgrade(request, socket, head, (ws) => {
                wss.emit('connection', ws, request);
            });
        } else {
            // Not a terminal WebSocket request, ignore
            socket.destroy();
        }
    });

    // Docker Container Terminal Handler
    initDockerTerminalHandler(dockerWss);

    wss.on('connection', async (ws, req) => {
        // Extract server ID from URL
        const urlParts = req.url.split('/');
        const serverId = urlParts[urlParts.length - 1].split('?')[0];

        console.log(`[WebSocket] New connection for server ID: ${serverId}`);

        let sshClient = null;
        let sshStream = null;
        let userId = null;
        let serverData = null;
        let sessionTracker = null;

        ws.on('message', async (message) => {
            try {
                const msg = JSON.parse(message);

                switch (msg.type) {
                    case 'auth':
                        console.log(`[WebSocket] Auth message received for server ${serverId}`);

                        // Get session from cookie (simplified - in production use proper session validation)
                        const cookies = req.headers.cookie || '';
                        const sessionMatch = cookies.match(/connect\.sid=([^;]+)/);

                        if (!sessionMatch) {
                            console.log(`[WebSocket] No session cookie found`);
                            ws.send(JSON.stringify({ type: 'error', message: 'Authentication required', details: 'Please login to connect' }));
                            ws.close();
                            return;
                        }

                        try {
                            // Get server details from database
                            console.log(`[WebSocket] Fetching server ${serverId} from database`);
                            const [servers] = await db.query(
                                'SELECT * FROM client_servers WHERE id = ?',
                                [serverId]
                            );

                            if (servers.length === 0) {
                                console.log(`[WebSocket] Server ${serverId} not found`);
                                ws.send(JSON.stringify({ type: 'error', message: 'Server not found', details: 'The requested server does not exist' }));
                                ws.close();
                                return;
                            }

                            serverData = servers[0];
                            userId = serverData.user_id;
                            console.log(`[WebSocket] Server found: ${serverData.name} (${serverData.hostname})`);

                            // Initialize session tracker
                            sessionTracker = new SessionTracker(
                                serverId,
                                userId,
                                req.socket.remoteAddress,
                                req.headers['user-agent']
                            );

                            // Decrypt credentials
                            const password = decryptPassword(serverData.password_encrypted);
                            const privateKey = decryptPassword(serverData.ssh_key);
                            console.log(`[WebSocket] Auth method: ${serverData.auth_method}, Password: ${password ? 'SET' : 'NULL'}, Key: ${privateKey ? 'SET' : 'NULL'}`);

                            // Create SSH connection
                            sshClient = new SSHClient();

                            sshClient.on('ready', () => {
                                console.log(`SSH connection established to ${serverData.hostname}`);

                                sshClient.shell({ term: 'xterm-256color' }, (err, stream) => {
                                    if (err) {
                                        ws.send(JSON.stringify({ type: 'error', message: 'Shell error', details: err.message }));
                                        return;
                                    }

                                    sshStream = stream;

                                    // Start session tracking
                                    if (sessionTracker) {
                                        sessionTracker.startSession();
                                    }

                                    // Send connected message
                                    ws.send(JSON.stringify({ type: 'connected' }));

                                    // Update last connected timestamp
                                    db.query(
                                        'UPDATE client_servers SET last_connected_at = NOW(), connection_count = connection_count + 1 WHERE id = ?',
                                        [serverId]
                                    ).catch(console.error);

                                    // Log connection
                                    db.query(
                                        'INSERT INTO server_connection_logs (server_id, user_id, ip_address, user_agent, status) VALUES (?, ?, ?, ?, ?)',
                                        [serverId, userId, req.socket.remoteAddress, req.headers['user-agent'], 'connected']
                                    ).catch(console.error);

                                    // Forward SSH output to WebSocket
                                    stream.on('data', (data) => {
                                        // Track output bytes
                                        if (sessionTracker) {
                                            sessionTracker.trackOutput(data);
                                        }
                                        if (ws.readyState === WebSocket.OPEN) {
                                            ws.send(JSON.stringify({ type: 'data', data: data.toString('utf8') }));
                                        }
                                    });

                                    stream.on('close', () => {
                                        ws.send(JSON.stringify({ type: 'disconnected', message: 'SSH session closed' }));
                                        ws.close();
                                    });

                                    stream.stderr.on('data', (data) => {
                                        if (ws.readyState === WebSocket.OPEN) {
                                            ws.send(JSON.stringify({ type: 'data', data: data.toString('utf8') }));
                                        }
                                    });
                                });
                            });

                            sshClient.on('error', (err) => {
                                console.error('SSH connection error:', err);
                                let errorMessage = 'Connection failed';
                                let errorDetails = err.message;

                                if (err.message.includes('authentication')) {
                                    errorMessage = 'Authentication failed';
                                    errorDetails = 'Invalid username or password. Please check your credentials.';
                                } else if (err.message.includes('ECONNREFUSED')) {
                                    errorMessage = 'Connection refused';
                                    errorDetails = 'Unable to connect to the server. Please check if SSH is running and the port is correct.';
                                } else if (err.message.includes('ETIMEDOUT')) {
                                    errorMessage = 'Connection timeout';
                                    errorDetails = 'The server did not respond. Please check the hostname and network connectivity.';
                                }

                                // End session with error
                                if (sessionTracker) {
                                    sessionTracker.endSession('error', err.message);
                                }

                                ws.send(JSON.stringify({ type: 'error', message: errorMessage, details: errorDetails }));

                                // Log failed connection
                                if (userId) {
                                    db.query(
                                        'INSERT INTO server_connection_logs (server_id, user_id, ip_address, user_agent, status, error_message) VALUES (?, ?, ?, ?, ?, ?)',
                                        [serverId, userId, req.socket.remoteAddress, req.headers['user-agent'], 'failed', err.message]
                                    ).catch(console.error);
                                }
                            });

                            sshClient.on('close', () => {
                                console.log('SSH connection closed');
                            });

                            // Connect with appropriate auth method
                            const connectConfig = {
                                host: serverData.hostname,
                                port: serverData.port || 22,
                                username: serverData.username,
                                readyTimeout: 20000,
                                keepaliveInterval: 10000
                            };

                            if (serverData.auth_method === 'ssh_key' && privateKey) {
                                connectConfig.privateKey = privateKey;
                                console.log(`[WebSocket] Using SSH key authentication`);
                            } else if (password) {
                                connectConfig.password = password;
                                connectConfig.tryKeyboard = true; // Enable keyboard-interactive auth
                                console.log(`[WebSocket] Using password authentication (with keyboard-interactive)`);
                            } else {
                                console.log(`[WebSocket] WARNING: No credentials available!`);
                            }

                            // Handle keyboard-interactive authentication
                            sshClient.on('keyboard-interactive', (name, instructions, instructionsLang, prompts, finish) => {
                                console.log(`[WebSocket] Keyboard-interactive auth requested`);
                                // Respond with password for each prompt
                                const responses = prompts.map(() => password);
                                finish(responses);
                            });

                            console.log(`[WebSocket] Connecting to ${connectConfig.host}:${connectConfig.port} as ${connectConfig.username}`);
                            sshClient.connect(connectConfig);

                        } catch (error) {
                            console.error('Database error:', error);
                            ws.send(JSON.stringify({ type: 'error', message: 'Database error', details: 'Unable to load server configuration' }));
                        }
                        break;

                    case 'data':
                        // Forward terminal input to SSH
                        if (sshStream && sshStream.writable) {
                            // Track input and commands
                            if (sessionTracker) {
                                sessionTracker.processInput(msg.data);
                            }
                            sshStream.write(msg.data);
                        }
                        break;

                    case 'resize':
                        // Handle terminal resize
                        if (sshStream) {
                            sshStream.setWindow(msg.rows, msg.cols, msg.rows * 16, msg.cols * 8);
                        }
                        break;

                    case 'disconnect':
                        // User initiated disconnect
                        if (sessionTracker) {
                            sessionTracker.endSession('closed');
                        }
                        if (sshStream) {
                            sshStream.end();
                        }
                        if (sshClient) {
                            sshClient.end();
                        }
                        ws.send(JSON.stringify({ type: 'disconnected', reason: 'user', message: 'Disconnected by user' }));
                        break;
                }
            } catch (error) {
                console.error('WebSocket message error:', error);
            }
        });

        ws.on('close', () => {
            console.log('WebSocket connection closed');

            // End session tracking
            if (sessionTracker) {
                sessionTracker.endSession('disconnected');
            }

            // Clean up SSH connection
            if (sshStream) {
                sshStream.end();
            }
            if (sshClient) {
                sshClient.end();
            }

            // Log disconnection
            if (userId && serverId) {
                db.query(
                    'INSERT INTO server_connection_logs (server_id, user_id, ip_address, status) VALUES (?, ?, ?, ?)',
                    [serverId, userId, req.socket.remoteAddress, 'disconnected']
                ).catch(console.error);
            }
        });

        ws.on('error', (error) => {
            console.error('WebSocket error:', error);
        });
    });

    return wss;
}

/**
 * Docker Container Terminal Handler
 * Allows exec into Docker containers via SSH
 */
function initDockerTerminalHandler(dockerWss) {
    dockerWss.on('connection', async (ws, req) => {
        // URL format: /ws/docker-terminal/serverId/containerId
        const urlParts = req.url.split('/');
        const queryStart = urlParts[urlParts.length - 1].indexOf('?');
        const containerId = queryStart > -1
            ? urlParts[urlParts.length - 1].substring(0, queryStart)
            : urlParts[urlParts.length - 1];
        const serverId = urlParts[urlParts.length - 2];

        console.log(`[DockerTerminal] New connection for server ${serverId}, container ${containerId}`);

        let sshClient = null;
        let sshStream = null;
        let userId = null;
        let serverData = null;

        ws.on('message', async (message) => {
            try {
                const msg = JSON.parse(message);

                switch (msg.type) {
                    case 'auth':
                        console.log(`[DockerTerminal] Auth for server ${serverId}, container ${containerId}`);

                        // Verify session
                        const cookies = req.headers.cookie || '';
                        const sessionMatch = cookies.match(/connect\.sid=([^;]+)/);

                        if (!sessionMatch) {
                            ws.send(JSON.stringify({ type: 'error', message: 'Authentication required' }));
                            ws.close();
                            return;
                        }

                        try {
                            // Get server details
                            const [servers] = await db.query('SELECT * FROM client_servers WHERE id = ?', [serverId]);

                            if (servers.length === 0) {
                                ws.send(JSON.stringify({ type: 'error', message: 'Server not found' }));
                                ws.close();
                                return;
                            }

                            serverData = servers[0];
                            userId = serverData.user_id;

                            // Decrypt credentials
                            const password = decryptPassword(serverData.password_encrypted);
                            const privateKey = decryptPassword(serverData.ssh_key);

                            // Create SSH connection
                            sshClient = new SSHClient();

                            sshClient.on('ready', () => {
                                console.log(`[DockerTerminal] SSH connected to ${serverData.hostname}`);

                                // Execute docker exec with PTY
                                const dockerCmd = `docker exec -it ${containerId} /bin/bash || docker exec -it ${containerId} /bin/sh`;

                                sshClient.exec(dockerCmd, { pty: { term: 'xterm-256color', cols: 80, rows: 24 } }, (err, stream) => {
                                    if (err) {
                                        ws.send(JSON.stringify({ type: 'error', message: 'Docker exec failed', details: err.message }));
                                        return;
                                    }

                                    sshStream = stream;
                                    ws.send(JSON.stringify({ type: 'connected', container: containerId }));

                                    // Log the connection
                                    db.query(`
                                        INSERT INTO ssh_docker_activity_logs (server_id, user_id, action, container_id, status, ip_address)
                                        VALUES (?, ?, 'exec', ?, 'success', ?)
                                    `, [serverId, userId, containerId, req.socket.remoteAddress]).catch(console.error);

                                    // Forward output
                                    stream.on('data', (data) => {
                                        if (ws.readyState === WebSocket.OPEN) {
                                            ws.send(JSON.stringify({ type: 'data', data: data.toString('utf8') }));
                                        }
                                    });

                                    stream.stderr.on('data', (data) => {
                                        if (ws.readyState === WebSocket.OPEN) {
                                            ws.send(JSON.stringify({ type: 'data', data: data.toString('utf8') }));
                                        }
                                    });

                                    stream.on('close', () => {
                                        ws.send(JSON.stringify({ type: 'disconnected', message: 'Container session closed' }));
                                        ws.close();
                                    });
                                });
                            });

                            sshClient.on('error', (err) => {
                                console.error('[DockerTerminal] SSH error:', err);
                                ws.send(JSON.stringify({ type: 'error', message: 'Connection failed', details: err.message }));

                                db.query(`
                                    INSERT INTO ssh_docker_activity_logs (server_id, user_id, action, container_id, status, error_message, ip_address)
                                    VALUES (?, ?, 'exec', ?, 'failed', ?, ?)
                                `, [serverId, userId, containerId, err.message, req.socket.remoteAddress]).catch(console.error);
                            });

                            // Connect config
                            const connectConfig = {
                                host: serverData.hostname,
                                port: serverData.port || 22,
                                username: serverData.username,
                                readyTimeout: 20000
                            };

                            if (serverData.auth_method === 'ssh_key' && privateKey) {
                                connectConfig.privateKey = privateKey;
                            } else if (password) {
                                connectConfig.password = password;
                                connectConfig.tryKeyboard = true;
                            }

                            // Keyboard-interactive auth
                            sshClient.on('keyboard-interactive', (name, instructions, instructionsLang, prompts, finish) => {
                                finish(prompts.map(() => password));
                            });

                            sshClient.connect(connectConfig);

                        } catch (error) {
                            console.error('[DockerTerminal] Error:', error);
                            ws.send(JSON.stringify({ type: 'error', message: 'Server error', details: error.message }));
                        }
                        break;

                    case 'data':
                        if (sshStream && sshStream.writable) {
                            sshStream.write(msg.data);
                        }
                        break;

                    case 'resize':
                        if (sshStream) {
                            sshStream.setWindow(msg.rows, msg.cols, msg.rows * 16, msg.cols * 8);
                        }
                        break;

                    case 'disconnect':
                        if (sshStream) sshStream.end();
                        if (sshClient) sshClient.end();
                        ws.send(JSON.stringify({ type: 'disconnected', reason: 'user' }));
                        break;
                }
            } catch (error) {
                console.error('[DockerTerminal] Message error:', error);
            }
        });

        ws.on('close', () => {
            console.log('[DockerTerminal] Connection closed');
            if (sshStream) sshStream.end();
            if (sshClient) sshClient.end();
        });

        ws.on('error', (error) => {
            console.error('[DockerTerminal] WebSocket error:', error);
        });
    });
}

module.exports = {
    initWebSocketServer
};

