const axios = require('axios');
const db = require('../config/database');

class PrometheusService {
    constructor() {
        this.baseUrl = process.env.PROMETHEUS_URL || 'http://localhost:9090';
        this.apiUrl = `${this.baseUrl}/api/v1`;
    }

    // Get configuration from database
    async getConfig() {
        const [rows] = await db.query(
            'SELECT * FROM monitoring_config WHERE service_name = ? AND is_active = TRUE',
            ['prometheus']
        );
        return rows[0] || null;
    }

    // Initialize with config
    async init() {
        const config = await this.getConfig();
        if (config) {
            this.baseUrl = config.api_url;
            this.apiUrl = `${this.baseUrl}/api/v1`;
        }
    }

    // Health check
    async healthCheck() {
        try {
            await this.init();
            const response = await axios.get(`${this.baseUrl}/-/healthy`, {
                timeout: 5000
            });

            await db.query(
                'UPDATE monitoring_config SET health_status = ?, last_health_check = NOW() WHERE service_name = ?',
                ['healthy', 'prometheus']
            );

            return { healthy: true, status: response.data };
        } catch (error) {
            await db.query(
                'UPDATE monitoring_config SET health_status = ?, last_health_check = NOW() WHERE service_name = ?',
                ['unhealthy', 'prometheus']
            );
            return { healthy: false, error: error.message };
        }
    }

    // Instant query
    async query(promql, time = null) {
        try {
            await this.init();
            const params = { query: promql };
            if (time) params.time = time;

            const response = await axios.get(`${this.apiUrl}/query`, { params });
            return response.data;
        } catch (error) {
            console.error('Prometheus query failed:', error.message);
            throw error;
        }
    }

    // Range query
    async queryRange(promql, start, end, step = '15s') {
        try {
            await this.init();
            const response = await axios.get(`${this.apiUrl}/query_range`, {
                params: {
                    query: promql,
                    start,
                    end,
                    step
                }
            });
            return response.data;
        } catch (error) {
            console.error('Prometheus range query failed:', error.message);
            throw error;
        }
    }

    // Get targets
    async getTargets() {
        try {
            await this.init();
            const response = await axios.get(`${this.apiUrl}/targets`);
            return response.data;
        } catch (error) {
            console.error('Failed to get targets:', error.message);
            throw error;
        }
    }

    // Get alerts
    async getAlerts() {
        try {
            await this.init();
            const response = await axios.get(`${this.apiUrl}/alerts`);
            return response.data;
        } catch (error) {
            console.error('Failed to get alerts:', error.message);
            throw error;
        }
    }

    // Get rules
    async getRules() {
        try {
            await this.init();
            const response = await axios.get(`${this.apiUrl}/rules`);
            return response.data;
        } catch (error) {
            console.error('Failed to get rules:', error.message);
            throw error;
        }
    }

    // Get label values
    async getLabelValues(labelName) {
        try {
            await this.init();
            const response = await axios.get(`${this.apiUrl}/label/${labelName}/values`);
            return response.data;
        } catch (error) {
            console.error('Failed to get label values:', error.message);
            throw error;
        }
    }

    // Get metadata
    async getMetadata(metric = null, limit = null) {
        try {
            await this.init();
            const params = {};
            if (metric) params.metric = metric;
            if (limit) params.limit = limit;

            const response = await axios.get(`${this.apiUrl}/metadata`, { params });
            return response.data;
        } catch (error) {
            console.error('Failed to get metadata:', error.message);
            throw error;
        }
    }

    // Common metric queries for containers
    async getContainerCpuUsage(containerName, duration = '5m') {
        const query = `rate(container_cpu_usage_seconds_total{name="${containerName}"}[${duration}]) * 100`;
        return this.query(query);
    }

    async getContainerMemoryUsage(containerName) {
        const query = `container_memory_usage_bytes{name="${containerName}"}`;
        return this.query(query);
    }

    async getContainerMemoryPercent(containerName) {
        const query = `(container_memory_usage_bytes{name="${containerName}"} / container_spec_memory_limit_bytes{name="${containerName}"}) * 100`;
        return this.query(query);
    }

    async getContainerNetworkRx(containerName, duration = '5m') {
        const query = `rate(container_network_receive_bytes_total{name="${containerName}"}[${duration}])`;
        return this.query(query);
    }

    async getContainerNetworkTx(containerName, duration = '5m') {
        const query = `rate(container_network_transmit_bytes_total{name="${containerName}"}[${duration}])`;
        return this.query(query);
    }

    // System metrics
    async getSystemCpuUsage() {
        const query = '100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)';
        return this.query(query);
    }

    async getSystemMemoryUsage() {
        const query = '(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100';
        return this.query(query);
    }

    async getSystemDiskUsage() {
        const query = '(1 - (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"})) * 100';
        return this.query(query);
    }

    async getSystemUptime() {
        const query = 'node_time_seconds - node_boot_time_seconds';
        return this.query(query);
    }

    // Get all running containers
    async getRunningContainers() {
        const query = 'container_last_seen{name!=""}';
        return this.query(query);
    }

    // Get container count
    async getContainerCount() {
        const query = 'count(container_last_seen{name!=""})';
        return this.query(query);
    }

    // Get total memory usage
    async getTotalMemoryUsage() {
        const query = 'sum(container_memory_usage_bytes{name!=""})';
        return this.query(query);
    }

    // Get total CPU usage
    async getTotalCpuUsage() {
        const query = 'sum(rate(container_cpu_usage_seconds_total{name!=""}[5m])) * 100';
        return this.query(query);
    }

    // Get metrics history for dashboard charts
    async getMetricsHistory(containerName, metricType, hours = 1) {
        const end = Math.floor(Date.now() / 1000);
        const start = end - (hours * 3600);
        const step = hours <= 1 ? '15s' : hours <= 6 ? '1m' : '5m';

        let query;
        switch (metricType) {
            case 'cpu':
                query = `rate(container_cpu_usage_seconds_total{name="${containerName}"}[5m]) * 100`;
                break;
            case 'memory':
                query = `container_memory_usage_bytes{name="${containerName}"}`;
                break;
            case 'network_rx':
                query = `rate(container_network_receive_bytes_total{name="${containerName}"}[5m])`;
                break;
            case 'network_tx':
                query = `rate(container_network_transmit_bytes_total{name="${containerName}"}[5m])`;
                break;
            default:
                throw new Error('Invalid metric type');
        }

        return this.queryRange(query, start, end, step);
    }

    // Get system metrics history
    async getSystemMetricsHistory(metricType, hours = 1) {
        const end = Math.floor(Date.now() / 1000);
        const start = end - (hours * 3600);
        const step = hours <= 1 ? '15s' : hours <= 6 ? '1m' : '5m';

        let query;
        switch (metricType) {
            case 'cpu':
                query = '100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)';
                break;
            case 'memory':
                query = '(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100';
                break;
            case 'disk':
                query = '(1 - (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"})) * 100';
                break;
            case 'network_rx':
                query = 'rate(node_network_receive_bytes_total{device!="lo"}[5m])';
                break;
            case 'network_tx':
                query = 'rate(node_network_transmit_bytes_total{device!="lo"}[5m])';
                break;
            default:
                throw new Error('Invalid metric type');
        }

        return this.queryRange(query, start, end, step);
    }
}

module.exports = new PrometheusService();
