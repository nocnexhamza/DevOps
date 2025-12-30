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

// Kubernetes hosting routes
router.use('/kubernetes', isAuthenticated, clientK8sRoutes);

module.exports = router;

