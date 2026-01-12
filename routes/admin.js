const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const ticketsController = require('../controllers/admin/ticketsController');
const emailSettingsController = require('../controllers/admin/emailSettingsController');
const serverHealthController = require('../controllers/admin/serverHealthController');
const adminK8sHostingController = require('../controllers/admin/adminK8sHostingController');
const { isAdmin } = require('../middleware/auth');
const upload = require('../config/upload');
const { authLimiter } = require('../middleware/rateLimiter');

// Helper middleware to check admin authentication
const isAdminAuthenticated = async (req, res, next) => {
    if (req.session && req.session.userId && ['admin', 'super_admin', 'support', 'billing', 'sales', 'technical'].includes(req.session.role)) {
        // Add common variables to all admin views
        try {
            const db = require('../config/database');
            const [openTickets] = await db.query("SELECT COUNT(*) as count FROM tickets WHERE status IN ('open', 'awaiting_reply')");
            res.locals.openTickets = openTickets[0]?.count || 0;
        } catch (e) {
            res.locals.openTickets = 0;
        }
        return next();
    }
    req.flash('error', 'Please login to access admin panel');
    res.redirect('/admin/login');
};

// Redirect if already logged in as admin
const redirectIfAdminAuthenticated = (req, res, next) => {
    if (req.session && req.session.userId && ['admin', 'super_admin', 'support', 'billing', 'sales', 'technical'].includes(req.session.role)) {
        return res.redirect('/admin/dashboard');
    }
    next();
};

// Admin authentication
router.get('/login', redirectIfAdminAuthenticated, (req, res) => {
    res.render('admin/login', { pageTitle: 'Admin Login' });
});
router.post('/login', authLimiter, adminController.login);
router.get('/logout', adminController.logout);
router.get('/', (req, res) => {
    if (req.session && req.session.userId && ['admin', 'super_admin', 'support', 'billing', 'sales', 'technical'].includes(req.session.role)) {
        return res.redirect('/admin/dashboard');
    }
    res.redirect('/admin/login');
});

// Two-Factor Authentication routes
router.get('/verify-2fa', adminController.verify2FA);
router.post('/verify-2fa', authLimiter, adminController.verify2FAPost);
router.get('/settings/two-factor', isAdminAuthenticated, adminController.twoFactorSettings);
router.get('/settings/two-factor/enable', isAdminAuthenticated, adminController.enable2FA);
router.post('/settings/two-factor/verify', isAdminAuthenticated, adminController.verify2FASetup);
router.post('/settings/two-factor/disable', isAdminAuthenticated, adminController.disable2FA);
router.post('/settings/two-factor/recovery-codes', isAdminAuthenticated, adminController.regenerateRecoveryCodes);

// Dashboard
router.get('/dashboard', isAdminAuthenticated, adminController.dashboard);

// Profile
router.get('/profile', isAdminAuthenticated, adminController.profile);
router.post('/profile/update', isAdminAuthenticated, adminController.updateProfile);
router.post('/profile/password', isAdminAuthenticated, adminController.changePassword);

// Clients
router.get('/clients', isAdminAuthenticated, adminController.clients);
router.get('/clients/new', isAdminAuthenticated, adminController.clientNew);
router.post('/clients/new', isAdminAuthenticated, adminController.clientCreate);
router.get('/clients/:id', isAdminAuthenticated, adminController.clientView);
router.get('/clients/:id/edit', isAdminAuthenticated, adminController.clientEdit);
router.post('/clients/:id/edit', isAdminAuthenticated, adminController.clientUpdate); // Alias for /update
router.post('/clients/:id/update', isAdminAuthenticated, adminController.clientUpdate);
router.post('/clients/:id/delete', isAdminAuthenticated, adminController.clientDelete);
router.post('/clients/:id/status', isAdminAuthenticated, adminController.clientStatus);
router.post('/clients/:id/reset-password', isAdminAuthenticated, adminController.clientResetPassword);
router.get('/clients/:id/login-as', isAdminAuthenticated, adminController.clientLoginAs);

