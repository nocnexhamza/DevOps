const express = require('express');
const router = express.Router();
const clientController = require('../controllers/clientController');
const { isAuthenticated, redirectIfAuthenticated } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');

// Import K8s routes
const clientK8sRoutes = require('./clientK8s');

// Root client route - redirect to dashboard or login
router.get('/', (req, res) => {
    if (req.session && req.session.userId) {
        return res.redirect('/client/dashboard');
    }
    return res.redirect('/client/login');
});

// Authentication routes
router.get('/login', redirectIfAuthenticated, clientController.login);
router.post('/login', authLimiter, clientController.loginPost);
router.get('/register', redirectIfAuthenticated, clientController.register);
router.post('/register', authLimiter, clientController.registerPost);
router.get('/logout', clientController.logout);

// Password Reset routes
router.get('/forgot-password', redirectIfAuthenticated, clientController.forgotPassword);
router.post('/forgot-password', authLimiter, clientController.forgotPasswordPost);
router.get('/reset-password/:token', redirectIfAuthenticated, clientController.resetPassword);
router.post('/reset-password/:token', authLimiter, clientController.resetPasswordPost);

// Two-Factor Authentication routes
router.get('/verify-2fa', clientController.verify2FA);
router.post('/verify-2fa', authLimiter, clientController.verify2FAPost);
router.get('/settings/two-factor', isAuthenticated, clientController.twoFactorSettings);
router.get('/settings/two-factor/enable', isAuthenticated, clientController.enable2FA);
router.post('/settings/two-factor/verify', isAuthenticated, clientController.verify2FASetup);
router.post('/settings/two-factor/disable', isAuthenticated, clientController.disable2FA);
router.post('/settings/two-factor/recovery-codes', isAuthenticated, clientController.regenerateRecoveryCodes);

// Session Management routes
router.get('/settings/sessions', isAuthenticated, clientController.mySessions);
router.post('/settings/sessions/:id/terminate', isAuthenticated, clientController.mySessionsTerminate);
router.post('/settings/sessions/terminate-all', isAuthenticated, clientController.mySessionsTerminateAll);

// Protected client routes
router.get('/dashboard', isAuthenticated, clientController.dashboard);
router.get('/profile', isAuthenticated, clientController.profile);
router.post('/profile/update', isAuthenticated, clientController.updateProfile);
router.post('/profile/password', isAuthenticated, clientController.changePassword);

// Orders
router.get('/orders', isAuthenticated, clientController.orders);
router.get('/orders/:id', isAuthenticated, clientController.orderDetail);

// Invoices
router.get('/invoices', isAuthenticated, clientController.invoices);
router.get('/invoices/:id', isAuthenticated, clientController.invoiceDetail);
router.post('/invoices/:id/delete', isAuthenticated, clientController.invoiceDelete);

// Projects
router.get('/projects', isAuthenticated, clientController.projects);
router.get('/projects/:id', isAuthenticated, clientController.projectDetail);

// Tickets
router.get('/tickets', isAuthenticated, clientController.tickets);
router.get('/tickets/new', isAuthenticated, clientController.ticketNew);
router.post('/tickets/new', isAuthenticated, clientController.ticketCreate);
router.get('/tickets/:id', isAuthenticated, clientController.ticketDetail);
router.post('/tickets/:id/reply', isAuthenticated, clientController.ticketReply);

// Documents
router.get('/documents', isAuthenticated, clientController.documents);

// Servers
router.get('/servers', isAuthenticated, clientController.servers);
router.get('/servers/new', isAuthenticated, clientController.serverNew);
router.post('/servers', isAuthenticated, clientController.serverCreate);
router.get('/servers/:id/edit', isAuthenticated, clientController.serverEdit);
router.post('/servers/:id', isAuthenticated, clientController.serverUpdate);
router.post('/servers/:id/delete', isAuthenticated, clientController.serverDelete);
router.get('/servers/:id/connect', isAuthenticated, clientController.serverConnect);

// SSH Docker Management
router.get('/servers/docker', isAuthenticated, clientController.sshDockerContainers);
router.post('/servers/:id/docker/scan', isAuthenticated, clientController.sshDockerScan);
router.post('/servers/:serverId/docker/:containerId/action', isAuthenticated, clientController.sshDockerContainerAction);
router.get('/servers/:serverId/docker/:containerId/logs', isAuthenticated, clientController.sshDockerContainerLogs);
router.get('/servers/:serverId/docker/:containerId/terminal', isAuthenticated, clientController.sshDockerTerminal);

// Payments
router.get('/payments', isAuthenticated, clientController.payments);

// Services
router.get('/services', isAuthenticated, clientController.services);

// Products & Ordering
router.get('/products', isAuthenticated, clientController.products);
router.post('/cart/add', isAuthenticated, clientController.cartAdd);
router.get('/cart', isAuthenticated, clientController.cart);
router.post('/cart/update', isAuthenticated, clientController.cartUpdate);
router.post('/cart/remove', isAuthenticated, clientController.cartRemove);
router.post('/cart/clear', isAuthenticated, clientController.cartClear);
router.get('/checkout', isAuthenticated, clientController.checkout);
router.post('/checkout/place-order', isAuthenticated, clientController.placeOrder);

// Return to admin (when impersonating)
router.get('/return-to-admin', isAuthenticated, clientController.returnToAdmin);

