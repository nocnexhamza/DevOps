const express = require('express');
const router = express.Router();
const db = require('../config/database');
const publicController = require('../controllers/publicController');

// Home page
router.get('/', publicController.home);

// Services Overview Page (public - no ordering)
router.get('/services', publicController.servicesOverview);

// Products Page (public - with ordering capability)
router.get('/products', publicController.products);

// Redirect old service detail URLs to products
router.get('/services/:slug', publicController.redirectServiceToProduct);

// Product detail page
router.get('/products/:slug', publicController.productDetail);

// Contact page
router.get('/contact', publicController.contact);
router.post('/contact', publicController.contactSubmit);

// About page
router.get('/about', publicController.about);

// Pricing page
router.get('/pricing', publicController.pricing);

// Portfolio page
router.get('/portfolio', publicController.portfolio);

// Careers page
router.get('/careers', publicController.careers);

// Terms page
router.get('/terms', publicController.terms);

// Privacy page
router.get('/privacy', publicController.privacy);

// Refund page
router.get('/refund', publicController.refund);

// Cookies page
router.get('/cookies', publicController.cookies);

// Support page
router.get('/support', publicController.support);

// Payment methods page
router.get('/payment-methods', publicController.paymentMethods);

// Legacy knowledge-base URL redirect to new knowledgebase
router.get('/knowledge-base', (req, res) => {
    // Permanent redirect for SEO
    res.redirect(301, '/knowledgebase');
});

// Sitemap
router.get('/sitemap.xml', publicController.sitemap);

module.exports = router;

