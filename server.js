// Load environment variables FIRST
require('dotenv').config();

const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const nodemailer = require('nodemailer');
const session = require('express-session');
const flash = require('connect-flash');
const bcrypt = require('bcryptjs');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const db = require('./config/database');
const { isAuthenticated, isAdmin, redirectIfAuthenticated } = require('./middleware/auth');
const csrf = require('csurf');
const multer = require('multer');

// Multer configuration for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'public/images/');
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, file.fieldname + '-' + uniqueSuffix + ext);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: function (req, file, cb) {
        const allowedTypes = /jpeg|jpg|png|gif|svg|ico/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        if (extname && mimetype) {
            return cb(null, true);
        }
        cb(new Error('Only image files are allowed!'));
    }
});

const app = express();
const PORT = process.env.PORT || 3000;

// Trust proxy for AWS/nginx (required for rate limiting & secure cookies behind load balancer)
app.set('trust proxy', 1);

// ==================== SECURITY MIDDLEWARE ====================

// Helmet - Security headers (configured for EJS with inline scripts)
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", "cdn.jsdelivr.net", "cdnjs.cloudflare.com"],
            styleSrc: ["'self'", "'unsafe-inline'", "cdn.jsdelivr.net", "cdnjs.cloudflare.com", "fonts.googleapis.com"],
            fontSrc: ["'self'", "cdnjs.cloudflare.com", "fonts.gstatic.com"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'"]
        }
    },
    crossOriginEmbedderPolicy: false
}));

// Rate limiting - General requests
const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.',
    standardHeaders: true,
    legacyHeaders: false
});

// Rate limiting - Auth routes (stricter)
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // Limit each IP to 10 login attempts per 15 minutes
    message: 'Too many login attempts, please try again after 15 minutes.',
    standardHeaders: true,
    legacyHeaders: false
});

// Apply general rate limiter to all requests
app.use(generalLimiter);

// ==================== BODY PARSERS & STATIC FILES ====================

app.use(cookieParser());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static('public'));

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ==================== SESSION CONFIGURATION ====================

// Session timeout settings (in milliseconds)
const CLIENT_SESSION_TIMEOUT = 30 * 60 * 1000;  // 30 minutes for clients
const ADMIN_SESSION_TIMEOUT = 15 * 60 * 1000;   // 15 minutes for admins

app.use(session({
    secret: process.env.SESSION_SECRET || 'fallback-secret-change-in-production',
    resave: false,
    saveUninitialized: false,
    rolling: true,  // Reset session expiry on each request (activity extends session)
    cookie: {
        maxAge: CLIENT_SESSION_TIMEOUT,
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax'
    }
}));

// Flash messages
app.use(flash());

// ==================== SESSION ACTIVITY TRACKING ====================

// Track last activity and enforce session timeout
app.use((req, res, next) => {
    const now = Date.now();

    // Check client session timeout
    if (req.session && req.session.userId) {
        const lastActivity = req.session.lastActivity || now;
        const timeout = CLIENT_SESSION_TIMEOUT;

        if (now - lastActivity > timeout) {
            // Session expired due to inactivity
            req.session.destroy((err) => {
                return res.redirect('/login?expired=1');
            });
            return;
        }
        req.session.lastActivity = now;
    }

    // Check admin session timeout (shorter for security)
    if (req.session && req.session.adminId) {
        const lastAdminActivity = req.session.lastAdminActivity || now;
        const adminTimeout = ADMIN_SESSION_TIMEOUT;

        if (now - lastAdminActivity > adminTimeout) {
            // Admin session expired
            req.session.destroy((err) => {
                return res.redirect('/admin/login?expired=1');
            });
            return;
        }
        req.session.lastAdminActivity = now;
    }

    next();
});

// ==================== CSRF PROTECTION ====================

// Setup CSRF protection using csurf
const csrfProtection = csrf({
    cookie: false, // Use session-based CSRF
    value: (req) => {
        // Check header first, then body, then query
        return req.headers['x-csrf-token'] || req.body._csrf || req.query._csrf;
    }
});

// ==================== GLOBAL VARIABLES FOR VIEWS ====================

app.use((req, res, next) => {
    res.locals.success = req.flash('success');
    res.locals.error = req.flash('error');
    res.locals.info = req.flash('info');
    res.locals.user = req.session.userId ? {
        id: req.session.userId,
        email: req.session.userEmail,
        name: req.session.userName,
        role: req.session.role
    } : null;
    // Pass impersonation status to views
    res.locals.impersonatedBy = req.session.impersonatedBy || null;
    next();
});

// Apply CSRF protection to all routes and make token available
app.use(csrfProtection);
app.use((req, res, next) => {
    res.locals.csrfToken = req.csrfToken();
    next();
});

// ==================== EMAIL TRANSPORTER ====================

const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: process.env.SMTP_PORT || 587,
    secure: false,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
});

// ==================== API ENDPOINTS ====================

// Keep-alive endpoint to extend session (called by client-side inactivity warning)
app.get('/api/keep-alive', (req, res) => {
    if (req.session) {
        req.session.lastActivity = Date.now();
        req.session.lastAdminActivity = Date.now();
        res.json({ success: true, message: 'Session extended' });
    } else {
        res.status(401).json({ success: false, message: 'No active session' });
    }
});

// ==================== PUBLIC ROUTES ====================

app.get('/', (req, res) => {
    res.render('index', { pageTitle: 'Home' });
});

// Services Overview Page (public - no ordering)
app.get('/services', (req, res) => {
    res.render('services-overview', {
        pageTitle: 'Services',
        user: req.session.user || null
    });
});

// Products Page (public - with ordering capability)
app.get('/products', async (req, res) => {
    try {
        // Get all active categories
        const [categories] = await db.query(
            'SELECT * FROM product_categories WHERE status = ? ORDER BY display_order ASC',
            ['active']
        );

        // Get all active products
        const [products] = await db.query(
            `SELECT p.*, c.name as category_name, c.slug as category_slug
             FROM products p
             LEFT JOIN product_categories c ON p.category_id = c.id
             WHERE p.status = ?
             ORDER BY p.is_featured DESC, p.display_order ASC`,
            ['active']
        );

        // Get category filter from query
        const categoryFilter = req.query.category || 'all';

        res.render('services', {
            pageTitle: 'Products & Services',
            categories,
            products,
            categoryFilter,
            user: req.session.user || null
        });
    } catch (error) {
        console.error('Error loading products:', error);
        res.render('services', {
            pageTitle: 'Products & Services',
            categories: [],
            products: [],
            categoryFilter: 'all',
            user: req.session.user || null
        });
    }
});

// Redirect old service detail URLs to products
app.get('/services/:slug', (req, res) => {
    res.redirect('/products/' + req.params.slug);
});

// Product detail page
app.get('/products/:slug', async (req, res) => {
    try {
        const [products] = await db.query(
            `SELECT p.*, c.name as category_name, c.slug as category_slug
             FROM products p
             LEFT JOIN product_categories c ON p.category_id = c.id
             WHERE p.slug = ? AND p.status = ?`,
            [req.params.slug, 'active']
        );

        if (products.length === 0) {
            return res.status(404).render('404', { pageTitle: 'Not Found' });
        }

        const product = products[0];

        // Get related products from same category
        const [relatedProducts] = await db.query(
            `SELECT * FROM products
             WHERE category_id = ? AND id != ? AND status = ?
             ORDER BY is_featured DESC, display_order ASC LIMIT 3`,
            [product.category_id, product.id, 'active']
        );

        res.render('service-detail', {
            pageTitle: product.name,
            product,
            relatedProducts,
            user: req.session.user || null
        });
    } catch (error) {
        console.error('Error loading product detail:', error);
        res.status(500).render('error', { pageTitle: 'Error', message: 'Unable to load product' });
    }
});

// ==================== SHOPPING CART ROUTES ====================

// View cart
app.get('/cart', async (req, res) => {
    try {
        let cartItems = [];
        let subtotal = 0;

        if (req.session.user) {
            // Get cart from database for logged-in users
            const [items] = await db.query(
                `SELECT c.*, p.name, p.slug, p.price, p.price_type, p.short_description, p.features,
                        cat.name as category_name, cat.slug as category_slug
                 FROM cart c
                 JOIN products p ON c.product_id = p.id
                 LEFT JOIN product_categories cat ON p.category_id = cat.id
                 WHERE c.user_id = ?`,
                [req.session.user.id]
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
            user: req.session.user || null
        });
    } catch (error) {
        console.error('Error loading cart:', error);
        res.render('cart', {
            pageTitle: 'Shopping Cart',
            cartItems: [],
            subtotal: 0,
            user: req.session.user || null
        });
    }
});

