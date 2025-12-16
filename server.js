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


const app = express();
const PORT = process.env.PORT || 3000;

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

app.use(session({
    secret: process.env.SESSION_SECRET || 'fallback-secret-change-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production', // Use secure cookies in production
        sameSite: 'lax'
    }
}));

// Flash messages
app.use(flash());

// ==================== CSRF PROTECTION ====================

// Setup CSRF protection using csurf
const csrfProtection = csrf({ cookie: false }); // Use session-based CSRF

// ==================== GLOBAL VARIABLES FOR VIEWS ====================

app.use((req, res, next) => {
    res.locals.success = req.flash('success');
    res.locals.error = req.flash('error');
    res.locals.user = req.session.userId ? {
        id: req.session.userId,
        email: req.session.userEmail,
        name: req.session.userName,
        role: req.session.role
    } : null;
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

// ==================== PUBLIC ROUTES ====================

app.get('/', (req, res) => {
    res.render('index', { pageTitle: 'Home' });
});

app.get('/services', (req, res) => {
    res.render('services', { pageTitle: 'Services' });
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

app.get('/knowledge-base', (req, res) => {
    res.render('knowledge-base', { pageTitle: 'Knowledge Base' });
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

app.get('/payment-methods', (req, res) => {
    res.render('payment-methods', { pageTitle: 'Payment Methods' });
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

// Edit client form (MUST be before :id route)
app.get('/admin/clients/:id/edit', isAdminAuthenticated, async (req, res) => {
    try {
        const clientId = req.params.id;
        const [clients] = await db.query('SELECT * FROM users WHERE id = ? AND role = ?', [clientId, 'client']);

        if (clients.length === 0) {
            req.flash('error', 'Client not found');
            return res.redirect('/admin/clients');
        }

        res.render('admin/clients/edit', {
            pageTitle: 'Edit Client',
            activePage: 'clients',
            client: clients[0],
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
    const { full_name, email, company_name, phone, address, city, country, status } = req.body;

    try {
        // Check if email exists for another user
        const [existing] = await db.query('SELECT id FROM users WHERE email = ? AND id != ?', [email, clientId]);
        if (existing.length > 0) {
            req.flash('error', 'Email already exists for another user');
            return res.redirect('/admin/clients/' + clientId + '/edit');
        }

        await db.query(`
            UPDATE users SET
                full_name = ?, email = ?, company_name = ?, phone = ?,
                address = ?, city = ?, country = ?, status = ?
            WHERE id = ?
        `, [full_name, email, company_name || null, phone || null, address || null, city || null, country || null, status, clientId]);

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
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/settings/index', {
            pageTitle: 'Settings',
            activePage: 'settings',
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading settings');
        res.redirect('/admin/dashboard');
    }
});

// ==================== ADMIN ACTIVITY LOGS ====================

app.get('/admin/logs', isAdminAuthenticated, async (req, res) => {
    try {
        let logs = [];
        try {
            const [result] = await db.query(`
                SELECT l.*, u.full_name, u.email
                FROM activity_logs l
                LEFT JOIN users u ON l.user_id = u.id
                ORDER BY l.created_at DESC
                LIMIT 100
            `);
            logs = result;
        } catch (e) {
            // Table might not exist
        }

        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

        res.render('admin/logs/index', {
            pageTitle: 'Activity Logs',
            activePage: 'logs',
            logs,
            openTickets: openTickets[0].count
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading logs');
        res.redirect('/admin/dashboard');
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

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});