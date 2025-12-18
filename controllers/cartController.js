const db = require('../config/database');
const { sendEmail } = require('../services/emailService');
const { logActivity } = require('../services/activityLogService');

// NOTE: This is a placeholder. Extract the actual logic from server.js lines ~320-620

const cartController = {
    // View cart
    viewCart: async (req, res) => {
        try {
            let cartItems = [];
            let subtotal = 0;

            if (req.session.userId) {
                // Get cart from database for logged-in users
                const [items] = await db.query(
                    `SELECT c.*, p.name, p.slug, p.price, p.price_type, p.short_description, p.features,
                            cat.name as category_name, cat.slug as category_slug
                     FROM cart c
                     JOIN products p ON c.product_id = p.id
                     LEFT JOIN product_categories cat ON p.category_id = cat.id
                     WHERE c.user_id = ?`,
                    [req.session.userId]
                );
                cartItems = items;
            } else {
                // Get cart from session for guests
                const sessionCart = req.session.cart || [];
                if (sessionCart.length > 0) {
                    const productIds = sessionCart.map(item => item.product_id);
                    const [products] = await db.query(
                        `SELECT p.*, cat.name as category_name, cat.slug as category_slug
                         FROM products p
                         LEFT JOIN product_categories cat ON p.category_id = cat.id
                         WHERE p.id IN (?)`,
                        [productIds]
                    );
                    cartItems = products.map(p => {
                        const cartItem = sessionCart.find(c => c.product_id === p.id);
                        return { ...p, quantity: cartItem?.quantity || 1, custom_requirements: cartItem?.custom_requirements };
                    });
                }
            }

            // Calculate subtotal
            cartItems.forEach(item => {
                subtotal += parseFloat(item.price) * (item.quantity || 1);
            });

            res.render('cart', {
                pageTitle: 'Shopping Cart',
                cartItems,
                subtotal,
                user: req.session.userId ? {
                    id: req.session.userId,
                    email: req.session.userEmail,
                    name: req.session.userName
                } : null
            });
        } catch (error) {
            console.error('Error loading cart:', error);
            res.render('cart', {
                pageTitle: 'Shopping Cart',
                cartItems: [],
                subtotal: 0,
                user: null
            });
        }
    },

    // Add to cart
    addToCart: async (req, res) => {
        try {
            const productId = parseInt(req.params.productId);

            // Verify product exists and is active
            const [products] = await db.query(
                'SELECT * FROM products WHERE id = ? AND status = ?',
                [productId, 'active']
            );

            if (products.length === 0) {
                req.flash('error', 'Product not found');
                return res.redirect('/products');
            }

            if (req.session.userId) {
                // Add to database cart for logged-in users
                await db.query(
                    `INSERT INTO cart (user_id, product_id, quantity)
                     VALUES (?, ?, 1)
                     ON DUPLICATE KEY UPDATE quantity = quantity + 1`,
                    [req.session.userId, productId]
                );
            } else {
                // Add to session cart for guests
                if (!req.session.cart) req.session.cart = [];
                const existingItem = req.session.cart.find(item => item.product_id === productId);
                if (existingItem) {
                    existingItem.quantity += 1;
                } else {
                    req.session.cart.push({ product_id: productId, quantity: 1 });
                }
            }

            req.flash('success', 'Product added to cart!');
            res.redirect('/cart');
        } catch (error) {
            console.error('Error adding to cart:', error);
            req.flash('error', 'Failed to add product to cart');
            res.redirect('/products');
        }
    },

    // Update cart quantity
    updateCart: async (req, res) => {
        try {
            const productId = parseInt(req.params.productId);
            const quantity = parseInt(req.body.quantity);

            if (quantity < 1) {
                return res.redirect('/cart/remove/' + productId);
            }

            if (req.session.userId) {
                await db.query(
                    'UPDATE cart SET quantity = ? WHERE user_id = ? AND product_id = ?',
                    [quantity, req.session.userId, productId]
                );
            } else {
                const item = (req.session.cart || []).find(c => c.product_id === productId);
                if (item) item.quantity = quantity;
            }

            res.redirect('/cart');
        } catch (error) {
            console.error('Error updating cart:', error);
            req.flash('error', 'Failed to update cart');
            res.redirect('/cart');
        }
    },

    // Remove from cart
    removeFromCart: async (req, res) => {
        try {
            const productId = parseInt(req.params.productId);

            if (req.session.userId) {
                await db.query(
                    'DELETE FROM cart WHERE user_id = ? AND product_id = ?',
                    [req.session.userId, productId]
                );
            } else {
                req.session.cart = (req.session.cart || []).filter(c => c.product_id !== productId);
            }

            req.flash('success', 'Item removed from cart');
            res.redirect('/cart');
        } catch (error) {
            console.error('Error removing from cart:', error);
            req.flash('error', 'Failed to remove item');
            res.redirect('/cart');
        }
    },

    // Checkout page
    checkout: async (req, res) => {
        try {
            // Get cart items from database
            const [cartItems] = await db.query(
                `SELECT c.*, p.name, p.slug, p.price, p.price_type, p.short_description,
                        cat.name as category_name
                 FROM cart c
                 JOIN products p ON c.product_id = p.id
                 LEFT JOIN product_categories cat ON p.category_id = cat.id
                 WHERE c.user_id = ?`,
                [req.session.userId]
            );

            if (cartItems.length === 0) {
                req.flash('error', 'Your cart is empty');
                return res.redirect('/cart');
            }

            // Calculate totals
            let subtotal = 0;
            cartItems.forEach(item => {
                subtotal += parseFloat(item.price) * (item.quantity || 1);
            });

            // Get tax rate from settings
            const [settings] = await db.query(
                "SELECT setting_value FROM site_settings WHERE setting_key = 'tax_rate'"
            );
            const taxRate = settings.length > 0 ? parseFloat(settings[0].setting_value) : 0;
            const tax = subtotal * (taxRate / 100);
            const total = subtotal + tax;

            res.render('checkout', {
                pageTitle: 'Checkout',
                cartItems,
                subtotal,
                tax,
                taxRate,
                total,
                user: {
                    id: req.session.userId,
                    email: req.session.userEmail,
                    name: req.session.userName
                }
            });
        } catch (error) {
            console.error('Error loading checkout:', error);
            req.flash('error', 'Failed to load checkout');
            res.redirect('/cart');
        }
    },

    // Process order
    processOrder: async (req, res) => {
        try {
            const { notes } = req.body;
            const userId = req.session.userId;

            // Get cart items
            const [cartItems] = await db.query(
                `SELECT c.*, p.name, p.price, p.price_type, p.short_description
                 FROM cart c
                 JOIN products p ON c.product_id = p.id
                 WHERE c.user_id = ?`,
                [userId]
            );

            if (cartItems.length === 0) {
                req.flash('error', 'Your cart is empty');
                return res.redirect('/cart');
            }

            // Calculate totals
            let subtotal = 0;
            cartItems.forEach(item => {
                subtotal += parseFloat(item.price) * (item.quantity || 1);
            });

            // Get tax rate
            const [settings] = await db.query(
                "SELECT setting_value FROM site_settings WHERE setting_key = 'tax_rate'"
            );
            const taxRate = settings.length > 0 ? parseFloat(settings[0].setting_value) : 0;
            const tax = subtotal * (taxRate / 100);
            const total = subtotal + tax;

            // Generate order number
            const orderNumber = 'ORD-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2, 6).toUpperCase();

            // Create order
            const [orderResult] = await db.query(
                `INSERT INTO orders (order_number, user_id, subtotal, tax, total, notes, status)
                 VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
                [orderNumber, userId, subtotal, tax, total, notes]
            );

            const orderId = orderResult.insertId;

            // Add order items
            for (const item of cartItems) {
                await db.query(
                    `INSERT INTO order_items (order_id, product_id, product_name, product_description, quantity, unit_price, total_price, custom_requirements)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        orderId,
                        item.product_id,
                        item.name,
                        item.short_description,
                        item.quantity || 1,
                        item.price,
                        parseFloat(item.price) * (item.quantity || 1),
                        item.custom_requirements
                    ]
                );
            }

            // Generate invoice number
            const invoiceNumber = 'INV-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2, 6).toUpperCase();

            // Create invoice
            const dueDate = new Date();
            dueDate.setDate(dueDate.getDate() + 7); // Due in 7 days

            const [invoiceResult] = await db.query(
                `INSERT INTO invoices (invoice_number, user_id, amount, due_date, status, notes)
                 VALUES (?, ?, ?, ?, 'unpaid', ?)`,
                [invoiceNumber, userId, total, dueDate, 'Auto-generated from Order #' + orderNumber]
            );

            const invoiceId = invoiceResult.insertId;

            // Link invoice to order
            await db.query(
                'UPDATE orders SET invoice_id = ? WHERE id = ?',
                [invoiceId, orderId]
            );

            // Clear cart
            await db.query('DELETE FROM cart WHERE user_id = ?', [userId]);

            // Log activity
            await logActivity(userId, 'order_create', `Order ${orderNumber} created`, req.ip, req.get('user-agent'));

            // Redirect to order confirmation
            res.redirect('/client/orders/' + orderId + '?new=1');
        } catch (error) {
            console.error('Error processing order:', error);
            req.flash('error', 'Failed to process order. Please try again.');
            res.redirect('/checkout');
        }
    }
};

module.exports = cartController;

