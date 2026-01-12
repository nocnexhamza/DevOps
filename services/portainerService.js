const axios = require('axios');
const db = require('../config/database');

class PortainerService {
    constructor() {
        this.baseUrl = process.env.PORTAINER_URL || 'http://localhost:9000';
        this.apiUrl = `${this.baseUrl}/api`;
        this.token = null;
        this.tokenExpiry = null;
        this.defaultEndpointId = null;
    }

    // Get default endpoint ID (first available endpoint)
    async getDefaultEndpointId() {
        if (this.defaultEndpointId) {
            return this.defaultEndpointId;
        }
        try {
            const endpoints = await this.getEndpoints();
            if (endpoints && endpoints.length > 0) {
                this.defaultEndpointId = endpoints[0].Id;
                console.log(`[Portainer] Using endpoint ID: ${this.defaultEndpointId}`);
                return this.defaultEndpointId;
            }
            throw new Error('No endpoints found in Portainer');
        } catch (error) {
            console.error('[Portainer] Failed to get default endpoint:', error.message);
            throw error;
        }
    }

    // Get configuration from database
    async getConfig() {
        const [rows] = await db.query(
            'SELECT * FROM monitoring_config WHERE service_name = ? AND is_active = TRUE',
            ['portainer']
        );
        return rows[0] || null;
    }

