const WebSocket = require('ws');
const { Client: SSHClient } = require('ssh2');
const crypto = require('crypto');
const db = require('../config/database');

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
    const wss = new WebSocket.Server({ server, path: '/ws/terminal' });

    wss.on('connection', async (ws, req) => {
        // Extract server ID from URL
        const urlParts = req.url.split('/');
        const serverId = urlParts[urlParts.length - 1].split('?')[0];

        let sshClient = null;
        let sshStream = null;
        let userId = null;
        let serverData = null;

        console.log(`WebSocket connection for server ID: ${serverId}`);

        ws.on('message', async (message) => {
            try {
                const msg = JSON.parse(message);

                switch (msg.type) {
                    case 'auth':
                        // Get session from cookie (simplified - in production use proper session validation)
                        const cookies = req.headers.cookie || '';
                        const sessionMatch = cookies.match(/connect\.sid=([^;]+)/);

                        if (!sessionMatch) {
                            ws.send(JSON.stringify({ type: 'error', message: 'Authentication required', details: 'Please login to connect' }));
                            ws.close();
                            return;
                        }

                        try {
                            // Get server details from database
                            const [servers] = await db.query(
                                'SELECT * FROM client_servers WHERE id = ?',
                                [serverId]
                            );

                            if (servers.length === 0) {
                                ws.send(JSON.stringify({ type: 'error', message: 'Server not found', details: 'The requested server does not exist' }));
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
                                console.log(`SSH connection established to ${serverData.hostname}`);

                                sshClient.shell({ term: 'xterm-256color' }, (err, stream) => {
                                    if (err) {
                                        ws.send(JSON.stringify({ type: 'error', message: 'Shell error', details: err.message }));
                                        return;
                                    }

                                    sshStream = stream;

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
                            } else if (password) {
                                connectConfig.password = password;
                            }

                            sshClient.connect(connectConfig);

                        } catch (error) {
                            console.error('Database error:', error);
                            ws.send(JSON.stringify({ type: 'error', message: 'Database error', details: 'Unable to load server configuration' }));
                        }
                        break;

                    case 'data':
                        // Forward terminal input to SSH
                        if (sshStream && sshStream.writable) {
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

module.exports = {
    initWebSocketServer
};