// Projects
router.get('/projects', isAdminAuthenticated, adminController.projects);
router.get('/projects/new', isAdminAuthenticated, adminController.projectNew);
router.post('/projects/new', isAdminAuthenticated, adminController.projectCreate);
router.get('/projects/:id', isAdminAuthenticated, adminController.projectView);
router.get('/projects/:id/edit', isAdminAuthenticated, adminController.projectEdit);
router.post('/projects/:id/update', isAdminAuthenticated, adminController.projectUpdate);
router.post('/projects/:id/delete', isAdminAuthenticated, adminController.projectDelete);

// Invoices
router.get('/invoices', isAdminAuthenticated, adminController.invoices);
router.get('/invoices/new', isAdminAuthenticated, adminController.invoiceNew);
router.post('/invoices/new', isAdminAuthenticated, adminController.invoiceCreate);
router.get('/invoices/:id', isAdminAuthenticated, adminController.invoiceView);
router.post('/invoices/:id/update', isAdminAuthenticated, adminController.invoiceUpdate);
router.post('/invoices/:id/mark-paid', isAdminAuthenticated, adminController.invoiceMarkPaid);
router.post('/invoices/:id/send', isAdminAuthenticated, adminController.invoiceSend);
router.post('/invoices/:id/delete', isAdminAuthenticated, adminController.invoiceDelete);

// Tickets (Email-integrated system) - Daily Operations
router.get('/tickets', isAdminAuthenticated, ticketsController.index);
router.get('/tickets/fetch-emails', isAdminAuthenticated, ticketsController.fetchEmails);
router.post('/tickets/create', isAdminAuthenticated, ticketsController.createTicket);
router.get('/tickets/:id', isAdminAuthenticated, ticketsController.view);
router.post('/tickets/:id/reply', isAdminAuthenticated, ticketsController.reply);
router.post('/tickets/:id/update', isAdminAuthenticated, ticketsController.updateStatus);
// API endpoint for cron jobs
router.get('/api/tickets/fetch-emails', ticketsController.fetchEmailsApi);

// Configuration Section - Departments & Email Setup
router.get('/departments', isAdminAuthenticated, ticketsController.departments);
router.post('/departments', isAdminAuthenticated, ticketsController.saveDepartment);
router.post('/departments/delete/:id', isAdminAuthenticated, ticketsController.deleteDepartment);
router.get('/email-config', isAdminAuthenticated, ticketsController.emailConfig);
router.post('/email-config', isAdminAuthenticated, ticketsController.saveEmailConfig);
router.post('/email-config/test-imap', isAdminAuthenticated, ticketsController.testIMAP);
router.post('/email-config/test-smtp', isAdminAuthenticated, ticketsController.testSMTP);
router.get('/ticket-settings', isAdminAuthenticated, ticketsController.ticketSettings);
router.post('/ticket-settings', isAdminAuthenticated, ticketsController.saveTicketSettings);

// Payments
router.get('/payments', isAdminAuthenticated, adminController.payments);
router.get('/payments/gateways', isAdminAuthenticated, adminController.paymentGateways);
router.post('/payments/gateways/update', isAdminAuthenticated, adminController.paymentGatewaysUpdate);
router.get('/payments/transactions', isAdminAuthenticated, adminController.paymentTransactions);

// Payment Gateways (alternative route for sidebar)
router.get('/payment-gateways', isAdminAuthenticated, adminController.paymentGateways);
router.post('/payment-gateways/update', isAdminAuthenticated, adminController.paymentGatewaysUpdate);

// Transactions (alternative route for sidebar)
router.get('/transactions', isAdminAuthenticated, adminController.paymentTransactions);

// Services
router.get('/services', isAdminAuthenticated, adminController.services);

// Documents
router.get('/documents', isAdminAuthenticated, adminController.documents);

// Users/Staff
router.get('/users', isAdminAuthenticated, adminController.users);
router.get('/users/new', isAdminAuthenticated, adminController.userNew);
router.post('/users/new', isAdminAuthenticated, adminController.userCreate);
router.post('/users/:id/update', isAdminAuthenticated, adminController.userUpdate);
router.post('/users/:id/delete', isAdminAuthenticated, adminController.userDelete);

