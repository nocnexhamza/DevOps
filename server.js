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