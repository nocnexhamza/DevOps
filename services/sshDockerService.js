/**
 * SSH Docker Service
 * Manages Docker containers on remote servers via SSH
 */

const { Client: SSHClient } = require('ssh2');
const crypto = require('crypto');
const db = require('../config/database');

// Decryption helper (same as websocketService)
const decryptCredential = (encrypted) => {
    if (!encrypted) return null;
    try {
        const decipher = crypto.createDecipheriv('aes-256-cbc',
            crypto.scryptSync(process.env.SESSION_SECRET || 'default-secret-key', 'salt', 32),
            Buffer.alloc(16, 0));
        let decrypted = decipher.update(encrypted, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    } catch (e) {
        console.error('[SSHDocker] Decryption error:', e);
        return null;
    }
};

class SSHDockerService {
    /**
     * Get server by ID with decrypted credentials
     */
    async getServer(serverId) {
        const [servers] = await db.query(`
            SELECT cs.*, u.full_name as owner_name, u.email as owner_email
            FROM client_servers cs
            LEFT JOIN users u ON cs.user_id = u.id
            WHERE cs.id = ?
        `, [serverId]);

        if (servers.length === 0) return null;

        const server = servers[0];
        // Decrypt credentials
        if (server.password_encrypted) {
            server.password = decryptCredential(server.password_encrypted);
        }
        if (server.ssh_key) {
            server.privateKey = decryptCredential(server.ssh_key);
        }
        return server;
    }

    /**
     * Get all Docker-enabled servers
     */
    async getDockerEnabledServers() {
        const [servers] = await db.query(`
            SELECT cs.*, u.full_name as owner_name, u.email as owner_email
            FROM client_servers cs
            LEFT JOIN users u ON cs.user_id = u.id
            WHERE cs.docker_enabled = TRUE AND cs.status = 'active'
            ORDER BY cs.name
        `);
        return servers;
    }

    /**
     * Create SSH connection to server
     */
    createConnection(server) {
        return new Promise((resolve, reject) => {
            const conn = new SSHClient();
            const timeout = setTimeout(() => {
                conn.end();
                reject(new Error('SSH connection timeout'));
            }, 30000);

            conn.on('ready', () => {
                clearTimeout(timeout);
                resolve(conn);
            });

            conn.on('error', (err) => {
                clearTimeout(timeout);
                reject(err);
            });

            const config = {
                host: server.hostname || server.ip_address,
                port: server.port || 22,
                username: server.username,
                readyTimeout: 30000
            };

            if (server.auth_method === 'ssh_key' && server.privateKey) {
                config.privateKey = server.privateKey;
            } else if (server.password) {
                config.password = server.password;
            }

            conn.connect(config);
        });
    }

    /**
     * Execute command on server via SSH
     */
    async execCommand(server, command) {
        const conn = await this.createConnection(server);

        return new Promise((resolve, reject) => {
            conn.exec(command, (err, stream) => {
                if (err) {
                    conn.end();
                    return reject(err);
                }

                let stdout = '';
                let stderr = '';

                stream.on('data', (data) => {
                    stdout += data.toString();
                });

                stream.stderr.on('data', (data) => {
                    stderr += data.toString();
                });

                stream.on('close', (code) => {
                    conn.end();
                    resolve({ stdout, stderr, code });
                });
            });
        });
    }

    /**
     * Check if Docker is installed and accessible on server
     */
    async checkDocker(serverId) {
        try {
            const server = await this.getServer(serverId);
            if (!server) throw new Error('Server not found');

            const result = await this.execCommand(server, 'docker --version && docker info --format "{{.ServerVersion}}"');

            if (result.code === 0) {
                const lines = result.stdout.trim().split('\n');
                const version = lines[lines.length - 1];

                await db.query(`
                    UPDATE client_servers
                    SET docker_api_version = ?, docker_scan_status = 'success', docker_scan_error = NULL
                    WHERE id = ?
                `, [version, serverId]);

                return { success: true, version, output: result.stdout };
            } else {
                throw new Error(result.stderr || 'Docker not accessible');
            }
        } catch (error) {
            await db.query(`
                UPDATE client_servers
                SET docker_scan_status = 'failed', docker_scan_error = ?
                WHERE id = ?
            `, [error.message, serverId]);

            return { success: false, error: error.message };
        }
    }

    /**
     * Get containers from server via SSH
     */
    async getContainers(serverId, all = true) {
        const server = await this.getServer(serverId);
        if (!server) throw new Error('Server not found');

        const allFlag = all ? '-a' : '';
        const format = '{{.ID}}|{{.Names}}|{{.Image}}|{{.Status}}|{{.State}}|{{.Ports}}|{{.CreatedAt}}';
        const result = await this.execCommand(server, `docker ps ${allFlag} --format "${format}"`);

        if (result.code !== 0) {
            throw new Error(result.stderr || 'Failed to get containers');
        }

        const containers = [];
        const lines = result.stdout.trim().split('\n').filter(l => l.trim());

        for (const line of lines) {
            const [id, name, image, status, state, ports, createdAt] = line.split('|');
            containers.push({
                container_id: id,
                container_name: name,
                image,
                status,
                state: state.toLowerCase(),
                ports: ports || '',
                created_at: createdAt,
                server_id: serverId,
                server_name: server.name,
                source: 'ssh'
            });
        }

        // Update server stats
        await db.query(`
            UPDATE client_servers
            SET last_docker_scan = NOW(),
                docker_container_count = ?,
                docker_scan_status = 'success',
                docker_scan_error = NULL
            WHERE id = ?
        `, [containers.length, serverId]);

        // Cache containers in database
        await this.cacheContainers(serverId, containers);

        return containers;
    }

    /**
     * Cache containers in database
     */
    async cacheContainers(serverId, containers) {
        try {
            // Clear old containers for this server
            await db.query('DELETE FROM ssh_docker_containers WHERE server_id = ?', [serverId]);

            // Insert new containers
            for (const c of containers) {
                await db.query(`
                    INSERT INTO ssh_docker_containers
                    (server_id, container_id, container_name, image, status, state, ports, scanned_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
                `, [serverId, c.container_id, c.container_name, c.image, c.status, c.state, JSON.stringify(c.ports)]);
            }
        } catch (error) {
            console.error('[SSHDocker] Failed to cache containers:', error.message);
        }
    }

    /**
     * Get cached containers from database
     */
    async getCachedContainers(serverId = null) {
        let query = `
            SELECT sdc.*, cs.name as server_name, cs.hostname, u.full_name as owner_name
            FROM ssh_docker_containers sdc
            JOIN client_servers cs ON sdc.server_id = cs.id
            LEFT JOIN users u ON cs.user_id = u.id
            WHERE cs.docker_enabled = TRUE AND cs.status = 'active'
        `;
        const params = [];

        if (serverId) {
            query += ' AND sdc.server_id = ?';
            params.push(serverId);
        }

        query += ' ORDER BY cs.name, sdc.container_name';

        const [containers] = await db.query(query, params);
        return containers;
    }

    /**
     * Get container details
     */
    async getContainerDetails(serverId, containerId) {
        const server = await this.getServer(serverId);
        if (!server) throw new Error('Server not found');

        const result = await this.execCommand(server, `docker inspect ${containerId}`);

        if (result.code !== 0) {
            throw new Error(result.stderr || 'Failed to inspect container');
        }

        return JSON.parse(result.stdout)[0];
    }

    /**
     * Get container logs
     */
    async getContainerLogs(serverId, containerId, tail = 100) {
        const server = await this.getServer(serverId);
        if (!server) throw new Error('Server not found');

        const result = await this.execCommand(server, `docker logs --tail ${tail} ${containerId} 2>&1`);
        return result.stdout;
    }

    /**
     * Get container stats
     */
    async getContainerStats(serverId, containerId) {
        const server = await this.getServer(serverId);
        if (!server) throw new Error('Server not found');

        const format = '{{.CPUPerc}}|{{.MemUsage}}|{{.NetIO}}|{{.BlockIO}}|{{.PIDs}}';
        const result = await this.execCommand(server, `docker stats --no-stream --format "${format}" ${containerId}`);

        if (result.code !== 0) {
            throw new Error(result.stderr || 'Failed to get stats');
        }

        const [cpu, mem, net, block, pids] = result.stdout.trim().split('|');
        return {
            cpu_percent: cpu,
            memory_usage: mem,
            network_io: net,
            block_io: block,
            pids: pids
        };
    }

    /**
     * Start container
     */
    async startContainer(serverId, containerId, userId = null, ip = null) {
        const server = await this.getServer(serverId);
        if (!server) throw new Error('Server not found');

        const result = await this.execCommand(server, `docker start ${containerId}`);

        if (result.code !== 0) {
            await this.logActivity(serverId, userId, 'start', containerId, null, 'failed', result.stderr, ip);
            throw new Error(result.stderr || 'Failed to start container');
        }

        await this.logActivity(serverId, userId, 'start', containerId, null, 'success', null, ip);
        return { success: true, message: 'Container started' };
    }

    /**
     * Stop container
     */
    async stopContainer(serverId, containerId, userId = null, ip = null) {
        const server = await this.getServer(serverId);
        if (!server) throw new Error('Server not found');

        const result = await this.execCommand(server, `docker stop ${containerId}`);

        if (result.code !== 0) {
            await this.logActivity(serverId, userId, 'stop', containerId, null, 'failed', result.stderr, ip);
            throw new Error(result.stderr || 'Failed to stop container');
        }

        await this.logActivity(serverId, userId, 'stop', containerId, null, 'success', null, ip);
        return { success: true, message: 'Container stopped' };
    }

    /**
     * Restart container
     */
    async restartContainer(serverId, containerId, userId = null, ip = null) {
        const server = await this.getServer(serverId);
        if (!server) throw new Error('Server not found');

        const result = await this.execCommand(server, `docker restart ${containerId}`);

        if (result.code !== 0) {
            await this.logActivity(serverId, userId, 'restart', containerId, null, 'failed', result.stderr, ip);
            throw new Error(result.stderr || 'Failed to restart container');
        }

        await this.logActivity(serverId, userId, 'restart', containerId, null, 'success', null, ip);
        return { success: true, message: 'Container restarted' };
    }

    /**
     * Remove container
     */
    async removeContainer(serverId, containerId, force = false, userId = null, ip = null) {
        const server = await this.getServer(serverId);
        if (!server) throw new Error('Server not found');

        const forceFlag = force ? '-f' : '';
        const result = await this.execCommand(server, `docker rm ${forceFlag} ${containerId}`);

        if (result.code !== 0) {
            await this.logActivity(serverId, userId, 'remove', containerId, null, 'failed', result.stderr, ip);
            throw new Error(result.stderr || 'Failed to remove container');
        }

        // Remove from cache
        await db.query('DELETE FROM ssh_docker_containers WHERE server_id = ? AND container_id = ?', [serverId, containerId]);

        await this.logActivity(serverId, userId, 'remove', containerId, null, 'success', null, ip);
        return { success: true, message: 'Container removed' };
    }

    /**
     * Get Docker images from server
     */
    async getImages(serverId) {
        const server = await this.getServer(serverId);
        if (!server) throw new Error('Server not found');

        const format = '{{.ID}}|{{.Repository}}|{{.Tag}}|{{.Size}}|{{.CreatedAt}}';
        const result = await this.execCommand(server, `docker images --format "${format}"`);

        if (result.code !== 0) {
            throw new Error(result.stderr || 'Failed to get images');
        }

        const images = [];
        const lines = result.stdout.trim().split('\n').filter(l => l.trim());

        for (const line of lines) {
            const [id, repository, tag, size, createdAt] = line.split('|');
            images.push({
                image_id: id,
                repository,
                tag,
                size,
                created_at: createdAt,
                server_id: serverId
            });
        }

        return images;
    }

    /**
     * Pull Docker image
     */
    async pullImage(serverId, imageName, userId = null, ip = null) {
        const server = await this.getServer(serverId);
        if (!server) throw new Error('Server not found');

        const result = await this.execCommand(server, `docker pull ${imageName}`);

        if (result.code !== 0) {
            await this.logActivity(serverId, userId, 'pull_image', null, imageName, 'failed', result.stderr, ip);
            throw new Error(result.stderr || 'Failed to pull image');
        }

        await this.logActivity(serverId, userId, 'pull_image', null, imageName, 'success', null, ip);
        return { success: true, message: 'Image pulled successfully', output: result.stdout };
    }

    /**
     * Run a new container
     */
    async runContainer(serverId, options, userId = null, ip = null) {
        const server = await this.getServer(serverId);
        if (!server) throw new Error('Server not found');

        const { image, name, ports, env, volumes, detach = true, restart } = options;

        let command = 'docker run';
        if (detach) command += ' -d';
        if (name) command += ` --name ${name}`;
        if (restart) command += ` --restart ${restart}`;

        // Add port mappings
        if (ports && Array.isArray(ports)) {
            ports.forEach(p => {
                command += ` -p ${p}`;
            });
        }

        // Add environment variables
        if (env && typeof env === 'object') {
            Object.entries(env).forEach(([key, value]) => {
                command += ` -e ${key}="${value}"`;
            });
        }

        // Add volume mounts
        if (volumes && Array.isArray(volumes)) {
            volumes.forEach(v => {
                command += ` -v ${v}`;
            });
        }

        command += ` ${image}`;

        const result = await this.execCommand(server, command);

        if (result.code !== 0) {
            await this.logActivity(serverId, userId, 'run', null, name || image, 'failed', result.stderr, ip);
            throw new Error(result.stderr || 'Failed to run container');
        }

        const containerId = result.stdout.trim().substring(0, 12);
        await this.logActivity(serverId, userId, 'run', containerId, name || image, 'success', null, ip);

        return { success: true, containerId, message: 'Container started successfully' };
    }

    /**
     * Deploy docker-compose stack
     */
    async deployCompose(serverId, composeContent, stackName, userId = null, ip = null) {
        const server = await this.getServer(serverId);
        if (!server) throw new Error('Server not found');

        // Create temporary compose file
        const tempPath = `/tmp/compose_${stackName}_${Date.now()}.yml`;
        const escapedContent = composeContent.replace(/'/g, "'\\''");

        // Write compose file
        let result = await this.execCommand(server, `echo '${escapedContent}' > ${tempPath}`);
        if (result.code !== 0) {
            throw new Error('Failed to create compose file');
        }

        // Run docker-compose
        result = await this.execCommand(server, `cd /tmp && docker-compose -f ${tempPath} -p ${stackName} up -d`);

        // Clean up temp file
        await this.execCommand(server, `rm -f ${tempPath}`);

        if (result.code !== 0) {
            await this.logActivity(serverId, userId, 'deploy_compose', null, stackName, 'failed', result.stderr, ip);
            throw new Error(result.stderr || 'Failed to deploy compose stack');
        }

        await this.logActivity(serverId, userId, 'deploy_compose', null, stackName, 'success', null, ip);
        return { success: true, message: 'Stack deployed successfully', output: result.stdout };
    }

    /**
     * Log activity
     */
    async logActivity(serverId, userId, action, containerId, containerName, status, errorMessage, ipAddress) {
        try {
            await db.query(`
                INSERT INTO ssh_docker_activity_logs
                (server_id, user_id, action, container_id, container_name, status, error_message, ip_address)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `, [serverId, userId, action, containerId, containerName, status, errorMessage, ipAddress]);
        } catch (error) {
            console.error('[SSHDocker] Failed to log activity:', error.message);
        }
    }

    /**
     * Scan all Docker-enabled servers
     */
    async scanAllServers() {
        const servers = await this.getDockerEnabledServers();
        const results = [];

        for (const server of servers) {
            try {
                const containers = await this.getContainers(server.id);
                results.push({
                    server_id: server.id,
                    server_name: server.name,
                    success: true,
                    container_count: containers.length
                });
            } catch (error) {
                results.push({
                    server_id: server.id,
                    server_name: server.name,
                    success: false,
                    error: error.message
                });
            }
        }

        return results;
    }
}

module.exports = new SSHDockerService();
