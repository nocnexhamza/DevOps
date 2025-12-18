const express = require('express');
const router = express.Router();
const clientAuth = require('../middleware/clientAuth');

// Import controllers
const dashboardController = require('../controllers/client/dashboardController');
const projectsController = require('../controllers/client/projectsController');
const invoicesController = require('../controllers/client/invoicesController');
const paymentsController = require('../controllers/client/paymentsController');
const ticketsController = require('../controllers/client/ticketsController');
const servicesController = require('../controllers/client/servicesController');
const documentsController = require('../controllers/client/documentsController');
const profileController = require('../controllers/client/profileController');

// Apply authentication middleware to all routes
router.use(clientAuth);

// Dashboard
router.get('/dashboard', dashboardController.getDashboard);

// Projects
router.get('/projects', projectsController.listProjects);
router.get('/projects/:id', projectsController.viewProject);
router.get('/projects/:id/files', projectsController.getProjectFiles);

// Invoices
router.get('/invoices', invoicesController.listInvoices);
router.get('/invoices/:id', invoicesController.viewInvoice);
router.get('/invoices/:id/download', invoicesController.downloadInvoice);

// Payments
router.get('/payments', paymentsController.listPayments);
router.get('/payments/:id', paymentsController.viewPayment);

// Support Tickets
router.get('/tickets', ticketsController.listTickets);
router.get('/tickets/create', ticketsController.showCreateForm);
router.post('/tickets', ticketsController.createTicket);
router.get('/tickets/:id', ticketsController.viewTicket);
router.post('/tickets/:id/reply', ticketsController.addReply);

// Services
router.get('/services', servicesController.listServices);
router.get('/services/:id', servicesController.viewService);

// Documents
router.get('/documents', documentsController.listDocuments);
router.get('/documents/:id/download', documentsController.downloadDocument);

// Profile
router.get('/profile', profileController.viewProfile);
router.post('/profile/update', profileController.updateProfile);
router.post('/profile/change-password', profileController.changePassword);

module.exports = router;