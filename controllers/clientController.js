const db = require('../config/database');
const bcrypt = require('bcryptjs');
const { logActivity } = require('../services/activityLogService');

// NOTE: This is a placeholder. Extract the actual logic from server.js lines ~797-1341

const clientController = {
    // Login page
    login: (req, res) => {
        res.render('client/login', { pageTitle: 'Client Login' });
    },

    // Login POST
    loginPost: async (req, res) => {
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
            await logActivity(user.id, 'login', 'User logged in', req.ip, req.get('user-agent'));

            req.flash('success', 'Welcome back!');
            res.redirect('/client/dashboard');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Login failed. Please try again.');
            res.redirect('/client/login');
        }
    },

    // Register page
    register: (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - register - TODO: Extract from server.js');
    },

    // Register POST
    registerPost: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - registerPost - TODO: Extract from server.js');
    },

    // Logout
    logout: (req, res) => {
        req.session.destroy((err) => {
            if (err) {
                console.error('Session destruction error:', err);
            }
            res.redirect('/client/login');
        });
    },

    // Dashboard
    dashboard: async (req, res) => {
        try {
            const userId = req.session.userId;

            // Project statistics
            const [totalProjects] = await db.query(
                'SELECT COUNT(*) as count FROM projects WHERE user_id = ?',
                [userId]
            );
            const [activeProjects] = await db.query(
                'SELECT COUNT(*) as count FROM projects WHERE user_id = ? AND status = "in_progress"',
                [userId]
            );

            // Invoice statistics
            const [totalInvoices] = await db.query(
                'SELECT COUNT(*) as count FROM invoices WHERE user_id = ?',
                [userId]
            );
            const [unpaidInvoices] = await db.query(
                'SELECT COUNT(*) as count FROM invoices WHERE user_id = ? AND status = "unpaid"',
                [userId]
            );

            // Ticket statistics
            const [totalTickets] = await db.query(
                'SELECT COUNT(*) as count FROM support_tickets WHERE user_id = ?',
                [userId]
            );
            const [openTickets] = await db.query(
                'SELECT COUNT(*) as count FROM support_tickets WHERE user_id = ? AND status = "open"',
                [userId]
            );

            // Active services
            const [totalServices] = await db.query(
                'SELECT COUNT(*) as count FROM services WHERE user_id = ? AND status = "active"',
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

            // Notifications (if table exists)
            let notifications = [];
            try {
                const [notifs] = await db.query(
                    'SELECT * FROM notifications WHERE user_id = ? AND is_read = 0 ORDER BY created_at DESC LIMIT 5',
                    [userId]
                );
                notifications = notifs;
            } catch (e) {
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
    },

    // Profile
    profile: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - profile - TODO: Extract from server.js');
    },

    // Update profile
    updateProfile: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - updateProfile - TODO: Extract from server.js');
    },

    // Change password
    changePassword: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - changePassword - TODO: Extract from server.js');
    },

    // Orders
    orders: async (req, res) => {
        // TODO: Extract from server.js line ~622
        res.send('Client controller - orders - TODO: Extract from server.js');
    },

    // Order detail
    orderDetail: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - orderDetail - TODO: Extract from server.js');
    },

    // Invoices
    invoices: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - invoices - TODO: Extract from server.js');
    },

    // Invoice detail
    invoiceDetail: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - invoiceDetail - TODO: Extract from server.js');
    },

    // Projects
    projects: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - projects - TODO: Extract from server.js');
    },

    // Project detail
    projectDetail: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - projectDetail - TODO: Extract from server.js');
    },

    // Tickets
    tickets: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - tickets - TODO: Extract from server.js');
    },

    // New ticket
    ticketNew: (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - ticketNew - TODO: Extract from server.js');
    },

    // Create ticket
    ticketCreate: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - ticketCreate - TODO: Extract from server.js');
    },

    // Ticket detail
    ticketDetail: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - ticketDetail - TODO: Extract from server.js');
    },

    // Ticket reply
    ticketReply: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - ticketReply - TODO: Extract from server.js');
    },

    // Documents
    documents: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - documents - TODO: Extract from server.js');
    },

    // Servers
    servers: async (req, res) => {
        // TODO: Extract from server.js line ~1341
        res.send('Client controller - servers - TODO: Extract from server.js');
    },

    // Server new
    serverNew: (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - serverNew - TODO: Extract from server.js');
    },

    // Server create
    serverCreate: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - serverCreate - TODO: Extract from server.js');
    },

    // Server edit
    serverEdit: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - serverEdit - TODO: Extract from server.js');
    },

    // Server update
    serverUpdate: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - serverUpdate - TODO: Extract from server.js');
    },

    // Server delete
    serverDelete: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - serverDelete - TODO: Extract from server.js');
    },

    // Server connect
    serverConnect: (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - serverConnect - TODO: Extract from server.js');
    },

    // Payments
    payments: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - payments - TODO: Extract from server.js');
    },

    // Services
    services: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - services - TODO: Extract from server.js');
    },

    // Return to admin
    returnToAdmin: (req, res) => {
        // TODO: Extract from server.js
        res.send('Client controller - returnToAdmin - TODO: Extract from server.js');
    }
};

module.exports = clientController;