// Add to cart
app.get('/cart/add/:productId', async (req, res) => {
    try {
        const productId = parseInt(req.params.productId);

        // Verify product exists and is active
        const [products] = await db.query(
            'SELECT * FROM products WHERE id = ? AND status = ?',
            [productId, 'active']
        );

        if (products.length === 0) {
            req.flash('error', 'Product not found');
            return res.redirect('/services');
        }

        if (req.session.user) {
            // Add to database cart for logged-in users
            await db.query(
                `INSERT INTO cart (user_id, product_id, quantity)
                 VALUES (?, ?, 1)
                 ON DUPLICATE KEY UPDATE quantity = quantity + 1`,
                [req.session.user.id, productId]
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
        res.redirect('/services');
    }
});

// Update cart quantity
app.post('/cart/update/:productId', async (req, res) => {
    try {
        const productId = parseInt(req.params.productId);
        const quantity = parseInt(req.body.quantity);

        if (quantity < 1) {
            return res.redirect('/cart/remove/' + productId);
        }

        if (req.session.user) {
            await db.query(
                'UPDATE cart SET quantity = ? WHERE user_id = ? AND product_id = ?',
                [quantity, req.session.user.id, productId]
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
});

// Remove from cart
app.get('/cart/remove/:productId', async (req, res) => {
    try {
        const productId = parseInt(req.params.productId);

        if (req.session.user) {
            await db.query(
                'DELETE FROM cart WHERE user_id = ? AND product_id = ?',
                [req.session.user.id, productId]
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
});

// Checkout page (requires login)
app.get('/checkout', isAuthenticated, async (req, res) => {
    try {
        // Get cart items from database
        const [cartItems] = await db.query(
            `SELECT c.*, p.name, p.slug, p.price, p.price_type, p.short_description,
                    cat.name as category_name
             FROM cart c
             JOIN products p ON c.product_id = p.id
             LEFT JOIN product_categories cat ON p.category_id = cat.id
             WHERE c.user_id = ?`,
            [req.session.user.id]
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
            user: req.session.user,
            success: req.flash('success'),
            error: req.flash('error')
        });
    } catch (error) {
        console.error('Error loading checkout:', error);
        req.flash('error', 'Failed to load checkout');
        res.redirect('/cart');
    }
});

// Process order
app.post('/checkout', isAuthenticated, async (req, res) => {
    try {
        const { notes } = req.body;
        const userId = req.session.user.id;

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

        // Redirect to order confirmation
        res.redirect('/client/orders/' + orderId + '?new=1');
    } catch (error) {
        console.error('Error processing order:', error);
        req.flash('error', 'Failed to process order. Please try again.');
        res.redirect('/checkout');
    }
});

// ==================== CLIENT ORDERS ROUTES ====================

// Client orders list
app.get('/client/orders', isAuthenticated, async (req, res) => {
    try {
        const [orders] = await db.query(
            `SELECT o.*,
                    (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) as item_count
             FROM orders o
             WHERE o.user_id = ?
             ORDER BY o.created_at DESC`,
            [req.session.user.id]
        );

        res.render('client/orders', {
            pageTitle: 'My Orders',
            orders,
            user: req.session.user,
            success: req.flash('success'),
            error: req.flash('error')
        });
    } catch (error) {
        console.error('Error loading orders:', error);
        req.flash('error', 'Failed to load orders');
        res.redirect('/client/dashboard');
    }
});

// Client order detail
app.get('/client/orders/:id', isAuthenticated, async (req, res) => {
    try {
        const [orders] = await db.query(
            `SELECT o.*, i.invoice_number
             FROM orders o
             LEFT JOIN invoices i ON o.invoice_id = i.id
             WHERE o.id = ? AND o.user_id = ?`,
            [req.params.id, req.session.user.id]
        );

        if (orders.length === 0) {
            req.flash('error', 'Order not found');
            return res.redirect('/client/orders');
        }

        const order = orders[0];

        // Get order items
        const [orderItems] = await db.query(
            'SELECT * FROM order_items WHERE order_id = ?',
            [order.id]
        );

        const isNew = req.query.new === '1';

        res.render('client/order-detail', {
            pageTitle: 'Order #' + order.order_number,
            order,
            orderItems,
            isNew,
            user: req.session.user,
            success: req.flash('success'),
            error: req.flash('error')
        });
    } catch (error) {
        console.error('Error loading order:', error);
        req.flash('error', 'Failed to load order');
        res.redirect('/client/orders');
    }
});

app.get('/about', (req, res) => {
    res.render('about', { pageTitle: 'About' });
});

app.get('/pricing', (req, res) => {
    res.render('pricing', { pageTitle: 'Pricing' });
});

app.get('/contact', (req, res) => {
    res.render('contact', { pageTitle: 'Contact' });
});

app.get('/support', (req, res) => {
    res.render('support', { pageTitle: 'Support' });
});

// Redirect old knowledge-base URL to new unified knowledgebase
app.get('/knowledge-base', (req, res) => {
    res.redirect('/knowledgebase');
});

app.get('/addons', (req, res) => {
    res.render('addons', { pageTitle: 'Addons' });
});

app.get('/blog', (req, res) => {
    res.render('blog', { pageTitle: 'Blog' });
});

app.get('/portfolio', (req, res) => {
    res.render('portfolio', { pageTitle: 'Portfolio' });
});

app.get('/careers', (req, res) => {
    res.render('careers', { pageTitle: 'Careers' });
});

app.get('/terms', (req, res) => {
    res.render('terms', { pageTitle: 'Terms & Conditions' });
});

app.get('/privacy', (req, res) => {
    res.render('privacy', { pageTitle: 'Privacy Policy' });
});

app.get('/cookies', (req, res) => {
    res.render('cookies', { pageTitle: 'Cookie Policy' });
});

app.get('/refund', (req, res) => {
    res.render('refund', { pageTitle: 'Refund Policy' });
});

app.get('/payment-methods', async (req, res) => {
    // Get payment settings from database
    let settings = {};
    try {
        const [rows] = await db.query("SELECT setting_key, setting_value FROM site_settings WHERE setting_group = 'payment'");
        rows.forEach(row => {
            settings[row.setting_key] = row.setting_value;
        });
    } catch (e) {
        // Default values if table doesn't exist
        settings = {
            payment_jazzcash_enabled: 'true',
            payment_jazzcash_name: 'Code0.space',
            payment_jazzcash_number: '0310-5907981',
            payment_easypaisa_enabled: 'true',
            payment_easypaisa_name: 'Code0.space',
            payment_easypaisa_number: '0310-5907981',
            payment_bank_enabled: 'false',
            payment_notes_email: 'info@code0.space',
            payment_notes_phone: '+92 336 5032557'
        };
    }
    res.render('payment-methods', { pageTitle: 'Payment Methods', settings });
});

// Contact form handler (with CSRF protection)
app.post('/contact', async (req, res) => {
    const { name, email, message } = req.body;

    const mailOptions = {
        from: process.env.SMTP_FROM || 'noreply@code0.space',
        replyTo: email,
        to: process.env.SMTP_USER || 'info@code0.space',
        subject: 'New Contact Form Submission from Code0.space',
        html: `
            <h2>New Contact Form Submission</h2>
            <p><strong>Name:</strong> ${name}</p>
            <p><strong>Email:</strong> ${email}</p>
            <p><strong>Message:</strong></p>
            <p>${message}</p>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        res.json({ success: true, message: 'Message sent successfully!' });
    } catch (error) {
        console.error('Email error:', error);
        res.json({ success: false, message: 'Error sending message. Please try again.' });
    }
});

// ==================== CLIENT AREA ROUTES ====================

// Login Page
app.get('/client/login', redirectIfAuthenticated, (req, res) => {
    res.render('client/login', { pageTitle: 'Client Login' });
});

// Register Page
app.get('/client/register', redirectIfAuthenticated, (req, res) => {
    res.render('client/register', { pageTitle: 'Register' });
});

// Register POST (with rate limiting and CSRF protection)
app.post('/client/register', authLimiter, async (req, res) => {
    const { full_name, email, password, company_name, phone } = req.body;

    try {
        // Check if user already exists
        const [existingUsers] = await db.query('SELECT * FROM users WHERE email = ?', [email]);

        if (existingUsers.length > 0) {
            req.flash('error', 'Email already registered');
            return res.redirect('/client/register');
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Insert new user
        await db.query(
            'INSERT INTO users (full_name, email, password, company_name, phone, role, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [full_name, email, hashedPassword, company_name || null, phone || null, 'client', 'active']
        );

        req.flash('success', 'Registration successful! Please login.');
        res.redirect('/client/login');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Registration failed. Please try again.');
        res.redirect('/client/register');
    }
});

// Login POST (with rate limiting and CSRF protection)
app.post('/client/login', authLimiter, async (req, res) => {
    const { email, password } = req.body;

    try {
        const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);

        if (users.length === 0) {
            req.flash('error', 'Invalid email or password');
            return res.redirect('/client/login');
        }

        const user = users[0];
        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            req.flash('error', 'Invalid email or password');
            return res.redirect('/client/login');
        }

        if (user.status !== 'active') {
            req.flash('error', 'Your account is suspended. Please contact support.');
            return res.redirect('/client/login');
        }

        // Set session
        req.session.userId = user.id;
        req.session.userEmail = user.email;
        req.session.userName = user.full_name;
        req.session.role = user.role;

        // Log activity
        await db.query(
            'INSERT INTO activity_logs (user_id, action, description) VALUES (?, ?, ?)',
            [user.id, 'login', 'User logged in']
        );

        req.flash('success', 'Welcome back!');
        res.redirect('/client/dashboard');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Login failed. Please try again.');
        res.redirect('/client/login');
    }
});

// Dashboard
app.get('/client/dashboard', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;

        // Get project statistics
        const [totalProjects] = await db.query(
            'SELECT COUNT(*) as count FROM projects WHERE user_id = ?',
            [userId]
        );
        const [activeProjects] = await db.query(
            'SELECT COUNT(*) as count FROM projects WHERE user_id = ? AND status = "in_progress"',
            [userId]
        );

        // Get invoice statistics
        const [totalInvoices] = await db.query(
            'SELECT COUNT(*) as count FROM invoices WHERE user_id = ?',
            [userId]
        );
        const [unpaidInvoices] = await db.query(
            'SELECT COUNT(*) as count FROM invoices WHERE user_id = ? AND status = "unpaid"',
            [userId]
        );

        // Get ticket statistics
        const [totalTickets] = await db.query(
            'SELECT COUNT(*) as count FROM support_tickets WHERE user_id = ?',
            [userId]
        );
        const [openTickets] = await db.query(
            'SELECT COUNT(*) as count FROM support_tickets WHERE user_id = ? AND status = "open"',
            [userId]
        );

        // Get services count
        const [totalServices] = await db.query(
            'SELECT COUNT(*) as count FROM services WHERE user_id = ? AND status = "active"',
            [userId]
        );

        // Get recent projects
        const [recentProjects] = await db.query(
            'SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC LIMIT 5',
            [userId]
        );

        // Get recent invoices
        const [recentInvoices] = await db.query(
            'SELECT * FROM invoices WHERE user_id = ? ORDER BY created_at DESC LIMIT 5',
            [userId]
        );

        // Get notifications (empty array if no notifications table)
        let notifications = [];
        try {
            const [notifs] = await db.query(
                'SELECT * FROM notifications WHERE user_id = ? AND is_read = 0 ORDER BY created_at DESC LIMIT 5',
                [userId]
            );
            notifications = notifs;
        } catch (e) {
            // Notifications table might not exist, use empty array
            notifications = [];
        }

        res.render('client/dashboard', {
            pageTitle: 'Dashboard',
            stats: {
                projects: {
                    total: totalProjects[0].count,
                    active: activeProjects[0].count
                },
                invoices: {
                    total: totalInvoices[0].count,
                    unpaid: unpaidInvoices[0].count
                },
                tickets: {
                    total: totalTickets[0].count,
                    open: openTickets[0].count
                },
                services: {
                    total: totalServices[0].count
                }
            },
            recentProjects,
            recentInvoices,
            notifications
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading dashboard');
        res.redirect('/client/login');
    }
});

// Projects Page
app.get('/client/projects', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const [projects] = await db.query(
            'SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC',
            [userId]
        );

        res.render('client/projects', {
            pageTitle: 'Projects',
            projects
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading projects');
        res.redirect('/client/dashboard');
    }
});

// Invoices Page
app.get('/client/invoices', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const [invoices] = await db.query(
            'SELECT * FROM invoices WHERE user_id = ? ORDER BY created_at DESC',
            [userId]
        );

        res.render('client/invoices', {
            pageTitle: 'Invoices',
            invoices
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading invoices');
        res.redirect('/client/dashboard');
    }
});

// Single Invoice View
app.get('/client/invoices/:id', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const invoiceId = req.params.id;

        const [invoices] = await db.query(
            'SELECT * FROM invoices WHERE id = ? AND user_id = ?',
            [invoiceId, userId]
        );

        if (invoices.length === 0) {
            req.flash('error', 'Invoice not found');
            return res.redirect('/client/invoices');
        }

        res.render('client/invoice-detail', {
            pageTitle: 'Invoice Details',
            invoice: invoices[0]
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading invoice');
        res.redirect('/client/invoices');
    }
});

// Tickets Page
app.get('/client/tickets', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const [tickets] = await db.query(
            'SELECT * FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC',
            [userId]
        );

        res.render('client/tickets', {
            pageTitle: 'Support Tickets',
            tickets
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading tickets');
        res.redirect('/client/dashboard');
    }
});

// New Ticket Form
app.get('/client/tickets/new', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const [projects] = await db.query(
            'SELECT id, project_name FROM projects WHERE user_id = ?',
            [userId]
        );

        res.render('client/ticket-new', {
            pageTitle: 'New Support Ticket',
            projects
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading form');
        res.redirect('/client/tickets');
    }
});

// Create Ticket POST (with CSRF protection)
app.post('/client/tickets/new', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const { subject, description, priority, category, project_id } = req.body;

        // Generate ticket number
        const ticketNumber = 'TKT-' + Date.now();

        await db.query(
            `INSERT INTO support_tickets
             (user_id, project_id, ticket_number, subject, description, priority, category, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'open')`,
            [userId, project_id || null, ticketNumber, subject, description, priority, category]
        );

        req.flash('success', 'Support ticket created successfully');
        res.redirect('/client/tickets');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error creating ticket');
        res.redirect('/client/tickets/new');
    }
});

// Single Ticket View
app.get('/client/tickets/:id', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const ticketId = req.params.id;

        const [tickets] = await db.query(
            'SELECT * FROM support_tickets WHERE id = ? AND user_id = ?',
            [ticketId, userId]
        );

        if (tickets.length === 0) {
            req.flash('error', 'Ticket not found');
            return res.redirect('/client/tickets');
        }

        // Get ticket replies
        const [replies] = await db.query(
            `SELECT r.*, u.full_name
             FROM ticket_replies r
             LEFT JOIN users u ON r.user_id = u.id
             WHERE r.ticket_id = ?
             ORDER BY r.created_at ASC`,
            [ticketId]
        );

        res.render('client/ticket-detail', {
            pageTitle: 'Ticket Details',
            ticket: tickets[0],
            replies
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading ticket');
        res.redirect('/client/tickets');
    }
});

// Services Page
app.get('/client/services', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const [services] = await db.query(
            'SELECT * FROM services WHERE user_id = ? ORDER BY created_at DESC',
            [userId]
        );

        res.render('client/services', {
            pageTitle: 'Services',
            services
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading services');
        res.redirect('/client/dashboard');
    }
});

// Payments Page
app.get('/client/payments', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        let payments = [];

        try {
            // Try to get payments - table might not exist or have different structure
            const [result] = await db.query(
                `SELECT p.*, i.invoice_number
                 FROM payments p
                 LEFT JOIN invoices i ON p.invoice_id = i.id
                 WHERE p.user_id = ?
                 ORDER BY p.id DESC`,
                [userId]
            );
            payments = result;
        } catch (dbError) {
            // If payments table doesn't exist or has errors, return empty array
            console.log('Payments table error (may not exist):', dbError.message);
            payments = [];
        }

        res.render('client/payments', {
            pageTitle: 'Payments',
            payments
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading payments');
        res.redirect('/client/dashboard');
    }
});

// Documents Page
app.get('/client/documents', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const [documents] = await db.query(
            `SELECT d.*, p.project_name
             FROM documents d
             LEFT JOIN projects p ON d.project_id = p.id
             WHERE d.user_id = ?
             ORDER BY d.uploaded_at DESC`,
            [userId]
        );

        res.render('client/documents', {
            pageTitle: 'Documents',
            documents
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading documents');
        res.redirect('/client/dashboard');
    }
});

// Profile Page
app.get('/client/profile', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const [users] = await db.query(
            'SELECT * FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0) {
            req.flash('error', 'User not found');
            return res.redirect('/client/dashboard');
        }

        // Get activity logs
        const [activities] = await db.query(
            'SELECT * FROM activity_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 10',
            [userId]
        );

        res.render('client/profile', {
            pageTitle: 'Profile',
            profile: users[0],
            activities
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading profile');
        res.redirect('/client/dashboard');
    }
});

// Update Profile POST (with CSRF protection)
app.post('/client/profile/update', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const { full_name, company_name, phone, address, city, country } = req.body;

        await db.query(
            `UPDATE users
             SET full_name = ?, company_name = ?, phone = ?, address = ?, city = ?, country = ?
             WHERE id = ?`,
            [full_name, company_name, phone, address, city, country, userId]
        );

        // Update session
        req.session.userName = full_name;

        // Log activity
        await db.query(
            'INSERT INTO activity_logs (user_id, action, description) VALUES (?, ?, ?)',
            [userId, 'profile_update', 'Profile information updated']
        );

        req.flash('success', 'Profile updated successfully');
        res.redirect('/client/profile');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error updating profile');
        res.redirect('/client/profile');
    }
});

// Change Password POST (with CSRF protection)
app.post('/client/profile/password', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const { current_password, new_password, confirm_password } = req.body;

        // Get current password hash
        const [users] = await db.query('SELECT password FROM users WHERE id = ?', [userId]);

        if (users.length === 0) {
            req.flash('error', 'User not found');
            return res.redirect('/client/profile');
        }

        // Verify current password
        const isMatch = await bcrypt.compare(current_password, users[0].password);
        if (!isMatch) {
            req.flash('error', 'Current password is incorrect');
            return res.redirect('/client/profile');
        }

        // Check if new passwords match
        if (new_password !== confirm_password) {
            req.flash('error', 'New passwords do not match');
            return res.redirect('/client/profile');
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(new_password, 10);

        // Update password
        await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId]);

        // Log activity
        await db.query(
            'INSERT INTO activity_logs (user_id, action, description) VALUES (?, ?, ?)',
            [userId, 'password_change', 'Password changed']
        );

        req.flash('success', 'Password changed successfully');
        res.redirect('/client/profile');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error changing password');
        res.redirect('/client/profile');
    }
});

// ==================== CLIENT SERVER ROUTES ====================

// Client Servers List
app.get('/client/servers', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const [servers] = await db.query(
            'SELECT * FROM client_servers WHERE user_id = ? ORDER BY created_at DESC',
            [userId]
        );

        res.render('client/servers/index', {
            pageTitle: 'My Servers',
            servers,
            success: req.flash('success')[0],
            error: req.flash('error')[0]
        });
    } catch (error) {
        console.error('Error loading servers:', error);
        req.flash('error', 'Error loading servers');
        res.redirect('/client/dashboard');
    }
});

// Add New Server Form
app.get('/client/servers/new', isAuthenticated, (req, res) => {
    res.render('client/servers/form', {
        pageTitle: 'Add Server',
        server: null,
        error: req.flash('error')[0]
    });
});

// Create Server POST
app.post('/client/servers', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const { name, description, server_type, hostname, port, ip_address, username, password, ssh_key, auth_method, os_type, status, notes } = req.body;

        // Simple encryption for password (in production, use proper encryption)
        const crypto = require('crypto');
        const encryptPassword = (text) => {
            if (!text) return null;
            const cipher = crypto.createCipheriv('aes-256-cbc',
                crypto.scryptSync(process.env.SESSION_SECRET || 'default-secret-key', 'salt', 32),
                Buffer.alloc(16, 0));
            let encrypted = cipher.update(text, 'utf8', 'hex');
            encrypted += cipher.final('hex');
            return encrypted;
        };

        const encryptedPassword = auth_method === 'password' ? encryptPassword(password) : null;
        const encryptedKey = auth_method === 'ssh_key' ? encryptPassword(ssh_key) : null;

        await db.query(
            `INSERT INTO client_servers (user_id, name, description, server_type, hostname, port, ip_address, username, password_encrypted, ssh_key, auth_method, os_type, status, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [userId, name, description || null, server_type, hostname, port || 22, ip_address || null, username, encryptedPassword, encryptedKey, auth_method, os_type || null, status || 'active', notes || null]
        );

        req.flash('success', 'Server added successfully');
        res.redirect('/client/servers');
    } catch (error) {
        console.error('Error adding server:', error);
        req.flash('error', 'Error adding server');
        res.redirect('/client/servers/new');
    }
});

// Edit Server Form
app.get('/client/servers/:id/edit', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const serverId = req.params.id;

        const [servers] = await db.query(
            'SELECT * FROM client_servers WHERE id = ? AND user_id = ?',
            [serverId, userId]
        );

        if (servers.length === 0) {
            req.flash('error', 'Server not found');
            return res.redirect('/client/servers');
        }

        res.render('client/servers/form', {
            pageTitle: 'Edit Server',
            server: servers[0],
            error: req.flash('error')[0]
        });
    } catch (error) {
        console.error('Error loading server:', error);
        req.flash('error', 'Error loading server');
        res.redirect('/client/servers');
    }
});

// Update Server POST
app.post('/client/servers/:id', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const serverId = req.params.id;
        const { name, description, server_type, hostname, port, ip_address, username, password, ssh_key, auth_method, os_type, status, notes } = req.body;

        // Verify ownership
        const [existing] = await db.query(
            'SELECT * FROM client_servers WHERE id = ? AND user_id = ?',
            [serverId, userId]
        );

        if (existing.length === 0) {
            req.flash('error', 'Server not found');
            return res.redirect('/client/servers');
        }

        // Encryption helper
        const crypto = require('crypto');
        const encryptPassword = (text) => {
            if (!text) return null;
            const cipher = crypto.createCipheriv('aes-256-cbc',
                crypto.scryptSync(process.env.SESSION_SECRET || 'default-secret-key', 'salt', 32),
                Buffer.alloc(16, 0));
            let encrypted = cipher.update(text, 'utf8', 'hex');
            encrypted += cipher.final('hex');
            return encrypted;
        };

        // Build update query
        let updateFields = 'name = ?, description = ?, server_type = ?, hostname = ?, port = ?, ip_address = ?, username = ?, auth_method = ?, os_type = ?, status = ?, notes = ?';
        let updateValues = [name, description || null, server_type, hostname, port || 22, ip_address || null, username, auth_method, os_type || null, status || 'active', notes || null];

        // Only update password/key if provided
        if (auth_method === 'password' && password) {
            updateFields += ', password_encrypted = ?, ssh_key = NULL';
            updateValues.push(encryptPassword(password));
        } else if (auth_method === 'ssh_key' && ssh_key && !ssh_key.includes('stored securely')) {
            updateFields += ', ssh_key = ?, password_encrypted = NULL';
            updateValues.push(encryptPassword(ssh_key));
        }

        updateValues.push(serverId, userId);

        await db.query(
            `UPDATE client_servers SET ${updateFields} WHERE id = ? AND user_id = ?`,
            updateValues
        );

        req.flash('success', 'Server updated successfully');
        res.redirect('/client/servers');
    } catch (error) {
        console.error('Error updating server:', error);
        req.flash('error', 'Error updating server');
        res.redirect('/client/servers/' + req.params.id + '/edit');
    }
});

// Delete Server POST
app.post('/client/servers/:id/delete', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const serverId = req.params.id;

        await db.query(
            'DELETE FROM client_servers WHERE id = ? AND user_id = ?',
            [serverId, userId]
        );

        req.flash('success', 'Server deleted successfully');
        res.redirect('/client/servers');
    } catch (error) {
        console.error('Error deleting server:', error);
        req.flash('error', 'Error deleting server');
        res.redirect('/client/servers');
    }
});

// Server Terminal Page
app.get('/client/servers/:id/connect', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const serverId = req.params.id;

        const [servers] = await db.query(
            'SELECT * FROM client_servers WHERE id = ? AND user_id = ? AND status = "active"',
            [serverId, userId]
        );

        if (servers.length === 0) {
            req.flash('error', 'Server not found or inactive');
            return res.redirect('/client/servers');
        }

        res.render('client/servers/terminal', {
            pageTitle: 'Terminal - ' + servers[0].name,
            server: servers[0]
        });
    } catch (error) {
        console.error('Error loading terminal:', error);
        req.flash('error', 'Error loading terminal');
        res.redirect('/client/servers');
    }
});

