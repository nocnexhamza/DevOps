const net = require('net');
const db = require('../config/database');

class HealthCheckService {
    constructor() {
        this.checkInterval = null;
        this.isRunning = false;
    }

    // TCP ping to check if server port is open
    async pingServer(host, port, timeout = 10000) {
        return new Promise((resolve) => {
            const startTime = Date.now();
            const socket = new net.Socket();

            socket.setTimeout(timeout);

            socket.on('connect', () => {
                const responseTime = Date.now() - startTime;
                socket.destroy();
                resolve({ status: 'online', responseTime });
            });

            socket.on('timeout', () => {
                socket.destroy();
                resolve({ status: 'timeout', responseTime: null, error: 'Connection timeout' });
            });

            socket.on('error', (err) => {
                socket.destroy();
                let status = 'offline';
                if (err.code === 'ECONNREFUSED') {
                    status = 'offline';
                } else if (err.code === 'ETIMEDOUT') {
                    status = 'timeout';
                }
                resolve({ status, responseTime: null, error: err.message });
            });

            socket.connect(port, host);
        });
    }

    // Check single server health
    async checkServer(server) {
        const host = server.hostname || server.ip_address;
        const port = server.port || 22;

        const result = await this.pingServer(host, port);

        // Record health check
        await db.query(`
            INSERT INTO server_health_checks (server_id, status, response_time_ms, error_message)
            VALUES (?, ?, ?, ?)
        `, [server.id, result.status, result.responseTime, result.error || null]);

        // Update server health status
        let healthStatus = result.status === 'online' ? 'online' : 'offline';
        if (result.status === 'timeout') healthStatus = 'degraded';

        await db.query(`
            UPDATE client_servers
            SET health_status = ?, last_health_check = NOW(), avg_response_time = ?
            WHERE id = ?
        `, [healthStatus, result.responseTime, server.id]);

        // Handle incidents
        await this.handleIncidents(server.id, result);

        // Update daily aggregates
        await this.updateDailyStats(server.id, result);

        return { serverId: server.id, ...result };
    }

    // Handle incident tracking
    async handleIncidents(serverId, result) {
        if (result.status !== 'online') {
            // Check if there's an open incident
            const [openIncidents] = await db.query(`
                SELECT id FROM server_incidents
                WHERE server_id = ? AND resolved = FALSE
                ORDER BY started_at DESC LIMIT 1
            `, [serverId]);

            if (openIncidents.length === 0) {
                // Create new incident
                let incidentType = 'downtime';
                if (result.status === 'timeout') incidentType = 'timeout';
                if (result.error && result.error.includes('ECONNREFUSED')) incidentType = 'connection_refused';

                await db.query(`
                    INSERT INTO server_incidents (server_id, started_at, incident_type, error_message)
                    VALUES (?, NOW(), ?, ?)
                `, [serverId, incidentType, result.error || null]);
            }
        } else {
            // Server is online, resolve any open incidents
            const [openIncidents] = await db.query(`
                SELECT id, started_at FROM server_incidents
                WHERE server_id = ? AND resolved = FALSE
            `, [serverId]);

            for (const incident of openIncidents) {
                const duration = Math.floor((Date.now() - new Date(incident.started_at).getTime()) / 1000);
                await db.query(`
                    UPDATE server_incidents
                    SET ended_at = NOW(), duration_seconds = ?, resolved = TRUE
                    WHERE id = ?
                `, [duration, incident.id]);
            }
        }
    }

    // Update daily statistics
    async updateDailyStats(serverId, result) {
        const today = new Date().toISOString().split('T')[0];
        const isSuccess = result.status === 'online' ? 1 : 0;

        await db.query(`
            INSERT INTO server_uptime_daily (server_id, date, total_checks, successful_checks, failed_checks, avg_response_time_ms, min_response_time_ms, max_response_time_ms)
            VALUES (?, ?, 1, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                total_checks = total_checks + 1,
                successful_checks = successful_checks + ?,
                failed_checks = failed_checks + ?,
                avg_response_time_ms = CASE
                    WHEN ? IS NOT NULL THEN (COALESCE(avg_response_time_ms, 0) * (total_checks - 1) + ?) / total_checks
                    ELSE avg_response_time_ms
                END,
                min_response_time_ms = CASE
                    WHEN ? IS NOT NULL AND (min_response_time_ms IS NULL OR ? < min_response_time_ms) THEN ?
                    ELSE min_response_time_ms
                END,
                max_response_time_ms = CASE
                    WHEN ? IS NOT NULL AND (max_response_time_ms IS NULL OR ? > max_response_time_ms) THEN ?
                    ELSE max_response_time_ms
                END,
                uptime_percentage = (successful_checks / total_checks) * 100
        `, [
            serverId, today, isSuccess, 1 - isSuccess, result.responseTime, result.responseTime, result.responseTime,
            isSuccess, 1 - isSuccess,
            result.responseTime, result.responseTime,
            result.responseTime, result.responseTime, result.responseTime,
            result.responseTime, result.responseTime, result.responseTime
        ]);
    }

