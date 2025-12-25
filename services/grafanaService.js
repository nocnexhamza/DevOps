const axios = require('axios');
const db = require('../config/database');

class GrafanaService {
    constructor() {
        this.baseUrl = process.env.GRAFANA_URL || 'http://localhost:3001';
        this.apiUrl = `${this.baseUrl}/api`;
        this.adminUser = null;
        this.adminPassword = null;
    }

    // Get configuration from database
    async getConfig() {
        const [rows] = await db.query(
            'SELECT * FROM monitoring_config WHERE service_name = ? AND is_active = TRUE',
            ['grafana']
        );
        return rows[0] || null;
    }

    // Get authenticated headers (Basic Auth or API Key)
    async getHeaders() {
        const config = await this.getConfig();
        if (!config) {
            throw new Error('Grafana configuration not found');
        }

        this.baseUrl = config.api_url;
        this.apiUrl = `${this.baseUrl}/api`;

        // Use API token if available
        if (config.api_token_encrypted) {
            return {
                'Authorization': `Bearer ${config.api_token_encrypted}`,
                'Content-Type': 'application/json'
            };
        }

        // Otherwise use Basic Auth
        const auth = Buffer.from(
            `${config.api_username}:${config.api_password_encrypted}`
        ).toString('base64');

        return {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json'
        };
    }

    // Health check
    async healthCheck() {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/health`, {
                headers,
                timeout: 5000
            });

            await db.query(
                'UPDATE monitoring_config SET health_status = ?, last_health_check = NOW() WHERE service_name = ?',
                ['healthy', 'grafana']
            );

            return { healthy: true, version: response.data.version };
        } catch (error) {
            await db.query(
                'UPDATE monitoring_config SET health_status = ?, last_health_check = NOW() WHERE service_name = ?',
                ['unhealthy', 'grafana']
            );
            return { healthy: false, error: error.message };
        }
    }

    // Get all organizations
    async getOrganizations() {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/orgs`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get organizations:', error.message);
            throw error;
        }
    }

    // Get organization by ID
    async getOrganization(orgId) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/orgs/${orgId}`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get organization:', error.message);
            throw error;
        }
    }

    // Create organization
    async createOrganization(name) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.post(
                `${this.apiUrl}/orgs`,
                { name },
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to create organization:', error.message);
            throw error;
        }
    }

    // Get all users
    async getUsers() {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/users`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get users:', error.message);
            throw error;
        }
    }

    // Get user by ID
    async getUser(userId) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/users/${userId}`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get user:', error.message);
            throw error;
        }
    }

    // Create user (Admin API)
    async createUser(login, email, name, password) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.post(
                `${this.apiUrl}/admin/users`,
                {
                    login,
                    email,
                    name,
                    password
                },
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to create user:', error.message);
            throw error;
        }
    }

    // Add user to organization
    async addUserToOrg(orgId, loginOrEmail, role = 'Viewer') {
        try {
            const headers = await this.getHeaders();
            const response = await axios.post(
                `${this.apiUrl}/orgs/${orgId}/users`,
                {
                    loginOrEmail,
                    role // Admin, Editor, Viewer
                },
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to add user to org:', error.message);
            throw error;
        }
    }

    // Get dashboards
    async getDashboards() {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/search?type=dash-db`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get dashboards:', error.message);
            throw error;
        }
    }

    // Get dashboard by UID
    async getDashboard(uid) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/dashboards/uid/${uid}`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get dashboard:', error.message);
            throw error;
        }
    }

    // Create or update dashboard
    async saveDashboard(dashboard, folderId = 0, overwrite = true) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.post(
                `${this.apiUrl}/dashboards/db`,
                {
                    dashboard,
                    folderId,
                    overwrite
                },
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to save dashboard:', error.message);
            throw error;
        }
    }

    // Get folders
    async getFolders() {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/folders`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get folders:', error.message);
            throw error;
        }
    }

    // Create folder
    async createFolder(title, uid = null) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.post(
                `${this.apiUrl}/folders`,
                { title, uid },
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to create folder:', error.message);
            throw error;
        }
    }

    // Set folder permissions
    async setFolderPermissions(uid, permissions) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.post(
                `${this.apiUrl}/folders/${uid}/permissions`,
                { items: permissions },
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to set folder permissions:', error.message);
            throw error;
        }
    }

    // Get data sources
    async getDataSources() {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/datasources`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get data sources:', error.message);
            throw error;
        }
    }

    // Get alerts
    async getAlerts() {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/alerts`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get alerts:', error.message);
            throw error;
        }
    }

    // Query Prometheus through Grafana
    async queryPrometheus(query, start, end, step = '15s') {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(
                `${this.apiUrl}/datasources/proxy/1/api/v1/query_range`,
                {
                    headers,
                    params: {
                        query,
                        start,
                        end,
                        step
                    }
                }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to query Prometheus:', error.message);
            throw error;
        }
    }

    // Create API key for user
    async createApiKey(name, role = 'Viewer', secondsToLive = 0) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.post(
                `${this.apiUrl}/auth/keys`,
                {
                    name,
                    role,
                    secondsToLive
                },
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to create API key:', error.message);
            throw error;
        }
    }

    // Generate SSO URL for embedding
    generateEmbedUrl(dashboardUid, panelId = null, fromTime = 'now-1h', toTime = 'now') {
        let url = `${this.baseUrl}/d/${dashboardUid}?from=${fromTime}&to=${toTime}&theme=dark`;
        if (panelId) {
            url = `${this.baseUrl}/d-solo/${dashboardUid}?panelId=${panelId}&from=${fromTime}&to=${toTime}&theme=dark`;
        }
        return url;
    }

    // Get annotation
    async getAnnotations(dashboardId = null, from = null, to = null) {
        try {
            const headers = await this.getHeaders();
            const params = {};
            if (dashboardId) params.dashboardId = dashboardId;
            if (from) params.from = from;
            if (to) params.to = to;

            const response = await axios.get(`${this.apiUrl}/annotations`, {
                headers,
                params
            });
            return response.data;
        } catch (error) {
            console.error('Failed to get annotations:', error.message);
            throw error;
        }
    }

    // Create annotation (for marking deployments, incidents, etc.)
    async createAnnotation(text, tags = [], dashboardId = null, panelId = null) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.post(
                `${this.apiUrl}/annotations`,
                {
                    text,
                    tags,
                    dashboardId,
                    panelId,
                    time: Date.now()
                },
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to create annotation:', error.message);
            throw error;
        }
    }

    // Get current org info
    async getCurrentOrg() {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/org`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get current org:', error.message);
            throw error;
        }
    }

    // Switch user context to organization
    async switchUserOrg(userId, orgId) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.post(
                `${this.apiUrl}/users/${userId}/using/${orgId}`,
                {},
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to switch user org:', error.message);
            throw error;
        }
    }
}

module.exports = new GrafanaService();
