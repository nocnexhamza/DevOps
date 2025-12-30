/**
 * Kubernetes Exec Service
 * WebSocket handler for kubectl exec into pods
 */

const WebSocket = require('ws');
const db = require('../config/database');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Store active exec sessions
const activeSessions = new Map();

/**
 * Initialize WebSocket server for K8s exec
 * @param {http.Server} server - HTTP server instance
 */
function initK8sExecServer(server) {
    const wss = new WebSocket.Server({ noServer: true });

    // Handle upgrade requests for K8s exec
    server.on('upgrade', (request, socket, head) => {
        const pathname = request.url.split('?')[0];

        if (pathname.startsWith('/ws/k8s-exec/')) {
            wss.handleUpgrade(request, socket, head, (ws) => {
                wss.emit('connection', ws, request);
            });
        }
        // Note: Don't destroy socket here as other handlers may process it
    });

    wss.on('connection', async (ws, req) => {
        // Parse URL: /ws/k8s-exec/{assignmentId}/{podName}?container={containerName}
        const urlParts = req.url.split('/');
        const queryParts = urlParts[urlParts.length - 1].split('?');
        const podName = queryParts[0];
        const assignmentId = urlParts[urlParts.length - 2];

        // Parse query params
        const params = new URLSearchParams(queryParts[1] || '');
        const containerName = params.get('container');

        console.log(`[K8sExec] New connection: assignment=${assignmentId}, pod=${podName}, container=${containerName}`);

        let kubectlProcess = null;
        let assignment = null;
        let kubeconfig = null;

        ws.on('message', async (message) => {
            try {
                const msg = JSON.parse(message);

                switch (msg.type) {
                    case 'auth':
                        // Verify session from cookie
                        const cookies = req.headers.cookie || '';
                        const sessionMatch = cookies.match(/connect\.sid=([^;]+)/);

                        if (!sessionMatch) {
                            ws.send(JSON.stringify({ type: 'error', message: 'Authentication required' }));
                            ws.close();
                            return;
                        }

                        try {
                            // Get assignment details
                            const [assignments] = await db.query(`
                                SELECT a.*, c.kubeconfig_encrypted, c.name as cluster_name
                                FROM client_k8s_assignments a
                                JOIN k8s_selfhosted_clusters c ON a.cluster_id = c.id
                                WHERE a.id = ? AND a.status = 'active'
                            `, [assignmentId]);

                            if (assignments.length === 0) {
                                ws.send(JSON.stringify({ type: 'error', message: 'Assignment not found or inactive' }));
                                ws.close();
                                return;
                            }

                            assignment = assignments[0];

                            // Decrypt kubeconfig
                            kubeconfig = decryptKubeconfig(assignment.kubeconfig_encrypted);

                            if (!kubeconfig) {
                                ws.send(JSON.stringify({ type: 'error', message: 'Failed to decrypt kubeconfig' }));
                                ws.close();
                                return;
                            }

                            // Write temporary kubeconfig
                            const tempDir = '/tmp/k8s-exec';
                            if (!fs.existsSync(tempDir)) {
                                fs.mkdirSync(tempDir, { recursive: true });
                            }

                            const kubeconfigPath = path.join(tempDir, `kubeconfig-${assignmentId}-${Date.now()}.yaml`);
                            fs.writeFileSync(kubeconfigPath, kubeconfig, { mode: 0o600 });

                            // Build kubectl exec command
                            const args = [
                                '--kubeconfig', kubeconfigPath,
                                '-n', assignment.namespace_name,
                                'exec', '-it', podName
                            ];

                            if (containerName) {
                                args.push('-c', containerName);
                            }

                            args.push('--', '/bin/sh', '-c', 'if command -v bash >/dev/null 2>&1; then exec bash; else exec sh; fi');

                            console.log(`[K8sExec] Executing: kubectl ${args.join(' ')}`);

                            // Spawn kubectl exec
                            kubectlProcess = spawn('kubectl', args, {
                                env: { ...process.env, KUBECONFIG: kubeconfigPath }
                            });

                            // Store session
                            activeSessions.set(ws, {
                                process: kubectlProcess,
                                kubeconfigPath,
                                assignmentId,
                                podName,
                                startTime: Date.now()
                            });

                            // Handle stdout
                            kubectlProcess.stdout.on('data', (data) => {
                                if (ws.readyState === WebSocket.OPEN) {
                                    ws.send(JSON.stringify({ type: 'data', data: data.toString() }));
                                }
                            });

                            // Handle stderr
                            kubectlProcess.stderr.on('data', (data) => {
                                if (ws.readyState === WebSocket.OPEN) {
                                    ws.send(JSON.stringify({ type: 'data', data: data.toString() }));
                                }
                            });

                            // Handle process exit
                            kubectlProcess.on('close', (code) => {
                                console.log(`[K8sExec] Process exited with code ${code}`);
                                cleanupSession(ws);
                                if (ws.readyState === WebSocket.OPEN) {
                                    ws.send(JSON.stringify({ type: 'disconnected', message: `Session ended (code: ${code})` }));
                                }
                            });

                            kubectlProcess.on('error', (err) => {
                                console.error(`[K8sExec] Process error:`, err);
                                if (ws.readyState === WebSocket.OPEN) {
                                    ws.send(JSON.stringify({ type: 'error', message: 'Failed to start exec', details: err.message }));
                                }
                            });

                            // Send connected message
                            ws.send(JSON.stringify({ type: 'connected' }));

                            // Log exec session
                            await db.query(`
                                INSERT INTO client_k8s_usage_logs (assignment_id, action, details, created_at)
                                VALUES (?, 'exec', ?, NOW())
                            `, [assignmentId, JSON.stringify({ podName, containerName })]);

                        } catch (error) {
                            console.error('[K8sExec] Auth error:', error);
                            ws.send(JSON.stringify({ type: 'error', message: 'Authentication failed', details: error.message }));
                        }
                        break;

                    case 'data':
                        // Forward input to kubectl
                        if (kubectlProcess && kubectlProcess.stdin.writable) {
                            kubectlProcess.stdin.write(msg.data);
                        }
                        break;

                    case 'resize':
                        // Handle terminal resize (kubectl exec doesn't directly support this,
                        // but we can store it for future use with pty)
                        console.log(`[K8sExec] Resize: ${msg.cols}x${msg.rows}`);
                        break;

                    case 'disconnect':
                        console.log('[K8sExec] User disconnected');
                        cleanupSession(ws);
                        ws.close();
                        break;
                }
            } catch (error) {
                console.error('[K8sExec] Message error:', error);
            }
        });

        ws.on('close', () => {
            console.log('[K8sExec] WebSocket closed');
            cleanupSession(ws);
        });

        ws.on('error', (error) => {
            console.error('[K8sExec] WebSocket error:', error);
            cleanupSession(ws);
        });
    });

    console.log('[K8sExec] WebSocket server initialized');
    return wss;
}