// Products
router.get('/products', isAdminAuthenticated, adminController.products);
router.get('/products/new', isAdminAuthenticated, adminController.productNew);
router.post('/products/new', isAdminAuthenticated, upload.single('image'), adminController.productCreate);
router.get('/products/:id/edit', isAdminAuthenticated, adminController.productEdit);
router.post('/products/:id/update', isAdminAuthenticated, upload.single('image'), adminController.productUpdate);
router.post('/products/:id/delete', isAdminAuthenticated, adminController.productDelete);
router.get('/product-categories', isAdminAuthenticated, adminController.productCategories);

// Orders
router.get('/orders', isAdminAuthenticated, adminController.orders);
router.get('/orders/:id', isAdminAuthenticated, adminController.orderView);
router.post('/orders/:id/status', isAdminAuthenticated, adminController.orderStatusUpdate);

// Blog
router.get('/blog', isAdminAuthenticated, adminController.blog);
router.get('/blog/new', isAdminAuthenticated, adminController.blogNew);
router.post('/blog/new', isAdminAuthenticated, upload.single('featured_image'), adminController.blogCreate);
router.get('/blog/:id/edit', isAdminAuthenticated, adminController.blogEdit);
router.post('/blog/:id/update', isAdminAuthenticated, upload.single('featured_image'), adminController.blogUpdate);
router.post('/blog/:id/delete', isAdminAuthenticated, adminController.blogDelete);

// Knowledgebase
router.get('/knowledgebase', isAdminAuthenticated, adminController.knowledgebase);
router.get('/knowledgebase/new', isAdminAuthenticated, adminController.knowledgebaseNew);
router.post('/knowledgebase/new', isAdminAuthenticated, adminController.knowledgebaseCreate);
router.get('/knowledgebase/:id/edit', isAdminAuthenticated, adminController.knowledgebaseEdit);
router.post('/knowledgebase/:id/update', isAdminAuthenticated, adminController.knowledgebaseUpdate);
router.post('/knowledgebase/:id/delete', isAdminAuthenticated, adminController.knowledgebaseDelete);

// Email Templates
router.get('/email-templates', isAdminAuthenticated, adminController.emailTemplates);
router.get('/email-templates/:id/edit', isAdminAuthenticated, adminController.emailTemplateEdit);
router.post('/email-templates/:id/update', isAdminAuthenticated, adminController.emailTemplateUpdate);

// Email Settings (SMTP/IMAP configuration)
router.get('/email-settings', isAdminAuthenticated, emailSettingsController.index);
router.post('/email-settings', isAdminAuthenticated, emailSettingsController.save);
router.get('/email-settings/test-smtp', isAdminAuthenticated, emailSettingsController.testSmtp);
router.get('/email-settings/test-imap', isAdminAuthenticated, emailSettingsController.testImap);
router.get('/email-settings/preset/:provider', isAdminAuthenticated, emailSettingsController.getPreset);

// SEO
router.get('/seo', isAdminAuthenticated, adminController.seo);
router.post('/seo/update', isAdminAuthenticated, adminController.seoUpdate);

// Appearance
router.get('/appearance', isAdminAuthenticated, adminController.appearance);
router.post('/appearance/update', isAdminAuthenticated, upload.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'favicon', maxCount: 1 }
]), adminController.appearanceUpdate);

// Settings
router.get('/settings', isAdminAuthenticated, adminController.settings);
router.post('/settings/update', isAdminAuthenticated, adminController.settingsUpdate);

// Activity Logs
router.get('/logs', isAdminAuthenticated, adminController.logs);

// Audit Log Export Routes
router.get('/logs/export', isAdminAuthenticated, adminController.exportActivityLogs);
router.get('/logs/export/ssh', isAdminAuthenticated, adminController.exportSSHLogs);
router.get('/logs/export/ssh-commands', isAdminAuthenticated, adminController.exportSSHCommands);
router.get('/logs/export/docker', isAdminAuthenticated, adminController.exportDockerLogs);
router.get('/logs/export/monitoring', isAdminAuthenticated, adminController.exportMonitoringLogs);
router.get('/logs/export/2fa', isAdminAuthenticated, adminController.export2FALogs);

