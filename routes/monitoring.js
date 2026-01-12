const express = require('express');
const router = express.Router();
const monitoringController = require('../controllers/monitoringController');

// Helper middleware to check admin authentication
const isAdminAuthenticated = async (req, res, next) => {
    if (req.session && req.session.userId && ['admin', 'super_admin', 'support', 'technical'].includes(req.session.role)) {
        try {
            const db = require('../config/database');
            const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");
            res.locals.openTickets = openTickets[0]?.count || 0;
        } catch (e) {
            res.locals.openTickets = 0;
        }
        return next();
    }
    req.flash('error', 'Please login to access admin panel');
    res.redirect('/admin/login');
};

// Dashboard
router.get('/', isAdminAuthenticated, monitoringController.dashboard);

// Configuration
router.get('/config', isAdminAuthenticated, monitoringController.configIndex);
router.post('/config', isAdminAuthenticated, monitoringController.configUpdate);

// Environments
router.get('/environments', isAdminAuthenticated, monitoringController.environmentsIndex);
router.get('/environments/create', isAdminAuthenticated, monitoringController.environmentCreate);
router.post('/environments', isAdminAuthenticated, monitoringController.environmentStore);
router.get('/environments/:id', isAdminAuthenticated, monitoringController.environmentView);
router.get('/environments/:id/edit', isAdminAuthenticated, monitoringController.environmentEdit);
router.post('/environments/:id', isAdminAuthenticated, monitoringController.environmentUpdate);
router.post('/environments/:id/delete', isAdminAuthenticated, monitoringController.environmentDelete);
router.post('/environments/:environment_id/sync', isAdminAuthenticated, monitoringController.syncContainers);

// Containers
router.get('/containers', isAdminAuthenticated, monitoringController.containersIndex);
router.post('/containers/:id/action', isAdminAuthenticated, monitoringController.containerAction);
router.get('/containers/:id/logs', isAdminAuthenticated, monitoringController.containerLogs);
router.get('/containers/:id/stats', isAdminAuthenticated, monitoringController.containerStats);

// SSH Docker Hosts - Scan and Terminal
router.get('/docker-hosts/scan', isAdminAuthenticated, monitoringController.scanDockerHosts);
router.get('/docker-hosts/:serverId/check', isAdminAuthenticated, monitoringController.checkServerDocker);
router.get('/docker-hosts/:serverId/containers/:containerId/logs', isAdminAuthenticated, monitoringController.sshContainerLogs);
router.get('/docker-hosts/:serverId/containers/:containerId/stats', isAdminAuthenticated, monitoringController.sshContainerStats);
router.get('/docker-hosts/:serverId/containers/:containerId/terminal', isAdminAuthenticated, monitoringController.dockerTerminal);

// Templates
router.get('/templates', isAdminAuthenticated, monitoringController.templatesIndex);
router.get('/templates/create', isAdminAuthenticated, monitoringController.templateCreate);
router.get('/templates/recycle-bin', isAdminAuthenticated, monitoringController.templatesRecycleBin);
router.post('/templates/recycle-bin/empty', isAdminAuthenticated, monitoringController.templateEmptyRecycleBin);
router.post('/templates', isAdminAuthenticated, monitoringController.templateStore);
router.get('/templates/:id/edit', isAdminAuthenticated, monitoringController.templateEdit);
router.post('/templates/:id', isAdminAuthenticated, monitoringController.templateUpdate);
router.post('/templates/:id/delete', isAdminAuthenticated, monitoringController.templateDelete);
router.post('/templates/:id/restore', isAdminAuthenticated, monitoringController.templateRestore);
router.post('/templates/:id/permanent-delete', isAdminAuthenticated, monitoringController.templatePermanentDelete);

// Deployments
router.get('/deployments', isAdminAuthenticated, monitoringController.deploymentsIndex);
router.get('/deployments/create', isAdminAuthenticated, monitoringController.deploymentCreate);
router.post('/deployments', isAdminAuthenticated, monitoringController.deploymentStore);
router.post('/deployments/:id/action', isAdminAuthenticated, monitoringController.deploymentAction);

// Docker Hub Search
router.get('/docker-hub/search', isAdminAuthenticated, monitoringController.dockerHubSearch);

// Alerts
router.get('/alerts', isAdminAuthenticated, monitoringController.alertsIndex);
router.post('/alerts/:id/acknowledge', isAdminAuthenticated, monitoringController.alertAcknowledge);
router.post('/alerts/:id/resolve', isAdminAuthenticated, monitoringController.alertResolve);

// API Endpoints for real-time data
router.get('/api/system-metrics', isAdminAuthenticated, monitoringController.apiSystemMetrics);
router.get('/api/container-metrics/:name', isAdminAuthenticated, monitoringController.apiContainerMetrics);
router.get('/api/service-health', isAdminAuthenticated, monitoringController.apiServiceHealth);

module.exports = router;