/**
 * Cleanup session resources
 */
function cleanupSession(ws) {
    const session = activeSessions.get(ws);
    if (session) {
        // Kill kubectl process
        if (session.process && !session.process.killed) {
            session.process.kill('SIGTERM');
        }

        // Remove temporary kubeconfig
        if (session.kubeconfigPath && fs.existsSync(session.kubeconfigPath)) {
            try {
                fs.unlinkSync(session.kubeconfigPath);
            } catch (e) {
                console.error('[K8sExec] Failed to cleanup kubeconfig:', e);
            }
        }

        activeSessions.delete(ws);
    }
}

/**
 * Decrypt kubeconfig
 */
function decryptKubeconfig(encrypted) {
    if (!encrypted) return null;
    try {
        const algorithm = 'aes-256-cbc';
        const key = crypto.scryptSync(process.env.SESSION_SECRET || 'default-secret-key', 'salt', 32);
        const iv = Buffer.alloc(16, 0);
        const decipher = crypto.createDecipheriv(algorithm, key, iv);
        let decrypted = decipher.update(encrypted, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    } catch (e) {
        console.error('[K8sExec] Decryption error:', e);
        return null;
    }
}

/**
 * Get active sessions count
 */
function getActiveSessionsCount() {
    return activeSessions.size;
}

module.exports = {
    initK8sExecServer,
    getActiveSessionsCount
};