// ==================== SCHEDULED TASKS ====================
router.get('/scheduled-tasks', isAdminAuthenticated, adminController.scheduledTasksList);
router.get('/scheduled-tasks/create', isAdminAuthenticated, adminController.scheduledTasksCreate);
router.post('/scheduled-tasks/create', isAdminAuthenticated, adminController.scheduledTasksStore);
router.get('/scheduled-tasks/logs', isAdminAuthenticated, adminController.scheduledTasksAllLogs);
router.get('/scheduled-tasks/:id/edit', isAdminAuthenticated, adminController.scheduledTasksEdit);
router.post('/scheduled-tasks/:id/update', isAdminAuthenticated, adminController.scheduledTasksUpdate);
router.post('/scheduled-tasks/:id/delete', isAdminAuthenticated, adminController.scheduledTasksDelete);
router.post('/scheduled-tasks/:id/toggle', isAdminAuthenticated, adminController.scheduledTasksToggle);
router.post('/scheduled-tasks/:id/run', isAdminAuthenticated, adminController.scheduledTasksRun);
router.get('/scheduled-tasks/:id/logs', isAdminAuthenticated, adminController.scheduledTasksLogs);

// ==================== SESSION MANAGEMENT ====================
// Admin: View all active sessions
router.get('/sessions', isAdminAuthenticated, adminController.sessionsList);
router.post('/sessions/:id/terminate', isAdminAuthenticated, adminController.sessionsTerminate);
router.post('/sessions/user/:userId/terminate', isAdminAuthenticated, adminController.sessionsTerminateUser);
// User: Manage own sessions
router.get('/settings/sessions', isAdminAuthenticated, adminController.mySessions);
router.post('/settings/sessions/:id/terminate', isAdminAuthenticated, adminController.mySessionsTerminate);
router.post('/settings/sessions/terminate-all', isAdminAuthenticated, adminController.mySessionsTerminateAll);

// ==================== DOMAIN MANAGEMENT ====================
router.get('/domains', isAdminAuthenticated, adminController.domainsList);
router.get('/domains/new', isAdminAuthenticated, adminController.domainsNew);
router.post('/domains/new', isAdminAuthenticated, adminController.domainsCreate);
router.get('/domains/:id', isAdminAuthenticated, adminController.domainsView);
router.get('/domains/:id/edit', isAdminAuthenticated, adminController.domainsEdit);
router.post('/domains/:id/edit', isAdminAuthenticated, adminController.domainsUpdate);
router.post('/domains/:id/verify', isAdminAuthenticated, adminController.domainsVerify);
router.post('/domains/:id/delete', isAdminAuthenticated, adminController.domainsDelete);
// DNS Records
router.get('/domains/:id/dns', isAdminAuthenticated, adminController.domainsDns);
router.post('/domains/:id/dns', isAdminAuthenticated, adminController.domainsDnsAdd);
router.post('/domains/:id/dns/:recordId/delete', isAdminAuthenticated, adminController.domainsDnsDelete);

// Servers
router.get('/servers', isAdminAuthenticated, adminController.servers);
router.get('/servers/new', isAdminAuthenticated, adminController.serverNew);
router.post('/servers/new', isAdminAuthenticated, adminController.serverCreate);
// SSH Activity Logs (must be before :id routes)
router.get('/servers/activity-logs', isAdminAuthenticated, adminController.sshActivityLogs);
router.get('/servers/activity-logs/commands/:sessionId', isAdminAuthenticated, adminController.sshSessionCommands);
// Server Health Monitoring (must be before :id routes)
router.get('/servers/health', isAdminAuthenticated, serverHealthController.dashboard);
router.get('/servers/health/check-all', isAdminAuthenticated, serverHealthController.checkAllServers);
router.get('/servers/health/status', isAdminAuthenticated, serverHealthController.allServersStatus);
router.get('/servers/health/:id', isAdminAuthenticated, serverHealthController.serverHealth);
router.get('/servers/health/:id/check', isAdminAuthenticated, serverHealthController.checkServer);
router.get('/servers/health/:id/chart', isAdminAuthenticated, serverHealthController.chartData);
router.get('/servers/health/:id/uptime', isAdminAuthenticated, serverHealthController.uptimeChartData);
router.post('/servers/health/:id/toggle', isAdminAuthenticated, serverHealthController.toggleHealthCheck);
// Server ID routes
router.get('/servers/:id', isAdminAuthenticated, adminController.serverView);
router.get('/servers/:id/edit', isAdminAuthenticated, adminController.serverEdit);
router.post('/servers/:id/edit', isAdminAuthenticated, adminController.serverUpdate);
router.post('/servers/:id/status', isAdminAuthenticated, adminController.serverStatus);
router.post('/servers/:id/delete', isAdminAuthenticated, adminController.serverDelete);
router.get('/servers/:id/connect', isAdminAuthenticated, adminController.serverConnect);

