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

module.exports = router;