// Logout
app.get('/client/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Session destruction error:', err);
        }
        res.redirect('/client/login');
    });
});

// ==================== ADMIN ROUTES ====================

// Admin Authentication Middleware
const isAdminAuthenticated = (req, res, next) => {
    if (req.session && req.session.userId && (req.session.role === 'admin' || req.session.role === 'super_admin' || req.session.role === 'support')) {
        return next();
    }
    req.flash('error', 'Please login to access admin panel');
    res.redirect('/admin/login');
};

// Redirect if already logged in as admin
const redirectIfAdminAuthenticated = (req, res, next) => {
    if (req.session && req.session.userId && (req.session.role === 'admin' || req.session.role === 'super_admin' || req.session.role === 'support')) {
        return res.redirect('/admin/dashboard');
    }
    next();
};

// Admin Root Redirect
app.get('/admin', (req, res) => {
    if (req.session && req.session.userId && (req.session.role === 'admin' || req.session.role === 'super_admin' || req.session.role === 'support')) {
        return res.redirect('/admin/dashboard');
    }
    res.redirect('/admin/login');
});

// Admin Login Page
app.get('/admin/login', redirectIfAdminAuthenticated, (req, res) => {
    res.render('admin/login', { pageTitle: 'Admin Login' });
});

// Admin Login POST
app.post('/admin/login', authLimiter, async (req, res) => {
    const { email, password } = req.body;

    try {
        const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);

        if (users.length === 0) {
            req.flash('error', 'Invalid email or password');
            return res.redirect('/admin/login');
        }

        const user = users[0];

        // Check if user is admin or support staff
        if (!['admin', 'super_admin', 'support', 'billing', 'sales', 'technical'].includes(user.role)) {
            req.flash('error', 'Access denied. Admin privileges required.');
            return res.redirect('/admin/login');
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            req.flash('error', 'Invalid email or password');
            return res.redirect('/admin/login');
        }

        if (user.status !== 'active') {
            req.flash('error', 'Your account is suspended. Please contact administrator.');
            return res.redirect('/admin/login');
        }

        // Set session
        req.session.userId = user.id;
        req.session.userEmail = user.email;
        req.session.userName = user.full_name;
        req.session.role = user.role;
        req.session.department = user.department || user.role;

        // Log activity
        try {
            await db.query(
                'INSERT INTO activity_logs (user_id, action, description) VALUES (?, ?, ?)',
                [user.id, 'admin_login', 'Admin logged in']
            );
        } catch (e) {
            // Activity log might fail, continue anyway
        }

        req.flash('success', 'Welcome to Admin Panel!');
        res.redirect('/admin/dashboard');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Login failed. Please try again.');
        res.redirect('/admin/login');
    }
});

// Admin Dashboard
app.get('/admin/dashboard', isAdminAuthenticated, async (req, res) => {
    try {
        // Get all statistics
        const [totalClients] = await db.query("SELECT COUNT(*) as count FROM users WHERE role = 'client'");
        const [activeClients] = await db.query("SELECT COUNT(*) as count FROM users WHERE role = 'client' AND status = 'active'");

        const [totalProjects] = await db.query('SELECT COUNT(*) as count FROM projects');
        const [activeProjects] = await db.query("SELECT COUNT(*) as count FROM projects WHERE status = 'in_progress'");

        const [totalTickets] = await db.query('SELECT COUNT(*) as count FROM support_tickets');
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        const [totalInvoices] = await db.query('SELECT COUNT(*) as count FROM invoices');
        const [unpaidInvoices] = await db.query("SELECT COUNT(*) as count FROM invoices WHERE status = 'unpaid' OR status = 'overdue'");

        let activeServices = [{ count: 0 }];
        try {
            const [services] = await db.query("SELECT COUNT(*) as count FROM services WHERE status = 'active'");
            activeServices = services;
        } catch (e) {}

        // Monthly revenue
        let monthlyRevenue = 0;
        try {
            const [revenue] = await db.query(`
                SELECT COALESCE(SUM(total), 0) as total
                FROM invoices
                WHERE status = 'paid'
                AND MONTH(created_at) = MONTH(CURRENT_DATE())
                AND YEAR(created_at) = YEAR(CURRENT_DATE())
            `);
            monthlyRevenue = revenue[0].total || 0;
        } catch (e) {}

        // Recent clients
        const [recentClients] = await db.query(`
            SELECT * FROM users
            WHERE role = 'client'
            ORDER BY created_at DESC
            LIMIT 5
        `);

        // Recent tickets with client names
        let recentTickets = [];
        try {
            const [tickets] = await db.query(`
                SELECT t.*, u.full_name as client_name
                FROM support_tickets t
                LEFT JOIN users u ON t.user_id = u.id
                ORDER BY t.created_at DESC
                LIMIT 5
            `);
            recentTickets = tickets;
        } catch (e) {}

        // Recent invoices with client names
        let recentInvoices = [];
        try {
            const [invoices] = await db.query(`
                SELECT i.*, u.full_name as client_name
                FROM invoices i
                LEFT JOIN users u ON i.user_id = u.id
                ORDER BY i.created_at DESC
                LIMIT 5
            `);
            recentInvoices = invoices;
        } catch (e) {}

        res.render('admin/dashboard', {
            pageTitle: 'Admin Dashboard',
            activePage: 'dashboard',
            stats: {
                clients: {
                    total: totalClients[0].count,
                    active: activeClients[0].count
                },
                projects: {
                    total: totalProjects[0].count,
                    active: activeProjects[0].count
                },
                tickets: {
                    total: totalTickets[0].count,
                    open: openTickets[0].count
                },
                invoices: {
                    total: totalInvoices[0].count,
                    unpaid: unpaidInvoices[0].count
                },
                services: {
                    active: activeServices[0].count
                },
                revenue: {
                    monthly: monthlyRevenue
                }
            },
            recentClients,
            recentTickets,
            recentInvoices,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading dashboard');
        res.redirect('/admin/login');
    }
});

// ==================== ADMIN PROFILE ====================

// Admin Profile Page
app.get('/admin/profile', isAdminAuthenticated, async (req, res) => {
    try {
        const adminId = req.session.userId;
        const [admins] = await db.query('SELECT * FROM users WHERE id = ?', [adminId]);

        if (admins.length === 0) {
            req.flash('error', 'User not found');
            return res.redirect('/admin/dashboard');
        }

        // Get recent activities for this admin
        let activities = [];
        try {
            const [activityRows] = await db.query(
                'SELECT * FROM activity_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 10',
                [adminId]
            );
            activities = activityRows;
        } catch (e) {
            // Activity logs table might not exist
        }

        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/profile/index', {
            pageTitle: 'My Profile',
            activePage: 'profile',
            admin: admins[0],
            activities,
            openTickets: openTickets[0].count,
            success: req.flash('success')[0],
            error: req.flash('error')[0]
        });
    } catch (error) {
        console.error('Error loading admin profile:', error);
        req.flash('error', 'Error loading profile');
        res.redirect('/admin/dashboard');
    }
});

// Update Admin Profile
app.post('/admin/profile/update', isAdminAuthenticated, async (req, res) => {
    try {
        const adminId = req.session.userId;
        const { full_name, email, phone } = req.body;

        // Check if email is taken by another user
        const [existing] = await db.query(
            'SELECT id FROM users WHERE email = ? AND id != ?',
            [email, adminId]
        );

        if (existing.length > 0) {
            req.flash('error', 'Email is already in use');
            return res.redirect('/admin/profile');
        }

        await db.query(
            'UPDATE users SET full_name = ?, email = ?, phone = ?, updated_at = NOW() WHERE id = ?',
            [full_name, email, phone || null, adminId]
        );

        // Update session email if changed
        req.session.userEmail = email;

        req.flash('success', 'Profile updated successfully');
        res.redirect('/admin/profile');
    } catch (error) {
        console.error('Error updating admin profile:', error);
        req.flash('error', 'Error updating profile');
        res.redirect('/admin/profile');
    }
});

// Change Admin Password
app.post('/admin/profile/password', isAdminAuthenticated, async (req, res) => {
    try {
        const adminId = req.session.userId;
        const { current_password, new_password, confirm_password } = req.body;

        // Get current user
        const [users] = await db.query('SELECT * FROM users WHERE id = ?', [adminId]);
        if (users.length === 0) {
            req.flash('error', 'User not found');
            return res.redirect('/admin/profile');
        }

        // Verify current password
        const isMatch = await bcrypt.compare(current_password, users[0].password);
        if (!isMatch) {
            req.flash('error', 'Current password is incorrect');
            return res.redirect('/admin/profile');
        }

        // Check if passwords match
        if (new_password !== confirm_password) {
            req.flash('error', 'New passwords do not match');
            return res.redirect('/admin/profile');
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(new_password, 10);
        await db.query(
            'UPDATE users SET password = ?, updated_at = NOW() WHERE id = ?',
            [hashedPassword, adminId]
        );

        // Log password change
        try {
            await db.query(
                'INSERT INTO activity_logs (user_id, action, description, ip_address, user_agent) VALUES (?, ?, ?, ?, ?)',
                [adminId, 'password_change', 'Admin changed password', req.ip, req.get('user-agent')]
            );
        } catch (e) {}

        req.flash('success', 'Password changed successfully');
        res.redirect('/admin/profile');
    } catch (error) {
        console.error('Error changing admin password:', error);
        req.flash('error', 'Error changing password');
        res.redirect('/admin/profile');
    }
});

// Admin Logout
app.get('/admin/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Session destruction error:', err);
        }
        res.redirect('/admin/login');
    });
});

// ==================== ADMIN CLIENT MANAGEMENT ====================