// ==================== K8S HOSTING ====================
// Dashboard
router.get('/k8s-hosting', isAdminAuthenticated, adminK8sHostingController.dashboard);

// Tiers
router.get('/k8s-hosting/tiers', isAdminAuthenticated, adminK8sHostingController.tiers);
router.get('/k8s-hosting/tiers/new', isAdminAuthenticated, adminK8sHostingController.tierCreate);
router.post('/k8s-hosting/tiers', isAdminAuthenticated, adminK8sHostingController.tierCreate);
router.get('/k8s-hosting/tiers/:id/edit', isAdminAuthenticated, adminK8sHostingController.tierEdit);
router.post('/k8s-hosting/tiers/:id', isAdminAuthenticated, adminK8sHostingController.tierEdit);
router.post('/k8s-hosting/tiers/:id/delete', isAdminAuthenticated, adminK8sHostingController.tierDelete);

// Assignments
router.get('/k8s-hosting/assignments', isAdminAuthenticated, adminK8sHostingController.assignments);
router.get('/k8s-hosting/assignments/new', isAdminAuthenticated, adminK8sHostingController.assignmentCreate);
router.post('/k8s-hosting/assignments', isAdminAuthenticated, adminK8sHostingController.assignmentCreate);
router.post('/k8s-hosting/assignments/:id/provision', isAdminAuthenticated, adminK8sHostingController.assignmentProvision);
router.get('/k8s-hosting/assignments/:id/customize', isAdminAuthenticated, adminK8sHostingController.assignmentCustomize);
router.post('/k8s-hosting/assignments/:id/customize', isAdminAuthenticated, adminK8sHostingController.assignmentCustomize);
router.post('/k8s-hosting/assignments/:id/suspend', isAdminAuthenticated, adminK8sHostingController.assignmentSuspend);
router.post('/k8s-hosting/assignments/:id/reactivate', isAdminAuthenticated, adminK8sHostingController.assignmentReactivate);
router.post('/k8s-hosting/assignments/:id/delete', isAdminAuthenticated, adminK8sHostingController.assignmentDelete);

// Templates
router.get('/k8s-hosting/templates', isAdminAuthenticated, adminK8sHostingController.templates);
router.get('/k8s-hosting/templates/new', isAdminAuthenticated, adminK8sHostingController.templateForm);
router.post('/k8s-hosting/templates', isAdminAuthenticated, adminK8sHostingController.templateForm);
router.get('/k8s-hosting/templates/:id/edit', isAdminAuthenticated, adminK8sHostingController.templateForm);
router.post('/k8s-hosting/templates/:id', isAdminAuthenticated, adminK8sHostingController.templateForm);
router.post('/k8s-hosting/templates/:id/delete', isAdminAuthenticated, adminK8sHostingController.templateDelete);

// Usage
router.get('/k8s-hosting/usage', isAdminAuthenticated, adminK8sHostingController.usageReport);

// OAuth Settings
router.get('/k8s-hosting/oauth', isAdminAuthenticated, adminK8sHostingController.oauthSettings);
router.post('/k8s-hosting/oauth/:provider', isAdminAuthenticated, adminK8sHostingController.oauthConfigure);

// ==================== DOCKER HOSTING ====================
const adminDockerHostingController = require('../controllers/admin/adminDockerHostingController');

// Dashboard
router.get('/docker-hosting', isAdminAuthenticated, adminDockerHostingController.dashboard);

