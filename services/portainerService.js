const axios = require('axios');
const db = require('../config/database');

class PortainerService {
    constructor() {
        this.baseUrl = process.env.PORTAINER_URL || 'http://localhost:9000';
        this.apiUrl = `${this.baseUrl}/api`;
        this.token = null;
        this.tokenExpiry = null;
    }

    // Get configuration from database
    async getConfig() {
        const [rows] = await db.query(
            'SELECT * FROM monitoring_config WHERE service_name = ? AND is_active = TRUE',
            ['portainer']
        );
        return rows[0] || null;
    }

    // Authenticate with Portainer
    async authenticate() {
        try {
            const config = await this.getConfig();
            if (!config) {
                throw new Error('Portainer configuration not found');
            }

            this.baseUrl = config.api_url;
            this.apiUrl = `${this.baseUrl}/api`;

            // Use token if available
            if (config.api_token_encrypted) {
                this.token = config.api_token_encrypted;
                return this.token;
            }

            // Otherwise authenticate with username/password
            const response = await axios.post(`${this.apiUrl}/auth`, {
                Username: config.api_username,
                Password: config.api_password_encrypted
            });

            this.token = response.data.jwt;
            this.tokenExpiry = Date.now() + (8 * 60 * 60 * 1000); // 8 hours

            return this.token;
        } catch (error) {
            console.error('Portainer authentication failed:', error.message);
            throw new Error('Failed to authenticate with Portainer');
        }
    }

    // Get authenticated headers
    async getHeaders() {
        if (!this.token || (this.tokenExpiry && Date.now() > this.tokenExpiry)) {
            await this.authenticate();
        }
        return {
            'Authorization': `Bearer ${this.token}`,
            'Content-Type': 'application/json'
        };
    }

    // Health check
    async healthCheck() {
        try {
            const response = await axios.get(`${this.apiUrl}/status`, {
                timeout: 5000
            });

            await db.query(
                'UPDATE monitoring_config SET health_status = ?, last_health_check = NOW() WHERE service_name = ?',
                ['healthy', 'portainer']
            );

            return { healthy: true, version: response.data.Version };
        } catch (error) {
            await db.query(
                'UPDATE monitoring_config SET health_status = ?, last_health_check = NOW() WHERE service_name = ?',
                ['unhealthy', 'portainer']
            );
            return { healthy: false, error: error.message };
        }
    }