    // Check if JWT token is expired
    isTokenExpired(token) {
        if (!token) return true;
        try {
            // JWT format: header.payload.signature
            const parts = token.split('.');
            if (parts.length !== 3) return true;

            // Decode payload (base64)
            const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());

            // Check expiration (exp is in seconds, Date.now() is in milliseconds)
            if (payload.exp) {
                const expiryTime = payload.exp * 1000;
                // Add 5 minute buffer before actual expiry
                return Date.now() > (expiryTime - 5 * 60 * 1000);
            }
            return true;
        } catch (error) {
            console.error('Error parsing JWT token:', error.message);
            return true;
        }
    }

    // Authenticate with Portainer using username/password
    async authenticateWithCredentials(config) {
        console.log('[Portainer] Authenticating with username/password...');
        const response = await axios.post(`${this.apiUrl}/auth`, {
            Username: config.api_username,
            Password: config.api_password_encrypted
        });

        this.token = response.data.jwt;

        // Parse expiry from token
        try {
            const parts = this.token.split('.');
            const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
            this.tokenExpiry = payload.exp ? payload.exp * 1000 : Date.now() + (8 * 60 * 60 * 1000);
        } catch {
            this.tokenExpiry = Date.now() + (8 * 60 * 60 * 1000); // 8 hours default
        }

        // Save new token to database
        await db.query(
            'UPDATE monitoring_config SET api_token_encrypted = ?, updated_at = NOW() WHERE service_name = ?',
            [this.token, 'portainer']
        );

        console.log('[Portainer] Authentication successful, token saved to database');
        return this.token;
    }

    // Authenticate with Portainer
    async authenticate(forceRefresh = false) {
        try {
            const config = await this.getConfig();
            if (!config) {
                throw new Error('Portainer configuration not found');
            }

            this.baseUrl = config.api_url;
            this.apiUrl = `${this.baseUrl}/api`;

            // Check if we have a valid stored token
            if (!forceRefresh && config.api_token_encrypted && !this.isTokenExpired(config.api_token_encrypted)) {
                console.log('[Portainer] Using existing valid token from database');
                this.token = config.api_token_encrypted;
                // Parse expiry from token
                try {
                    const parts = this.token.split('.');
                    const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
                    this.tokenExpiry = payload.exp ? payload.exp * 1000 : null;
                } catch {
                    this.tokenExpiry = null;
                }
                return this.token;
            }

            // Token is expired or force refresh - authenticate with credentials
            if (config.api_username && config.api_password_encrypted) {
                return await this.authenticateWithCredentials(config);
            }

            throw new Error('No valid authentication method available. Token expired and no credentials configured.');
        } catch (error) {
            console.error('Portainer authentication failed:', error.message);
            throw new Error('Failed to authenticate with Portainer: ' + error.message);
        }
    }

    // Get authenticated headers with auto-refresh on 401
    async getHeaders(retried = false) {
        if (!this.token || (this.tokenExpiry && Date.now() > this.tokenExpiry)) {
            await this.authenticate();
        }
        return {
            'Authorization': `Bearer ${this.token}`,
            'Content-Type': 'application/json'
        };
    }

    // Make authenticated request with auto-retry on 401
    async makeRequest(method, url, data = null, options = {}) {
        try {
            const headers = await this.getHeaders();
            const config = { headers, ...options };

            if (method === 'get') {
                return await axios.get(url, config);
            } else if (method === 'post') {
                return await axios.post(url, data, config);
            } else if (method === 'put') {
                return await axios.put(url, data, config);
            } else if (method === 'delete') {
                return await axios.delete(url, config);
            }
        } catch (error) {
            // If 401, try to refresh token and retry once
            if (error.response && error.response.status === 401) {
                console.log('[Portainer] Got 401, refreshing token...');
                await this.authenticate(true); // Force refresh
                const headers = await this.getHeaders();
                const config = { headers, ...options };

                if (method === 'get') {
                    return await axios.get(url, config);
                } else if (method === 'post') {
                    return await axios.post(url, data, config);
                } else if (method === 'put') {
                    return await axios.put(url, data, config);
                } else if (method === 'delete') {
                    return await axios.delete(url, config);
                }
            }
            throw error;
        }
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
            const response = await this.makeRequest('get', `${this.apiUrl}/endpoints`);
            return response.data;
        } catch (error) {
            console.error('Failed to get endpoints:', error.message);
            throw error;
        }
    }

    // Get specific endpoint
    async getEndpoint(endpointId) {
        try {
            const response = await this.makeRequest('get', `${this.apiUrl}/endpoints/${endpointId}`);
            return response.data;
        } catch (error) {
            console.error('Failed to get endpoint:', error.message);
            throw error;
        }
    }

    // Get containers for an endpoint
    async getContainers(endpointId, all = true) {
        try {
            const response = await this.makeRequest(
                'get',
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/json?all=${all}`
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
            const response = await this.makeRequest(
                'get',
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}/json`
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
            const response = await this.makeRequest(
                'get',
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}/stats?stream=false`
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
            const response = await this.makeRequest(
                'get',
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}/logs?stdout=true&stderr=true&tail=${tail}`,
                null,
                { responseType: 'text' }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to get container logs:', error.message);
            throw error;
        }
    }

    // Get container details (inspect)
    async getContainerDetails(endpointId, containerId) {
        try {
            const response = await this.makeRequest(
                'get',
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}/json`
            );
            return response.data;
        } catch (error) {
            console.error('Failed to get container details:', error.message);
            throw error;
        }
    }

    // Container action (start/stop/restart/pause/unpause)
    async containerAction(endpointId, containerId, action) {
        try {
            await this.makeRequest(
                'post',
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}/${action}`,
                {}
            );
            return { success: true, message: `Container ${action} successful` };
        } catch (error) {
            console.error(`Failed to ${action} container:`, error.message);
            throw error;
        }
    }

    // Delete container
    async deleteContainer(endpointId, containerId, force = true) {
        try {
            await this.makeRequest(
                'delete',
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}?force=${force}`
            );
            return { success: true, message: 'Container deleted' };
        } catch (error) {
            console.error('Failed to delete container:', error.message);
            throw error;
        }
    }

    // Start container
    async startContainer(endpointId, containerId) {
        try {
            await this.makeRequest(
                'post',
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}/start`,
                {}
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
            await this.makeRequest(
                'post',
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}/stop`,
                {}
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
            await this.makeRequest(
                'post',
                `${this.apiUrl}/endpoints/${endpointId}/docker/containers/${containerId}/restart`,
                {}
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
            const response = await this.makeRequest('get', `${this.apiUrl}/stacks`);
            return response.data;
        } catch (error) {
            console.error('Failed to get stacks:', error.message);
            throw error;
        }
    }

    // Get stack details
    async getStack(stackId) {
        try {
            const response = await this.makeRequest('get', `${this.apiUrl}/stacks/${stackId}`);
            return response.data;
        } catch (error) {
            console.error('Failed to get stack:', error.message);
            throw error;
        }
    }

    // Deploy stack from compose
    async deployStack(endpointId, name, composeContent, env = []) {
        try {
            const response = await this.makeRequest(
                'post',
                `${this.apiUrl}/stacks/create/standalone/string?endpointId=${endpointId}`,
                {
                    Name: name,
                    StackFileContent: composeContent,
                    Env: env
                }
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
            const response = await this.makeRequest(
                'put',
                `${this.apiUrl}/stacks/${stackId}?endpointId=${endpointId}`,
                {
                    StackFileContent: composeContent,
                    Env: env,
                    Prune: prune
                }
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
            await this.makeRequest(
                'delete',
                `${this.apiUrl}/stacks/${stackId}?endpointId=${endpointId}`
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
            await this.makeRequest(
                'post',
                `${this.apiUrl}/stacks/${stackId}/start?endpointId=${endpointId}`,
                {}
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
            await this.makeRequest(
                'post',
                `${this.apiUrl}/stacks/${stackId}/stop?endpointId=${endpointId}`,
                {}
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
            const response = await this.makeRequest('get', `${this.apiUrl}/users`);
            return response.data;
        } catch (error) {
            console.error('Failed to get users:', error.message);
            throw error;
        }
    }

    // Create user
    async createUser(username, password, role = 2) {
        try {
            const response = await this.makeRequest(
                'post',
                `${this.apiUrl}/users`,
                {
                    Username: username,
                    Password: password,
                    Role: role // 1 = admin, 2 = standard user
                }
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
            const response = await this.makeRequest('get', `${this.apiUrl}/teams`);
            return response.data;
        } catch (error) {
            console.error('Failed to get teams:', error.message);
            throw error;
        }
    }

    // Create team
    async createTeam(name) {
        try {
            const response = await this.makeRequest(
                'post',
                `${this.apiUrl}/teams`,
                { Name: name }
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
            const response = await this.makeRequest(
                'get',
                `${this.apiUrl}/endpoints/${endpointId}/docker/images/json`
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
            const response = await this.makeRequest(
                'get',
                `${this.apiUrl}/endpoints/${endpointId}/docker/volumes`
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
            const response = await this.makeRequest(
                'get',
                `${this.apiUrl}/endpoints/${endpointId}/docker/networks`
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
            const response = await this.makeRequest(
                'post',
                `${this.apiUrl}/users/${userId}/tokens`,
                { Description: 'Code0 SSO Token' }
            );
            return response.data;
        } catch (error) {
            console.error('Failed to generate access token:', error.message);
            throw error;
        }
    }
}

module.exports = new PortainerService();
