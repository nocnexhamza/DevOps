const db = require('../config/database');
const bcrypt = require('bcryptjs');
const { logActivity } = require('../services/activityLogService');
const upload = require('../config/upload');

// NOTE: This is a placeholder. Extract the actual logic from server.js lines ~1554-4359
// This is a large file - extract methods one section at a time

const adminController = {
    // Login
    login: async (req, res) => {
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
                await logActivity(user.id, 'admin_login', 'Admin logged in', req.ip, req.get('user-agent'));
            } catch (e) {
                // Activity log might fail, continue anyway
                console.error('Activity log error:', e);
            }

            req.flash('success', 'Welcome to Admin Panel!');
            res.redirect('/admin/dashboard');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Login failed. Please try again.');
            res.redirect('/admin/login');
        }
    },

    // Logout
    logout: (req, res) => {
        req.session.destroy((err) => {
            if (err) {
                console.error('Session destruction error:', err);
            }
            res.redirect('/admin/login');
        });
    },

    // Dashboard
    dashboard: async (req, res) => {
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
            } catch (e) {
                // services table may not exist yet
            }

            // Monthly revenue
            let monthlyRevenue = 0;
            try {
                const [revenue] = await db.query(
                    `SELECT COALESCE(SUM(total), 0) as total
                     FROM invoices
                     WHERE status = 'paid'
                     AND MONTH(created_at) = MONTH(CURRENT_DATE())
                     AND YEAR(created_at) = YEAR(CURRENT_DATE())`
                );
                monthlyRevenue = revenue[0].total || 0;
            } catch (e) {}

            // Recent clients
            const [recentClients] = await db.query(
                `SELECT * FROM users
                 WHERE role = 'client'
                 ORDER BY created_at DESC
                 LIMIT 5`
            );

            // Recent tickets with client names
            let recentTickets = [];
            try {
                const [tickets] = await db.query(
                    `SELECT t.*, u.full_name as client_name
                     FROM support_tickets t
                     LEFT JOIN users u ON t.user_id = u.id
                     ORDER BY t.created_at DESC
                     LIMIT 5`
                );
                recentTickets = tickets;
            } catch (e) {}

            // Recent invoices with client names
            let recentInvoices = [];
            try {
                const [invoices] = await db.query(
                    `SELECT i.*, u.full_name as client_name
                     FROM invoices i
                     LEFT JOIN users u ON i.user_id = u.id
                     ORDER BY i.created_at DESC
                     LIMIT 5`
                );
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
    },

    // Profile
    profile: async (req, res) => {
        // TODO: Extract from server.js line ~1752
        res.send('Admin controller - profile - TODO: Extract from server.js');
    },

    // Update profile
    updateProfile: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Admin controller - updateProfile - TODO: Extract from server.js');
    },

    // Change password
    changePassword: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Admin controller - changePassword - TODO: Extract from server.js');
    },

    // Clients list
    clients: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Admin controller - clients - TODO: Extract from server.js');
    },

    // Client new
    clientNew: (req, res) => {
        // TODO: Extract from server.js
        res.send('Admin controller - clientNew - TODO: Extract from server.js');
    },

    // Client create
    clientCreate: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Admin controller - clientCreate - TODO: Extract from server.js');
    },

    // Client view
    clientView: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Admin controller - clientView - TODO: Extract from server.js');
    },

    // Client edit
    clientEdit: async (req, res) => {
        // TODO: Extract from server.js line ~1951
        res.send('Admin controller - clientEdit - TODO: Extract from server.js');
    },

    // Client update
    clientUpdate: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Admin controller - clientUpdate - TODO: Extract from server.js');
    },

    // Client delete
    clientDelete: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Admin controller - clientDelete - TODO: Extract from server.js');
    },

    // Client reset password
    clientResetPassword: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Admin controller - clientResetPassword - TODO: Extract from server.js');
    },

    // Client login as
    clientLoginAs: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Admin controller - clientLoginAs - TODO: Extract from server.js');
    },

    // Projects
    projects: async (req, res) => {
        // TODO: Extract from server.js
        res.send('Admin controller - projects - TODO: Extract from server.js');
    },

    projectNew: (req, res) => {
        res.send('Admin controller - projectNew - TODO: Extract from server.js');
    },

    projectCreate: async (req, res) => {
        res.send('Admin controller - projectCreate - TODO: Extract from server.js');
    },

    projectView: async (req, res) => {
        res.send('Admin controller - projectView - TODO: Extract from server.js');
    },

    projectEdit: async (req, res) => {
        res.send('Admin controller - projectEdit - TODO: Extract from server.js');
    },

    projectUpdate: async (req, res) => {
        res.send('Admin controller - projectUpdate - TODO: Extract from server.js');
    },

    projectDelete: async (req, res) => {
        res.send('Admin controller - projectDelete - TODO: Extract from server.js');
    },

    // Invoices
    invoices: async (req, res) => {
        res.send('Admin controller - invoices - TODO: Extract from server.js');
    },

    invoiceNew: (req, res) => {
        res.send('Admin controller - invoiceNew - TODO: Extract from server.js');
    },

    invoiceCreate: async (req, res) => {
        res.send('Admin controller - invoiceCreate - TODO: Extract from server.js');
    },

    invoiceView: async (req, res) => {
        res.send('Admin controller - invoiceView - TODO: Extract from server.js');
    },

    invoiceUpdate: async (req, res) => {
        res.send('Admin controller - invoiceUpdate - TODO: Extract from server.js');
    },

    invoiceMarkPaid: async (req, res) => {
        res.send('Admin controller - invoiceMarkPaid - TODO: Extract from server.js');
    },

    invoiceSend: async (req, res) => {
        res.send('Admin controller - invoiceSend - TODO: Extract from server.js');
    },

    invoiceDelete: async (req, res) => {
        res.send('Admin controller - invoiceDelete - TODO: Extract from server.js');
    },

    // Tickets
    tickets: async (req, res) => {
        res.send('Admin controller - tickets - TODO: Extract from server.js');
    },

    ticketView: async (req, res) => {
        res.send('Admin controller - ticketView - TODO: Extract from server.js');
    },

    ticketReply: async (req, res) => {
        res.send('Admin controller - ticketReply - TODO: Extract from server.js');
    },

    ticketStatus: async (req, res) => {
        res.send('Admin controller - ticketStatus - TODO: Extract from server.js');
    },

    ticketAssign: async (req, res) => {
        res.send('Admin controller - ticketAssign - TODO: Extract from server.js');
    },

    // Payments
    payments: async (req, res) => {
        res.send('Admin controller - payments - TODO: Extract from server.js');
    },

    paymentGateways: async (req, res) => {
        res.send('Admin controller - paymentGateways - TODO: Extract from server.js');
    },

    paymentGatewaysUpdate: async (req, res) => {
        res.send('Admin controller - paymentGatewaysUpdate - TODO: Extract from server.js');
    },

    paymentTransactions: async (req, res) => {
        res.send('Admin controller - paymentTransactions - TODO: Extract from server.js');
    },

    // Services
    services: async (req, res) => {
        res.send('Admin controller - services - TODO: Extract from server.js');
    },

    // Documents
    documents: async (req, res) => {
        res.send('Admin controller - documents - TODO: Extract from server.js');
    },

    // Users
    users: async (req, res) => {
        res.send('Admin controller - users - TODO: Extract from server.js');
    },

    userNew: (req, res) => {
        res.send('Admin controller - userNew - TODO: Extract from server.js');
    },

    userCreate: async (req, res) => {
        res.send('Admin controller - userCreate - TODO: Extract from server.js');
    },

    userUpdate: async (req, res) => {
        res.send('Admin controller - userUpdate - TODO: Extract from server.js');
    },

    userDelete: async (req, res) => {
        res.send('Admin controller - userDelete - TODO: Extract from server.js');
    },

    // Products
    products: async (req, res) => {
        res.send('Admin controller - products - TODO: Extract from server.js');
    },

    productNew: (req, res) => {
        res.send('Admin controller - productNew - TODO: Extract from server.js');
    },

    productCreate: async (req, res) => {
        res.send('Admin controller - productCreate - TODO: Extract from server.js');
    },

    productEdit: async (req, res) => {
        res.send('Admin controller - productEdit - TODO: Extract from server.js');
    },

    productUpdate: async (req, res) => {
        res.send('Admin controller - productUpdate - TODO: Extract from server.js');
    },

    productDelete: async (req, res) => {
        res.send('Admin controller - productDelete - TODO: Extract from server.js');
    },

    productCategories: async (req, res) => {
        res.send('Admin controller - productCategories - TODO: Extract from server.js');
    },

    // Orders
    orders: async (req, res) => {
        res.send('Admin controller - orders - TODO: Extract from server.js');
    },

    orderView: async (req, res) => {
        res.send('Admin controller - orderView - TODO: Extract from server.js');
    },

    orderStatusUpdate: async (req, res) => {
        res.send('Admin controller - orderStatusUpdate - TODO: Extract from server.js');
    },

    // Blog
    blog: async (req, res) => {
        res.send('Admin controller - blog - TODO: Extract from server.js');
    },

    blogNew: (req, res) => {
        res.send('Admin controller - blogNew - TODO: Extract from server.js');
    },

    blogCreate: async (req, res) => {
        res.send('Admin controller - blogCreate - TODO: Extract from server.js');
    },

    blogEdit: async (req, res) => {
        res.send('Admin controller - blogEdit - TODO: Extract from server.js');
    },

    blogUpdate: async (req, res) => {
        res.send('Admin controller - blogUpdate - TODO: Extract from server.js');
    },

    blogDelete: async (req, res) => {
        res.send('Admin controller - blogDelete - TODO: Extract from server.js');
    },

    // Knowledgebase
    knowledgebase: async (req, res) => {
        res.send('Admin controller - knowledgebase - TODO: Extract from server.js');
    },

    knowledgebaseNew: (req, res) => {
        res.send('Admin controller - knowledgebaseNew - TODO: Extract from server.js');
    },

    knowledgebaseCreate: async (req, res) => {
        res.send('Admin controller - knowledgebaseCreate - TODO: Extract from server.js');
    },

    knowledgebaseEdit: async (req, res) => {
        res.send('Admin controller - knowledgebaseEdit - TODO: Extract from server.js');
    },

    knowledgebaseUpdate: async (req, res) => {
        res.send('Admin controller - knowledgebaseUpdate - TODO: Extract from server.js');
    },

    knowledgebaseDelete: async (req, res) => {
        res.send('Admin controller - knowledgebaseDelete - TODO: Extract from server.js');
    },

    // Email Templates
    emailTemplates: async (req, res) => {
        res.send('Admin controller - emailTemplates - TODO: Extract from server.js');
    },

    emailTemplateEdit: async (req, res) => {
        res.send('Admin controller - emailTemplateEdit - TODO: Extract from server.js');
    },

    emailTemplateUpdate: async (req, res) => {
        res.send('Admin controller - emailTemplateUpdate - TODO: Extract from server.js');
    },

    // SEO
    seo: async (req, res) => {
        res.send('Admin controller - seo - TODO: Extract from server.js');
    },

    seoUpdate: async (req, res) => {
        res.send('Admin controller - seoUpdate - TODO: Extract from server.js');
    },

    // Appearance
    appearance: async (req, res) => {
        res.send('Admin controller - appearance - TODO: Extract from server.js');
    },

    appearanceUpdate: async (req, res) => {
        res.send('Admin controller - appearanceUpdate - TODO: Extract from server.js');
    },

    // Settings
    settings: async (req, res) => {
        res.send('Admin controller - settings - TODO: Extract from server.js');
    },

    settingsUpdate: async (req, res) => {
        res.send('Admin controller - settingsUpdate - TODO: Extract from server.js');
    },

    // Logs
    logs: async (req, res) => {
        res.send('Admin controller - logs - TODO: Extract from server.js');
    },

    // Servers
    servers: async (req, res) => {
        res.send('Admin controller - servers - TODO: Extract from server.js');
    },

    serverView: async (req, res) => {
        res.send('Admin controller - serverView - TODO: Extract from server.js');
    },

    serverConnect: (req, res) => {
        res.send('Admin controller - serverConnect - TODO: Extract from server.js');
    }
};

module.exports = adminController;

