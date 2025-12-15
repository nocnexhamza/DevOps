const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const nodemailer = require('nodemailer');
const session = require('express-session');
const flash = require('connect-flash');
const bcrypt = require('bcryptjs');
const db = require('./config/database');
const { isAuthenticated, isAdmin, redirectIfAuthenticated } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
//app.use(bodyParser.urlencoded({ extended: true }));
//app.use(bodyParser.json());
//app.use(express.static('public'));
//app.set('view engine', 'ejs');
//app.set('views', path.join(__dirname, 'views'));

// 1. Body parsers FIRST
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static('public'));

// 2. View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 3. SESSION BEFORE FLASH
app.use(session({
    secret: 'your-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// 4. FLASH AFTER SESSION
app.use(flash());

// 5. GLOBAL VARIABLES AFTER FLASH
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


// Session configuration
app.use(session({
    secret: 'your-secret-key-change-this-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Flash messages
app.use(flash());

// Global variables for views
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

// Contact form handler
app.post('/contact', async (req, res) => {
    const { name, email, message } = req.body;

    const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: 'info@code0.space',
            pass: 'your-app-password'
        }
    });

    const mailOptions = {
        from: email,
        to: 'info@code0.space',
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
        res.json({ success: false, message: 'Error sending message. Please try again.' });
    }
});

// ==================== CLIENT AREA ROUTES ====================

// Login Page
app.get('/client/login', redirectIfAuthenticated, (req, res) => {
    res.render('client/login', { pageTitle: 'Client Login' });
});

// Login POST
app.post('/client/login', async (req, res) => {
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

        // Update last login
        await db.query('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]);

        // Log activity
        await db.query(
            'INSERT INTO activity_logs (user_id, action, description, ip_address) VALUES (?, ?, ?, ?)',
            [user.id, 'login', 'User logged in', req.ip]
        );

        req.flash('success', 'Welcome back, ' + user.full_name);
        res.redirect('/client/dashboard');
    } catch (error) {
        console.error(error);
        req.flash('error', 'An error occurred. Please try again.');
        res.redirect('/client/login');
    }
});

// Register Page
app.get('/client/register', redirectIfAuthenticated, (req, res) => {
    res.render('client/register', { pageTitle: 'Client Registration' });
});

// Register POST
app.post('/client/register', async (req, res) => {
    const { full_name, email, password, confirm_password, company_name, phone } = req.body;

    try {
        // Validation
        if (password !== confirm_password) {
            req.flash('error', 'Passwords do not match');
            return res.redirect('/client/register');
        }

        // Check if user exists
        const [existingUsers] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existingUsers.length > 0) {
            req.flash('error', 'Email already registered');
            return res.redirect('/client/register');
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Insert user
        const [result] = await db.query(
            'INSERT INTO users (email, password, full_name, company_name, phone, role) VALUES (?, ?, ?, ?, ?, ?)',
            [email, hashedPassword, full_name, company_name, phone, 'client']
        );

        // Log activity
        await db.query(
            'INSERT INTO activity_logs (user_id, action, description, ip_address) VALUES (?, ?, ?, ?)',
            [result.insertId, 'register', 'New user registered', req.ip]
        );

        req.flash('success', 'Registration successful! Please login.');
        res.redirect('/client/login');
    } catch (error) {
        console.error(error);
        req.flash('error', 'An error occurred. Please try again.');
        res.redirect('/client/register');
    }
});

// Dashboard
app.get('/client/dashboard', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;

        // Get user stats
        const [projects] = await db.query(
            'SELECT COUNT(*) as total, SUM(CASE WHEN status = "in_progress" THEN 1 ELSE 0 END) as active FROM projects WHERE user_id = ?',
            [userId]
        );

        const [invoices] = await db.query(
            'SELECT COUNT(*) as total, SUM(CASE WHEN status = "unpaid" THEN 1 ELSE 0 END) as unpaid, SUM(total) as total_amount FROM invoices WHERE user_id = ?',
            [userId]
        );

        const [tickets] = await db.query(
            'SELECT COUNT(*) as total, SUM(CASE WHEN status = "open" THEN 1 ELSE 0 END) as open FROM support_tickets WHERE user_id = ?',
            [userId]
        );

        const [services] = await db.query(
            'SELECT COUNT(*) as total FROM services WHERE user_id = ? AND status = "active"',
            [userId]
        );

        // Recent projects
        const [recentProjects] = await db.query(
            'SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC LIMIT 5',
            [userId]
        );

        // Recent invoices
        const [recentInvoices] = await db.query(
            'SELECT * FROM invoices WHERE user_id = ? ORDER BY created_at DESC LIMIT 5',
            [userId]
        );

        // Notifications
        const [notifications] = await db.query(
            'SELECT * FROM notifications WHERE user_id = ? AND is_read = 0 ORDER BY created_at DESC LIMIT 5',
            [userId]
        );

        res.render('client/dashboard', {
            pageTitle: 'Dashboard',
            stats: {
                projects: projects[0],
                invoices: invoices[0],
                tickets: tickets[0],
                services: services[0]
            },
            recentProjects,
            recentInvoices,
            notifications
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading dashboard');
        res.redirect('/');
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

// Single Project View
app.get('/client/projects/:id', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const projectId = req.params.id;
        
        const [projects] = await db.query(
            'SELECT * FROM projects WHERE id = ? AND user_id = ?',
            [projectId, userId]
        );
        
        if (projects.length === 0) {
            req.flash('error', 'Project not found');
            return res.redirect('/client/projects');
        }
        
        res.render('client/project-detail', {
            pageTitle: 'Project Details',
            project: projects[0]
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading project');
        res.redirect('/client/projects');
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
        
        // Get related project if exists
        const invoice = invoices[0];
        if (invoice.project_id) {
            const [projects] = await db.query(
                'SELECT project_name FROM projects WHERE id = ?',
                [invoice.project_id]
            );
            invoice.project = projects[0];
        }
        
        res.render('client/invoice-detail', {
            pageTitle: 'Invoice Details',
            invoice
        });
    } catch (error) {
        console.error(error);
        req.flash('error', 'Error loading invoice');
        res.redirect('/client/invoices');
    }
});

// Payments Page
app.get('/client/payments', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        const [payments] = await db.query(
            `SELECT p.*, i.invoice_number, i.total as invoice_total 
             FROM payments p 
             LEFT JOIN invoices i ON p.invoice_id = i.id 
             WHERE p.user_id = ? 
             ORDER BY p.payment_date DESC`,
            [userId]
        );
        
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

// Support Tickets Page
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

// Create New Ticket Page
app.get('/client/tickets/new', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.userId;
        // Get user's projects for dropdown
        const [projects] = await db.query(
            'SELECT id, project_name FROM projects WHERE user_id = ? AND status != "cancelled"',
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

// Create Ticket POST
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

// Update Profile POST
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

// Change Password POST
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
    req.session.destroy();
    req.flash('success', 'Logged out successfully');
    res.redirect('/client/login');
});

// ==================== START SERVER ====================

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