    // Get all endpoints
    async getEndpoints() {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/endpoints`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get endpoints:', error.message);
            throw error;
        }
    }

    // Get specific endpoint
    async getEndpoint(endpointId) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/endpoints/${endpointId}`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get endpoint:', error.message);
            throw error;
        }
    }

    // Get containers for an endpoint
    async getContainers(endpointId, all = true) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/json?all=${all}`,
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to get containers:', error.message);
            throw error;
        }
    }

    // Get container details
    async getContainer(endpointId, containerId) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}/json`,
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to get container:', error.message);
            throw error;
        }
    }

    // Get container stats
    async getContainerStats(endpointId, containerId) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}/stats?stream=false`,
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to get container stats:', error.message);
            throw error;
        }
    }

    // Get container logs
    async getContainerLogs(endpointId, containerId, tail = 100) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}/logs?stdout=true&stderr=true&tail=${tail}`,
                { headers, responseType: 'text' }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to get container logs:', error.message);
            throw error;
        }
    }

    // Start container
    async startContainer(endpointId, containerId) {
        try {
            const headers = await this.getHeaders();
            await axios.post(
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}/start`,
                {},
                { headers }
            );
            return { success: true, message: 'Container started' };
        } catch (error) {
            console.error('Failed to start container:', error.message);
            throw error;
        }
    }

    // Stop container
    async stopContainer(endpointId, containerId) {
        try {
            const headers = await this.getHeaders();
            await axios.post(
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}/stop`,
                {},
                { headers }
            );
            return { success: true, message: 'Container stopped' };
        } catch (error) {
            console.error('Failed to stop container:', error.message);
            throw error;
        }
    }

    // Restart container
    async restartContainer(endpointId, containerId) {
        try {
            const headers = await this.getHeaders();
            await axios.post(
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}/restart`,
                {},
                { headers }
            );
            return { success: true, message: 'Container restarted' };
        } catch (error) {
            console.error('Failed to restart container:', error.message);
            throw error;
        }
    }

    // Get all stacks
    async getStacks() {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/stacks`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get stacks:', error.message);
            throw error;
        }
    }

    // Get stack details
    async getStack(stackId) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/stacks/${stackId}`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get stack:', error.message);
            throw error;
        }
    }

    // Deploy stack from compose
    async deployStack(endpointId, name, composeContent, env = []) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.post(
                `${this.apiUrl}/stacks/create/standalone/string?endpointId=${endpointId}`,
                {
                    Name: name,
                    StackFileContent: composeContent,
                    Env: env
                },
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to deploy stack:', error.message);
            throw error;
        }
    }

    // Update stack
    async updateStack(stackId, endpointId, composeContent, env = [], prune = false) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.put(
                `${this.apiUrl}/stacks/${stackId}?endpointId=${endpointId}`,
                {
                    StackFileContent: composeContent,
                    Env: env,
                    Prune: prune
                },
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to update stack:', error.message);
            throw error;
        }
    }

    // Delete stack
    async deleteStack(stackId, endpointId) {
        try {
            const headers = await this.getHeaders();
            await axios.delete(
                `${this.apiUrl}/stacks/${stackId}?endpointId=${endpointId}`,
                { headers }
            );
            return { success: true, message: 'Stack deleted' };
        } catch (error) {
            console.error('Failed to delete stack:', error.message);
            throw error;
        }
    }

    // Start stack
    async startStack(stackId, endpointId) {
        try {
            const headers = await this.getHeaders();
            await axios.post(
                `${this.apiUrl}/stacks/${stackId}/start?endpointId=${endpointId}`,
                {},
                { headers }
            );
            return { success: true, message: 'Stack started' };
        } catch (error) {
            console.error('Failed to start stack:', error.message);
            throw error;
        }
    }

    // Stop stack
    async stopStack(stackId, endpointId) {
        try {
            const headers = await this.getHeaders();
            await axios.post(
                `${this.apiUrl}/stacks/${stackId}/stop?endpointId=${endpointId}`,
                {},
                { headers }
            );
            return { success: true, message: 'Stack stopped' };
        } catch (error) {
            console.error('Failed to stop stack:', error.message);
            throw error;
        }
    }

    // Get users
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

    // Create user
    async createUser(username, password, role = 2) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.post(
                `${this.apiUrl}/users`,
                {
                    Username: username,
                    Password: password,
                    Role: role // 1 = admin, 2 = standard user
                },
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to create user:', error.message);
            throw error;
        }
    }

    // Get teams
    async getTeams() {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.apiUrl}/teams`, { headers });
            return response.data;
        } catch (error) {
            console.error('Failed to get teams:', error.message);
            throw error;
        }
    }

    // Create team
    async createTeam(name) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.post(
                `${this.apiUrl}/teams`,
                { Name: name },
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to create team:', error.message);
            throw error;
        }
    }

    // Get images for endpoint
    async getImages(endpointId) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(
                `${this.apiUrl}/endpoints/${endpointId}/docker/images/json`,
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to get images:', error.message);
            throw error;
        }
    }

    // Get volumes for endpoint
    async getVolumes(endpointId) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(
                `${this.apiUrl}/endpoints/${endpointId}/docker/volumes`,
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to get volumes:', error.message);
            throw error;
        }
    }

    // Get networks for endpoint
    async getNetworks(endpointId) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(
                `${this.apiUrl}/endpoints/${endpointId}/docker/networks`,
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to get networks:', error.message);
            throw error;
        }
    }

    // Generate access token for SSO
    async generateAccessToken(userId) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.post(
                `${this.apiUrl}/users/${userId}/tokens`,
                { Description: 'Code0 SSO Token' },
                { headers }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to generate access token:', error.message);
            throw error;
        }
    }
}

module.exports = new PortainerService();