// Packages
router.get('/docker-hosting/packages', isAdminAuthenticated, adminDockerHostingController.packages);
router.get('/docker-hosting/packages/new', isAdminAuthenticated, adminDockerHostingController.packageForm);
router.post('/docker-hosting/packages', isAdminAuthenticated, adminDockerHostingController.packageCreate);
router.get('/docker-hosting/packages/:id/edit', isAdminAuthenticated, adminDockerHostingController.packageForm);
router.post('/docker-hosting/packages/:id', isAdminAuthenticated, adminDockerHostingController.packageUpdate);
router.post('/docker-hosting/packages/:id/delete', isAdminAuthenticated, adminDockerHostingController.packageDelete);

// Assignments
router.get('/docker-hosting/assignments', isAdminAuthenticated, adminDockerHostingController.assignments);
router.get('/docker-hosting/assignments/new', isAdminAuthenticated, adminDockerHostingController.assignmentNew);
router.post('/docker-hosting/assignments', isAdminAuthenticated, adminDockerHostingController.assignmentCreate);
router.get('/docker-hosting/assignments/:id', isAdminAuthenticated, adminDockerHostingController.assignmentView);
router.post('/docker-hosting/assignments/:id/provision', isAdminAuthenticated, adminDockerHostingController.assignmentProvision);
router.post('/docker-hosting/assignments/:id/suspend', isAdminAuthenticated, adminDockerHostingController.assignmentSuspend);
router.post('/docker-hosting/assignments/:id/reactivate', isAdminAuthenticated, adminDockerHostingController.assignmentReactivate);
router.post('/docker-hosting/assignments/:id/delete', isAdminAuthenticated, adminDockerHostingController.assignmentDelete);

// Usage Reports
router.get('/docker-hosting/usage', isAdminAuthenticated, adminDockerHostingController.usageReport);

// ==================== K8S MIGRATIONS ====================
const migrationController = require('../controllers/admin/migrationController');

router.get('/migrations', isAdminAuthenticated, migrationController.list);
router.get('/migrations/new', isAdminAuthenticated, migrationController.create);
router.post('/migrations', isAdminAuthenticated, migrationController.store);
router.get('/migrations/:id', isAdminAuthenticated, migrationController.show);
router.post('/migrations/:id/status', isAdminAuthenticated, migrationController.updateStatus);
router.get('/migrations/:id/inventory', isAdminAuthenticated, migrationController.inventory);
router.post('/migrations/:id/scan', isAdminAuthenticated, migrationController.scanCluster);
router.post('/migrations/:id/compare', isAdminAuthenticated, migrationController.compareCluster);
router.post('/migrations/:id/checklist/:taskId', isAdminAuthenticated, migrationController.updateChecklist);
router.get('/migrations/:id/inventory/export', isAdminAuthenticated, migrationController.exportInventory);
router.post('/migrations/:id/delete', isAdminAuthenticated, migrationController.delete);

// ==================== CI/CD INTEGRATIONS ====================
const cicdController = require('../controllers/admin/cicdController');

// Dashboard
router.get('/integrations/dashboard', isAdminAuthenticated, cicdController.dashboard);

// Integration CRUD
router.get('/integrations', isAdminAuthenticated, cicdController.list);
router.get('/integrations/new', isAdminAuthenticated, cicdController.create);
router.post('/integrations', isAdminAuthenticated, cicdController.store);
router.get('/integrations/:id', isAdminAuthenticated, cicdController.show);
router.get('/integrations/:id/edit', isAdminAuthenticated, cicdController.edit);
router.post('/integrations/:id', isAdminAuthenticated, cicdController.update);
router.post('/integrations/:id/delete', isAdminAuthenticated, cicdController.delete);

// Integration Actions
router.post('/integrations/:id/test', isAdminAuthenticated, cicdController.testConnection);
router.get('/integrations/:id/projects', isAdminAuthenticated, cicdController.getProjects);
router.get('/integrations/:id/pipelines', isAdminAuthenticated, cicdController.getPipelines);
router.post('/integrations/:id/trigger', isAdminAuthenticated, cicdController.triggerPipeline);
router.post('/integrations/:id/regenerate-secret', isAdminAuthenticated, cicdController.regenerateWebhookSecret);

