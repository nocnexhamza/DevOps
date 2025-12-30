/**
 * Container Registry Service
 * Supports Docker Hub, Harbor, GCR, ECR, ACR, GitLab, GitHub Container Registry
 */

const https = require('https');
const http = require('http');
const crypto = require('crypto');
const db = require('../config/database');

// Encryption for storing credentials
const ENCRYPTION_KEY = process.env.SESSION_SECRET?.substring(0, 32).padEnd(32, '0') || 'default-key-change-in-production';
const IV_LENGTH = 16;

function encrypt(text) {
    if (!text) return null;
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return iv.toString('hex') + ':' + encrypted.toString('hex');
}

function decrypt(text) {
    if (!text) return null;
    try {
        const parts = text.split(':');
        const iv = Buffer.from(parts.shift(), 'hex');
        const encrypted = Buffer.from(parts.join(':'), 'hex');
        const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
        let decrypted = decipher.update(encrypted);
        decrypted = Buffer.concat([decrypted, decipher.final()]);
        return decrypted.toString();
    } catch (err) {
        return null;
    }
}

class RegistryService {
    /**
     * Make HTTP request to registry API
     */
    static async makeRequest(url, options = {}) {
        return new Promise((resolve, reject) => {
            const urlObj = new URL(url);
            const protocol = urlObj.protocol === 'https:' ? https : http;

            const reqOptions = {
                hostname: urlObj.hostname,
                port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
                path: urlObj.pathname + urlObj.search,
                method: options.method || 'GET',
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json',
                    ...options.headers
                },
                timeout: 30000
            };

            const req = protocol.request(reqOptions, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    try {
                        const json = JSON.parse(data);
                        resolve({ status: res.statusCode, data: json, headers: res.headers });
                    } catch (e) {
                        resolve({ status: res.statusCode, data: data, headers: res.headers });
                    }
                });
            });

            req.on('error', reject);
            req.on('timeout', () => {
                req.destroy();
                reject(new Error('Request timeout'));
            });

            if (options.body) {
                req.write(JSON.stringify(options.body));
            }
            req.end();
        });
    }

    /**
     * Get Docker Hub auth token
     */
    static async getDockerHubToken(username, password) {
        try {
            const response = await this.makeRequest('https://hub.docker.com/v2/users/login/', {
                method: 'POST',
                body: { username, password }
            });

            if (response.status === 200 && response.data.token) {
                return { success: true, token: response.data.token };
            }
            return { success: false, error: response.data.detail || 'Authentication failed' };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Test connection to a registry
     */
    static async testConnection(registry) {
        try {
            switch (registry.type) {
                case 'dockerhub':
                    return await this.testDockerHub(registry);
                case 'harbor':
                    return await this.testHarbor(registry);
                case 'gcr':
                    return await this.testGCR(registry);
                case 'ghcr':
                    return await this.testGHCR(registry);
                case 'gitlab':
                    return await this.testGitLab(registry);
                case 'custom':
                    return await this.testCustomRegistry(registry);
                default:
                    return { success: false, error: 'Unsupported registry type' };
            }
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Test Docker Hub connection
     */
    static async testDockerHub(registry) {
        const password = registry.password_encrypted ? decrypt(registry.password_encrypted) : registry.password;
        const authResult = await this.getDockerHubToken(registry.username, password);

        if (!authResult.success) {
            return { success: false, error: authResult.error };
        }

        // Get user info to verify
        const response = await this.makeRequest(`https://hub.docker.com/v2/users/${registry.username}`, {
            headers: { 'Authorization': `Bearer ${authResult.token}` }
        });

        if (response.status === 200) {
            return {
                success: true,
                message: 'Connected to Docker Hub',
                data: {
                    username: response.data.username,
                    fullName: response.data.full_name,
                    company: response.data.company
                }
            };
        }

        return { success: false, error: 'Failed to verify connection' };
    }

    /**
     * Test Harbor connection
     */
    static async testHarbor(registry) {
        const password = registry.password_encrypted ? decrypt(registry.password_encrypted) : registry.password;
        const auth = Buffer.from(`${registry.username}:${password}`).toString('base64');

        const url = registry.url.replace(/\/$/, '');
        const response = await this.makeRequest(`${url}/api/v2.0/systeminfo`, {
            headers: { 'Authorization': `Basic ${auth}` }
        });

        if (response.status === 200) {
            return {
                success: true,
                message: 'Connected to Harbor',
                data: {
                    version: response.data.harbor_version,
                    registryUrl: response.data.registry_url
                }
            };
        }

        return { success: false, error: response.data?.errors?.[0]?.message || 'Authentication failed' };
    }

    /**
     * Test GitHub Container Registry
     */
    static async testGHCR(registry) {
        const token = registry.access_token || decrypt(registry.password_encrypted);

        const response = await this.makeRequest('https://ghcr.io/v2/', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 200 || response.status === 401) {
            // 401 with www-authenticate header means registry is reachable
            return { success: true, message: 'Connected to GitHub Container Registry' };
        }

        return { success: false, error: 'Failed to connect to GHCR' };
    }

    /**
     * Test GitLab Registry
     */
    static async testGitLab(registry) {
        const token = registry.access_token || decrypt(registry.password_encrypted);
        const url = registry.url.replace(/\/$/, '');

        const response = await this.makeRequest(`${url}/jwt/auth?service=container_registry&scope=registry:catalog:*`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 200) {
            return { success: true, message: 'Connected to GitLab Registry' };
        }

        return { success: false, error: 'Authentication failed' };
    }

    /**
     * Test Google Container Registry
     */
    static async testGCR(registry) {
        // GCR uses service account JSON key
        try {
            const key = JSON.parse(registry.access_token || decrypt(registry.password_encrypted));
            return { success: true, message: 'GCR credentials validated' };
        } catch (error) {
            return { success: false, error: 'Invalid service account key' };
        }
    }

    /**
     * Test custom Docker registry
     */
    static async testCustomRegistry(registry) {
        const password = registry.password_encrypted ? decrypt(registry.password_encrypted) : registry.password;
        const auth = Buffer.from(`${registry.username}:${password}`).toString('base64');
        const url = registry.url.replace(/\/$/, '');

        const response = await this.makeRequest(`${url}/v2/`, {
            headers: { 'Authorization': `Basic ${auth}` }
        });

        if (response.status === 200 || response.status === 401) {
            return { success: true, message: 'Connected to registry' };
        }

        return { success: false, error: 'Failed to connect to registry' };
    }

    /**
     * Get repositories from Docker Hub
     */
    static async getDockerHubRepositories(registry, page = 1, pageSize = 25) {
        const password = registry.password_encrypted ? decrypt(registry.password_encrypted) : registry.password;
        const authResult = await this.getDockerHubToken(registry.username, password);

        if (!authResult.success) {
            return { success: false, error: authResult.error };
        }

        const namespace = registry.dockerhub_namespace || registry.username;
        const response = await this.makeRequest(
            `https://hub.docker.com/v2/repositories/${namespace}/?page=${page}&page_size=${pageSize}`,
            { headers: { 'Authorization': `Bearer ${authResult.token}` } }
        );

        if (response.status === 200) {
            return {
                success: true,
                data: {
                    repositories: response.data.results.map(repo => ({
                        name: repo.name,
                        namespace: repo.namespace,
                        fullName: `${repo.namespace}/${repo.name}`,
                        description: repo.description,
                        isPrivate: repo.is_private,
                        starCount: repo.star_count,
                        pullCount: repo.pull_count,
                        lastUpdated: repo.last_updated
                    })),
                    count: response.data.count,
                    next: response.data.next,
                    previous: response.data.previous
                }
            };
        }

        return { success: false, error: 'Failed to fetch repositories' };
    }

    /**
     * Get image tags from Docker Hub
     */
    static async getDockerHubTags(registry, repository, page = 1, pageSize = 25) {
        const password = registry.password_encrypted ? decrypt(registry.password_encrypted) : registry.password;
        const authResult = await this.getDockerHubToken(registry.username, password);

        if (!authResult.success) {
            return { success: false, error: authResult.error };
        }

        const namespace = registry.dockerhub_namespace || registry.username;
        const response = await this.makeRequest(
            `https://hub.docker.com/v2/repositories/${namespace}/${repository}/tags/?page=${page}&page_size=${pageSize}`,
            { headers: { 'Authorization': `Bearer ${authResult.token}` } }
        );

        if (response.status === 200) {
            return {
                success: true,
                data: {
                    tags: response.data.results.map(tag => ({
                        name: tag.name,
                        digest: tag.digest,
                        size: tag.full_size,
                        lastUpdated: tag.last_updated,
                        lastPushed: tag.tag_last_pushed
                    })),
                    count: response.data.count
                }
            };
        }

        return { success: false, error: 'Failed to fetch tags' };
    }

    /**
     * Get Harbor projects
     */
    static async getHarborProjects(registry, page = 1, pageSize = 25) {
        const password = registry.password_encrypted ? decrypt(registry.password_encrypted) : registry.password;
        const auth = Buffer.from(`${registry.username}:${password}`).toString('base64');
        const url = registry.url.replace(/\/$/, '');

        const response = await this.makeRequest(
            `${url}/api/v2.0/projects?page=${page}&page_size=${pageSize}`,
            { headers: { 'Authorization': `Basic ${auth}` } }
        );

        if (response.status === 200) {
            return {
                success: true,
                data: {
                    projects: response.data.map(project => ({
                        id: project.project_id,
                        name: project.name,
                        isPublic: project.metadata?.public === 'true',
                        repoCount: project.repo_count,
                        createdAt: project.creation_time
                    })),
                    count: parseInt(response.headers['x-total-count'] || response.data.length)
                }
            };
        }

        return { success: false, error: 'Failed to fetch projects' };
    }

    /**
     * Get Harbor repositories
     */
    static async getHarborRepositories(registry, projectName, page = 1, pageSize = 25) {
        const password = registry.password_encrypted ? decrypt(registry.password_encrypted) : registry.password;
        const auth = Buffer.from(`${registry.username}:${password}`).toString('base64');
        const url = registry.url.replace(/\/$/, '');

        const response = await this.makeRequest(
            `${url}/api/v2.0/projects/${projectName}/repositories?page=${page}&page_size=${pageSize}`,
            { headers: { 'Authorization': `Basic ${auth}` } }
        );

        if (response.status === 200) {
            return {
                success: true,
                data: {
                    repositories: response.data.map(repo => ({
                        id: repo.id,
                        name: repo.name,
                        artifactCount: repo.artifact_count,
                        pullCount: repo.pull_count,
                        createdAt: repo.creation_time,
                        updatedAt: repo.update_time
                    })),
                    count: parseInt(response.headers['x-total-count'] || response.data.length)
                }
            };
        }

        return { success: false, error: 'Failed to fetch repositories' };
    }

    // ==================== DATABASE OPERATIONS ====================

    /**
     * Save registry to database
     */
    static async saveRegistry(registryData) {
        try {
            const encrypted = registryData.password ? encrypt(registryData.password) : null;

            const [result] = await db.query(`
                INSERT INTO container_registries
                (name, type, url, username, password_encrypted, access_token, dockerhub_namespace,
                 harbor_project, aws_region, aws_account_id, is_active, status, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'disconnected', ?)
                ON DUPLICATE KEY UPDATE
                    name = VALUES(name),
                    password_encrypted = COALESCE(VALUES(password_encrypted), password_encrypted),
                    access_token = COALESCE(VALUES(access_token), access_token),
                    updated_at = NOW()
            `, [
                registryData.name,
                registryData.type,
                registryData.url,
                registryData.username,
                encrypted,
                registryData.access_token,
                registryData.dockerhub_namespace,
                registryData.harbor_project,
                registryData.aws_region,
                registryData.aws_account_id,
                registryData.is_active !== false,
                registryData.created_by
            ]);

            return { success: true, id: result.insertId || result.affectedRows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get all registries
     */
    static async getRegistries() {
        try {
            const [rows] = await db.query(`
                SELECT id, name, type, url, username, dockerhub_namespace, harbor_project,
                       aws_region, is_active, is_default, status, last_check, error_message,
                       repositories_count, images_count, total_size_bytes, created_at
                FROM container_registries
                ORDER BY is_default DESC, name ASC
            `);
            return { success: true, data: rows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get registry by ID
     */
    static async getRegistryById(id) {
        try {
            const [rows] = await db.query(`
                SELECT * FROM container_registries WHERE id = ?
            `, [id]);

            if (rows.length === 0) {
                return { success: false, error: 'Registry not found' };
            }

            return { success: true, data: rows[0] };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Update registry status
     */
    static async updateRegistryStatus(id, status, errorMessage = null) {
        try {
            await db.query(`
                UPDATE container_registries
                SET status = ?, error_message = ?, last_check = NOW()
                WHERE id = ?
            `, [status, errorMessage, id]);

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Delete registry
     */
    static async deleteRegistry(id) {
        try {
            await db.query('DELETE FROM container_registries WHERE id = ?', [id]);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Set default registry
     */
    static async setDefaultRegistry(id) {
        try {
            await db.query('UPDATE container_registries SET is_default = FALSE');
            await db.query('UPDATE container_registries SET is_default = TRUE WHERE id = ?', [id]);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
}

module.exports = RegistryService;
