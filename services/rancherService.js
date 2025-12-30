const https = require('https');
const http = require('http');
const db = require('../config/database');

class RancherService {
    constructor() {
        this.apiUrl = null;
        this.token = null;
    }

    // Configure the service with API URL and token
    configure(apiUrl, token) {
        this.apiUrl = apiUrl.replace(/\/$/, ''); // Remove trailing slash
        this.token = token;
    }

    // Make API request to Rancher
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
                rejectUnauthorized: false // Allow self-signed certs (common in Rancher)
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

    // Test connection to Rancher API
    async testConnection(apiUrl, token) {
        this.configure(apiUrl, token);
        try {
            // Try to get API version or user info
            const result = await this.request('/v3');
            return {
                success: true,
                message: 'Successfully connected to Rancher API',
                version: result.version || 'Unknown'
            };
        } catch (error) {
            return {
                success: false,
                message: error.message || 'Failed to connect to Rancher API'
            };
        }
    }

    // Get all clusters from Rancher
    async getClusters() {
        try {
            const result = await this.request('/v3/clusters');
            return result.data || [];
        } catch (error) {
            console.error('Error fetching Rancher clusters:', error);
            throw error;
        }
    }

    // Get single cluster details
    async getCluster(clusterId) {
        try {
            const result = await this.request(`/v3/clusters/${clusterId}`);
            return result;
        } catch (error) {
            console.error('Error fetching Rancher cluster:', error);
            throw error;
        }
    }

    // Get cluster kubeconfig
    async getClusterKubeconfig(clusterId) {
        try {
            const result = await this.request(`/v3/clusters/${clusterId}?action=generateKubeconfig`, 'POST');
            return result.config || null;
        } catch (error) {
            console.error('Error fetching kubeconfig:', error);
            throw error;
        }
    }

    // Get projects for a cluster
    async getProjects(clusterId) {
        try {
            const result = await this.request(`/v3/clusters/${clusterId}/projects`);
            return result.data || [];
        } catch (error) {
            console.error('Error fetching projects:', error);
            throw error;
        }
    }

    // Get namespaces for a cluster
    async getNamespaces(clusterId) {
        try {
            const result = await this.request(`/v3/clusters/${clusterId}/namespaces`);
            return result.data || [];
        } catch (error) {
            console.error('Error fetching namespaces:', error);
            throw error;
        }
    }

    // Get workloads (deployments) for a cluster
    async getWorkloads(clusterId, projectId = null) {
        try {
            let endpoint = `/v3/projects/${projectId}/workloads`;
            if (!projectId) {
                // Get from cluster level
                endpoint = `/v3/clusters/${clusterId}/workloads`;
            }
            const result = await this.request(endpoint);
            return result.data || [];
        } catch (error) {
            console.error('Error fetching workloads:', error);
            throw error;
        }
    }

    // Get pods for a cluster
    async getPods(clusterId) {
        try {
            const result = await this.request(`/v3/clusters/${clusterId}/pods`);
            return result.data || [];
        } catch (error) {
            console.error('Error fetching pods:', error);
            throw error;
        }
    }

    // Get nodes for a cluster
    async getNodes(clusterId) {
        try {
            const result = await this.request(`/v3/clusters/${clusterId}/nodes`);
            return result.data || [];
        } catch (error) {
            console.error('Error fetching nodes:', error);
            throw error;
        }
    }

    // Import cluster to local database
    async importCluster(clusterId) {
        try {
            // Get cluster details from Rancher
            const cluster = await this.getCluster(clusterId);

            // Try to get kubeconfig
            let kubeconfig = null;
            try {
                kubeconfig = await this.getClusterKubeconfig(clusterId);
            } catch (e) {
                console.log('Could not get kubeconfig:', e.message);
            }

            // Check if cluster already exists
            const [existing] = await db.query(
                'SELECT id FROM kube_clusters WHERE rancher_cluster_id = ?',
                [clusterId]
            );

            if (existing.length > 0) {
                // Update existing cluster
                await db.query(`
                    UPDATE kube_clusters SET
                        name = ?,
                        description = ?,
                        api_server = ?,
                        kubeconfig = ?,
                        status = ?,
                        provider = ?,
                        kubernetes_version = ?,
                        node_count = ?,
                        updated_at = NOW()
                    WHERE rancher_cluster_id = ?
                `, [
                    cluster.name,
                    cluster.description || '',
                    cluster.apiEndpoint || '',
                    kubeconfig,
                    cluster.state || 'unknown',
                    cluster.driver || 'imported',
                    cluster.version?.gitVersion || '',
                    cluster.nodeCount || 0,
                    clusterId
                ]);

                return {
                    success: true,
                    action: 'updated',
                    clusterId: existing[0].id,
                    message: `Cluster "${cluster.name}" updated successfully`
                };
            } else {
                // Insert new cluster
                const [result] = await db.query(`
                    INSERT INTO kube_clusters (
                        name, description, api_server, kubeconfig, status,
                        provider, kubernetes_version, node_count,
                        rancher_cluster_id, auth_type, is_active
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'rancher', TRUE)
                `, [
                    cluster.name,
                    cluster.description || '',
                    cluster.apiEndpoint || '',
                    kubeconfig,
                    cluster.state || 'unknown',
                    cluster.driver || 'imported',
                    cluster.version?.gitVersion || '',
                    cluster.nodeCount || 0,
                    clusterId
                ]);

                return {
                    success: true,
                    action: 'imported',
                    clusterId: result.insertId,
                    message: `Cluster "${cluster.name}" imported successfully`
                };
            }
        } catch (error) {
            console.error('Error importing cluster:', error);
            throw error;
        }
    }

    // Save Rancher integration settings
    async saveIntegration(apiUrl, token, name = 'Rancher') {
        try {
            // Check if integration already exists
            const [existing] = await db.query(
                'SELECT id FROM kube_integrations WHERE type = ?',
                ['rancher']
            );

            if (existing.length > 0) {
                await db.query(`
                    UPDATE kube_integrations SET
                        name = ?,
                        api_url = ?,
                        api_token = ?,
                        is_active = TRUE,
                        updated_at = NOW()
                    WHERE type = 'rancher'
                `, [name, apiUrl, token]);
                return existing[0].id;
            } else {
                const [result] = await db.query(`
                    INSERT INTO kube_integrations (type, name, api_url, api_token, is_active)
                    VALUES ('rancher', ?, ?, ?, TRUE)
                `, [name, apiUrl, token]);
                return result.insertId;
            }
        } catch (error) {
            console.error('Error saving Rancher integration:', error);
            throw error;
        }
    }

    // Load Rancher integration settings from database
    async loadIntegration() {
        try {
            const [rows] = await db.query(
                'SELECT * FROM kube_integrations WHERE type = ? AND is_active = TRUE',
                ['rancher']
            );
            if (rows.length > 0) {
                const integration = rows[0];
                this.configure(integration.api_url, integration.api_token);
                return integration;
            }
            return null;
        } catch (error) {
            console.error('Error loading Rancher integration:', error);
            return null;
        }
    }

    // Sync all clusters from Rancher
    async syncAllClusters() {
        try {
            const clusters = await this.getClusters();
            const results = [];

            for (const cluster of clusters) {
                try {
                    const result = await this.importCluster(cluster.id);
                    results.push(result);
                } catch (e) {
                    results.push({
                        success: false,
                        clusterId: cluster.id,
                        message: e.message
                    });
                }
            }

            return results;
        } catch (error) {
            console.error('Error syncing clusters:', error);
            throw error;
        }
    }
}

module.exports = new RancherService();