// Monitoring routes
router.get('/monitoring', isAuthenticated, clientController.monitoringDashboard);
router.get('/monitoring/containers', isAuthenticated, clientController.monitoringContainers);
router.post('/monitoring/containers/:id/action', isAuthenticated, clientController.monitoringContainerAction);
router.get('/monitoring/containers/:id/logs', isAuthenticated, clientController.monitoringContainerLogs);
router.get('/monitoring/deploy', isAuthenticated, clientController.monitoringDeploy);
router.post('/monitoring/deploy', isAuthenticated, clientController.monitoringDeployCreate);
router.get('/monitoring/deployments', isAuthenticated, clientController.monitoringDeployments);
router.get('/monitoring/metrics', isAuthenticated, clientController.monitoringMetrics);
router.get('/monitoring/docker-hub/search', isAuthenticated, clientController.dockerHubSearch);
router.get('/monitoring/template/:id', isAuthenticated, clientController.getTemplateContent);

// Kubernetes hosting routes
router.use('/kubernetes', isAuthenticated, clientK8sRoutes);

// Docker Hosting routes
router.get('/docker-hosting', isAuthenticated, clientController.dockerHostingDashboard);
router.get('/docker-hosting/containers', isAuthenticated, clientController.dockerHostingContainers);
router.get('/docker-hosting/containers/:id', isAuthenticated, clientController.dockerHostingContainerDetail);
router.get('/docker-hosting/containers/:id/logs', isAuthenticated, clientController.dockerHostingContainerLogsPage);
router.post('/docker-hosting/containers/:id/:action', isAuthenticated, clientController.dockerHostingContainerAction);
router.post('/docker-hosting/containers/:id/delete', isAuthenticated, clientController.dockerHostingContainerDelete);

// Docker Hosting API endpoints
router.get('/docker-hosting/api/stats', isAuthenticated, clientController.dockerHostingRealtimeStats);
router.get('/docker-hosting/api/stats/history', isAuthenticated, clientController.dockerHostingHistoricalStats);
router.get('/docker-hosting/api/templates', isAuthenticated, clientController.dockerHostingTemplates);
router.post('/docker-hosting/api/quick-deploy', isAuthenticated, clientController.dockerHostingQuickDeploy);
router.get('/docker-hosting/api/containers/:id/logs', isAuthenticated, clientController.dockerHostingContainerLogs);

// API Key Management
router.get('/api-keys', isAuthenticated, clientController.apiKeysList);
router.get('/api-keys/new', isAuthenticated, clientController.apiKeyNew);
router.post('/api-keys', isAuthenticated, clientController.apiKeyCreate);
router.get('/api-keys/created', isAuthenticated, clientController.apiKeyCreated);
router.get('/api-keys/:id', isAuthenticated, clientController.apiKeyView);
router.post('/api-keys/:id/revoke', isAuthenticated, clientController.apiKeyRevoke);
router.post('/api-keys/:id/delete', isAuthenticated, clientController.apiKeyDelete);

// Webhook Management
router.get('/webhooks', isAuthenticated, clientController.webhooksList);
router.get('/webhooks/new', isAuthenticated, clientController.webhookNew);
router.post('/webhooks', isAuthenticated, clientController.webhookCreate);
router.get('/webhooks/created', isAuthenticated, clientController.webhookCreated);
router.get('/webhooks/deliveries', isAuthenticated, clientController.webhookDeliveries);
router.get('/webhooks/:id', isAuthenticated, clientController.webhookView);
router.get('/webhooks/:id/edit', isAuthenticated, clientController.webhookEdit);
router.post('/webhooks/:id', isAuthenticated, clientController.webhookUpdate);
router.post('/webhooks/:id/toggle', isAuthenticated, clientController.webhookToggle);
router.post('/webhooks/:id/regenerate-secret', isAuthenticated, clientController.webhookRegenerateSecret);
router.post('/webhooks/:id/test', isAuthenticated, clientController.webhookTest);
router.post('/webhooks/:id/delete', isAuthenticated, clientController.webhookDelete);
router.post('/webhooks/deliveries/:deliveryId/retry', isAuthenticated, clientController.webhookRetryDelivery);

// Backup Management
router.get('/backups', isAuthenticated, clientController.backupDashboard);
router.get('/backups/list', isAuthenticated, clientController.backupsList);
router.get('/backups/new', isAuthenticated, clientController.backupNew);
router.post('/backups', isAuthenticated, clientController.backupCreate);
router.get('/backups/schedules', isAuthenticated, clientController.schedulesList);
router.get('/backups/schedules/new', isAuthenticated, clientController.scheduleNew);
router.post('/backups/schedules', isAuthenticated, clientController.scheduleCreate);
router.get('/backups/schedules/:id', isAuthenticated, clientController.scheduleView);
router.get('/backups/schedules/:id/edit', isAuthenticated, clientController.scheduleEdit);
router.post('/backups/schedules/:id', isAuthenticated, clientController.scheduleUpdate);
router.post('/backups/schedules/:id/toggle', isAuthenticated, clientController.scheduleToggle);
router.post('/backups/schedules/:id/delete', isAuthenticated, clientController.scheduleDelete);
router.get('/backups/storage', isAuthenticated, clientController.storageProvidersList);
router.get('/backups/storage/new', isAuthenticated, clientController.storageProviderNew);
router.post('/backups/storage', isAuthenticated, clientController.storageProviderCreate);
router.post('/backups/storage/:id/test', isAuthenticated, clientController.storageProviderTest);
router.post('/backups/storage/:id/delete', isAuthenticated, clientController.storageProviderDelete);
router.get('/backups/restores', isAuthenticated, clientController.restoresList);
router.get('/backups/restores/:id', isAuthenticated, clientController.restoreView);
router.get('/backups/:backupId/restore', isAuthenticated, clientController.restoreNew);
router.post('/backups/restore', isAuthenticated, clientController.restoreCreate);
router.get('/backups/:id', isAuthenticated, clientController.backupView);
router.post('/backups/:id/delete', isAuthenticated, clientController.backupDelete);

module.exports = router;