    // Check all enabled servers
    async checkAllServers() {
        try {
            const [servers] = await db.query(`
                SELECT id, hostname, ip_address, port, name
                FROM client_servers
                WHERE status = 'active' AND health_check_enabled = TRUE
            `);

            const results = [];
            for (const server of servers) {
                try {
                    const result = await this.checkServer(server);
                    results.push(result);
                } catch (err) {
                    console.error(`Health check failed for server ${server.id}:`, err.message);
                    results.push({ serverId: server.id, status: 'error', error: err.message });
                }
            }

            return results;
        } catch (err) {
            console.error('Error checking all servers:', err);
            throw err;
        }
    }

    // Get server health summary
    async getHealthSummary() {
        const [summary] = await db.query(`
            SELECT
                COUNT(*) as total,
                SUM(CASE WHEN health_status = 'online' THEN 1 ELSE 0 END) as online,
                SUM(CASE WHEN health_status = 'offline' THEN 1 ELSE 0 END) as offline,
                SUM(CASE WHEN health_status = 'degraded' THEN 1 ELSE 0 END) as degraded,
                SUM(CASE WHEN health_status = 'unknown' THEN 1 ELSE 0 END) as unknown,
                AVG(avg_response_time) as avg_response_time
            FROM client_servers
            WHERE status = 'active'
        `);

        return summary[0];
    }

    // Get server health history (last 24 hours)
    async getServerHealthHistory(serverId, hours = 24) {
        const [history] = await db.query(`
            SELECT status, response_time_ms, checked_at
            FROM server_health_checks
            WHERE server_id = ? AND checked_at >= DATE_SUB(NOW(), INTERVAL ? HOUR)
            ORDER BY checked_at ASC
        `, [serverId, hours]);

        return history;
    }

    // Get server uptime for period
    async getServerUptime(serverId, days = 30) {
        const [uptime] = await db.query(`
            SELECT
                date,
                total_checks,
                successful_checks,
                failed_checks,
                avg_response_time_ms,
                uptime_percentage
            FROM server_uptime_daily
            WHERE server_id = ? AND date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
            ORDER BY date ASC
        `, [serverId, days]);

        // Calculate overall uptime
        const [overall] = await db.query(`
            SELECT
                SUM(total_checks) as total,
                SUM(successful_checks) as successful,
                AVG(avg_response_time_ms) as avg_response,
                (SUM(successful_checks) / SUM(total_checks)) * 100 as uptime_pct
            FROM server_uptime_daily
            WHERE server_id = ? AND date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
        `, [serverId, days]);

        return { daily: uptime, overall: overall[0] };
    }

    // Get active incidents
    async getActiveIncidents() {
        const [incidents] = await db.query(`
            SELECT i.*, s.name as server_name, s.hostname
            FROM server_incidents i
            JOIN client_servers s ON i.server_id = s.id
            WHERE i.resolved = FALSE
            ORDER BY i.started_at DESC
        `);

        return incidents;
    }

    // Get recent incidents
    async getRecentIncidents(limit = 20) {
        const [incidents] = await db.query(`
            SELECT i.*, s.name as server_name, s.hostname
            FROM server_incidents i
            JOIN client_servers s ON i.server_id = s.id
            ORDER BY i.started_at DESC
            LIMIT ?
        `, [limit]);

        return incidents;
    }

    // Start automatic health checks
    start(intervalMinutes = 5) {
        if (this.isRunning) return;

        this.isRunning = true;
        console.log(`Health check service started (interval: ${intervalMinutes} minutes)`);

        // Run immediately
        this.checkAllServers().catch(console.error);

        // Then run at interval
        this.checkInterval = setInterval(() => {
            this.checkAllServers().catch(console.error);
        }, intervalMinutes * 60 * 1000);
    }

    // Stop automatic health checks
    stop() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
        }
        this.isRunning = false;
        console.log('Health check service stopped');
    }
}

// Export singleton instance
const healthCheckService = new HealthCheckService();
module.exports = healthCheckService;
