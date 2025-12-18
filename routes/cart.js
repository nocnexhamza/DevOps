const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const { isAuthenticated } = require('../middleware/auth');

// View cart
router.get('/', cartController.viewCart);

// Add to cart
router.get('/add/:productId', cartController.addToCart);

// Update cart quantity
router.post('/update/:productId', cartController.updateCart);

// Remove from cart
router.get('/remove/:productId', cartController.removeFromCart);

// Checkout page (requires login)
router.get('/checkout', isAuthenticated, cartController.checkout);

// Process order
router.post('/checkout', isAuthenticated, cartController.processOrder);

module.exports = router;