// List all clients
app.get('/admin/clients', isAdminAuthenticated, async (req, res) => {
    try {
        const [clients] = await db.query(`
            SELECT u.*,
                   (SELECT COUNT(*) FROM projects WHERE user_id = u.id) as project_count,
                   (SELECT COUNT(*) FROM invoices WHERE user_id = u.id) as invoice_count,
                   (SELECT COUNT(*) FROM support_tickets WHERE user_id = u.id) as ticket_count
            FROM users u
            WHERE u.role = 'client'
            ORDER BY u.created_at DESC
        `);

        res.render('admin/clients/index', {
            pageTitle: 'Clients Management',
            activePage: 'clients',
            clients,
            openTickets: 0
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading clients');
        res.redirect('/admin/dashboard');
    }
});

// Add new client form (MUST be before :id route)
app.get('/admin/clients/new', isAdminAuthenticated, (req, res) => {
    res.render('admin/clients/new', {
        pageTitle: 'Add New Client',
        activePage: 'clients',
        openTickets: 0
    });
});

/// Edit client form (MUST be before :id route)
app.get('/admin/clients/:id/edit', isAdminAuthenticated, async (req, res) => {
    try {
        const clientId = req.params.id;
        const [clients] = await db.query('SELECT * FROM users WHERE id = ? AND role = ?', [clientId, 'client']);

        if (clients.length === 0) {
            req.flash('error', 'Client not found');
            return res.redirect('/admin/clients');
        }

        // Get client stats
        const [projectCount] = await db.query('SELECT COUNT(*) as count FROM projects WHERE user_id = ?', [clientId]);
        const [invoiceCount] = await db.query('SELECT COUNT(*) as count FROM invoices WHERE user_id = ?', [clientId]);
        const [ticketCount] = await db.query('SELECT COUNT(*) as count FROM support_tickets WHERE user_id = ?', [clientId]);
        const [serverCount] = await db.query('SELECT COUNT(*) as count FROM client_servers WHERE user_id = ?', [clientId]);

        // Get recent activities
        const [activities] = await db.query(`
            SELECT * FROM activity_logs
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT 5
        `, [clientId]);

        res.render('admin/clients/edit', {
            pageTitle: 'Edit Client',
            activePage: 'clients',
            client: clients[0],
            stats: {
                projects: projectCount[0].count,
                invoices: invoiceCount[0].count,
                tickets: ticketCount[0].count,
                servers: serverCount[0].count
            },
            activities,
            openTickets: 0
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading client');
        res.redirect('/admin/clients');
    }
});

// Update client
app.post('/admin/clients/:id/edit', isAdminAuthenticated, async (req, res) => {
    const clientId = req.params.id;
    const {
        full_name, email, phone, status,
        company_name, tax_id, website, industry,
        address, city, state, postal_code, country, timezone,
        admin_notes
    } = req.body;

    try {
        // Check if email exists for another user
        const [existing] = await db.query('SELECT id FROM users WHERE email = ? AND id != ?', [email, clientId]);
        if (existing.length > 0) {
            req.flash('error', 'Email already exists for another user');
            return res.redirect('/admin/clients/' + clientId + '/edit');
        }

        await db.query(`
            UPDATE users SET
                full_name = ?, email = ?, phone = ?, status = ?,
                company_name = ?, tax_id = ?, website = ?, industry = ?,
                address = ?, city = ?, state = ?, postal_code = ?, country = ?, timezone = ?,
                admin_notes = ?, updated_at = NOW()
            WHERE id = ?
        `, [
            full_name, email, phone || null, status,
            company_name || null, tax_id || null, website || null, industry || null,
            address || null, city || null, state || null, postal_code || null, country || null, timezone || null,
            admin_notes || null, clientId
        ]);

        req.flash('success', 'Client updated successfully');
        res.redirect('/admin/clients/' + clientId);
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error updating client');
        res.redirect('/admin/clients/' + clientId + '/edit');
    }
});

// View single client
app.get('/admin/clients/:id', isAdminAuthenticated, async (req, res) => {
    try {
        const clientId = req.params.id;

        const [clients] = await db.query('SELECT * FROM users WHERE id = ? AND role = ?', [clientId, 'client']);

        if (clients.length === 0) {
            req.flash('error', 'Client not found');
            return res.redirect('/admin/clients');
        }

        const client = clients[0];

        // Get client's projects
        const [projects] = await db.query('SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC', [clientId]);

        // Get client's invoices
        const [invoices] = await db.query('SELECT * FROM invoices WHERE user_id = ? ORDER BY created_at DESC', [clientId]);

        // Get client's tickets
        const [tickets] = await db.query('SELECT * FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC', [clientId]);

        // Get client's services
        let services = [];
        try {
            const [svc] = await db.query('SELECT * FROM services WHERE user_id = ? ORDER BY created_at DESC', [clientId]);
            services = svc;
        } catch (e) {}

        res.render('admin/clients/view', {
            pageTitle: 'Client Details',
            activePage: 'clients',
            client,
            projects,
            invoices,
            tickets,
            services,
            openTickets: 0
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading client details');
        res.redirect('/admin/clients');
    }
});

// Create new client
app.post('/admin/clients/new', isAdminAuthenticated, async (req, res) => {
    const { full_name, email, password, company_name, phone, address, status } = req.body;

    try {
        // Check if email exists
        const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            req.flash('error', 'Email already exists');
            return res.redirect('/admin/clients/new');
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Insert client
        await db.query(`
            INSERT INTO users (full_name, email, password, company_name, phone, address, role, status)
            VALUES (?, ?, ?, ?, ?, ?, 'client', ?)
        `, [full_name, email, hashedPassword, company_name || null, phone || null, address || null, status || 'active']);

        req.flash('success', 'Client created successfully');
        res.redirect('/admin/clients');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error creating client');
        res.redirect('/admin/clients/new');
    }
});

// Update client status
app.post('/admin/clients/:id/status', isAdminAuthenticated, async (req, res) => {
    const { status } = req.body;
    const clientId = req.params.id;

    try {
        await db.query('UPDATE users SET status = ? WHERE id = ?', [status, clientId]);
        req.flash('success', 'Client status updated');
        res.redirect('/admin/clients/' + clientId);
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error updating client status');
        res.redirect('/admin/clients/' + clientId);
    }
});

// Reset client password
app.post('/admin/clients/:id/reset-password', isAdminAuthenticated, async (req, res) => {
    const clientId = req.params.id;
    const { new_password, confirm_password } = req.body;

    try {
        if (new_password !== confirm_password) {
            req.flash('error', 'Passwords do not match');
            return res.redirect('/admin/clients/' + clientId + '/edit');
        }

        if (new_password.length < 6) {
            req.flash('error', 'Password must be at least 6 characters');
            return res.redirect('/admin/clients/' + clientId + '/edit');
        }

        const hashedPassword = await bcrypt.hash(new_password, 10);
        await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, clientId]);

        req.flash('success', 'Password reset successfully');
        res.redirect('/admin/clients/' + clientId);
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error resetting password');
        res.redirect('/admin/clients/' + clientId + '/edit');
    }
});

// ==================== ADMIN TICKET MANAGEMENT ====================

// List all tickets
app.get('/admin/tickets', isAdminAuthenticated, async (req, res) => {
    try {
        const [tickets] = await db.query(`
            SELECT t.*, u.full_name as client_name, u.email as client_email
            FROM support_tickets t
            LEFT JOIN users u ON t.user_id = u.id
            ORDER BY
                CASE t.status
                    WHEN 'open' THEN 1
                    WHEN 'in_progress' THEN 2
                    ELSE 3
                END,
                CASE t.priority
                    WHEN 'urgent' THEN 1
                    WHEN 'high' THEN 2
                    WHEN 'medium' THEN 3
                    ELSE 4
                END,
                t.created_at DESC
        `);

        const [openCount] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/tickets/index', {
            pageTitle: 'Support Tickets',
            activePage: 'tickets',
            tickets,
            openTickets: openCount[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading tickets');
        res.redirect('/admin/dashboard');
    }
});

// View single ticket
app.get('/admin/tickets/:id', isAdminAuthenticated, async (req, res) => {
    try {
        const ticketId = req.params.id;

        const [tickets] = await db.query(`
            SELECT t.*, u.full_name as client_name, u.email as client_email
            FROM support_tickets t
            LEFT JOIN users u ON t.user_id = u.id
            WHERE t.id = ?
        `, [ticketId]);

        if (tickets.length === 0) {
            req.flash('error', 'Ticket not found');
            return res.redirect('/admin/tickets');
        }

        const ticket = tickets[0];

        // Get replies
        const [replies] = await db.query(`
            SELECT r.*, u.full_name, u.role
            FROM ticket_replies r
            LEFT JOIN users u ON r.user_id = u.id
            WHERE r.ticket_id = ?
            ORDER BY r.created_at ASC
        `, [ticketId]);

        res.render('admin/tickets/view', {
            pageTitle: 'Ticket #' + ticket.ticket_number,
            activePage: 'tickets',
            ticket,
            replies,
            openTickets: 0
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading ticket');
        res.redirect('/admin/tickets');
    }
});

// Reply to ticket
app.post('/admin/tickets/:id/reply', isAdminAuthenticated, async (req, res) => {
    const ticketId = req.params.id;
    const { message, status } = req.body;
    const adminId = req.session.userId;

    try {
        // Insert reply
        await db.query(`
            INSERT INTO ticket_replies (ticket_id, user_id, message, is_staff)
            VALUES (?, ?, ?, 1)
        `, [ticketId, adminId, message]);

        // Update ticket status if provided
        if (status) {
            await db.query('UPDATE support_tickets SET status = ?, updated_at = NOW() WHERE id = ?', [status, ticketId]);
        } else {
            await db.query("UPDATE support_tickets SET status = 'in_progress', updated_at = NOW() WHERE id = ? AND status = 'open'", [ticketId]);
        }

        req.flash('success', 'Reply sent successfully');
        res.redirect('/admin/tickets/' + ticketId);
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error sending reply');
        res.redirect('/admin/tickets/' + ticketId);
    }
});

// Update ticket status
app.post('/admin/tickets/:id/status', isAdminAuthenticated, async (req, res) => {
    const ticketId = req.params.id;
    const { status, priority } = req.body;

    try {
        let updateQuery = 'UPDATE support_tickets SET updated_at = NOW()';
        let params = [];

        if (status) {
            updateQuery += ', status = ?';
            params.push(status);
        }
        if (priority) {
            updateQuery += ', priority = ?';
            params.push(priority);
        }

        updateQuery += ' WHERE id = ?';
        params.push(ticketId);

        await db.query(updateQuery, params);

        req.flash('success', 'Ticket updated successfully');
        res.redirect('/admin/tickets/' + ticketId);
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error updating ticket');
        res.redirect('/admin/tickets/' + ticketId);
    }
});

// ==================== ADMIN PROJECT MANAGEMENT ====================

// List all projects
app.get('/admin/projects', isAdminAuthenticated, async (req, res) => {
    try {
        const [projects] = await db.query(`
            SELECT p.*, u.full_name as client_name, u.email as client_email
            FROM projects p
            LEFT JOIN users u ON p.user_id = u.id
            ORDER BY p.created_at DESC
        `);

        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/projects/index', {
            pageTitle: 'Projects Management',
            activePage: 'projects',
            projects,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading projects');
        res.redirect('/admin/dashboard');
    }
});

// New project form
app.get('/admin/projects/new', isAdminAuthenticated, async (req, res) => {
    try {
        const [clients] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");

        res.render('admin/projects/new', {
            pageTitle: 'New Project',
            activePage: 'projects',
            clients,
            openTickets: 0
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading form');
        res.redirect('/admin/projects');
    }
});

// Create project
app.post('/admin/projects/new', isAdminAuthenticated, async (req, res) => {
    const { user_id, project_name, project_type, description, status, budget, deadline } = req.body;

    try {
        await db.query(`
            INSERT INTO projects (user_id, project_name, project_type, description, status, budget, deadline)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [user_id, project_name, project_type || null, description || null, status || 'pending', budget || null, deadline || null]);

        req.flash('success', 'Project created successfully');
        res.redirect('/admin/projects');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error creating project');
        res.redirect('/admin/projects/new');
    }
});

// View single project
app.get('/admin/projects/:id', isAdminAuthenticated, async (req, res) => {
    try {
        const projectId = req.params.id;

        const [projects] = await db.query(`
            SELECT p.*, u.full_name as client_name, u.email as client_email
            FROM projects p
            LEFT JOIN users u ON p.user_id = u.id
            WHERE p.id = ?
        `, [projectId]);

        if (projects.length === 0) {
            req.flash('error', 'Project not found');
            return res.redirect('/admin/projects');
        }

        res.render('admin/projects/view', {
            pageTitle: 'Project Details',
            activePage: 'projects',
            project: projects[0],
            openTickets: 0
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading project');
        res.redirect('/admin/projects');
    }
});

// Edit project form
app.get('/admin/projects/:id/edit', isAdminAuthenticated, async (req, res) => {
    try {
        const projectId = req.params.id;

        const [projects] = await db.query('SELECT * FROM projects WHERE id = ?', [projectId]);

        if (projects.length === 0) {
            req.flash('error', 'Project not found');
            return res.redirect('/admin/projects');
        }

        const [clients] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");

        res.render('admin/projects/edit', {
            pageTitle: 'Edit Project',
            activePage: 'projects',
            project: projects[0],
            clients,
            openTickets: 0
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading project');
        res.redirect('/admin/projects');
    }
});

// Update project
app.post('/admin/projects/:id/edit', isAdminAuthenticated, async (req, res) => {
    const projectId = req.params.id;
    const { project_name, project_type, description, status, progress, budget, deadline } = req.body;

    try {
        await db.query(`
            UPDATE projects SET
                project_name = ?, project_type = ?, description = ?,
                status = ?, progress = ?, budget = ?, deadline = ?
            WHERE id = ?
        `, [project_name, project_type || null, description || null, status, progress || 0, budget || null, deadline || null, projectId]);

        req.flash('success', 'Project updated successfully');
        res.redirect('/admin/projects/' + projectId);
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error updating project');
        res.redirect('/admin/projects/' + projectId + '/edit');
    }
});

// ==================== ADMIN INVOICE MANAGEMENT ====================

// List all invoices
app.get('/admin/invoices', isAdminAuthenticated, async (req, res) => {
    try {
        const [invoices] = await db.query(`
            SELECT i.*, u.full_name as client_name, u.email as client_email
            FROM invoices i
            LEFT JOIN users u ON i.user_id = u.id
            ORDER BY i.created_at DESC
        `);

        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        // Calculate totals
        const totalPaid = invoices.filter(i => i.status === 'paid').reduce((sum, i) => sum + parseFloat(i.total || 0), 0);
        const totalUnpaid = invoices.filter(i => i.status === 'unpaid').reduce((sum, i) => sum + parseFloat(i.total || 0), 0);
        const totalOverdue = invoices.filter(i => i.status === 'overdue').reduce((sum, i) => sum + parseFloat(i.total || 0), 0);

        res.render('admin/invoices/index', {
            pageTitle: 'Invoices Management',
            activePage: 'invoices',
            invoices,
            totals: { paid: totalPaid, unpaid: totalUnpaid, overdue: totalOverdue },
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading invoices');
        res.redirect('/admin/dashboard');
    }
});

// New invoice form
app.get('/admin/invoices/new', isAdminAuthenticated, async (req, res) => {
    try {
        const [clients] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");
        const [projects] = await db.query("SELECT id, project_name, user_id FROM projects ORDER BY project_name");

        res.render('admin/invoices/new', {
            pageTitle: 'New Invoice',
            activePage: 'invoices',
            clients,
            projects,
            openTickets: 0
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading form');
        res.redirect('/admin/invoices');
    }
});

// Create invoice
app.post('/admin/invoices/new', isAdminAuthenticated, async (req, res) => {
    const { user_id, project_id, total, due_date, status } = req.body;

    try {
        // Generate invoice number
        const invoiceNumber = 'INV-' + Date.now();

        await db.query(`
            INSERT INTO invoices (user_id, project_id, invoice_number, total, due_date, status)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [user_id, project_id || null, invoiceNumber, total, due_date || null, status || 'unpaid']);

        req.flash('success', 'Invoice created successfully');
        res.redirect('/admin/invoices');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error creating invoice');
        res.redirect('/admin/invoices/new');
    }
});

// View single invoice
app.get('/admin/invoices/:id', isAdminAuthenticated, async (req, res) => {
    try {
        const invoiceId = req.params.id;

        const [invoices] = await db.query(`
            SELECT i.*, u.full_name as client_name, u.email as client_email,
                   u.address, u.city, u.country, u.company_name,
                   p.project_name
            FROM invoices i
            LEFT JOIN users u ON i.user_id = u.id
            LEFT JOIN projects p ON i.project_id = p.id
            WHERE i.id = ?
        `, [invoiceId]);

        if (invoices.length === 0) {
            req.flash('error', 'Invoice not found');
            return res.redirect('/admin/invoices');
        }

        res.render('admin/invoices/view', {
            pageTitle: 'Invoice Details',
            activePage: 'invoices',
            invoice: invoices[0],
            openTickets: 0
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading invoice');
        res.redirect('/admin/invoices');
    }
});

// Update invoice status
app.post('/admin/invoices/:id/status', isAdminAuthenticated, async (req, res) => {
    const invoiceId = req.params.id;
    const { status } = req.body;

    try {
        await db.query('UPDATE invoices SET status = ? WHERE id = ?', [status, invoiceId]);
        req.flash('success', 'Invoice status updated');
        res.redirect('/admin/invoices/' + invoiceId);
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error updating invoice');
        res.redirect('/admin/invoices/' + invoiceId);
    }
});

// ==================== ADMIN PAYMENTS MANAGEMENT ====================

// List all payments
app.get('/admin/payments', isAdminAuthenticated, async (req, res) => {
    try {
        let payments = [];
        try {
            const [result] = await db.query(`
                SELECT p.*, u.full_name as client_name, i.invoice_number
                FROM payments p
                LEFT JOIN users u ON p.user_id = u.id
                LEFT JOIN invoices i ON p.invoice_id = i.id
                ORDER BY p.id DESC
            `);
            payments = result;
        } catch (e) {
            // Table might not exist
        }

        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/payments/index', {
            pageTitle: 'Payments Management',
            activePage: 'payments',
            payments,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading payments');
        res.redirect('/admin/dashboard');
    }
});

// ==================== ADMIN SERVICES MANAGEMENT ====================

// List all services
app.get('/admin/services', isAdminAuthenticated, async (req, res) => {
    try {
        let services = [];
        try {
            const [result] = await db.query(`
                SELECT s.*, u.full_name as client_name, u.email as client_email
                FROM services s
                LEFT JOIN users u ON s.user_id = u.id
                ORDER BY s.id DESC
            `);
            services = result;
        } catch (e) {
            // Table might not exist
        }

        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/services/index', {
            pageTitle: 'Services Management',
            activePage: 'services',
            services,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading services');
        res.redirect('/admin/dashboard');
    }
});

// ==================== ADMIN DOCUMENTS MANAGEMENT ====================

// List all documents
app.get('/admin/documents', isAdminAuthenticated, async (req, res) => {
    try {
        let documents = [];
        try {
            const [result] = await db.query(`
                SELECT d.*, u.full_name as client_name, p.project_name
                FROM documents d
                LEFT JOIN users u ON d.user_id = u.id
                LEFT JOIN projects p ON d.project_id = p.id
                ORDER BY d.id DESC
            `);
            documents = result;
        } catch (e) {
            // Table might not exist
        }

        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/documents/index', {
            pageTitle: 'Documents Management',
            activePage: 'documents',
            documents,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading documents');
        res.redirect('/admin/dashboard');
    }
});

// ==================== ADMIN USERS/STAFF MANAGEMENT ====================

// List all staff users
app.get('/admin/users', isAdminAuthenticated, async (req, res) => {
    try {
        const [users] = await db.query(`
            SELECT * FROM users
            WHERE role != 'client'
            ORDER BY created_at DESC
        `);

        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/users/index', {
            pageTitle: 'Staff & Users',
            activePage: 'users',
            users,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading users');
        res.redirect('/admin/dashboard');
    }
});

// Add new staff user form
app.get('/admin/users/new', isAdminAuthenticated, async (req, res) => {
    const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");
    res.render('admin/users/new', {
        pageTitle: 'Add Staff User',
        activePage: 'users',
        openTickets: openTickets[0].count
    });
});

// Create new staff user
app.post('/admin/users/new', isAdminAuthenticated, async (req, res) => {
    const { full_name, email, password, role, status } = req.body;

    try {
        const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            req.flash('error', 'Email already exists');
            return res.redirect('/admin/users/new');
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await db.query(`
            INSERT INTO users (full_name, email, password, role, status)
            VALUES (?, ?, ?, ?, ?)
        `, [full_name, email, hashedPassword, role || 'support', status || 'active']);

        req.flash('success', 'Staff user created successfully');
        res.redirect('/admin/users');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error creating user');
        res.redirect('/admin/users/new');
    }
});

// ==================== ADMIN SETTINGS ====================

app.get('/admin/settings', isAdminAuthenticated, async (req, res) => {
    try {
        // Get all settings from database
        let settings = {};
        try {
            const [rows] = await db.query('SELECT * FROM site_settings ORDER BY setting_group, id');
            rows.forEach(row => {
                settings[row.setting_key] = row.setting_value;
            });
        } catch (e) {
            // Table might not exist yet, use defaults
            settings = {
                company_name: 'Code0.space',
                company_email: 'info@code0.space',
                support_email: 'support@code0.space',
                company_phone: '+92 336 5032557',
                smtp_host: 'smtp.gmail.com',
                smtp_port: '587'
            };
        }

        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/settings/index', {
            pageTitle: 'Settings',
            activePage: 'settings',
            settings,
            success: req.query.success,
            error: req.query.error,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading settings');
        res.redirect('/admin/dashboard');
    }
});

// Update a single setting
app.post('/admin/settings/update', isAdminAuthenticated, async (req, res) => {
    try {
        const { key, value } = req.body;

        await db.query(
            'UPDATE site_settings SET setting_value = ?, updated_at = NOW() WHERE setting_key = ?',
            [value, key]
        );

        res.json({ success: true, message: 'Setting updated successfully' });
    } catch (error) {
        console.error('Error updating setting:', error);
        res.status(500).json({ success: false, message: 'Error updating setting' });
    }
});

// Update multiple settings (form submit)
app.post('/admin/settings', isAdminAuthenticated, async (req, res) => {
    try {
        const updates = req.body;

        for (const [key, value] of Object.entries(updates)) {
            if (key !== '_csrf') {
                await db.query(
                    'INSERT INTO site_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = ?',
                    [key, value, value]
                );
            }
        }

        res.redirect('/admin/settings?success=Settings updated successfully');
    } catch (error) {
        console.error('Error updating settings:', error);
        res.redirect('/admin/settings?error=Error updating settings');
    }
});

// ==================== ADMIN ACTIVITY LOGS ====================

app.get('/admin/logs', isAdminAuthenticated, async (req, res) => {
    try {
        let logs = [];
        let stats = { total: 0, logins: 0, updates: 0, today: 0 };

        try {
            const [result] = await db.query(`
                SELECT l.*, u.full_name, u.email
                FROM activity_logs l
                LEFT JOIN users u ON l.user_id = u.id
                ORDER BY l.created_at DESC
                LIMIT 200
            `);
            logs = result;

            // Calculate stats
            stats.total = logs.length;
            stats.logins = logs.filter(l => l.action === 'login' || l.action === 'admin_login').length;
            stats.updates = logs.filter(l => l.action.includes('update') || l.action.includes('edit')).length;
            const today = new Date().toDateString();
            stats.today = logs.filter(l => new Date(l.created_at).toDateString() === today).length;
        } catch (e) {
            console.error('Error loading logs:', e);
        }

        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/logs/index', {
            pageTitle: 'Activity Logs',
            activePage: 'logs',
            logs,
            stats,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading logs');
        res.redirect('/admin/dashboard');
    }
});

// ==================== ADMIN SERVER MANAGEMENT ====================

// All Servers List (Admin view of all client servers)
app.get('/admin/servers', isAdminAuthenticated, async (req, res) => {
    try {
        const { client_id, server_type, status, search } = req.query;
        let query = `
            SELECT cs.*, u.full_name as client_name, u.email as client_email,
                   (SELECT COUNT(*) FROM server_connection_logs WHERE server_id = cs.id) as connection_count,
                   (SELECT created_at FROM server_connection_logs WHERE server_id = cs.id ORDER BY created_at DESC LIMIT 1) as last_connection
            FROM client_servers cs
            LEFT JOIN users u ON cs.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (client_id) {
            query += ' AND cs.user_id = ?';
            params.push(client_id);
        }
        if (server_type) {
            query += ' AND cs.server_type = ?';
            params.push(server_type);
        }
        if (status) {
            query += ' AND cs.status = ?';
            params.push(status);
        }
        if (search) {
            query += ' AND (cs.name LIKE ? OR cs.hostname LIKE ? OR u.full_name LIKE ?)';
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        query += ' ORDER BY cs.created_at DESC';

        const [servers] = await db.query(query, params);
        const [clients] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        // Calculate stats
        const stats = {
            total: servers.length,
            active: servers.filter(s => s.status === 'active').length,
            inactive: servers.filter(s => s.status === 'inactive').length,
            vps: servers.filter(s => s.server_type === 'vps').length,
            dedicated: servers.filter(s => s.server_type === 'dedicated').length,
            cloud: servers.filter(s => s.server_type === 'cloud').length
        };

        res.render('admin/servers/index', {
            pageTitle: 'Server Management',
            activePage: 'servers',
            servers,
            clients,
            stats,
            filters: { client_id, server_type, status, search },
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading servers');
        res.redirect('/admin/dashboard');
    }
});

// View Server Details (Admin)
app.get('/admin/servers/:id', isAdminAuthenticated, async (req, res) => {
    try {
        const [servers] = await db.query(`
            SELECT cs.*, u.full_name as client_name, u.email as client_email
            FROM client_servers cs
            LEFT JOIN users u ON cs.user_id = u.id
            WHERE cs.id = ?
        `, [req.params.id]);

        if (servers.length === 0) {
            req.flash('error', 'Server not found');
            return res.redirect('/admin/servers');
        }

        const server = servers[0];

        // Get connection logs
        const [logs] = await db.query(`
            SELECT * FROM server_connection_logs
            WHERE server_id = ?
            ORDER BY created_at DESC
            LIMIT 50
        `, [req.params.id]);

        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/servers/view', {
            pageTitle: 'Server Details',
            activePage: 'servers',
            server,
            logs,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading server');
        res.redirect('/admin/servers');
    }
});

// Connect to Server (Admin) - Redirect to SSH terminal
app.get('/admin/servers/:id/connect', isAdminAuthenticated, async (req, res) => {
    try {
        const [servers] = await db.query('SELECT * FROM client_servers WHERE id = ?', [req.params.id]);

        if (servers.length === 0) {
            req.flash('error', 'Server not found');
            return res.redirect('/admin/servers');
        }

        // Log admin connection attempt
        await db.query(`
            INSERT INTO server_connection_logs (server_id, action, ip_address, user_agent)
            VALUES (?, 'admin_connect', ?, ?)
        `, [req.params.id, req.ip, req.get('User-Agent')]);

        res.render('admin/servers/terminal', {
            pageTitle: 'SSH Terminal',
            activePage: 'servers',
            server: servers[0]
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error connecting to server');
        res.redirect('/admin/servers');
    }
});

// Delete Server (Admin)
app.post('/admin/servers/:id/delete', isAdminAuthenticated, async (req, res) => {
    try {
        await db.query('DELETE FROM server_connection_logs WHERE server_id = ?', [req.params.id]);
        await db.query('DELETE FROM client_servers WHERE id = ?', [req.params.id]);

        req.flash('success', 'Server deleted successfully');
        res.redirect('/admin/servers');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error deleting server');
        res.redirect('/admin/servers');
    }
});

// Toggle Server Status (Admin)
app.post('/admin/servers/:id/status', isAdminAuthenticated, async (req, res) => {
    try {
        const { status } = req.body;
        await db.query('UPDATE client_servers SET status = ? WHERE id = ?', [status, req.params.id]);

        req.flash('success', 'Server status updated');
        res.redirect('/admin/servers/' + req.params.id);
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error updating server status');
        res.redirect('/admin/servers/' + req.params.id);
    }
});

// ==================== LOGIN AS CLIENT FEATURE ====================

// Login as Client
app.get('/admin/clients/:id/login-as', isAdminAuthenticated, async (req, res) => {
    try {
        const clientId = req.params.id;
        const [clients] = await db.query('SELECT * FROM users WHERE id = ? AND role = ?', [clientId, 'client']);

        if (clients.length === 0) {
            req.flash('error', 'Client not found');
            return res.redirect('/admin/clients');
        }

        const client = clients[0];

        // Store admin session info for returning
        const adminSession = {
            adminId: req.session.userId,
            adminEmail: req.session.email,
            adminRole: req.session.role,
            adminFullName: req.session.fullName
        };

        // Log the impersonation
        await db.query(`
            INSERT INTO activity_logs (user_id, action, description, ip_address, user_agent)
            VALUES (?, 'admin_login_as_client', ?, ?, ?)
        `, [req.session.userId, `Admin logged in as client: ${client.full_name} (${client.email})`, req.ip, req.get('User-Agent')]);

        // Switch to client session
        req.session.userId = client.id;
        req.session.email = client.email;
        req.session.fullName = client.full_name;
        req.session.role = 'client';
        req.session.impersonatedBy = adminSession; // Store original admin info

        req.flash('info', `You are now logged in as ${client.full_name}. Click "Return to Admin" to go back.`);
        res.redirect('/client/dashboard');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error logging in as client');
        res.redirect('/admin/clients');
    }
});

// Return to Admin (from client impersonation)
app.get('/client/return-to-admin', isAuthenticated, async (req, res) => {
    try {
        if (!req.session.impersonatedBy) {
            req.flash('error', 'No admin session to return to');
            return res.redirect('/client/dashboard');
        }

        const adminSession = req.session.impersonatedBy;

        // Log the return
        await db.query(`
            INSERT INTO activity_logs (user_id, action, description, ip_address, user_agent)
            VALUES (?, 'admin_return_from_client', ?, ?, ?)
        `, [adminSession.adminId, `Admin returned from client session`, req.ip, req.get('User-Agent')]);

        // Restore admin session
        req.session.userId = adminSession.adminId;
        req.session.email = adminSession.adminEmail;
        req.session.fullName = adminSession.adminFullName;
        req.session.role = adminSession.adminRole;
        delete req.session.impersonatedBy;

        req.flash('success', 'Returned to admin panel');
        res.redirect('/admin/dashboard');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error returning to admin');
        res.redirect('/client/dashboard');
    }
});

// ==================== ADMIN PRODUCTS ROUTES ====================

// Products List
app.get('/admin/products', isAdminAuthenticated, async (req, res) => {
    try {
        const { category, status, search } = req.query;
        let query = `
            SELECT p.*, pc.name as category_name
            FROM products p
            LEFT JOIN product_categories pc ON p.category_id = pc.id
            WHERE 1=1
        `;
        const params = [];

        if (category) {
            query += ' AND p.category_id = ?';
            params.push(category);
        }
        if (status) {
            query += ' AND p.status = ?';
            params.push(status);
        }
        if (search) {
            query += ' AND (p.name LIKE ? OR p.short_description LIKE ?)';
            params.push(`%${search}%`, `%${search}%`);
        }

        query += ' ORDER BY p.display_order ASC, p.created_at DESC';

        const [products] = await db.query(query, params);
        const [categories] = await db.query('SELECT * FROM product_categories ORDER BY display_order ASC');
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        // Parse features JSON for each product
        products.forEach(p => {
            try {
                p.features = p.features ? JSON.parse(p.features) : [];
            } catch (e) {
                p.features = [];
            }
        });

        res.render('admin/products/index', {
            pageTitle: 'Products & Services',
            activePage: 'products',
            products,
            categories,
            query: req.query,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading products');
        res.redirect('/admin/dashboard');
    }
});

// New Product Form
app.get('/admin/products/new', isAdminAuthenticated, async (req, res) => {
    try {
        const [categories] = await db.query('SELECT * FROM product_categories WHERE status = "active" ORDER BY display_order ASC');
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/products/new', {
            pageTitle: 'Add Product',
            activePage: 'products',
            categories,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading form');
        res.redirect('/admin/products');
    }
});

// Create Product
app.post('/admin/products/new', isAdminAuthenticated, async (req, res) => {
    try {
        const { name, slug, short_description, full_description, category_id, price, price_type, features, image, status, display_order, is_featured } = req.body;

        // Generate slug if not provided
        const productSlug = slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

        // Check if slug exists
        const [existing] = await db.query('SELECT id FROM products WHERE slug = ?', [productSlug]);
        if (existing.length > 0) {
            req.flash('error', 'A product with this URL slug already exists');
            return res.redirect('/admin/products/new');
        }

        await db.query(`
            INSERT INTO products (name, slug, short_description, full_description, category_id, price, price_type, features, image, status, display_order, is_featured)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            name,
            productSlug,
            short_description || null,
            full_description || null,
            category_id || null,
            price || 0,
            price_type || 'one_time',
            features || '[]',
            image || null,
            status || 'active',
            display_order || 0,
            is_featured ? 1 : 0
        ]);

        req.flash('success', 'Product created successfully');
        res.redirect('/admin/products');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error creating product');
        res.redirect('/admin/products/new');
    }
});

// Edit Product Form
app.get('/admin/products/:id/edit', isAdminAuthenticated, async (req, res) => {
    try {
        const [products] = await db.query('SELECT * FROM products WHERE id = ?', [req.params.id]);

        if (products.length === 0) {
            req.flash('error', 'Product not found');
            return res.redirect('/admin/products');
        }

        const product = products[0];
        try {
            product.features = product.features ? JSON.parse(product.features) : [];
        } catch (e) {
            product.features = [];
        }

        const [categories] = await db.query('SELECT * FROM product_categories ORDER BY display_order ASC');
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/products/edit', {
            pageTitle: 'Edit Product',
            activePage: 'products',
            product,
            categories,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading product');
        res.redirect('/admin/products');
    }
});

// Update Product
app.post('/admin/products/:id/edit', isAdminAuthenticated, async (req, res) => {
    try {
        const { name, slug, short_description, full_description, category_id, price, price_type, features, image, status, display_order, is_featured } = req.body;

        // Generate slug if not provided
        const productSlug = slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

        // Check if slug exists for another product
        const [existing] = await db.query('SELECT id FROM products WHERE slug = ? AND id != ?', [productSlug, req.params.id]);
        if (existing.length > 0) {
            req.flash('error', 'A product with this URL slug already exists');
            return res.redirect(`/admin/products/${req.params.id}/edit`);
        }

        await db.query(`
            UPDATE products SET
                name = ?, slug = ?, short_description = ?, full_description = ?,
                category_id = ?, price = ?, price_type = ?, features = ?,
                image = ?, status = ?, display_order = ?, is_featured = ?,
                updated_at = NOW()
            WHERE id = ?
        `, [
            name,
            productSlug,
            short_description || null,
            full_description || null,
            category_id || null,
            price || 0,
            price_type || 'one_time',
            features || '[]',
            image || null,
            status || 'active',
            display_order || 0,
            is_featured ? 1 : 0,
            req.params.id
        ]);

        req.flash('success', 'Product updated successfully');
        res.redirect(`/admin/products/${req.params.id}/edit`);
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error updating product');
        res.redirect(`/admin/products/${req.params.id}/edit`);
    }
});

// Delete Product
app.post('/admin/products/:id/delete', isAdminAuthenticated, async (req, res) => {
    try {
        await db.query('DELETE FROM products WHERE id = ?', [req.params.id]);
        req.flash('success', 'Product deleted successfully');
        res.redirect('/admin/products');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error deleting product');
        res.redirect('/admin/products');
    }
});

// ==================== ADMIN PRODUCT CATEGORIES ROUTES ====================

// Categories List
app.get('/admin/product-categories', isAdminAuthenticated, async (req, res) => {
    try {
        const [categories] = await db.query(`
            SELECT pc.*, COUNT(p.id) as product_count
            FROM product_categories pc
            LEFT JOIN products p ON pc.id = p.category_id
            GROUP BY pc.id
            ORDER BY pc.display_order ASC
        `);
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/products/categories', {
            pageTitle: 'Product Categories',
            activePage: 'product-categories',
            categories,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading categories');
        res.redirect('/admin/dashboard');
    }
});

// Create Category
app.post('/admin/product-categories', isAdminAuthenticated, async (req, res) => {
    try {
        const { name, description, icon, display_order, status } = req.body;
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

        await db.query(`
            INSERT INTO product_categories (name, slug, description, icon, display_order, status)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [name, slug, description || null, icon || 'fa-folder', display_order || 0, status || 'active']);

        req.flash('success', 'Category created successfully');
        res.redirect('/admin/product-categories');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error creating category');
        res.redirect('/admin/product-categories');
    }
});

// Update Category
app.post('/admin/product-categories/:id/edit', isAdminAuthenticated, async (req, res) => {
    try {
        const { name, description, icon, display_order, status } = req.body;
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

        await db.query(`
            UPDATE product_categories SET name = ?, slug = ?, description = ?, icon = ?, display_order = ?, status = ?
            WHERE id = ?
        `, [name, slug, description || null, icon || 'fa-folder', display_order || 0, status || 'active', req.params.id]);

        req.flash('success', 'Category updated successfully');
        res.redirect('/admin/product-categories');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error updating category');
        res.redirect('/admin/product-categories');
    }
});

// Delete Category
app.post('/admin/product-categories/:id/delete', isAdminAuthenticated, async (req, res) => {
    try {
        // Set products in this category to null
        await db.query('UPDATE products SET category_id = NULL WHERE category_id = ?', [req.params.id]);
        await db.query('DELETE FROM product_categories WHERE id = ?', [req.params.id]);

        req.flash('success', 'Category deleted successfully');
        res.redirect('/admin/product-categories');
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error deleting category');
        res.redirect('/admin/product-categories');
    }
});

// ==================== ADMIN ORDERS ROUTES ====================

// Orders List
app.get('/admin/orders', isAdminAuthenticated, async (req, res) => {
    try {
        const { status, search } = req.query;
        let query = `
            SELECT o.*, u.full_name as client_name, u.email as client_email
            FROM orders o
            LEFT JOIN users u ON o.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (status) {
            query += ' AND o.status = ?';
            params.push(status);
        }
        if (search) {
            query += ' AND (o.order_number LIKE ? OR u.full_name LIKE ? OR u.email LIKE ?)';
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        query += ' ORDER BY o.created_at DESC';

        const [orders] = await db.query(query, params);
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");
        const [pendingOrders] = await db.query("SELECT COUNT(*) as count FROM orders WHERE status = 'pending'");

        res.render('admin/orders/index', {
            pageTitle: 'Orders',
            activePage: 'orders',
            orders,
            query: req.query,
            openTickets: openTickets[0].count,
            pendingOrders: pendingOrders[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading orders');
        res.redirect('/admin/dashboard');
    }
});

// View Order
app.get('/admin/orders/:id', isAdminAuthenticated, async (req, res) => {
    try {
        const [orders] = await db.query(`
            SELECT o.*, u.full_name as client_name, u.email as client_email, u.phone as client_phone
            FROM orders o
            LEFT JOIN users u ON o.user_id = u.id
            WHERE o.id = ?
        `, [req.params.id]);

        if (orders.length === 0) {
            req.flash('error', 'Order not found');
            return res.redirect('/admin/orders');
        }

        const order = orders[0];
        const [items] = await db.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/orders/view', {
            pageTitle: `Order #${order.order_number}`,
            activePage: 'orders',
            order,
            items,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading order');
        res.redirect('/admin/orders');
    }
});

// Update Order Status
app.post('/admin/orders/:id/status', isAdminAuthenticated, async (req, res) => {
    try {
        const { status, admin_notes } = req.body;

        await db.query(`
            UPDATE orders SET status = ?, admin_notes = ?, updated_at = NOW()
            WHERE id = ?
        `, [status, admin_notes || null, req.params.id]);

        req.flash('success', 'Order status updated');
        res.redirect(`/admin/orders/${req.params.id}`);
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error updating order');
        res.redirect(`/admin/orders/${req.params.id}`);
    }
});

// ==================== ADMIN APPEARANCE SETTINGS ====================

// Appearance Settings Page
app.get('/admin/appearance', isAdminAuthenticated, async (req, res) => {
    try {
        const [settingsRows] = await db.query('SELECT setting_key, setting_value FROM site_settings');
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        // Convert settings array to object for easy access
        const settings = {};
        settingsRows.forEach(row => {
            settings[row.setting_key] = row.setting_value;
        });

        res.render('admin/appearance/index', {
            pageTitle: 'Appearance Settings',
            activePage: 'appearance',
            settings,
            openTickets: openTickets[0].count,
            success: req.flash('success')[0],
            error: req.flash('error')[0]
        });
    } catch (error) {
        console.error('Error loading appearance settings:', error);
        req.flash('error', 'Error loading appearance settings');
        res.redirect('/admin/dashboard');
    }
});

// Save Appearance Settings
app.post('/admin/appearance', isAdminAuthenticated, upload.fields([
    { name: 'site_logo', maxCount: 1 },
    { name: 'site_favicon', maxCount: 1 }
]), async (req, res) => {
    try {
        const settingsToUpdate = [
            'site_name', 'site_tagline', 'footer_text',
            'primary_color', 'secondary_color', 'accent_color', 'highlight_color',
            'company_email', 'support_email', 'company_phone', 'company_address',
            'social_facebook', 'social_twitter', 'social_linkedin', 'social_instagram', 'social_github',
            'tax_rate', 'currency', 'currency_symbol'
        ];

        // Update text settings
        for (const key of settingsToUpdate) {
            if (req.body[key] !== undefined) {
                await db.query(`
                    INSERT INTO site_settings (setting_key, setting_value, updated_at)
                    VALUES (?, ?, NOW())
                    ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = NOW()
                `, [key, req.body[key]]);
            }
        }

        // Handle file uploads
        if (req.files) {
            if (req.files['site_logo'] && req.files['site_logo'][0]) {
                const logoPath = '/images/' + req.files['site_logo'][0].filename;
                await db.query(`
                    INSERT INTO site_settings (setting_key, setting_value, setting_type, updated_at)
                    VALUES ('site_logo', ?, 'image', NOW())
                    ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = NOW()
                `, [logoPath]);
            }
            if (req.files['site_favicon'] && req.files['site_favicon'][0]) {
                const faviconPath = '/images/' + req.files['site_favicon'][0].filename;
                await db.query(`
                    INSERT INTO site_settings (setting_key, setting_value, setting_type, updated_at)
                    VALUES ('site_favicon', ?, 'image', NOW())
                    ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = NOW()
                `, [faviconPath]);
            }
        }

        req.flash('success', 'Appearance settings saved successfully');
        res.redirect('/admin/appearance');
    } catch (error) {
        console.error('Error saving appearance settings:', error);
        req.flash('error', 'Error saving appearance settings');
        res.redirect('/admin/appearance');
    }
});

// ==================== ADMIN BLOG MANAGEMENT ====================

// Blog Posts List
app.get('/admin/blog', isAdminAuthenticated, async (req, res) => {
    try {
        const { filter } = req.query;
        let whereClause = '';
        if (filter === 'published') whereClause = "WHERE bp.status = 'published'";
        else if (filter === 'draft') whereClause = "WHERE bp.status = 'draft'";

        const [posts] = await db.query(`
            SELECT bp.*, bc.name as category_name
            FROM blog_posts bp
            LEFT JOIN blog_categories bc ON bp.category_id = bc.id
            ${whereClause}
            ORDER BY bp.created_at DESC
        `);

        const [categories] = await db.query(`
            SELECT bc.*, COUNT(bp.id) as post_count
            FROM blog_categories bc
            LEFT JOIN blog_posts bp ON bc.id = bp.category_id
            GROUP BY bc.id
            ORDER BY bc.name
        `);

        const [statsRows] = await db.query(`
            SELECT
                COUNT(*) as total,
                SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) as published,
                SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft,
                SUM(views) as views
            FROM blog_posts
        `);
        const stats = statsRows[0] || { total: 0, published: 0, draft: 0, views: 0 };

        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/blog/index', {
            pageTitle: 'Blog Posts',
            activePage: 'blog',
            posts,
            categories,
            stats,
            filter,
            openTickets: openTickets[0].count,
            success: req.flash('success')[0],
            error: req.flash('error')[0]
        });
    } catch (error) {
        console.error('Error loading blog posts:', error);
        req.flash('error', 'Error loading blog posts');
        res.redirect('/admin/dashboard');
    }
});

// New Blog Post Form
app.get('/admin/blog/new', isAdminAuthenticated, async (req, res) => {
    try {
        const [categories] = await db.query('SELECT * FROM blog_categories ORDER BY name');
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/blog/form', {
            pageTitle: 'New Blog Post',
            activePage: 'blog',
            post: null,
            categories,
            openTickets: openTickets[0].count,
            error: req.flash('error')[0]
        });
    } catch (error) {
        console.error('Error loading form:', error);
        req.flash('error', 'Error loading form');
        res.redirect('/admin/blog');
    }
});

// Create Blog Post
app.post('/admin/blog', isAdminAuthenticated, upload.single('featured_image'), async (req, res) => {
    try {
        const { title, slug, excerpt, content, category_id, status, tags, meta_title, meta_description } = req.body;

        // Generate slug if not provided
        const finalSlug = slug || title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim();

        // Handle tags
        let tagsJson = null;
        if (tags) {
            const tagsArray = tags.split(',').map(t => t.trim()).filter(t => t);
            tagsJson = JSON.stringify(tagsArray);
        }

        // Handle featured image
        let featuredImage = null;
        if (req.file) {
            featuredImage = '/images/' + req.file.filename;
        }

        const publishedAt = status === 'published' ? new Date() : null;

        await db.query(`
            INSERT INTO blog_posts (title, slug, excerpt, content, featured_image, author_id, category_id, tags, status, published_at, meta_title, meta_description)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [title, finalSlug, excerpt || null, content, featuredImage, req.session.adminId, category_id || null, tagsJson, status, publishedAt, meta_title || null, meta_description || null]);

        req.flash('success', 'Blog post created successfully');
        res.redirect('/admin/blog');
    } catch (error) {
        console.error('Error creating blog post:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            req.flash('error', 'A post with this slug already exists');
        } else {
            req.flash('error', 'Error creating blog post');
        }
        res.redirect('/admin/blog/new');
    }
});

// Edit Blog Post Form
app.get('/admin/blog/:id/edit', isAdminAuthenticated, async (req, res) => {
    try {
        const [posts] = await db.query('SELECT * FROM blog_posts WHERE id = ?', [req.params.id]);
        if (posts.length === 0) {
            req.flash('error', 'Post not found');
            return res.redirect('/admin/blog');
        }

        const [categories] = await db.query('SELECT * FROM blog_categories ORDER BY name');
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/blog/form', {
            pageTitle: 'Edit Blog Post',
            activePage: 'blog',
            post: posts[0],
            categories,
            openTickets: openTickets[0].count,
            error: req.flash('error')[0]
        });
    } catch (error) {
        console.error('Error loading post:', error);
        req.flash('error', 'Error loading post');
        res.redirect('/admin/blog');
    }
});

// Update Blog Post
app.post('/admin/blog/:id', isAdminAuthenticated, upload.single('featured_image'), async (req, res) => {
    try {
        const { title, slug, excerpt, content, category_id, status, tags, meta_title, meta_description, remove_image } = req.body;

        const finalSlug = slug || title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim();

        let tagsJson = null;
        if (tags) {
            const tagsArray = tags.split(',').map(t => t.trim()).filter(t => t);
            tagsJson = JSON.stringify(tagsArray);
        }

        // Get current post data
        const [currentPost] = await db.query('SELECT * FROM blog_posts WHERE id = ?', [req.params.id]);
        let featuredImage = currentPost[0].featured_image;

        // Handle image removal or update
        if (remove_image === '1') {
            featuredImage = null;
        } else if (req.file) {
            featuredImage = '/images/' + req.file.filename;
        }

        // Handle published_at
        let publishedAt = currentPost[0].published_at;
        if (status === 'published' && !publishedAt) {
            publishedAt = new Date();
        }

        await db.query(`
            UPDATE blog_posts SET
                title = ?, slug = ?, excerpt = ?, content = ?, featured_image = ?,
                category_id = ?, tags = ?, status = ?, published_at = ?,
                meta_title = ?, meta_description = ?, updated_at = NOW()
            WHERE id = ?
        `, [title, finalSlug, excerpt || null, content, featuredImage, category_id || null, tagsJson, status, publishedAt, meta_title || null, meta_description || null, req.params.id]);

        req.flash('success', 'Blog post updated successfully');
        res.redirect('/admin/blog');
    } catch (error) {
        console.error('Error updating blog post:', error);
        req.flash('error', 'Error updating blog post');
        res.redirect(`/admin/blog/${req.params.id}/edit`);
    }
});

// Delete Blog Post
app.post('/admin/blog/:id/delete', isAdminAuthenticated, async (req, res) => {
    try {
        await db.query('DELETE FROM blog_posts WHERE id = ?', [req.params.id]);
        req.flash('success', 'Blog post deleted successfully');
        res.redirect('/admin/blog');
    } catch (error) {
        console.error('Error deleting blog post:', error);
        req.flash('error', 'Error deleting blog post');
        res.redirect('/admin/blog');
    }
});

// Create Blog Category
app.post('/admin/blog/categories', isAdminAuthenticated, async (req, res) => {
    try {
        const { name, description } = req.body;
        const slug = name.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim();

        await db.query('INSERT INTO blog_categories (name, slug, description) VALUES (?, ?, ?)', [name, slug, description || null]);

        req.flash('success', 'Category created successfully');
        res.redirect('/admin/blog');
    } catch (error) {
        console.error('Error creating category:', error);
        req.flash('error', 'Error creating category');
        res.redirect('/admin/blog');
    }
});

// Delete Blog Category
app.post('/admin/blog/categories/:id/delete', isAdminAuthenticated, async (req, res) => {
    try {
        await db.query('DELETE FROM blog_categories WHERE id = ?', [req.params.id]);
        req.flash('success', 'Category deleted successfully');
        res.redirect('/admin/blog');
    } catch (error) {
        console.error('Error deleting category:', error);
        req.flash('error', 'Error deleting category');
        res.redirect('/admin/blog');
    }
});

// ==================== ADMIN SEO SETTINGS ====================

// SEO Settings Page
app.get('/admin/seo', isAdminAuthenticated, async (req, res) => {
    try {
        const [seoSettings] = await db.query('SELECT * FROM seo_settings ORDER BY page_key');
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/seo/index', {
            pageTitle: 'SEO Settings',
            activePage: 'seo',
            seoSettings,
            openTickets: openTickets[0].count,
            success: req.flash('success')[0],
            error: req.flash('error')[0]
        });
    } catch (error) {
        console.error('Error loading SEO settings:', error);
        req.flash('error', 'Error loading SEO settings');
        res.redirect('/admin/dashboard');
    }
});

// Save SEO Settings
app.post('/admin/seo', isAdminAuthenticated, async (req, res) => {
    try {
        const {
            page_key, meta_title, meta_description, meta_keywords,
            og_title, og_description, og_image, twitter_card,
            canonical_url, no_index, no_follow
        } = req.body;

        await db.query(`
            INSERT INTO seo_settings (page_key, meta_title, meta_description, meta_keywords, og_title, og_description, og_image, twitter_card, canonical_url, no_index, no_follow, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
            ON DUPLICATE KEY UPDATE
                meta_title = VALUES(meta_title),
                meta_description = VALUES(meta_description),
                meta_keywords = VALUES(meta_keywords),
                og_title = VALUES(og_title),
                og_description = VALUES(og_description),
                og_image = VALUES(og_image),
                twitter_card = VALUES(twitter_card),
                canonical_url = VALUES(canonical_url),
                no_index = VALUES(no_index),
                no_follow = VALUES(no_follow),
                updated_at = NOW()
        `, [page_key, meta_title || null, meta_description || null, meta_keywords || null, og_title || null, og_description || null, og_image || null, twitter_card || 'summary_large_image', canonical_url || null, no_index ? 1 : 0, no_follow ? 1 : 0]);

        req.flash('success', 'SEO settings saved successfully');
        res.redirect('/admin/seo');
    } catch (error) {
        console.error('Error saving SEO settings:', error);
        req.flash('error', 'Error saving SEO settings');
        res.redirect('/admin/seo');
    }
});

// Add Custom Page
app.post('/admin/seo/add-page', isAdminAuthenticated, async (req, res) => {
    try {
        const { page_key, meta_title, meta_description } = req.body;

        await db.query(`
            INSERT INTO seo_settings (page_key, meta_title, meta_description)
            VALUES (?, ?, ?)
        `, [page_key.toLowerCase().replace(/[^a-z0-9-]/g, '-'), meta_title, meta_description]);

        req.flash('success', 'Page added successfully');
        res.redirect('/admin/seo');
    } catch (error) {
        console.error('Error adding page:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            req.flash('error', 'This page already exists');
        } else {
            req.flash('error', 'Error adding page');
        }
        res.redirect('/admin/seo');
    }
});

// ==================== ADMIN EMAIL TEMPLATES ====================

// Email Templates List
app.get('/admin/email-templates', isAdminAuthenticated, async (req, res) => {
    try {
        const [templates] = await db.query('SELECT * FROM email_templates ORDER BY name');
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/email-templates/index', {
            pageTitle: 'Email Templates',
            activePage: 'email-templates',
            templates,
            openTickets: openTickets[0].count,
            success: req.flash('success')[0],
            error: req.flash('error')[0]
        });
    } catch (error) {
        console.error('Error loading email templates:', error);
        req.flash('error', 'Error loading email templates');
        res.redirect('/admin/dashboard');
    }
});

// Create Email Template
app.post('/admin/email-templates', isAdminAuthenticated, async (req, res) => {
    try {
        const { name, slug, subject, variables } = req.body;

        // Parse variables
        let varsJson = null;
        if (variables) {
            const varsArray = variables.split(',').map(v => v.trim()).filter(v => v);
            varsJson = JSON.stringify(varsArray);
        }

        await db.query(`
            INSERT INTO email_templates (name, slug, subject, body, variables)
            VALUES (?, ?, ?, '', ?)
        `, [name, slug.toLowerCase().replace(/[^a-z0-9-]/g, '-'), subject, varsJson]);

        req.flash('success', 'Email template created successfully');
        res.redirect('/admin/email-templates');
    } catch (error) {
        console.error('Error creating template:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            req.flash('error', 'A template with this slug already exists');
        } else {
            req.flash('error', 'Error creating template');
        }
        res.redirect('/admin/email-templates');
    }
});

// Edit Email Template
app.get('/admin/email-templates/:id/edit', isAdminAuthenticated, async (req, res) => {
    try {
        const [templates] = await db.query('SELECT * FROM email_templates WHERE id = ?', [req.params.id]);
        if (templates.length === 0) {
            req.flash('error', 'Template not found');
            return res.redirect('/admin/email-templates');
        }

        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/email-templates/edit', {
            pageTitle: 'Edit Email Template',
            activePage: 'email-templates',
            template: templates[0],
            openTickets: openTickets[0].count,
            error: req.flash('error')[0]
        });
    } catch (error) {
        console.error('Error loading template:', error);
        req.flash('error', 'Error loading template');
        res.redirect('/admin/email-templates');
    }
});

// Update Email Template
app.post('/admin/email-templates/:id', isAdminAuthenticated, async (req, res) => {
    try {
        const { name, subject, body, variables, is_active } = req.body;

        let varsJson = null;
        if (variables) {
            const varsArray = variables.split(',').map(v => v.trim()).filter(v => v);
            varsJson = JSON.stringify(varsArray);
        }

        await db.query(`
            UPDATE email_templates SET
                name = ?, subject = ?, body = ?, variables = ?, is_active = ?, updated_at = NOW()
            WHERE id = ?
        `, [name, subject, body, varsJson, is_active ? 1 : 0, req.params.id]);

        req.flash('success', 'Email template updated successfully');
        res.redirect('/admin/email-templates');
    } catch (error) {
        console.error('Error updating template:', error);
        req.flash('error', 'Error updating template');
        res.redirect(`/admin/email-templates/${req.params.id}/edit`);
    }
});

// Preview Email Template (JSON response)
app.get('/admin/email-templates/:id/preview', isAdminAuthenticated, async (req, res) => {
    try {
        const [templates] = await db.query('SELECT * FROM email_templates WHERE id = ?', [req.params.id]);
        if (templates.length === 0) {
            return res.status(404).json({ error: 'Template not found' });
        }

        // Replace variables with sample data
        let body = templates[0].body || '';
        body = body.replace(/\{\{name\}\}/g, 'John Doe');
        body = body.replace(/\{\{email\}\}/g, 'john@example.com');
        body = body.replace(/\{\{order_number\}\}/g, 'ORD-12345');
        body = body.replace(/\{\{invoice_number\}\}/g, 'INV-00001');
        body = body.replace(/\{\{total\}\}/g, '$499.00');
        body = body.replace(/\{\{amount\}\}/g, '$499.00');
        body = body.replace(/\{\{due_date\}\}/g, new Date().toLocaleDateString());
        body = body.replace(/\{\{ticket_id\}\}/g, 'TKT-001');
        body = body.replace(/\{\{message\}\}/g, 'This is a sample message preview.');
        body = body.replace(/\{\{status\}\}/g, 'In Progress');
        body = body.replace(/\{\{reset_link\}\}/g, '#');

        res.json({ subject: templates[0].subject, body });
    } catch (error) {
        console.error('Error loading preview:', error);
        res.status(500).json({ error: 'Error loading preview' });
    }
});

// ==================== ADMIN PAYMENT GATEWAYS ====================

// Payment Gateways Settings
app.get('/admin/payment-gateways', isAdminAuthenticated, async (req, res) => {
    try {
        const [gateways] = await db.query('SELECT * FROM payment_gateways ORDER BY display_order');

        // Parse JSON fields
        const parsedGateways = gateways.map(g => ({
            ...g,
            credentials: typeof g.credentials === 'string' ? JSON.parse(g.credentials) : g.credentials,
            settings: typeof g.settings === 'string' ? JSON.parse(g.settings) : g.settings
        }));

        res.render('admin/payments/gateways', {
            pageTitle: 'Payment Gateways',
            activePage: 'payment-gateways',
            gateways: parsedGateways,
            success: req.query.success,
            error: req.query.error
        });
    } catch (error) {
        console.error('Error loading payment gateways:', error);
        res.render('admin/payments/gateways', {
            pageTitle: 'Payment Gateways',
            activePage: 'payment-gateways',
            gateways: [],
            error: 'Error loading payment gateways'
        });
    }
});

// Update JazzCash Settings
app.post('/admin/payment-gateways/jazzcash', isAdminAuthenticated, async (req, res) => {
    try {
        const { merchant_id, password, integrity_salt, api_url, return_url, min_amount, max_amount, is_test_mode, is_active } = req.body;

        const credentials = JSON.stringify({
            merchant_id: merchant_id || '',
            password: password || '',
            integrity_salt: integrity_salt || '',
            api_url: api_url || 'https://sandbox.jazzcash.com.pk/ApplicationAPI/API/Payment/DoTransaction',
            return_url: return_url || ''
        });

        const settings = JSON.stringify({
            min_amount: parseInt(min_amount) || 10,
            max_amount: parseInt(max_amount) || 50000,
            currency: 'PKR'
        });

        await db.query(`
            UPDATE payment_gateways SET
                credentials = ?,
                settings = ?,
                is_test_mode = ?,
                is_active = ?,
                updated_at = NOW()
            WHERE slug = 'jazzcash'
        `, [credentials, settings, is_test_mode ? 1 : 0, is_active ? 1 : 0]);

        res.redirect('/admin/payment-gateways?success=JazzCash settings updated successfully');
    } catch (error) {
        console.error('Error updating JazzCash:', error);
        res.redirect('/admin/payment-gateways?error=Error updating JazzCash settings');
    }
});

// Update EasyPaisa Settings
app.post('/admin/payment-gateways/easypaisa', isAdminAuthenticated, async (req, res) => {
    try {
        const { store_id, store_password, account_number, api_url, return_url, min_amount, max_amount, is_test_mode, is_active } = req.body;

        const credentials = JSON.stringify({
            store_id: store_id || '',
            store_password: store_password || '',
            account_number: account_number || '',
            api_url: api_url || 'https://easypaystg.easypaisa.com.pk/easypay-service/rest/v4/initiate-ma-transaction',
            return_url: return_url || ''
        });

        const settings = JSON.stringify({
            min_amount: parseInt(min_amount) || 10,
            max_amount: parseInt(max_amount) || 50000,
            currency: 'PKR'
        });

        await db.query(`
            UPDATE payment_gateways SET
                credentials = ?,
                settings = ?,
                is_test_mode = ?,
                is_active = ?,
                updated_at = NOW()
            WHERE slug = 'easypaisa'
        `, [credentials, settings, is_test_mode ? 1 : 0, is_active ? 1 : 0]);

        res.redirect('/admin/payment-gateways?success=EasyPaisa settings updated successfully');
    } catch (error) {
        console.error('Error updating EasyPaisa:', error);
        res.redirect('/admin/payment-gateways?error=Error updating EasyPaisa settings');
    }
});

// Update Bank Transfer Settings
app.post('/admin/payment-gateways/bank_transfer', isAdminAuthenticated, async (req, res) => {
    try {
        const { bank_name, account_title, account_number, iban, branch_code, swift_code, instructions, min_amount, max_amount, requires_approval, is_active } = req.body;

        const credentials = JSON.stringify({
            bank_name: bank_name || '',
            account_title: account_title || '',
            account_number: account_number || '',
            iban: iban || '',
            branch_code: branch_code || '',
            swift_code: swift_code || ''
        });

        const settings = JSON.stringify({
            min_amount: parseInt(min_amount) || 100,
            max_amount: parseInt(max_amount) || 1000000,
            currency: 'PKR',
            requires_approval: requires_approval ? true : false
        });

        await db.query(`
            UPDATE payment_gateways SET
                credentials = ?,
                settings = ?,
                instructions = ?,
                is_active = ?,
                updated_at = NOW()
            WHERE slug = 'bank_transfer'
        `, [credentials, settings, instructions || '', is_active ? 1 : 0]);

        res.redirect('/admin/payment-gateways?success=Bank Transfer settings updated successfully');
    } catch (error) {
        console.error('Error updating Bank Transfer:', error);
        res.redirect('/admin/payment-gateways?error=Error updating Bank Transfer settings');
    }
});

// Admin Transactions List
app.get('/admin/transactions', isAdminAuthenticated, async (req, res) => {
    let transactions = [];
    try {
        const [result] = await db.query(`
            SELECT pt.*, u.full_name as user_name, u.email as user_email,
                   pg.display_name as gateway_name
            FROM payment_transactions pt
            LEFT JOIN users u ON pt.user_id = u.id
            LEFT JOIN payment_gateways pg ON pt.gateway_id = pg.id
            ORDER BY pt.created_at DESC
            LIMIT 100
        `);
        transactions = result;
    } catch (error) {
        // Table might not exist yet - that's OK
        console.log('Transactions table may not exist yet');
    }

    res.render('admin/payments/transactions', {
        pageTitle: 'Transactions',
        activePage: 'transactions',
        transactions
    });
});

// ==================== ADMIN KNOWLEDGEBASE MANAGEMENT ====================

// KB Articles List
app.get('/admin/knowledgebase', isAdminAuthenticated, async (req, res) => {
    try {
        const { filter } = req.query;
        let whereClause = '';
        if (filter === 'published') whereClause = "WHERE ka.status = 'published'";
        else if (filter === 'draft') whereClause = "WHERE ka.status = 'draft'";

        const [articles] = await db.query(`
            SELECT ka.*, kc.name as category_name, kc.icon as category_icon
            FROM kb_articles ka
            LEFT JOIN kb_categories kc ON ka.category_id = kc.id
            ${whereClause}
            ORDER BY ka.category_id, ka.display_order, ka.title
        `);

        const [categories] = await db.query(`
            SELECT kc.*, COUNT(ka.id) as article_count
            FROM kb_categories kc
            LEFT JOIN kb_articles ka ON kc.id = ka.category_id
            GROUP BY kc.id
            ORDER BY kc.display_order, kc.name
        `);

        const [statsRows] = await db.query(`
            SELECT
                COUNT(*) as total,
                SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) as published,
                SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft,
                SUM(views) as views
            FROM kb_articles
        `);
        const stats = statsRows[0] || { total: 0, published: 0, draft: 0, views: 0 };

        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/knowledgebase/index', {
            pageTitle: 'Knowledgebase',
            activePage: 'knowledgebase',
            articles,
            categories,
            stats,
            filter,
            openTickets: openTickets[0].count,
            success: req.flash('success')[0],
            error: req.flash('error')[0]
        });
    } catch (error) {
        console.error('Error loading KB articles:', error);
        req.flash('error', 'Error loading knowledgebase');
        res.redirect('/admin/dashboard');
    }
});

// New KB Article Form
app.get('/admin/knowledgebase/new', isAdminAuthenticated, async (req, res) => {
    try {
        const [categories] = await db.query("SELECT * FROM kb_categories WHERE status = 'active' ORDER BY display_order, name");
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/knowledgebase/form', {
            pageTitle: 'New Article',
            activePage: 'knowledgebase',
            article: null,
            categories,
            openTickets: openTickets[0].count,
            error: req.flash('error')[0]
        });
    } catch (error) {
        console.error('Error loading form:', error);
        req.flash('error', 'Error loading form');
        res.redirect('/admin/knowledgebase');
    }
});

// Create KB Article
app.post('/admin/knowledgebase', isAdminAuthenticated, async (req, res) => {
    try {
        const { title, slug, content, category_id, status, display_order } = req.body;

        const finalSlug = slug || title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim();

        await db.query(`
            INSERT INTO kb_articles (title, slug, content, category_id, author_id, status, display_order)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [title, finalSlug, content, category_id, req.session.adminId, status, display_order || 0]);

        req.flash('success', 'Article created successfully');
        res.redirect('/admin/knowledgebase');
    } catch (error) {
        console.error('Error creating article:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            req.flash('error', 'An article with this slug already exists');
        } else {
            req.flash('error', 'Error creating article');
        }
        res.redirect('/admin/knowledgebase/new');
    }
});

// Edit KB Article Form
app.get('/admin/knowledgebase/:id/edit', isAdminAuthenticated, async (req, res) => {
    try {
        const [articles] = await db.query('SELECT * FROM kb_articles WHERE id = ?', [req.params.id]);
        if (articles.length === 0) {
            req.flash('error', 'Article not found');
            return res.redirect('/admin/knowledgebase');
        }

        const [categories] = await db.query("SELECT * FROM kb_categories WHERE status = 'active' ORDER BY display_order, name");
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/knowledgebase/form', {
            pageTitle: 'Edit Article',
            activePage: 'knowledgebase',
            article: articles[0],
            categories,
            openTickets: openTickets[0].count,
            error: req.flash('error')[0]
        });
    } catch (error) {
        console.error('Error loading article:', error);
        req.flash('error', 'Error loading article');
        res.redirect('/admin/knowledgebase');
    }
});

// Update KB Article
app.post('/admin/knowledgebase/:id', isAdminAuthenticated, async (req, res) => {
    try {
        const { title, slug, content, category_id, status, display_order } = req.body;

        const finalSlug = slug || title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim();

        await db.query(`
            UPDATE kb_articles SET
                title = ?, slug = ?, content = ?, category_id = ?, status = ?, display_order = ?, updated_at = NOW()
            WHERE id = ?
        `, [title, finalSlug, content, category_id, status, display_order || 0, req.params.id]);

        req.flash('success', 'Article updated successfully');
        res.redirect('/admin/knowledgebase');
    } catch (error) {
        console.error('Error updating article:', error);
        req.flash('error', 'Error updating article');
        res.redirect(`/admin/knowledgebase/${req.params.id}/edit`);
    }
});

// Delete KB Article
app.post('/admin/knowledgebase/:id/delete', isAdminAuthenticated, async (req, res) => {
    try {
        await db.query('DELETE FROM kb_articles WHERE id = ?', [req.params.id]);
        req.flash('success', 'Article deleted successfully');
        res.redirect('/admin/knowledgebase');
    } catch (error) {
        console.error('Error deleting article:', error);
        req.flash('error', 'Error deleting article');
        res.redirect('/admin/knowledgebase');
    }
});

// Create KB Category
app.post('/admin/knowledgebase/categories', isAdminAuthenticated, async (req, res) => {
    try {
        const { name, icon, description } = req.body;
        const slug = name.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim();

        // Get max display order
        const [maxOrder] = await db.query('SELECT MAX(display_order) as max_order FROM kb_categories');
        const displayOrder = (maxOrder[0].max_order || 0) + 1;

        await db.query('INSERT INTO kb_categories (name, slug, icon, description, display_order) VALUES (?, ?, ?, ?, ?)',
            [name, slug, icon || 'fa-folder', description || null, displayOrder]);

        req.flash('success', 'Category created successfully');
        res.redirect('/admin/knowledgebase');
    } catch (error) {
        console.error('Error creating category:', error);
        req.flash('error', 'Error creating category');
        res.redirect('/admin/knowledgebase');
    }
});

// Delete KB Category
app.post('/admin/knowledgebase/categories/:id/delete', isAdminAuthenticated, async (req, res) => {
    try {
        await db.query('DELETE FROM kb_categories WHERE id = ?', [req.params.id]);
        req.flash('success', 'Category deleted successfully');
        res.redirect('/admin/knowledgebase');
    } catch (error) {
        console.error('Error deleting category:', error);
        req.flash('error', 'Error deleting category');
        res.redirect('/admin/knowledgebase');
    }
});

// ==================== PUBLIC BLOG ROUTES ====================

// Blog Listing
app.get('/blog', async (req, res) => {
    try {
        const { search, tag } = req.query;
        let whereClause = "WHERE bp.status = 'published'";
        let params = [];

        if (search) {
            whereClause += " AND (bp.title LIKE ? OR bp.content LIKE ?)";
            params.push(`%${search}%`, `%${search}%`);
        }

        const [posts] = await db.query(`
            SELECT bp.*, bc.name as category_name, bc.slug as category_slug
            FROM blog_posts bp
            LEFT JOIN blog_categories bc ON bp.category_id = bc.id
            ${whereClause}
            ORDER BY bp.published_at DESC
        `, params);

        // Filter by tag if provided
        let filteredPosts = posts;
        if (tag) {
            filteredPosts = posts.filter(post => {
                if (!post.tags) return false;
                const tagsArray = typeof post.tags === 'string' ? JSON.parse(post.tags) : post.tags;
                return tagsArray.includes(tag);
            });
        }

        const [categories] = await db.query(`
            SELECT bc.*, COUNT(bp.id) as post_count
            FROM blog_categories bc
            LEFT JOIN blog_posts bp ON bc.id = bp.category_id AND bp.status = 'published'
            GROUP BY bc.id
            ORDER BY bc.name
        `);

        // Get unique tags from all posts
        const allTags = new Set();
        posts.forEach(post => {
            if (post.tags) {
                const tagsArray = typeof post.tags === 'string' ? JSON.parse(post.tags) : post.tags;
                tagsArray.forEach(t => allTags.add(t));
            }
        });

        const [seoRows] = await db.query("SELECT * FROM seo_settings WHERE page_key = 'blog'");
        const seo = seoRows[0] || {};

        res.render('blog/index', {
            pageTitle: 'Blog',
            posts: filteredPosts,
            categories,
            tags: Array.from(allTags).slice(0, 15),
            category: null,
            search,
            seo
        });
    } catch (error) {
        console.error('Error loading blog:', error);
        res.status(500).send('Error loading blog');
    }
});

// Blog Category
app.get('/blog/category/:slug', async (req, res) => {
    try {
        const [categoryRows] = await db.query('SELECT * FROM blog_categories WHERE slug = ?', [req.params.slug]);
        if (categoryRows.length === 0) {
            return res.status(404).send('Category not found');
        }
        const category = categoryRows[0];

        const [posts] = await db.query(`
            SELECT bp.*, bc.name as category_name, bc.slug as category_slug
            FROM blog_posts bp
            LEFT JOIN blog_categories bc ON bp.category_id = bc.id
            WHERE bp.status = 'published' AND bp.category_id = ?
            ORDER BY bp.published_at DESC
        `, [category.id]);

        const [categories] = await db.query(`
            SELECT bc.*, COUNT(bp.id) as post_count
            FROM blog_categories bc
            LEFT JOIN blog_posts bp ON bc.id = bp.category_id AND bp.status = 'published'
            GROUP BY bc.id
            ORDER BY bc.name
        `);

        const allTags = new Set();
        posts.forEach(post => {
            if (post.tags) {
                const tagsArray = typeof post.tags === 'string' ? JSON.parse(post.tags) : post.tags;
                tagsArray.forEach(t => allTags.add(t));
            }
        });

        res.render('blog/index', {
            pageTitle: category.name + ' - Blog',
            posts,
            categories,
            tags: Array.from(allTags).slice(0, 15),
            category,
            search: null,
            seo: { meta_title: category.name + ' - Blog - Code0.space', meta_description: category.description }
        });
    } catch (error) {
        console.error('Error loading category:', error);
        res.status(500).send('Error loading category');
    }
});

// Single Blog Post
app.get('/blog/:slug', async (req, res) => {
    try {
        const [posts] = await db.query(`
            SELECT bp.*, bc.name as category_name, bc.slug as category_slug, au.full_name as author_name
            FROM blog_posts bp
            LEFT JOIN blog_categories bc ON bp.category_id = bc.id
            LEFT JOIN admin_users au ON bp.author_id = au.id
            WHERE bp.slug = ? AND bp.status = 'published'
        `, [req.params.slug]);

        if (posts.length === 0) {
            return res.status(404).send('Post not found');
        }

        const post = posts[0];

        // Increment views
        await db.query('UPDATE blog_posts SET views = views + 1 WHERE id = ?', [post.id]);

        // Get related posts
        const [relatedPosts] = await db.query(`
            SELECT id, title, slug, featured_image, published_at, created_at
            FROM blog_posts
            WHERE status = 'published' AND id != ? AND category_id = ?
            ORDER BY published_at DESC
            LIMIT 3
        `, [post.id, post.category_id]);

        const [categories] = await db.query('SELECT * FROM blog_categories ORDER BY name');

        res.render('blog/post', {
            pageTitle: post.title,
            post,
            relatedPosts,
            categories
        });
    } catch (error) {
        console.error('Error loading post:', error);
        res.status(500).send('Error loading post');
    }
});

// ==================== PUBLIC KNOWLEDGEBASE ROUTES ====================

// Knowledgebase Home
app.get('/knowledgebase', async (req, res) => {
    try {
        const { search } = req.query;
        let searchResults = null;

        if (search) {
            const [results] = await db.query(`
                SELECT ka.*, kc.name as category_name
                FROM kb_articles ka
                LEFT JOIN kb_categories kc ON ka.category_id = kc.id
                WHERE ka.status = 'published' AND (ka.title LIKE ? OR ka.content LIKE ?)
                ORDER BY ka.views DESC
            `, [`%${search}%`, `%${search}%`]);
            searchResults = results;
        }

        const [categories] = await db.query(`
            SELECT kc.*, COUNT(ka.id) as article_count
            FROM kb_categories kc
            LEFT JOIN kb_articles ka ON kc.id = ka.category_id AND ka.status = 'published'
            WHERE kc.status = 'active'
            GROUP BY kc.id
            ORDER BY kc.display_order, kc.name
        `);

        const [popularArticles] = await db.query(`
            SELECT ka.*, kc.name as category_name
            FROM kb_articles ka
            LEFT JOIN kb_categories kc ON ka.category_id = kc.id
            WHERE ka.status = 'published'
            ORDER BY ka.views DESC
            LIMIT 5
        `);

        const [seoRows] = await db.query("SELECT * FROM seo_settings WHERE page_key = 'knowledgebase'");
        const seo = seoRows[0] || {};

        res.render('knowledgebase/index', {
            pageTitle: 'Help Center',
            categories,
            popularArticles,
            searchResults,
            search,
            seo
        });
    } catch (error) {
        console.error('Error loading knowledgebase:', error);
        res.status(500).send('Error loading knowledgebase');
    }
});

// KB Category
app.get('/knowledgebase/category/:slug', async (req, res) => {
    try {
        const [categoryRows] = await db.query("SELECT * FROM kb_categories WHERE slug = ? AND status = 'active'", [req.params.slug]);
        if (categoryRows.length === 0) {
            return res.status(404).send('Category not found');
        }
        const category = categoryRows[0];

        const [articles] = await db.query(`
            SELECT * FROM kb_articles
            WHERE status = 'published' AND category_id = ?
            ORDER BY display_order, title
        `, [category.id]);

        const [categories] = await db.query(`
            SELECT kc.*, COUNT(ka.id) as article_count
            FROM kb_categories kc
            LEFT JOIN kb_articles ka ON kc.id = ka.category_id AND ka.status = 'published'
            WHERE kc.status = 'active'
            GROUP BY kc.id
            ORDER BY kc.display_order, kc.name
        `);

        res.render('knowledgebase/category', {
            pageTitle: category.name + ' - Help Center',
            category,
            articles,
            categories
        });
    } catch (error) {
        console.error('Error loading category:', error);
        res.status(500).send('Error loading category');
    }
});

// Single KB Article
app.get('/knowledgebase/:slug', async (req, res) => {
    try {
        // Check if it's a helpful rating request first
        if (req.params.slug.match(/^\d+$/)) {
            return res.status(404).send('Article not found');
        }

        const [articles] = await db.query(`
            SELECT ka.*, kc.name as category_name, kc.slug as category_slug, kc.icon as category_icon
            FROM kb_articles ka
            LEFT JOIN kb_categories kc ON ka.category_id = kc.id
            WHERE ka.slug = ? AND ka.status = 'published'
        `, [req.params.slug]);

        if (articles.length === 0) {
            return res.status(404).send('Article not found');
        }

        const article = articles[0];

        // Increment views
        await db.query('UPDATE kb_articles SET views = views + 1 WHERE id = ?', [article.id]);

        // Get related articles
        const [relatedArticles] = await db.query(`
            SELECT id, title, slug
            FROM kb_articles
            WHERE status = 'published' AND id != ? AND category_id = ?
            ORDER BY display_order, title
            LIMIT 5
        `, [article.id, article.category_id]);

        res.render('knowledgebase/article', {
            pageTitle: article.title,
            article,
            relatedArticles
        });
    } catch (error) {
        console.error('Error loading article:', error);
        res.status(500).send('Error loading article');
    }
});

// Rate Article Helpful
app.post('/knowledgebase/:id/helpful', async (req, res) => {
    try {
        const { helpful } = req.body;
        const column = helpful === 'yes' ? 'helpful_yes' : 'helpful_no';

        await db.query(`UPDATE kb_articles SET ${column} = ${column} + 1 WHERE id = ?`, [req.params.id]);

        res.json({ success: true });
    } catch (error) {
        console.error('Error rating article:', error);
        res.status(500).json({ success: false });
    }
});

// ==================== DYNAMIC SITEMAP ====================

// Dynamic sitemap.xml
app.get('/sitemap.xml', async (req, res) => {
    try {
        const baseUrl = 'https://code0.space';

        // Get all published products/services
        const [products] = await db.query("SELECT slug, updated_at FROM products WHERE status = 'active'");

        // Get all published blog posts
        const [posts] = await db.query("SELECT slug, updated_at FROM blog_posts WHERE status = 'published'");

        // Get all published KB articles
        const [articles] = await db.query("SELECT slug, updated_at FROM kb_articles WHERE status = 'published'");

        // Get blog categories
        const [blogCategories] = await db.query("SELECT slug FROM blog_categories");

        // Get KB categories
        const [kbCategories] = await db.query("SELECT slug FROM kb_categories WHERE status = 'active'");

        let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
        xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

        // Static pages
        const staticPages = [
            { url: '/', priority: '1.0', changefreq: 'weekly' },
            { url: '/services', priority: '0.9', changefreq: 'weekly' },
            { url: '/about', priority: '0.8', changefreq: 'monthly' },
            { url: '/contact', priority: '0.8', changefreq: 'monthly' },
            { url: '/blog', priority: '0.8', changefreq: 'daily' },
            { url: '/knowledgebase', priority: '0.7', changefreq: 'weekly' },
            { url: '/login', priority: '0.5', changefreq: 'yearly' },
            { url: '/register', priority: '0.5', changefreq: 'yearly' }
        ];

        staticPages.forEach(page => {
            xml += '  <url>\n';
            xml += `    <loc>${baseUrl}${page.url}</loc>\n`;
            xml += `    <changefreq>${page.changefreq}</changefreq>\n`;
            xml += `    <priority>${page.priority}</priority>\n`;
            xml += '  </url>\n';
        });

        // Products/Services
        products.forEach(product => {
            xml += '  <url>\n';
            xml += `    <loc>${baseUrl}/services/${product.slug}</loc>\n`;
            xml += `    <lastmod>${product.updated_at ? new Date(product.updated_at).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]}</lastmod>\n`;
            xml += '    <changefreq>weekly</changefreq>\n';
            xml += '    <priority>0.8</priority>\n';
            xml += '  </url>\n';
        });

        // Blog posts
        posts.forEach(post => {
            xml += '  <url>\n';
            xml += `    <loc>${baseUrl}/blog/${post.slug}</loc>\n`;
            xml += `    <lastmod>${post.updated_at ? new Date(post.updated_at).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]}</lastmod>\n`;
            xml += '    <changefreq>monthly</changefreq>\n';
            xml += '    <priority>0.7</priority>\n';
            xml += '  </url>\n';
        });

        // Blog categories
        blogCategories.forEach(cat => {
            xml += '  <url>\n';
            xml += `    <loc>${baseUrl}/blog/category/${cat.slug}</loc>\n`;
            xml += '    <changefreq>weekly</changefreq>\n';
            xml += '    <priority>0.6</priority>\n';
            xml += '  </url>\n';
        });

        // KB articles
        articles.forEach(article => {
            xml += '  <url>\n';
            xml += `    <loc>${baseUrl}/knowledgebase/${article.slug}</loc>\n`;
            xml += `    <lastmod>${article.updated_at ? new Date(article.updated_at).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]}</lastmod>\n`;
            xml += '    <changefreq>monthly</changefreq>\n';
            xml += '    <priority>0.6</priority>\n';
            xml += '  </url>\n';
        });

        // KB categories
        kbCategories.forEach(cat => {
            xml += '  <url>\n';
            xml += `    <loc>${baseUrl}/knowledgebase/category/${cat.slug}</loc>\n`;
            xml += '    <changefreq>weekly</changefreq>\n';
            xml += '    <priority>0.5</priority>\n';
            xml += '  </url>\n';
        });

        xml += '</urlset>';

        res.header('Content-Type', 'application/xml');
        res.send(xml);
    } catch (error) {
        console.error('Error generating sitemap:', error);
        res.status(500).send('Error generating sitemap');
    }
});

// ==================== ERROR HANDLING ====================

// CSRF Error Handler
app.use((err, req, res, next) => {
    if (err.code === 'EBADCSRFTOKEN') {
        req.flash('error', 'Form has expired. Please try again.');
        const redirectUrl = req.get('Referrer') || '/';
        return res.redirect(redirectUrl);
    }
    next(err);
});

// General Error Handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).send('Something went wrong!');
});

// ==================== START SERVER ====================

const http = require('http');
const server = http.createServer(app);

// ==================== WEBSOCKET FOR SSH TERMINAL ====================

const WebSocket = require('ws');
const { Client: SSHClient } = require('ssh2');
const crypto = require('crypto');

const wss = new WebSocket.Server({ server, path: '/ws/terminal' });

// Decryption helper
const decryptPassword = (encrypted) => {
    if (!encrypted) return null;
    try {
        const decipher = crypto.createDecipheriv('aes-256-cbc',
            crypto.scryptSync(process.env.SESSION_SECRET || 'default-secret-key', 'salt', 32),
            Buffer.alloc(16, 0));
        let decrypted = decipher.update(encrypted, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    } catch (e) {
        console.error('Decryption error:', e);
        return null;
    }
};

wss.on('connection', async (ws, req) => {
    // Extract server ID from URL
    const urlParts = req.url.split('/');
    const serverId = urlParts[urlParts.length - 1].split('?')[0];

    let sshClient = null;
    let sshStream = null;
    let userId = null;
    let serverData = null;

    console.log(`WebSocket connection for server ID: ${serverId}`);

    ws.on('message', async (message) => {
        try {
            const msg = JSON.parse(message);

            switch (msg.type) {
                case 'auth':
                    // Get session from cookie (simplified - in production use proper session validation)
                    const cookies = req.headers.cookie || '';
                    const sessionMatch = cookies.match(/connect\.sid=([^;]+)/);

                    if (!sessionMatch) {
                        ws.send(JSON.stringify({ type: 'error', message: 'Authentication required', details: 'Please login to connect' }));
                        ws.close();
                        return;
                    }

                    try {
                        // Get server details from database
                        const [servers] = await db.query(
                            'SELECT * FROM client_servers WHERE id = ?',
                            [serverId]
                        );

                        if (servers.length === 0) {
                            ws.send(JSON.stringify({ type: 'error', message: 'Server not found', details: 'The requested server does not exist' }));
                            ws.close();
                            return;
                        }

                        serverData = servers[0];
                        userId = serverData.user_id;

                        // Decrypt credentials
                        const password = decryptPassword(serverData.password_encrypted);
                        const privateKey = decryptPassword(serverData.ssh_key);

                        // Create SSH connection
                        sshClient = new SSHClient();

                        sshClient.on('ready', () => {
                            console.log(`SSH connection established to ${serverData.hostname}`);

                            sshClient.shell({ term: 'xterm-256color' }, (err, stream) => {
                                if (err) {
                                    ws.send(JSON.stringify({ type: 'error', message: 'Shell error', details: err.message }));
                                    return;
                                }

                                sshStream = stream;

                                // Send connected message
                                ws.send(JSON.stringify({ type: 'connected' }));

                                // Update last connected timestamp
                                db.query(
                                    'UPDATE client_servers SET last_connected_at = NOW(), connection_count = connection_count + 1 WHERE id = ?',
                                    [serverId]
                                ).catch(console.error);

                                // Log connection
                                db.query(
                                    'INSERT INTO server_connection_logs (server_id, user_id, ip_address, user_agent, status) VALUES (?, ?, ?, ?, ?)',
                                    [serverId, userId, req.socket.remoteAddress, req.headers['user-agent'], 'connected']
                                ).catch(console.error);

                                // Forward SSH output to WebSocket
                                stream.on('data', (data) => {
                                    if (ws.readyState === WebSocket.OPEN) {
                                        ws.send(JSON.stringify({ type: 'data', data: data.toString('utf8') }));
                                    }
                                });

                                stream.on('close', () => {
                                    ws.send(JSON.stringify({ type: 'disconnected', message: 'SSH session closed' }));
                                    ws.close();
                                });

                                stream.stderr.on('data', (data) => {
                                    if (ws.readyState === WebSocket.OPEN) {
                                        ws.send(JSON.stringify({ type: 'data', data: data.toString('utf8') }));
                                    }
                                });
                            });
                        });

                        sshClient.on('error', (err) => {
                            console.error('SSH connection error:', err);
                            let errorMessage = 'Connection failed';
                            let errorDetails = err.message;

                            if (err.message.includes('authentication')) {
                                errorMessage = 'Authentication failed';
                                errorDetails = 'Invalid username or password. Please check your credentials.';
                            } else if (err.message.includes('ECONNREFUSED')) {
                                errorMessage = 'Connection refused';
                                errorDetails = 'Unable to connect to the server. Please check if SSH is running and the port is correct.';
                            } else if (err.message.includes('ETIMEDOUT')) {
                                errorMessage = 'Connection timeout';
                                errorDetails = 'The server did not respond. Please check the hostname and network connectivity.';
                            }

                            ws.send(JSON.stringify({ type: 'error', message: errorMessage, details: errorDetails }));

                            // Log failed connection
                            if (userId) {
                                db.query(
                                    'INSERT INTO server_connection_logs (server_id, user_id, ip_address, user_agent, status, error_message) VALUES (?, ?, ?, ?, ?, ?)',
                                    [serverId, userId, req.socket.remoteAddress, req.headers['user-agent'], 'failed', err.message]
                                ).catch(console.error);
                            }
                        });

                        sshClient.on('close', () => {
                            console.log('SSH connection closed');
                        });

                        // Connect with appropriate auth method
                        const connectConfig = {
                            host: serverData.hostname,
                            port: serverData.port || 22,
                            username: serverData.username,
                            readyTimeout: 20000,
                            keepaliveInterval: 10000
                        };

                        if (serverData.auth_method === 'ssh_key' && privateKey) {
                            connectConfig.privateKey = privateKey;
                        } else if (password) {
                            connectConfig.password = password;
                        }

                        sshClient.connect(connectConfig);

                    } catch (error) {
                        console.error('Database error:', error);
                        ws.send(JSON.stringify({ type: 'error', message: 'Database error', details: 'Unable to load server configuration' }));
                    }
                    break;

                case 'data':
                    // Forward terminal input to SSH
                    if (sshStream && sshStream.writable) {
                        sshStream.write(msg.data);
                    }
                    break;

                case 'resize':
                    // Handle terminal resize
                    if (sshStream) {
                        sshStream.setWindow(msg.rows, msg.cols, msg.rows * 16, msg.cols * 8);
                    }
                    break;

                case 'disconnect':
                    // User initiated disconnect
                    if (sshStream) {
                        sshStream.end();
                    }
                    if (sshClient) {
                        sshClient.end();
                    }
                    ws.send(JSON.stringify({ type: 'disconnected', reason: 'user', message: 'Disconnected by user' }));
                    break;
            }
        } catch (error) {
            console.error('WebSocket message error:', error);
        }
    });

    ws.on('close', () => {
        console.log('WebSocket connection closed');

        // Clean up SSH connection
        if (sshStream) {
            sshStream.end();
        }
        if (sshClient) {
            sshClient.end();
        }

        // Log disconnection
        if (userId && serverId) {
            db.query(
                'INSERT INTO server_connection_logs (server_id, user_id, ip_address, status) VALUES (?, ?, ?, ?)',
                [serverId, userId, req.socket.remoteAddress, 'disconnected']
            ).catch(console.error);
        }
    });

    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
    });
});

server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`WebSocket server for SSH terminal enabled`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});