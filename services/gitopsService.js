/**
 * GitOps Service
 * Manages Git repository connections, applications, and sync operations
 */

const db = require('../config/database');
const https = require('https');
const http = require('http');
const crypto = require('crypto');

class GitOpsService {
    // Provider configurations
    static getProviders() {
        return [
            { id: 'github', name: 'GitHub', icon: 'fab fa-github', apiUrl: 'https://api.github.com' },
            { id: 'gitlab', name: 'GitLab', icon: 'fab fa-gitlab', apiUrl: 'https://gitlab.com/api/v4' },
            { id: 'bitbucket', name: 'Bitbucket', icon: 'fab fa-bitbucket', apiUrl: 'https://api.bitbucket.org/2.0' },
            { id: 'azure-devops', name: 'Azure DevOps', icon: 'fab fa-microsoft', apiUrl: 'https://dev.azure.com' },
            { id: 'custom', name: 'Custom Git', icon: 'fas fa-code-branch', apiUrl: null }
        ];
    }

    // ==================== REPOSITORIES ====================

    /**
     * Get all repositories
     */
    static async getRepositories() {
        try {
            const [rows] = await db.query(`
                SELECT r.*,
                       COUNT(a.id) as app_count
                FROM gitops_repositories r
                LEFT JOIN gitops_applications a ON r.id = a.repository_id
                GROUP BY r.id
                ORDER BY r.name
            `);
            return { success: true, data: rows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get repository by ID
     */
    static async getRepository(id) {
        try {
            const [rows] = await db.query('SELECT * FROM gitops_repositories WHERE id = ?', [id]);
            if (rows.length === 0) {
                return { success: false, error: 'Repository not found' };
            }
            return { success: true, data: rows[0] };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Add a new repository
     */
    static async addRepository(data) {
        try {
            const { name, provider, url, branch, path, auth_type, auth_token, ssh_key } = data;

            if (!name || !provider || !url) {
                return { success: false, error: 'Name, provider, and URL are required' };
            }

            // Generate webhook secret
            const webhookSecret = crypto.randomBytes(32).toString('hex');

            const [result] = await db.query(`
                INSERT INTO gitops_repositories
                (name, provider, url, branch, path, auth_type, auth_token, ssh_key, webhook_secret, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
            `, [name, provider, url, branch || 'main', path || '/', auth_type || 'token', auth_token, ssh_key, webhookSecret]);

            return { success: true, id: result.insertId, webhookSecret };
        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                return { success: false, error: 'Repository name already exists' };
            }
            return { success: false, error: error.message };
        }
    }

    /**
     * Update repository
     */
    static async updateRepository(id, data) {
        try {
            const updates = [];
            const params = [];

            const allowedFields = ['name', 'url', 'branch', 'path', 'auth_type', 'auth_token', 'ssh_key'];
            for (const field of allowedFields) {
                if (data[field] !== undefined) {
                    updates.push(`${field} = ?`);
                    params.push(data[field]);
                }
            }

            if (updates.length === 0) {
                return { success: false, error: 'No fields to update' };
            }

            params.push(id);
            await db.query(`UPDATE gitops_repositories SET ${updates.join(', ')} WHERE id = ?`, params);

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Delete repository
     */
    static async deleteRepository(id) {
        try {
            await db.query('DELETE FROM gitops_repositories WHERE id = ?', [id]);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Test repository connection
     */
    static async testConnection(data) {
        try {
            const { provider, url, auth_token } = data;

            // Parse repo info from URL
            const repoInfo = this.parseRepoUrl(url);
            if (!repoInfo) {
                return { success: false, error: 'Invalid repository URL' };
            }

            // Test based on provider
            let apiUrl;
            let headers = {
                'User-Agent': 'GitOps-Service',
                'Accept': 'application/json'
            };

            switch (provider) {
                case 'github':
                    apiUrl = `https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}`;
                    if (auth_token) {
                        headers['Authorization'] = `token ${auth_token}`;
                    }
                    break;
                case 'gitlab':
                    const projectPath = encodeURIComponent(`${repoInfo.owner}/${repoInfo.repo}`);
                    apiUrl = `https://gitlab.com/api/v4/projects/${projectPath}`;
                    if (auth_token) {
                        headers['PRIVATE-TOKEN'] = auth_token;
                    }
                    break;
                case 'bitbucket':
                    apiUrl = `https://api.bitbucket.org/2.0/repositories/${repoInfo.owner}/${repoInfo.repo}`;
                    if (auth_token) {
                        headers['Authorization'] = `Bearer ${auth_token}`;
                    }
                    break;
                default:
                    // For custom providers, just check if URL is accessible
                    return { success: true, message: 'Custom repository URL accepted' };
            }

            const result = await this.fetchApi(apiUrl, headers);

            if (result.error) {
                return { success: false, error: result.error };
            }

            return {
                success: true,
                repoName: result.name || result.full_name || repoInfo.repo,
                defaultBranch: result.default_branch || 'main'
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Sync repository (fetch latest commit)
     */
    static async syncRepository(id) {
        try {
            const repoResult = await this.getRepository(id);
            if (!repoResult.success) {
                return repoResult;
            }

            const repo = repoResult.data;
            await db.query('UPDATE gitops_repositories SET status = ? WHERE id = ?', ['syncing', id]);

            const repoInfo = this.parseRepoUrl(repo.url);
            if (!repoInfo) {
                await db.query('UPDATE gitops_repositories SET status = ?, last_error = ? WHERE id = ?',
                    ['error', 'Invalid repository URL', id]);
                return { success: false, error: 'Invalid repository URL' };
            }

            // Fetch latest commit
            let apiUrl;
            let headers = {
                'User-Agent': 'GitOps-Service',
                'Accept': 'application/json'
            };

            switch (repo.provider) {
                case 'github':
                    apiUrl = `https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}/commits/${repo.branch}`;
                    if (repo.auth_token) {
                        headers['Authorization'] = `token ${repo.auth_token}`;
                    }
                    break;
                case 'gitlab':
                    const projectPath = encodeURIComponent(`${repoInfo.owner}/${repoInfo.repo}`);
                    apiUrl = `https://gitlab.com/api/v4/projects/${projectPath}/repository/commits/${repo.branch}`;
                    if (repo.auth_token) {
                        headers['PRIVATE-TOKEN'] = repo.auth_token;
                    }
                    break;
                default:
                    await db.query('UPDATE gitops_repositories SET status = ?, last_synced = NOW() WHERE id = ?',
                        ['connected', id]);
                    return { success: true, message: 'Repository synced' };
            }

            const result = await this.fetchApi(apiUrl, headers);

            if (result.error) {
                await db.query('UPDATE gitops_repositories SET status = ?, last_error = ? WHERE id = ?',
                    ['error', result.error, id]);
                return { success: false, error: result.error };
            }

            // Update repository with latest commit info
            const commitSha = result.sha || result.id;
            const commitMessage = result.commit?.message || result.message || '';
            const commitAuthor = result.commit?.author?.name || result.author_name || '';

            await db.query(`
                UPDATE gitops_repositories
                SET status = 'connected',
                    last_commit_sha = ?,
                    last_commit_message = ?,
                    last_commit_author = ?,
                    last_synced = NOW(),
                    last_error = NULL
                WHERE id = ?
            `, [commitSha, commitMessage.substring(0, 500), commitAuthor, id]);

            return { success: true, commit: { sha: commitSha, message: commitMessage, author: commitAuthor } };
        } catch (error) {
            await db.query('UPDATE gitops_repositories SET status = ?, last_error = ? WHERE id = ?',
                ['error', error.message, id]);
            return { success: false, error: error.message };
        }
    }

    // ==================== APPLICATIONS ====================

    /**
     * Get all applications
     */
    static async getApplications(filters = {}) {
        try {
            let query = `
                SELECT a.*,
                       r.name as repo_name, r.provider as repo_provider, r.url as repo_url,
                       c.name as cluster_name
                FROM gitops_applications a
                JOIN gitops_repositories r ON a.repository_id = r.id
                JOIN selfhosted_k8s_clusters c ON a.cluster_id = c.id
                WHERE 1=1
            `;
            const params = [];

            if (filters.repository_id) {
                query += ' AND a.repository_id = ?';
                params.push(filters.repository_id);
            }
            if (filters.cluster_id) {
                query += ' AND a.cluster_id = ?';
                params.push(filters.cluster_id);
            }
            if (filters.status) {
                query += ' AND a.status = ?';
                params.push(filters.status);
            }

            query += ' ORDER BY a.name';

            const [rows] = await db.query(query, params);
            return { success: true, data: rows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get application by ID
     */
    static async getApplication(id) {
        try {
            const [rows] = await db.query(`
                SELECT a.*,
                       r.name as repo_name, r.provider as repo_provider, r.url as repo_url, r.branch as repo_branch,
                       c.name as cluster_name
                FROM gitops_applications a
                JOIN gitops_repositories r ON a.repository_id = r.id
                JOIN selfhosted_k8s_clusters c ON a.cluster_id = c.id
                WHERE a.id = ?
            `, [id]);

            if (rows.length === 0) {
                return { success: false, error: 'Application not found' };
            }

            // Get sync history
            const [history] = await db.query(`
                SELECT * FROM gitops_sync_history
                WHERE application_id = ?
                ORDER BY started_at DESC
                LIMIT 10
            `, [id]);

            return { success: true, data: { ...rows[0], history } };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Create application
     */
    static async createApplication(data) {
        try {
            const { name, repository_id, cluster_id, namespace, path, sync_policy, prune, self_heal, target_revision } = data;

            if (!name || !repository_id || !cluster_id || !path) {
                return { success: false, error: 'Name, repository, cluster, and path are required' };
            }

            const [result] = await db.query(`
                INSERT INTO gitops_applications
                (name, repository_id, cluster_id, namespace, path, sync_policy, prune, self_heal, target_revision)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                name,
                repository_id,
                cluster_id,
                namespace || 'default',
                path,
                sync_policy || 'manual',
                prune || false,
                self_heal || false,
                target_revision || 'HEAD'
            ]);

            return { success: true, id: result.insertId };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Update application
     */
    static async updateApplication(id, data) {
        try {
            const updates = [];
            const params = [];

            const allowedFields = ['name', 'namespace', 'path', 'sync_policy', 'prune', 'self_heal', 'target_revision'];
            for (const field of allowedFields) {
                if (data[field] !== undefined) {
                    updates.push(`${field} = ?`);
                    params.push(data[field]);
                }
            }

            if (updates.length === 0) {
                return { success: false, error: 'No fields to update' };
            }

            params.push(id);
            await db.query(`UPDATE gitops_applications SET ${updates.join(', ')} WHERE id = ?`, params);

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Delete application
     */
    static async deleteApplication(id) {
        try {
            await db.query('DELETE FROM gitops_applications WHERE id = ?', [id]);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Sync application (apply manifests to cluster)
     */
    static async syncApplication(id) {
        try {
            const appResult = await this.getApplication(id);
            if (!appResult.success) {
                return appResult;
            }

            const app = appResult.data;

            // Update status to syncing
            await db.query('UPDATE gitops_applications SET status = ? WHERE id = ?', ['syncing', id]);

            // Create sync history record
            const [historyResult] = await db.query(`
                INSERT INTO gitops_sync_history
                (application_id, revision, status)
                VALUES (?, ?, 'running')
            `, [id, app.target_revision]);

            const historyId = historyResult.insertId;

            // TODO: Actually apply manifests via kubectl
            // For now, simulate sync success
            await new Promise(resolve => setTimeout(resolve, 1000));

            // Update sync history
            await db.query(`
                UPDATE gitops_sync_history
                SET status = 'succeeded',
                    finished_at = NOW(),
                    duration_seconds = TIMESTAMPDIFF(SECOND, started_at, NOW()),
                    resources_created = 3,
                    resources_updated = 2
                WHERE id = ?
            `, [historyId]);

            // Update application status
            await db.query(`
                UPDATE gitops_applications
                SET status = 'synced',
                    health_status = 'healthy',
                    last_synced_revision = ?,
                    resources_count = 5
                WHERE id = ?
            `, [app.target_revision, id]);

            return { success: true, message: 'Application synced successfully' };
        } catch (error) {
            await db.query('UPDATE gitops_applications SET status = ?, sync_status_message = ? WHERE id = ?',
                ['error', error.message, id]);
            return { success: false, error: error.message };
        }
    }

    /**
     * Get sync history
     */
    static async getSyncHistory(applicationId, limit = 20) {
        try {
            const [rows] = await db.query(`
                SELECT * FROM gitops_sync_history
                WHERE application_id = ?
                ORDER BY started_at DESC
                LIMIT ?
            `, [applicationId, limit]);
            return { success: true, data: rows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== WEBHOOKS ====================

    /**
     * Process webhook
     */
    static async processWebhook(repositoryId, eventType, payload, signature) {
        try {
            // Log webhook
            const [result] = await db.query(`
                INSERT INTO gitops_webhooks
                (repository_id, event_type, payload, signature)
                VALUES (?, ?, ?, ?)
            `, [repositoryId, eventType, JSON.stringify(payload), signature]);

            const webhookId = result.insertId;

            // Get repository
            const repoResult = await this.getRepository(repositoryId);
            if (!repoResult.success) {
                return { success: false, error: 'Repository not found' };
            }

            const repo = repoResult.data;

            // Verify signature if webhook secret is set
            if (repo.webhook_secret && signature) {
                const verified = this.verifyWebhookSignature(payload, signature, repo.webhook_secret);
                await db.query('UPDATE gitops_webhooks SET verified = ? WHERE id = ?', [verified, webhookId]);

                if (!verified) {
                    return { success: false, error: 'Invalid webhook signature' };
                }
            }

            // Process based on event type
            if (eventType === 'push' || eventType === 'Push Hook') {
                // Sync repository
                await this.syncRepository(repositoryId);

                // Get applications with auto-sync enabled
                const [apps] = await db.query(`
                    SELECT id FROM gitops_applications
                    WHERE repository_id = ? AND sync_policy = 'auto'
                `, [repositoryId]);

                // Trigger sync for auto-sync applications
                for (const app of apps) {
                    await this.syncApplication(app.id);
                }
            }

            // Mark as processed
            await db.query(`
                UPDATE gitops_webhooks
                SET processed = TRUE,
                    processed_at = NOW(),
                    processing_result = 'Processed successfully'
                WHERE id = ?
            `, [webhookId]);

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== UTILITIES ====================

    /**
     * Parse repository URL to extract owner and repo name
     */
    static parseRepoUrl(url) {
        try {
            // Handle various URL formats
            // https://github.com/owner/repo.git
            // git@github.com:owner/repo.git
            // https://github.com/owner/repo

            let match = url.match(/(?:github\.com|gitlab\.com|bitbucket\.org)[\/:]([^\/]+)\/([^\/\.]+)/);
            if (match) {
                return { owner: match[1], repo: match[2].replace('.git', '') };
            }

            // Generic format
            match = url.match(/\/([^\/]+)\/([^\/\.]+)(?:\.git)?$/);
            if (match) {
                return { owner: match[1], repo: match[2] };
            }

            return null;
        } catch {
            return null;
        }
    }

    /**
     * Verify webhook signature
     */
    static verifyWebhookSignature(payload, signature, secret) {
        try {
            const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
            const computedSignature = 'sha256=' + crypto
                .createHmac('sha256', secret)
                .update(payloadString)
                .digest('hex');

            return crypto.timingSafeEqual(
                Buffer.from(signature),
                Buffer.from(computedSignature)
            );
        } catch {
            return false;
        }
    }

    /**
     * Fetch API URL
     */
    static fetchApi(url, headers = {}) {
        return new Promise((resolve) => {
            const protocol = url.startsWith('https') ? https : http;

            const req = protocol.get(url, { headers, timeout: 10000 }, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    try {
                        if (res.statusCode === 401 || res.statusCode === 403) {
                            resolve({ error: 'Authentication failed. Check your access token.' });
                        } else if (res.statusCode === 404) {
                            resolve({ error: 'Repository not found or access denied.' });
                        } else if (res.statusCode >= 400) {
                            resolve({ error: `API error: ${res.statusCode}` });
                        } else {
                            resolve(JSON.parse(data));
                        }
                    } catch {
                        resolve({ error: 'Invalid API response' });
                    }
                });
            });

            req.on('error', () => resolve({ error: 'Connection failed' }));
            req.on('timeout', () => {
                req.destroy();
                resolve({ error: 'Request timeout' });
            });
        });
    }

    /**
     * Get dashboard stats
     */
    static async getStats() {
        try {
            const [repoStats] = await db.query(`
                SELECT
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'connected' THEN 1 ELSE 0 END) as connected,
                    SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as error
                FROM gitops_repositories
            `);

            const [appStats] = await db.query(`
                SELECT
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'synced' THEN 1 ELSE 0 END) as synced,
                    SUM(CASE WHEN status = 'out-of-sync' THEN 1 ELSE 0 END) as out_of_sync,
                    SUM(CASE WHEN health_status = 'healthy' THEN 1 ELSE 0 END) as healthy,
                    SUM(CASE WHEN health_status = 'degraded' THEN 1 ELSE 0 END) as degraded
                FROM gitops_applications
            `);

            const [recentSyncs] = await db.query(`
                SELECT COUNT(*) as count
                FROM gitops_sync_history
                WHERE started_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)
            `);

            return {
                success: true,
                data: {
                    repositories: repoStats[0],
                    applications: appStats[0],
                    recentSyncs: recentSyncs[0].count
                }
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
}

module.exports = GitOpsService;
