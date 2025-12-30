const https = require('https');
const http = require('http');
const db = require('../config/database');

class ArgoCDService {
    constructor() {
        this.apiUrl = null;
        this.token = null;
    }

    // Configure the service with API URL and token
    configure(apiUrl, token) {
        this.apiUrl = apiUrl.replace(/\/$/, ''); // Remove trailing slash
        this.token = token;
    }

    // Make API request to ArgoCD
    async request(endpoint, method = 'GET', body = null) {
        return new Promise((resolve, reject) => {
            const url = new URL(endpoint, this.apiUrl);
            const isHttps = url.protocol === 'https:';
            const lib = isHttps ? https : http;

            const options = {
                hostname: url.hostname,
                port: url.port || (isHttps ? 443 : 80),
                path: url.pathname + url.search,
                method: method,
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                },
                rejectUnauthorized: false // Allow self-signed certs
            };

            const req = lib.request(options, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    try {
                        const parsed = JSON.parse(data);
                        if (res.statusCode >= 200 && res.statusCode < 300) {
                            resolve(parsed);
                        } else {
                            reject(new Error(parsed.message || `API Error: ${res.statusCode}`));
                        }
                    } catch (e) {
                        if (res.statusCode >= 200 && res.statusCode < 300) {
                            resolve(data);
                        } else {
                            reject(new Error(`API Error: ${res.statusCode}`));
                        }
                    }
                });
            });

            req.on('error', (error) => {
                reject(error);
            });

            req.setTimeout(30000, () => {
                req.destroy();
                reject(new Error('Request timeout'));
            });

            if (body) {
                req.write(JSON.stringify(body));
            }
            req.end();
        });
    }

    // Test connection to ArgoCD API
    async testConnection(apiUrl, token) {
        this.configure(apiUrl, token);
        try {
            // Try to get ArgoCD version/settings
            const result = await this.request('/api/v1/settings');
            return {
                success: true,
                message: 'Successfully connected to ArgoCD',
                version: result.kustomizeVersions ? 'Connected' : 'Unknown'
            };
        } catch (error) {
            // Try session endpoint as fallback
            try {
                await this.request('/api/v1/session/userinfo');
                return {
                    success: true,
                    message: 'Successfully connected to ArgoCD'
                };
            } catch (e) {
                return {
                    success: false,
                    message: error.message || 'Failed to connect to ArgoCD'
                };
            }
        }
    }

    // Get all applications
    async getApplications() {
        try {
            const result = await this.request('/api/v1/applications');
            return result.items || [];
        } catch (error) {
            console.error('Error fetching ArgoCD applications:', error);
            throw error;
        }
    }

    // Get single application details
    async getApplication(name) {
        try {
            const result = await this.request(`/api/v1/applications/${name}`);
            return result;
        } catch (error) {
            console.error('Error fetching ArgoCD application:', error);
            throw error;
        }
    }

    // Get application resource tree
    async getResourceTree(name) {
        try {
            const result = await this.request(`/api/v1/applications/${name}/resource-tree`);
            return result;
        } catch (error) {
            console.error('Error fetching resource tree:', error);
            throw error;
        }
    }

    // Sync application (trigger deployment)
    async syncApplication(name, revision = null, prune = false) {
        try {
            const body = {
                prune: prune
            };
            if (revision) {
                body.revision = revision;
            }
            const result = await this.request(`/api/v1/applications/${name}/sync`, 'POST', body);
            return result;
        } catch (error) {
            console.error('Error syncing application:', error);
            throw error;
        }
    }

    // Refresh application (fetch latest from git)
    async refreshApplication(name, hard = false) {
        try {
            const query = hard ? '?refresh=hard' : '?refresh=normal';
            const result = await this.request(`/api/v1/applications/${name}${query}`, 'GET');
            return result;
        } catch (error) {
            console.error('Error refreshing application:', error);
            throw error;
        }
    }

    // Get application logs
    async getApplicationLogs(name, podName, container) {
        try {
            let endpoint = `/api/v1/applications/${name}/logs?follow=false`;
            if (podName) endpoint += `&podName=${podName}`;
            if (container) endpoint += `&container=${container}`;
            const result = await this.request(endpoint);
            return result;
        } catch (error) {
            console.error('Error fetching logs:', error);
            throw error;
        }
    }

    // Get repositories
    async getRepositories() {
        try {
            const result = await this.request('/api/v1/repositories');
            return result.items || [];
        } catch (error) {
            console.error('Error fetching repositories:', error);
            throw error;
        }
    }

    // Get clusters registered in ArgoCD
    async getClusters() {
        try {
            const result = await this.request('/api/v1/clusters');
            return result.items || [];
        } catch (error) {
            console.error('Error fetching clusters:', error);
            throw error;
        }
    }

    // Get projects
    async getProjects() {
        try {
            const result = await this.request('/api/v1/projects');
            return result.items || [];
        } catch (error) {
            console.error('Error fetching projects:', error);
            throw error;
        }
    }

    // Rollback application
    async rollbackApplication(name, id) {
        try {
            const result = await this.request(`/api/v1/applications/${name}/rollback`, 'POST', { id });
            return result;
        } catch (error) {
            console.error('Error rolling back application:', error);
            throw error;
        }
    }

    // Delete application
    async deleteApplication(name, cascade = true) {
        try {
            const query = cascade ? '?cascade=true' : '?cascade=false';
            const result = await this.request(`/api/v1/applications/${name}${query}`, 'DELETE');
            return result;
        } catch (error) {
            console.error('Error deleting application:', error);
            throw error;
        }
    }

    // Get application history
    async getApplicationHistory(name) {
        try {
            const app = await this.getApplication(name);
            return app.status?.history || [];
        } catch (error) {
            console.error('Error fetching history:', error);
            throw error;
        }
    }

    // Save ArgoCD integration settings
    async saveIntegration(apiUrl, token, name = 'ArgoCD') {
        try {
            const [existing] = await db.query(
                'SELECT id FROM kube_integrations WHERE type = ?',
                ['argocd']
            );

            if (existing.length > 0) {
                await db.query(`
                    UPDATE kube_integrations SET
                        name = ?,
                        api_url = ?,
                        api_token = ?,
                        is_active = TRUE,
                        status = 'connected',
                        last_check = NOW(),
                        updated_at = NOW()
                    WHERE type = 'argocd'
                `, [name, apiUrl, token]);
                return existing[0].id;
            } else {
                const [result] = await db.query(`
                    INSERT INTO kube_integrations (type, name, api_url, api_token, is_active, status, last_check)
                    VALUES ('argocd', ?, ?, ?, TRUE, 'connected', NOW())
                `, [name, apiUrl, token]);
                return result.insertId;
            }
        } catch (error) {
            console.error('Error saving ArgoCD integration:', error);
            throw error;
        }
    }

    // Load ArgoCD integration settings from database
    async loadIntegration() {
        try {
            const [rows] = await db.query(
                'SELECT * FROM kube_integrations WHERE type = ? AND is_active = TRUE',
                ['argocd']
            );
            if (rows.length > 0) {
                const integration = rows[0];
                this.configure(integration.api_url, integration.api_token);
                return integration;
            }
            return null;
        } catch (error) {
            console.error('Error loading ArgoCD integration:', error);
            return null;
        }
    }

    // Get application status summary
    getAppStatusSummary(app) {
        const health = app.status?.health?.status || 'Unknown';
        const sync = app.status?.sync?.status || 'Unknown';
        const operation = app.status?.operationState?.phase || null;

        return {
            health,
            sync,
            operation,
            healthColor: this.getHealthColor(health),
            syncColor: this.getSyncColor(sync)
        };
    }

    getHealthColor(status) {
        const colors = {
            'Healthy': '#28a745',
            'Progressing': '#ffc107',
            'Degraded': '#dc3545',
            'Suspended': '#6c757d',
            'Missing': '#dc3545',
            'Unknown': '#6c757d'
        };
        return colors[status] || '#6c757d';
    }

    getSyncColor(status) {
        const colors = {
            'Synced': '#28a745',
            'OutOfSync': '#ffc107',
            'Unknown': '#6c757d'
        };
        return colors[status] || '#6c757d';
    }
}

module.exports = new ArgoCDService();
