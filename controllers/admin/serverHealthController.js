const db = require('../../config/database');
const healthCheckService = require('../../services/healthCheckService');

module.exports = {
    // Health monitoring dashboard
    dashboard: async (req, res) => {
        try {
            // Get health summary
            const summary = await healthCheckService.getHealthSummary();

            // Get all servers with health status
            const [servers] = await db.query(`
                SELECT id, name, hostname, ip_address, port, health_status,
                       last_health_check, avg_response_time, uptime_percentage,
                       health_check_enabled
                FROM client_servers
                WHERE status = 'active'
                ORDER BY
                    CASE health_status
                        WHEN 'offline' THEN 1
                        WHEN 'degraded' THEN 2
                        WHEN 'unknown' THEN 3
                        WHEN 'online' THEN 4
                    END,
                    name ASC
            `);

            // Get active incidents
            const activeIncidents = await healthCheckService.getActiveIncidents();

            // Get recent incidents
            const recentIncidents = await healthCheckService.getRecentIncidents(10);

            // Get open tickets count for sidebar
            const [openCount] = await db.query("SELECT COUNT(*) as count FROM tickets WHERE status IN ('open', 'awaiting_reply')");

            res.render('admin/servers/health-dashboard', {
                pageTitle: 'Server Health Monitoring',
                activePage: 'server-health',
                summary,
                servers,
                activeIncidents,
                recentIncidents,
                openTickets: openCount[0]?.count || 0
            });
        } catch (err) {
            console.error('Health dashboard error:', err);
            req.flash('error', 'Error loading health dashboard');
            res.redirect('/admin/dashboard');
        }
    },

    // Get server health details (API)
    serverHealth: async (req, res) => {
        try {
            const serverId = req.params.id;

            // Get server info
            const [servers] = await db.query(`
                SELECT id, name, hostname, ip_address, port, health_status,
                       last_health_check, avg_response_time, health_check_enabled
                FROM client_servers WHERE id = ?
            `, [serverId]);

            if (servers.length === 0) {
                return res.status(404).json({ success: false, error: 'Server not found' });
            }

            const server = servers[0];

            // Get health history (last 24 hours)
            const history = await healthCheckService.getServerHealthHistory(serverId, 24);

            // Get uptime stats (last 30 days)
            const uptime = await healthCheckService.getServerUptime(serverId, 30);

            // Get recent incidents for this server
            const [incidents] = await db.query(`
                SELECT * FROM server_incidents
                WHERE server_id = ?
                ORDER BY started_at DESC LIMIT 10
            `, [serverId]);

            res.json({
                success: true,
                server,
                history,
                uptime,
                incidents
            });
        } catch (err) {
            console.error('Server health API error:', err);
            res.status(500).json({ success: false, error: err.message });
        }
    },

    // Manual health check (single server)
    checkServer: async (req, res) => {
        try {
            const serverId = req.params.id;

            const [servers] = await db.query(`
                SELECT id, hostname, ip_address, port, name
                FROM client_servers WHERE id = ?
            `, [serverId]);

            if (servers.length === 0) {
                return res.status(404).json({ success: false, error: 'Server not found' });
            }

            const result = await healthCheckService.checkServer(servers[0]);

            res.json({ success: true, result });
        } catch (err) {
            console.error('Manual health check error:', err);
            res.status(500).json({ success: false, error: err.message });
        }
    },

    // Manual health check (all servers)
    checkAllServers: async (req, res) => {
        try {
            const results = await healthCheckService.checkAllServers();

            if (req.xhr || req.headers.accept?.includes('application/json')) {
                return res.json({ success: true, results });
            }

            req.flash('success', `Health check completed: ${results.filter(r => r.status === 'online').length}/${results.length} servers online`);
            res.redirect('/admin/servers/health');
        } catch (err) {
            console.error('Check all servers error:', err);
            if (req.xhr || req.headers.accept?.includes('application/json')) {
                return res.status(500).json({ success: false, error: err.message });
            }
            req.flash('error', 'Error running health checks');
            res.redirect('/admin/servers/health');
        }
    },

    // Toggle health check for server
    toggleHealthCheck: async (req, res) => {
        try {
            const serverId = req.params.id;
            const { enabled } = req.body;

            await db.query(`
                UPDATE client_servers
                SET health_check_enabled = ?
                WHERE id = ?
            `, [enabled === 'true' || enabled === true, serverId]);

            res.json({ success: true });
        } catch (err) {
            console.error('Toggle health check error:', err);
            res.status(500).json({ success: false, error: err.message });
        }
    },

    // Get health chart data (API)
    chartData: async (req, res) => {
        try {
            const serverId = req.params.id;
            const hours = parseInt(req.query.hours) || 24;

            const history = await healthCheckService.getServerHealthHistory(serverId, hours);

            // Format for chart
            const labels = [];
            const responseTimes = [];
            const statuses = [];

            history.forEach(h => {
                labels.push(new Date(h.checked_at).toLocaleTimeString());
                responseTimes.push(h.response_time_ms || 0);
                statuses.push(h.status === 'online' ? 1 : 0);
            });

            res.json({ success: true, labels, responseTimes, statuses });
        } catch (err) {
            console.error('Chart data error:', err);
            res.status(500).json({ success: false, error: err.message });
        }
    },

    // Get uptime chart data (API)
    uptimeChartData: async (req, res) => {
        try {
            const serverId = req.params.id;
            const days = parseInt(req.query.days) || 30;

            const uptime = await healthCheckService.getServerUptime(serverId, days);

            const labels = [];
            const uptimePercentages = [];
            const avgResponseTimes = [];

            uptime.daily.forEach(d => {
                labels.push(new Date(d.date).toLocaleDateString());
                uptimePercentages.push(parseFloat(d.uptime_percentage) || 0);
                avgResponseTimes.push(d.avg_response_time_ms || 0);
            });

            res.json({
                success: true,
                labels,
                uptimePercentages,
                avgResponseTimes,
                overall: uptime.overall
            });
        } catch (err) {
            console.error('Uptime chart data error:', err);
            res.status(500).json({ success: false, error: err.message });
        }
    },

    // Get all servers status (for real-time updates)
    allServersStatus: async (req, res) => {
        try {
            const [servers] = await db.query(`
                SELECT id, name, health_status, last_health_check, avg_response_time
                FROM client_servers
                WHERE status = 'active'
            `);

            const summary = await healthCheckService.getHealthSummary();
            const activeIncidents = await healthCheckService.getActiveIncidents();

            res.json({ success: true, servers, summary, activeIncidents });
        } catch (err) {
            console.error('All servers status error:', err);
            res.status(500).json({ success: false, error: err.message });
        }
    }
};