// Pipeline Details
router.get('/integrations/:id/pipeline/:eventId', isAdminAuthenticated, cicdController.pipelineDetails);

// ==================== WAR ROOM COMMAND CENTER ====================
const warroomController = require('../controllers/admin/warroomController');

// Dashboard
router.get('/warroom', isAdminAuthenticated, warroomController.dashboard);

// Sessions
router.get('/warroom/sessions', isAdminAuthenticated, warroomController.sessions);
router.get('/warroom/sessions/create', isAdminAuthenticated, warroomController.createSession);
router.post('/warroom/sessions', isAdminAuthenticated, warroomController.storeSession);
router.get('/warroom/sessions/:id', isAdminAuthenticated, warroomController.showSession);
router.post('/warroom/sessions/:id/status', isAdminAuthenticated, warroomController.updateSessionStatus);
router.post('/warroom/sessions/:id/timeline', isAdminAuthenticated, warroomController.addTimelineEvent);
router.post('/warroom/sessions/:id/communicate', isAdminAuthenticated, warroomController.postCommunication);

// Migration Timeline
router.get('/warroom/timeline', isAdminAuthenticated, warroomController.migrationTimeline);

// Notification Channels
router.get('/warroom/notifications', isAdminAuthenticated, warroomController.notificationChannels);
router.get('/warroom/notifications/create', isAdminAuthenticated, warroomController.createChannel);
router.post('/warroom/notifications', isAdminAuthenticated, warroomController.storeChannel);
router.post('/warroom/notifications/:id/test', isAdminAuthenticated, warroomController.testChannel);
router.post('/warroom/notifications/:id/toggle', isAdminAuthenticated, warroomController.toggleChannel);
router.post('/warroom/notifications/:id/delete', isAdminAuthenticated, warroomController.deleteChannel);

// Approvals
router.get('/warroom/approvals', isAdminAuthenticated, warroomController.approvals);
router.get('/warroom/approvals/create', isAdminAuthenticated, warroomController.createApproval);
router.post('/warroom/approvals', isAdminAuthenticated, warroomController.storeApproval);
router.get('/warroom/approvals/:id', isAdminAuthenticated, warroomController.showApproval);
router.post('/warroom/approvals/:id/respond', isAdminAuthenticated, warroomController.respondToApproval);

// Real-time API
router.get('/warroom/api/events', isAdminAuthenticated, warroomController.getEvents);
router.post('/warroom/api/events/read', isAdminAuthenticated, warroomController.markEventsRead);
router.get('/warroom/api/cluster-health', isAdminAuthenticated, warroomController.getClusterHealth);
router.post('/warroom/api/broadcast-test', isAdminAuthenticated, warroomController.sendTestBroadcast);

// ==================== K8S NAT MANAGEMENT ====================
router.get('/k8s-nat', isAdminAuthenticated, adminController.k8sNatDashboard);
router.get('/k8s-nat/rules', isAdminAuthenticated, adminController.k8sNatRulesList);
router.get('/k8s-nat/rules/new', isAdminAuthenticated, adminController.k8sNatRuleNew);
router.post('/k8s-nat/rules', isAdminAuthenticated, adminController.k8sNatRuleCreate);
router.get('/k8s-nat/rules/:id', isAdminAuthenticated, adminController.k8sNatRuleView);
router.get('/k8s-nat/rules/:id/edit', isAdminAuthenticated, adminController.k8sNatRuleEdit);
router.post('/k8s-nat/rules/:id', isAdminAuthenticated, adminController.k8sNatRuleUpdate);
router.post('/k8s-nat/rules/:id/toggle', isAdminAuthenticated, adminController.k8sNatRuleToggle);
router.post('/k8s-nat/rules/:id/apply', isAdminAuthenticated, adminController.k8sNatRuleApply);
router.post('/k8s-nat/rules/:id/delete', isAdminAuthenticated, adminController.k8sNatRuleDelete);
// Port Forwards
router.get('/k8s-nat/port-forwards', isAdminAuthenticated, adminController.k8sPortForwardsList);
router.post('/k8s-nat/port-forwards/:id/stop', isAdminAuthenticated, adminController.k8sPortForwardStop);
// Ingress Rules
router.get('/k8s-nat/ingress', isAdminAuthenticated, adminController.k8sIngressRulesList);
router.get('/k8s-nat/ingress/new', isAdminAuthenticated, adminController.k8sIngressRuleNew);
router.post('/k8s-nat/ingress', isAdminAuthenticated, adminController.k8sIngressRuleCreate);
// Network Policies
router.get('/k8s-nat/network-policies', isAdminAuthenticated, adminController.k8sNetworkPoliciesList);
// Activity Log
router.get('/k8s-nat/activity-log', isAdminAuthenticated, adminController.k8sNatActivityLog);

// ==================== SSL CERTIFICATE MANAGER ====================
router.get('/ssl', isAdminAuthenticated, adminController.sslDashboard);
router.get('/ssl/certificates', isAdminAuthenticated, adminController.sslCertificatesList);
router.get('/ssl/certificates/new', isAdminAuthenticated, adminController.sslCertificateNew);
router.post('/ssl/certificates', isAdminAuthenticated, adminController.sslCertificateCreate);
router.get('/ssl/certificates/:id', isAdminAuthenticated, adminController.sslCertificateView);
router.post('/ssl/certificates/:id/renew', isAdminAuthenticated, adminController.sslCertificateRenew);
router.post('/ssl/certificates/:id/delete', isAdminAuthenticated, adminController.sslCertificateDelete);
router.post('/ssl/check-remote', isAdminAuthenticated, adminController.sslCheckRemote);
router.get('/ssl/expiring', isAdminAuthenticated, adminController.sslExpiringList);
router.get('/ssl/acme-accounts', isAdminAuthenticated, adminController.sslAcmeAccounts);
router.get('/ssl/renewal-log', isAdminAuthenticated, adminController.sslRenewalLog);

// ==================== API KEY MANAGEMENT ====================
router.get('/api-keys', isAdminAuthenticated, adminController.apiKeysDashboard);
router.get('/api-keys/list', isAdminAuthenticated, adminController.apiKeysList);
router.get('/api-keys/usage-logs', isAdminAuthenticated, adminController.apiUsageLogs);
router.get('/api-keys/scopes', isAdminAuthenticated, adminController.apiScopesList);
router.get('/api-keys/:id', isAdminAuthenticated, adminController.apiKeyView);
router.post('/api-keys/:id/revoke', isAdminAuthenticated, adminController.apiKeyRevoke);
router.post('/api-keys/:id/delete', isAdminAuthenticated, adminController.apiKeyDelete);

// ==================== WEBHOOK MANAGEMENT ====================
router.get('/webhooks', isAdminAuthenticated, adminController.webhooksDashboard);
router.get('/webhooks/list', isAdminAuthenticated, adminController.webhooksList);
router.get('/webhooks/deliveries', isAdminAuthenticated, adminController.webhookDeliveries);
router.get('/webhooks/event-types', isAdminAuthenticated, adminController.webhookEventTypes);
router.post('/webhooks/:id/delete', isAdminAuthenticated, adminController.webhookDelete);
router.post('/webhooks/process-retries', isAdminAuthenticated, adminController.webhookProcessRetries);

// ==================== BACKUP MANAGEMENT ====================
router.get('/backups', isAdminAuthenticated, adminController.backupDashboard);
router.get('/backups/list', isAdminAuthenticated, adminController.backupsList);
router.get('/backups/schedules', isAdminAuthenticated, adminController.backupSchedules);
router.get('/backups/storage', isAdminAuthenticated, adminController.backupStorageProviders);
router.get('/backups/restores', isAdminAuthenticated, adminController.backupRestores);
router.get('/backups/logs', isAdminAuthenticated, adminController.backupLogs);
router.post('/backups/:id/delete', isAdminAuthenticated, adminController.backupDelete);
router.post('/backups/run-retention', isAdminAuthenticated, adminController.backupRunRetention);
router.post('/backups/schedules/:id/toggle', isAdminAuthenticated, adminController.backupToggleSchedule);

module.exports = router;

