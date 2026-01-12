const db = require('../config/database');
const bcrypt = require('bcryptjs');
const { logActivity } = require('../services/activityLogService');
const sshDockerService = require('../services/sshDockerService');
const twoFactorService = require('../services/twoFactorService');
const sessionManagementService = require('../services/sessionManagementService');
const passwordResetService = require('../services/passwordResetService');
const apiKeyService = require('../services/apiKeyService');
const webhookService = require('../services/webhookService');
const backupService = require('../services/backupService');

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

            // Check if 2FA is enabled
            if (user.two_factor_enabled) {
                // Set pending 2FA session
                req.session.pending2FA = true;
                req.session.pendingUserId = user.id;
                req.session.pendingUserEmail = user.email;
                req.session.pendingUserName = user.full_name;
                req.session.pendingUserRole = user.role;
                return res.redirect('/client/verify-2fa');
            }

            // Set session
            req.session.userId = user.id;
            req.session.userEmail = user.email;
            req.session.userName = user.full_name;
            req.session.role = user.role;

            // Create session record for tracking
            try {
                const sessionData = await sessionManagementService.createSession(user.id, req);
                req.session.sessionToken = sessionData.sessionToken;
            } catch (sessionError) {
                console.error('Session tracking error:', sessionError);
                // Continue login even if session tracking fails
            }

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
        res.render('client/register', { pageTitle: 'Register' });
    },

    // Register POST
    registerPost: async (req, res) => {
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

    // ==================== PASSWORD RESET ====================

    // Forgot Password page
    forgotPassword: (req, res) => {
        res.render('client/forgot-password', {
            pageTitle: 'Forgot Password',
            messages: {
                success: req.flash('success'),
                error: req.flash('error')
            }
        });
    },

    // Forgot Password POST
    forgotPasswordPost: async (req, res) => {
        const { email } = req.body;

        try {
            const result = await passwordResetService.requestReset(
                email,
                req.ip,
                req.get('user-agent')
            );

            // Always show success message to prevent email enumeration
            req.flash('success', result.message);
            res.redirect('/client/forgot-password');
        } catch (error) {
            console.error('Password reset request error:', error);
            req.flash('error', 'An error occurred. Please try again.');
            res.redirect('/client/forgot-password');
        }
    },

    // Reset Password page
    resetPassword: async (req, res) => {
        const { token } = req.params;

        try {
            const validation = await passwordResetService.validateToken(token);

            if (!validation.valid) {
                req.flash('error', validation.message);
                return res.redirect('/client/forgot-password');
            }

            res.render('client/reset-password', {
                pageTitle: 'Reset Password',
                token,
                email: validation.email,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Reset password page error:', error);
            req.flash('error', 'Invalid or expired reset link.');
            res.redirect('/client/forgot-password');
        }
    },

    // Reset Password POST
    resetPasswordPost: async (req, res) => {
        const { token } = req.params;
        const { password, confirm_password } = req.body;

        // Validate passwords match
        if (password !== confirm_password) {
            req.flash('error', 'Passwords do not match.');
            return res.redirect(`/client/reset-password/${token}`);
        }

        // Validate password strength
        if (password.length < 8) {
            req.flash('error', 'Password must be at least 8 characters long.');
            return res.redirect(`/client/reset-password/${token}`);
        }

        try {
            const result = await passwordResetService.resetPassword(token, password, req.ip);

            if (result.success) {
                req.flash('success', result.message);
                res.redirect('/client/login');
            } else {
                req.flash('error', result.message);
                res.redirect(`/client/reset-password/${token}`);
            }
        } catch (error) {
            console.error('Password reset error:', error);
            req.flash('error', 'An error occurred. Please try again.');
            res.redirect('/client/forgot-password');
        }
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

            // Ticket statistics (using new tickets table)
            const [userInfo] = await db.query('SELECT email FROM users WHERE id = ?', [userId]);
            const userEmail = userInfo[0]?.email;
            const [totalTickets] = await db.query(
                'SELECT COUNT(*) as count FROM tickets WHERE user_id = ? OR from_email = ?',
                [userId, userEmail]
            );
            const [openTickets] = await db.query(
                'SELECT COUNT(*) as count FROM tickets WHERE (user_id = ? OR from_email = ?) AND status IN ("open", "in_progress")',
                [userId, userEmail]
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
    },

    // Update profile
    updateProfile: async (req, res) => {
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
            await logActivity(userId, 'profile_update', 'Profile information updated', req.ip, req.get('user-agent'));

            req.flash('success', 'Profile updated successfully');
            res.redirect('/client/profile');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error updating profile');
            res.redirect('/client/profile');
        }
    },

    // Change password
    changePassword: async (req, res) => {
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
            await logActivity(userId, 'password_change', 'Password changed', req.ip, req.get('user-agent'));

            req.flash('success', 'Password changed successfully');
            res.redirect('/client/profile');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error changing password');
            res.redirect('/client/profile');
        }
    },

    // Orders
    orders: async (req, res) => {
        try {
            const userId = req.session.userId;
            const [orders] = await db.query(
                `SELECT o.*,
                        (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) as item_count
                 FROM orders o
                 WHERE o.user_id = ?
                 ORDER BY o.created_at DESC`,
                [userId]
            );

            res.render('client/orders', {
                pageTitle: 'My Orders',
                orders
            });
        } catch (error) {
            console.error('Error loading orders:', error);
            req.flash('error', 'Failed to load orders');
            res.redirect('/client/dashboard');
        }
    },

    // Order detail
    orderDetail: async (req, res) => {
        try {
            const userId = req.session.userId;
            const orderId = req.params.id;

            const [orders] = await db.query(
                `SELECT o.*, i.invoice_number
                 FROM orders o
                 LEFT JOIN invoices i ON o.invoice_id = i.id
                 WHERE o.id = ? AND o.user_id = ?`,
                [orderId, userId]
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
                isNew
            });
        } catch (error) {
            console.error('Error loading order:', error);
            req.flash('error', 'Failed to load order');
            res.redirect('/client/orders');
        }
    },

    // Invoices
    invoices: async (req, res) => {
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
    },

    // Invoice detail
    invoiceDetail: async (req, res) => {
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

            const invoice = invoices[0];

            // Check if invoice is linked to an order and get order items
            let orderItems = [];
            const [orders] = await db.query(
                'SELECT id FROM orders WHERE invoice_id = ? AND user_id = ?',
                [invoiceId, userId]
            );

            if (orders.length > 0) {
                const [items] = await db.query(
                    'SELECT * FROM order_items WHERE order_id = ?',
                    [orders[0].id]
                );
                orderItems = items;
            }

            res.render('client/invoice-detail', {
                pageTitle: 'Invoice Details',
                invoice,
                orderItems
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading invoice');
            res.redirect('/client/invoices');
        }
    },

    // Delete Invoice
    invoiceDelete: async (req, res) => {
        try {
            const userId = req.session.userId;
            const invoiceId = req.params.id;

            // Verify the invoice belongs to the user
            const [invoices] = await db.query(
                'SELECT * FROM invoices WHERE id = ? AND user_id = ?',
                [invoiceId, userId]
            );

            if (invoices.length === 0) {
                req.flash('error', 'Invoice not found');
                return res.redirect('/client/invoices');
            }

            // Delete the invoice
            await db.query('DELETE FROM invoices WHERE id = ? AND user_id = ?', [invoiceId, userId]);

            req.flash('success', 'Invoice deleted successfully');
            res.redirect('/client/invoices');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error deleting invoice');
            res.redirect('/client/invoices');
        }
    },

    // Projects
    projects: async (req, res) => {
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
    },

    // Project detail
    projectDetail: async (req, res) => {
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
    },

    // Tickets - List all client tickets
    tickets: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { status } = req.query;

            // Get user info for email matching
            const [users] = await db.query('SELECT email, full_name FROM users WHERE id = ?', [userId]);
            const userEmail = users[0]?.email;

            let query = `
                SELECT t.*, d.name as department_name, d.slug as department_slug,
                       (SELECT COUNT(*) FROM ticket_messages WHERE ticket_id = t.id) as message_count
                FROM tickets t
                LEFT JOIN departments d ON t.department_id = d.id
                WHERE (t.user_id = ? OR t.from_email = ?)
            `;
            const params = [userId, userEmail];

            if (status && status !== 'all') {
                query += ' AND t.status = ?';
                params.push(status);
            }

            query += ' ORDER BY t.updated_at DESC';

            const [tickets] = await db.query(query, params);

            // Get counts
            const [counts] = await db.query(`
                SELECT
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open,
                    SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
                    SUM(CASE WHEN status = 'awaiting_reply' THEN 1 ELSE 0 END) as awaiting_reply,
                    SUM(CASE WHEN status IN ('resolved', 'closed') THEN 1 ELSE 0 END) as closed
                FROM tickets
                WHERE user_id = ? OR from_email = ?
            `, [userId, userEmail]);

            res.render('client/tickets', {
                pageTitle: 'Support Tickets',
                tickets,
                counts: counts[0],
                filter: status || 'all'
            });
        } catch (error) {
            console.error('Client tickets error:', error);
            req.flash('error', 'Error loading tickets');
            res.redirect('/client/dashboard');
        }
    },

    // New ticket form
    ticketNew: async (req, res) => {
        try {
            // Get active departments
            const [departments] = await db.query(
                'SELECT id, name, description FROM departments WHERE is_active = TRUE ORDER BY name'
            );

            res.render('client/ticket-new', {
                pageTitle: 'New Support Ticket',
                departments
            });
        } catch (error) {
            console.error('Client ticket new error:', error);
            req.flash('error', 'Error loading form');
            res.redirect('/client/tickets');
        }
    },

    // Create ticket
    ticketCreate: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { department_id, subject, message, priority } = req.body;

            // Get user info
            const [users] = await db.query('SELECT email, full_name FROM users WHERE id = ?', [userId]);
            const user = users[0];

            // Generate ticket number
            const ticketNumber = 'TKT-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2, 5).toUpperCase();

            // Create ticket
            const [result] = await db.query(`
                INSERT INTO tickets (ticket_number, department_id, user_id, subject, status, priority, from_email, from_name)
                VALUES (?, ?, ?, ?, 'open', ?, ?, ?)
            `, [ticketNumber, department_id, userId, subject, priority || 'medium', user.email, user.full_name]);

            const ticketId = result.insertId;

            // Add first message
            await db.query(`
                INSERT INTO ticket_messages (ticket_id, sender_type, sender_id, sender_email, sender_name, message)
                VALUES (?, 'customer', ?, ?, ?, ?)
            `, [ticketId, userId, user.email, user.full_name, message]);

            // Update department ticket count
            await db.query(`
                UPDATE departments SET ticket_count = COALESCE(ticket_count, 0) + 1, open_ticket_count = COALESCE(open_ticket_count, 0) + 1
                WHERE id = ?
            `, [department_id]);

            await logActivity(userId, 'ticket_create', `Support ticket ${ticketNumber} created`, req.ip, req.get('user-agent'));

            req.flash('success', `Ticket ${ticketNumber} created successfully. We'll respond as soon as possible.`);
            res.redirect('/client/tickets/' + ticketId);
        } catch (error) {
            console.error('Client ticket create error:', error);
            req.flash('error', 'Error creating ticket');
            res.redirect('/client/tickets/new');
        }
    },

    // Ticket detail
    ticketDetail: async (req, res) => {
        try {
            const userId = req.session.userId;
            const ticketId = req.params.id;

            // Get user email for matching
            const [users] = await db.query('SELECT email FROM users WHERE id = ?', [userId]);
            const userEmail = users[0]?.email;

            // Get ticket (verify ownership by user_id or email)
            const [tickets] = await db.query(`
                SELECT t.*, d.name as department_name, d.email as department_email
                FROM tickets t
                LEFT JOIN departments d ON t.department_id = d.id
                WHERE t.id = ? AND (t.user_id = ? OR t.from_email = ?)
            `, [ticketId, userId, userEmail]);

            if (tickets.length === 0) {
                req.flash('error', 'Ticket not found');
                return res.redirect('/client/tickets');
            }

            // Get ticket messages
            const [messages] = await db.query(`
                SELECT * FROM ticket_messages
                WHERE ticket_id = ?
                ORDER BY created_at ASC
            `, [ticketId]);

            res.render('client/ticket-detail', {
                pageTitle: `Ticket #${tickets[0].ticket_number}`,
                ticket: tickets[0],
                messages
            });
        } catch (error) {
            console.error('Client ticket detail error:', error);
            req.flash('error', 'Error loading ticket');
            res.redirect('/client/tickets');
        }
    },

    // Ticket reply
    ticketReply: async (req, res) => {
        try {
            const userId = req.session.userId;
            const ticketId = req.params.id;
            const { message } = req.body;

            // Get user info
            const [users] = await db.query('SELECT email, full_name FROM users WHERE id = ?', [userId]);
            const user = users[0];

            // Verify ticket ownership
            const [tickets] = await db.query(`
                SELECT * FROM tickets WHERE id = ? AND (user_id = ? OR from_email = ?)
            `, [ticketId, userId, user.email]);

            if (tickets.length === 0) {
                req.flash('error', 'Ticket not found');
                return res.redirect('/client/tickets');
            }

            // Add reply message
            await db.query(`
                INSERT INTO ticket_messages (ticket_id, sender_type, sender_id, sender_email, sender_name, message)
                VALUES (?, 'customer', ?, ?, ?, ?)
            `, [ticketId, userId, user.email, user.full_name, message]);

            // Update ticket status to awaiting_reply (waiting for admin response)
            await db.query(`
                UPDATE tickets SET status = 'open', updated_at = NOW(), last_reply_at = NOW()
                WHERE id = ?
            `, [ticketId]);

            await logActivity(userId, 'ticket_reply', `Replied to ticket #${tickets[0].ticket_number}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Reply sent successfully');
            res.redirect('/client/tickets/' + ticketId);
        } catch (error) {
            console.error('Client ticket reply error:', error);
            req.flash('error', 'Error sending reply');
            res.redirect('/client/tickets/' + req.params.id);
        }
    },

    // Documents
    documents: async (req, res) => {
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
    },

    // Servers
    servers: async (req, res) => {
        try {
            const userId = req.session.userId;
            const [servers] = await db.query(
                'SELECT * FROM client_servers WHERE user_id = ? ORDER BY created_at DESC',
                [userId]
            );

            res.render('client/servers/index', {
                pageTitle: 'My Servers',
                servers
            });
        } catch (error) {
            console.error('Error loading servers:', error);
            req.flash('error', 'Error loading servers');
            res.redirect('/client/dashboard');
        }
    },

    // Server new
    serverNew: (req, res) => {
        res.render('client/servers/form', {
            pageTitle: 'Add Server',
            server: null
        });
    },

    // Server create
    serverCreate: async (req, res) => {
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

            await logActivity(userId, 'server_create', `Server ${name} added`, req.ip, req.get('user-agent'));

            req.flash('success', 'Server added successfully');
            res.redirect('/client/servers');
        } catch (error) {
            console.error('Error adding server:', error);
            req.flash('error', 'Error adding server');
            res.redirect('/client/servers/new');
        }
    },

    // Server edit
    serverEdit: async (req, res) => {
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
                server: servers[0]
            });
        } catch (error) {
            console.error('Error loading server:', error);
            req.flash('error', 'Error loading server');
            res.redirect('/client/servers');
        }
    },

    // Server update
    serverUpdate: async (req, res) => {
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

            await logActivity(userId, 'server_update', `Server ${name} updated`, req.ip, req.get('user-agent'));

            req.flash('success', 'Server updated successfully');
            res.redirect('/client/servers');
        } catch (error) {
            console.error('Error updating server:', error);
            req.flash('error', 'Error updating server');
            res.redirect('/client/servers/' + req.params.id + '/edit');
        }
    },

    // Server delete
    serverDelete: async (req, res) => {
        try {
            const userId = req.session.userId;
            const serverId = req.params.id;

            await db.query(
                'DELETE FROM client_servers WHERE id = ? AND user_id = ?',
                [serverId, userId]
            );

            await logActivity(userId, 'server_delete', `Server deleted`, req.ip, req.get('user-agent'));

            req.flash('success', 'Server deleted successfully');
            res.redirect('/client/servers');
        } catch (error) {
            console.error('Error deleting server:', error);
            req.flash('error', 'Error deleting server');
            res.redirect('/client/servers');
        }
    },

    // Server connect
    serverConnect: async (req, res) => {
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
    },

    // Payments
    payments: async (req, res) => {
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
    },

    // Services
    services: async (req, res) => {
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
    },

    // Products listing for client area
    products: async (req, res) => {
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

            // Get cart from session
            const cart = req.session.cart || [];

            res.render('client/products', {
                pageTitle: 'Order Products',
                categories,
                products,
                categoryFilter,
                cart
            });
        } catch (error) {
            console.error('Error loading products:', error);
            req.flash('error', 'Error loading products');
            res.redirect('/client/dashboard');
        }
    },

    // Add to cart
    cartAdd: async (req, res) => {
        try {
            const { product_id, quantity } = req.body;
            const qty = parseInt(quantity) || 1;

            // Get product details
            const [products] = await db.query(
                `SELECT p.*, c.name as category_name
                 FROM products p
                 LEFT JOIN product_categories c ON p.category_id = c.id
                 WHERE p.id = ? AND p.status = ?`,
                [product_id, 'active']
            );

            if (products.length === 0) {
                req.flash('error', 'Product not found');
                return res.redirect('/client/products');
            }

            const product = products[0];

            // Initialize cart if not exists
            if (!req.session.cart) {
                req.session.cart = [];
            }

            // Check if product already in cart
            const existingIndex = req.session.cart.findIndex(item => item.product_id === parseInt(product_id));

            if (existingIndex > -1) {
                req.session.cart[existingIndex].quantity += qty;
            } else {
                req.session.cart.push({
                    product_id: product.id,
                    name: product.name,
                    price: product.price,
                    image: product.image,
                    category_name: product.category_name,
                    billing_cycle: product.billing_cycle,
                    quantity: qty
                });
            }

            req.flash('success', `${product.name} added to cart`);
            res.redirect('/client/products');
        } catch (error) {
            console.error('Error adding to cart:', error);
            req.flash('error', 'Error adding product to cart');
            res.redirect('/client/products');
        }
    },

    // View cart
    cart: (req, res) => {
        const cart = req.session.cart || [];
        res.render('client/cart', {
            pageTitle: 'Shopping Cart',
            cart
        });
    },

    // Update cart item quantity
    cartUpdate: (req, res) => {
        const { index, action } = req.body;
        const idx = parseInt(index);

        if (req.session.cart && req.session.cart[idx]) {
            if (action === 'increase') {
                req.session.cart[idx].quantity += 1;
            } else if (action === 'decrease') {
                req.session.cart[idx].quantity -= 1;
                if (req.session.cart[idx].quantity <= 0) {
                    req.session.cart.splice(idx, 1);
                }
            }
        }

        res.redirect('/client/cart');
    },

    // Remove from cart
    cartRemove: (req, res) => {
        const { index } = req.body;
        const idx = parseInt(index);

        if (req.session.cart && req.session.cart[idx]) {
            req.session.cart.splice(idx, 1);
            req.flash('success', 'Item removed from cart');
        }

        res.redirect('/client/cart');
    },

    // Clear cart
    cartClear: (req, res) => {
        req.session.cart = [];
        req.flash('success', 'Cart cleared');
        res.redirect('/client/cart');
    },

    // Checkout page
    checkout: async (req, res) => {
        try {
            const cart = req.session.cart || [];

            if (cart.length === 0) {
                req.flash('error', 'Your cart is empty');
                return res.redirect('/client/products');
            }

            // Get client info
            const userId = req.session.userId;
            const [users] = await db.query('SELECT * FROM users WHERE id = ?', [userId]);

            if (users.length === 0) {
                req.flash('error', 'User not found');
                return res.redirect('/client/dashboard');
            }

            res.render('client/checkout', {
                pageTitle: 'Checkout',
                cart,
                clientInfo: users[0]
            });
        } catch (error) {
            console.error('Error loading checkout:', error);
            req.flash('error', 'Error loading checkout');
            res.redirect('/client/cart');
        }
    },

    // Place order
    placeOrder: async (req, res) => {
        try {
            const cart = req.session.cart || [];
            const userId = req.session.userId;
            const { notes } = req.body;

            if (cart.length === 0) {
                req.flash('error', 'Your cart is empty');
                return res.redirect('/client/products');
            }

            // Calculate totals
            let subtotal = 0;
            cart.forEach(item => {
                subtotal += parseFloat(item.price) * item.quantity;
            });
            const tax = 0; // Can be calculated based on tax rules
            const discount = 0; // Can be applied from coupon codes
            const total = subtotal + tax - discount;

            // Generate order number
            const orderNumber = 'ORD-' + Date.now();

            // Create order
            const [orderResult] = await db.query(
                `INSERT INTO orders (user_id, order_number, subtotal, tax, discount, total, status, notes, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, NOW())`,
                [userId, orderNumber, subtotal, tax, discount, total, notes || null]
            );

            const orderId = orderResult.insertId;

            // Create order items
            for (const item of cart) {
                await db.query(
                    `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, total_price)
                     VALUES (?, ?, ?, ?, ?, ?)`,
                    [orderId, item.product_id, item.name, item.quantity, item.price, parseFloat(item.price) * item.quantity]
                );
            }

            // Generate invoice number
            const invoiceNumber = 'INV-' + Date.now();

            // Create invoice (total is auto-calculated as amount + tax)
            const [invoiceResult] = await db.query(
                `INSERT INTO invoices (user_id, invoice_number, amount, tax, status, due_date, created_at)
                 VALUES (?, ?, ?, 0, 'unpaid', DATE_ADD(NOW(), INTERVAL 7 DAY), NOW())`,
                [userId, invoiceNumber, total]
            );

            const invoiceId = invoiceResult.insertId;

            // Link invoice to order
            await db.query('UPDATE orders SET invoice_id = ? WHERE id = ?', [invoiceId, orderId]);

            // Log activity
            await logActivity(userId, 'order_placed', `Order ${orderNumber} placed - Total: $${total}`, req.ip, req.get('user-agent'));

            // Clear cart
            req.session.cart = [];

            req.flash('success', 'Order placed successfully! Invoice has been generated.');
            res.redirect('/client/orders/' + orderId + '?new=1');
        } catch (error) {
            console.error('Error placing order:', error);
            req.flash('error', 'Error placing order. Please try again.');
            res.redirect('/client/checkout');
        }
    },

    // Return to admin
    returnToAdmin: async (req, res) => {
        try {
            if (!req.session.impersonatedBy) {
                req.flash('error', 'No admin session to return to');
                return res.redirect('/client/dashboard');
            }

            const adminSession = req.session.impersonatedBy;

            // Log the return
            await logActivity(adminSession.adminId, 'admin_return_from_client', 'Admin returned from client session', req.ip, req.get('user-agent'));

            // Restore admin session
            req.session.userId = adminSession.adminId;
            req.session.userEmail = adminSession.adminEmail;
            req.session.userName = adminSession.adminFullName;
            req.session.role = adminSession.adminRole;
            delete req.session.impersonatedBy;

            req.flash('success', 'Returned to admin panel');
            res.redirect('/admin/dashboard');
        } catch (error) {
            console.error('Error returning to admin:', error);
            req.flash('error', 'Error returning to admin');
            res.redirect('/client/dashboard');
        }
    },

    // ==================== MONITORING ====================

    // Monitoring Dashboard
    monitoringDashboard: async (req, res) => {
        try {
            const userId = req.session.userId;

            // Get client's environment
            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [userId]
            );

            const environment = environments[0] || null;
            let containers = [];
            let deployments = [];
            let alerts = [];

            if (environment) {
                // Get containers
                const [containerRows] = await db.query(
                    'SELECT * FROM client_containers WHERE environment_id = ? ORDER BY container_name',
                    [environment.id]
                );
                containers = containerRows;

                // Get deployments
                const [deploymentRows] = await db.query(
                    'SELECT * FROM client_deployments WHERE environment_id = ? ORDER BY created_at DESC',
                    [environment.id]
                );
                deployments = deploymentRows;

                // Get active alerts
                const [alertRows] = await db.query(`
                    SELECT mai.*, mar.name as rule_name, mar.severity
                    FROM monitoring_alert_incidents mai
                    JOIN monitoring_alert_rules mar ON mai.rule_id = mar.id
                    WHERE mai.environment_id = ? AND mai.status = 'firing'
                    ORDER BY mai.triggered_at DESC
                `, [environment.id]);
                alerts = alertRows;
            }

            res.render('client/monitoring/dashboard', {
                pageTitle: 'Monitoring Dashboard',
                environment,
                containers,
                deployments,
                alerts
            });
        } catch (error) {
            console.error('Client monitoring dashboard error:', error);
            req.flash('error', 'Error loading monitoring dashboard');
            res.redirect('/client/dashboard');
        }
    },

    // Monitoring Containers
    monitoringContainers: async (req, res) => {
        try {
            const userId = req.session.userId;

            // Get client's environment
            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [userId]
            );

            const environment = environments[0] || null;
            let containers = [];

            if (environment) {
                const [containerRows] = await db.query(
                    'SELECT * FROM client_containers WHERE environment_id = ? ORDER BY container_name',
                    [environment.id]
                );
                containers = containerRows;
            }

            res.render('client/monitoring/containers', {
                pageTitle: 'My Containers',
                environment,
                containers
            });
        } catch (error) {
            console.error('Client containers error:', error);
            req.flash('error', 'Error loading containers');
            res.redirect('/client/monitoring');
        }
    },

    // Container Action (start/stop/restart)
    monitoringContainerAction: async (req, res) => {
        try {
            const userId = req.session.userId;
            const containerId = req.params.id;
            const { action } = req.body;

            // Verify container belongs to client
            const [containers] = await db.query(`
                SELECT cc.*, ce.client_id
                FROM client_containers cc
                JOIN client_environments ce ON cc.environment_id = ce.id
                WHERE cc.container_id = ? AND ce.client_id = ?
            `, [containerId, userId]);

            if (containers.length === 0) {
                req.flash('error', 'Container not found or access denied');
                return res.redirect('/client/monitoring/containers');
            }

            // Log the action
            await logActivity(userId, `container_${action}`, `Container ${action} requested`, req.ip, req.get('user-agent'));

            // Update container status in database (actual Docker action would be done via Portainer)
            let newStatus = 'running';
            if (action === 'stop') newStatus = 'stopped';
            else if (action === 'restart') newStatus = 'restarting';

            await db.query(
                'UPDATE client_containers SET status = ?, last_status_check = NOW() WHERE container_id = ?',
                [newStatus, containerId]
            );

            req.flash('success', `Container ${action} command sent successfully`);
            res.redirect('/client/monitoring/containers');
        } catch (error) {
            console.error('Container action error:', error);
            req.flash('error', 'Error performing container action');
            res.redirect('/client/monitoring/containers');
        }
    },

    // Container Logs
    monitoringContainerLogs: async (req, res) => {
        try {
            const userId = req.session.userId;
            const containerId = req.params.id;

            // Verify container belongs to client
            const [containers] = await db.query(`
                SELECT cc.*, ce.client_id
                FROM client_containers cc
                JOIN client_environments ce ON cc.environment_id = ce.id
                WHERE cc.container_id = ? AND ce.client_id = ?
            `, [containerId, userId]);

            if (containers.length === 0) {
                req.flash('error', 'Container not found or access denied');
                return res.redirect('/client/monitoring/containers');
            }

            const container = containers[0];

            // In production, this would fetch logs from Portainer API
            const logs = 'Container logs would be streamed here via Portainer API...';

            res.render('client/monitoring/logs', {
                pageTitle: 'Container Logs',
                container,
                logs
            });
        } catch (error) {
            console.error('Container logs error:', error);
            req.flash('error', 'Error loading container logs');
            res.redirect('/client/monitoring/containers');
        }
    },

    // Deploy page
    monitoringDeploy: async (req, res) => {
        try {
            const userId = req.session.userId;

            // Get client's environment
            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [userId]
            );

            const environment = environments[0] || null;

            // Get available templates
            const [templates] = await db.query(
                'SELECT * FROM deployment_templates WHERE is_active = TRUE ORDER BY is_featured DESC, name'
            );

            res.render('client/monitoring/deploy', {
                pageTitle: 'Deploy Application',
                environment,
                templates
            });
        } catch (error) {
            console.error('Deploy page error:', error);
            req.flash('error', 'Error loading deploy page');
            res.redirect('/client/monitoring');
        }
    },

    // Create deployment
    monitoringDeployCreate: async (req, res) => {
        try {
            const userId = req.session.userId;
            const {
                template_id,
                deployment_name,
                custom_docker_image,
                registry_url,
                registry_username,
                registry_password,
                env_key,
                env_value
            } = req.body;

            // Get client's environment
            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [userId]
            );

            if (environments.length === 0) {
                req.flash('error', 'No active environment found');
                return res.redirect('/client/monitoring/deploy');
            }

            const environment = environments[0];

            // Process environment variables from form arrays
            let envVars = {};
            if (env_key && env_value) {
                const keys = Array.isArray(env_key) ? env_key : [env_key];
                const values = Array.isArray(env_value) ? env_value : [env_value];
                keys.forEach((key, i) => {
                    if (key && key.trim()) {
                        envVars[key.trim()] = values[i] || '';
                    }
                });
            }

            let dockerCompose;
            let templateId = null;

            // Check if using custom image (Docker Hub or Private Registry)
            if (template_id === 'custom' && custom_docker_image) {
                // Generate docker-compose for custom image
                const imageName = custom_docker_image;

                // Build environment section for compose
                let envSection = '';
                if (Object.keys(envVars).length > 0) {
                    envSection = '\n    environment:\n' +
                        Object.entries(envVars).map(([k, v]) => `      - ${k}=${v}`).join('\n');
                }

                // Add registry auth as comment if provided
                let authComment = '';
                if (registry_url || registry_username) {
                    authComment = `# Registry: ${registry_url || 'Docker Hub'}\n# Auth: ${registry_username ? 'Configured' : 'None'}\n`;
                }

                dockerCompose = `${authComment}version: '3.8'
services:
  app:
    image: ${imageName}
    restart: unless-stopped
    ports:
      - "8080:80"${envSection}
`;

                // Store registry credentials in environment variables for the deployment
                if (registry_username || registry_password) {
                    envVars['_REGISTRY_URL'] = registry_url || '';
                    envVars['_REGISTRY_USERNAME'] = registry_username || '';
                    envVars['_REGISTRY_PASSWORD'] = registry_password || '';
                }

            } else {
                // Get template
                const [templates] = await db.query(
                    'SELECT * FROM deployment_templates WHERE id = ? AND is_active = TRUE',
                    [template_id]
                );

                if (templates.length === 0) {
                    req.flash('error', 'Template not found');
                    return res.redirect('/client/monitoring/deploy');
                }

                const template = templates[0];
                dockerCompose = template.docker_compose;
                templateId = template.id;

                // Update template usage count
                await db.query('UPDATE deployment_templates SET usage_count = usage_count + 1 WHERE id = ?', [template.id]);
            }

            // Create deployment record
            await db.query(`
                INSERT INTO client_deployments
                (environment_id, template_id, deployment_name, docker_compose, environment_variables, status, deployed_by, started_at)
                VALUES (?, ?, ?, ?, ?, 'pending', ?, NOW())
            `, [environment.id, templateId, deployment_name, dockerCompose, JSON.stringify(envVars), userId]);

            // Log activity
            const deployType = templateId ? 'template deployment' : 'custom image deployment';
            await logActivity(userId, 'deploy', `${deployType}: ${deployment_name} created`, req.ip, req.get('user-agent'));

            req.flash('success', 'Deployment created successfully');
            res.redirect('/client/monitoring');
        } catch (error) {
            console.error('Create deployment error:', error);
            req.flash('error', 'Error creating deployment');
            res.redirect('/client/monitoring/deploy');
        }
    },

    // Deployments list
    monitoringDeployments: async (req, res) => {
        try {
            const userId = req.session.userId;

            // Get client's environment
            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [userId]
            );

            const environment = environments[0] || null;
            let deployments = [];

            if (environment) {
                const [rows] = await db.query(`
                    SELECT cd.*, dt.name as template_name, dt.icon as template_icon
                    FROM client_deployments cd
                    LEFT JOIN deployment_templates dt ON cd.template_id = dt.id
                    WHERE cd.environment_id = ?
                    ORDER BY cd.created_at DESC
                `, [environment.id]);
                deployments = rows;
            }

            res.render('client/monitoring/deployments', {
                pageTitle: 'My Deployments',
                environment,
                deployments
            });
        } catch (error) {
            console.error('Deployments error:', error);
            req.flash('error', 'Error loading deployments');
            res.redirect('/client/monitoring');
        }
    },

    // Metrics page
    monitoringMetrics: async (req, res) => {
        try {
            const userId = req.session.userId;

            // Get client's environment
            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [userId]
            );

            const environment = environments[0] || null;
            let metrics = [];

            if (environment) {
                // Get recent resource usage logs
                const [rows] = await db.query(`
                    SELECT * FROM resource_usage_logs
                    WHERE environment_id = ?
                    ORDER BY recorded_at DESC
                    LIMIT 100
                `, [environment.id]);
                metrics = rows;
            }

            res.render('client/monitoring/metrics', {
                pageTitle: 'Resource Metrics',
                environment,
                metrics
            });
        } catch (error) {
            console.error('Metrics error:', error);
            req.flash('error', 'Error loading metrics');
            res.redirect('/client/monitoring');
        }
    },

    // Docker Hub search API
    dockerHubSearch: async (req, res) => {
        try {
            const query = req.query.q || '';
            if (!query.trim()) {
                return res.json({ success: false, error: 'Search query required' });
            }

            const https = require('https');

            // Search Docker Hub API
            const searchUrl = `https://hub.docker.com/v2/search/repositories/?query=${encodeURIComponent(query)}&page_size=20`;

            const response = await new Promise((resolve, reject) => {
                https.get(searchUrl, {
                    headers: {
                        'User-Agent': 'Code0Space-Client/1.0'
                    }
                }, (resp) => {
                    let data = '';
                    resp.on('data', chunk => data += chunk);
                    resp.on('end', () => {
                        try {
                            resolve(JSON.parse(data));
                        } catch (e) {
                            reject(new Error('Invalid JSON response'));
                        }
                    });
                }).on('error', reject);
            });

            // Transform the results
            const results = (response.results || []).map(img => ({
                name: img.repo_name || img.name,
                description: img.short_description || img.description || '',
                star_count: img.star_count || 0,
                pull_count: img.pull_count || 0,
                is_official: img.is_official || false,
                is_automated: img.is_automated || false
            }));

            res.json({ success: true, results });
        } catch (error) {
            console.error('Docker Hub search error:', error);
            res.json({ success: false, error: 'Failed to search Docker Hub' });
        }
    },

    // Get template content for auto-fill
    getTemplateContent: async (req, res) => {
        try {
            const templateId = req.params.id;

            const [templates] = await db.query(
                'SELECT id, name, docker_compose, icon, category FROM deployment_templates WHERE id = ? AND is_active = TRUE',
                [templateId]
            );

            if (templates.length === 0) {
                return res.json({ success: false, error: 'Template not found' });
            }

            const template = templates[0];
            res.json({
                success: true,
                template: {
                    id: template.id,
                    name: template.name,
                    docker_compose: template.docker_compose,
                    icon: template.icon,
                    category: template.category
                }
            });
        } catch (error) {
            console.error('Get template content error:', error);
            res.json({ success: false, error: 'Failed to get template content' });
        }
    },

    // ==================== DOCKER HOSTING ====================

    // Docker Hosting Dashboard
    dockerHostingDashboard: async (req, res) => {
        try {
            const clientId = req.session.userId;

            // Get client's active Docker assignment
            const [assignments] = await db.query(`
                SELECT cda.*, dhp.name as package_name, dhp.vcpu_cores, dhp.ram_gb,
                       dhp.storage_gb, dhp.container_limit, dhp.features
                FROM client_docker_assignments cda
                JOIN docker_hosting_packages dhp ON cda.package_id = dhp.id
                WHERE cda.client_id = ? AND cda.status = 'active'
                LIMIT 1
            `, [clientId]);

            if (assignments.length === 0) {
                return res.render('client/docker-hosting/no-package', {
                    pageTitle: 'Docker Hosting',
                    user: req.session
                });
            }

            const assignment = assignments[0];

            // Get containers from Portainer or database
            let containers = [];
            let stats = { runningContainers: 0, stoppedContainers: 0, totalDeployments: 0, activeDomains: 0 };

            // Get deployments count
            const [deployments] = await db.query(
                'SELECT COUNT(*) as count FROM client_deployments WHERE environment_id IN (SELECT id FROM client_environments WHERE client_id = ?)',
                [clientId]
            );
            stats.totalDeployments = deployments[0].count;

            // Get containers from Portainer if environment exists
            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [clientId]
            );

            if (environments.length > 0 && environments[0].portainer_endpoint_id) {
                try {
                    const portainerService = require('../services/portainerService');
                    const rawContainers = await portainerService.getContainers(environments[0].portainer_endpoint_id);

                    containers = rawContainers.map(c => ({
                        id: c.Id,
                        name: c.Names[0]?.replace(/^\//, '') || 'unnamed',
                        image: c.Image,
                        state: c.State,
                        status: c.Status,
                        created: c.Created * 1000,
                        ports: c.Ports?.map(p => p.PublicPort ? `${p.PublicPort}:${p.PrivatePort}` : `${p.PrivatePort}`) || [],
                        cpu: '0%',
                        memory: '0 MB'
                    }));

                    stats.runningContainers = containers.filter(c => c.state === 'running').length;
                    stats.stoppedContainers = containers.filter(c => c.state !== 'running').length;
                } catch (err) {
                    console.error('Portainer containers error:', err);
                }
            }

            // Get recent activity
            const [activities] = await db.query(`
                SELECT * FROM docker_activity_logs
                WHERE assignment_id = ?
                ORDER BY created_at DESC LIMIT 10
            `, [assignment.id]);

            // Calculate usage (mock data for now - would come from Portainer stats)
            const usage = {
                cpu: { used: 0, percent: 0 },
                memory: { used: '0 GB', percent: 0 },
                storage: { used: '0 GB', percent: 0 }
            };

            res.render('client/docker-hosting/dashboard', {
                pageTitle: 'Docker Hosting Dashboard',
                assignment,
                containers,
                stats,
                usage,
                activities,
                user: req.session,
                messages: req.flash(),
                csrfToken: req.csrfToken ? req.csrfToken() : ''
            });
        } catch (error) {
            console.error('Docker hosting dashboard error:', error);
            req.flash('error', 'Failed to load dashboard');
            res.redirect('/client/dashboard');
        }
    },

    // Docker Hosting Containers List
    dockerHostingContainers: async (req, res) => {
        try {
            const clientId = req.session.userId;

            // Get assignment
            const [assignments] = await db.query(`
                SELECT cda.*, dhp.name as package_name, dhp.vcpu_cores, dhp.ram_gb,
                       dhp.storage_gb, dhp.container_limit
                FROM client_docker_assignments cda
                JOIN docker_hosting_packages dhp ON cda.package_id = dhp.id
                WHERE cda.client_id = ? AND cda.status = 'active'
                LIMIT 1
            `, [clientId]);

            if (assignments.length === 0) {
                return res.redirect('/client/docker-hosting');
            }

            const assignment = assignments[0];
            let containers = [];

            // Get environment
            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [clientId]
            );

            if (environments.length > 0 && environments[0].portainer_endpoint_id) {
                try {
                    const portainerService = require('../services/portainerService');
                    const rawContainers = await portainerService.getContainers(environments[0].portainer_endpoint_id);

                    containers = rawContainers.map(c => ({
                        id: c.Id,
                        name: c.Names[0]?.replace(/^\//, '') || 'unnamed',
                        image: c.Image,
                        state: c.State,
                        status: c.Status,
                        created: c.Created * 1000,
                        ports: c.Ports?.map(p => p.PublicPort ? `${p.PublicPort}:${p.PrivatePort}` : `${p.PrivatePort}`) || [],
                        cpu: '0%',
                        memory: '0 MB'
                    }));
                } catch (err) {
                    console.error('Portainer containers error:', err);
                }
            }

            res.render('client/docker-hosting/containers/index', {
                pageTitle: 'Containers',
                assignment,
                containers,
                user: req.session,
                messages: req.flash(),
                csrfToken: req.csrfToken ? req.csrfToken() : ''
            });
        } catch (error) {
            console.error('Docker hosting containers error:', error);
            req.flash('error', 'Failed to load containers');
            res.redirect('/client/docker-hosting');
        }
    },

    // Container Detail
    dockerHostingContainerDetail: async (req, res) => {
        try {
            const clientId = req.session.userId;
            const containerId = req.params.id;

            // Get assignment
            const [assignments] = await db.query(`
                SELECT cda.*, dhp.name as package_name, dhp.vcpu_cores, dhp.ram_gb,
                       dhp.storage_gb, dhp.container_limit
                FROM client_docker_assignments cda
                JOIN docker_hosting_packages dhp ON cda.package_id = dhp.id
                WHERE cda.client_id = ? AND cda.status = 'active'
                LIMIT 1
            `, [clientId]);

            if (assignments.length === 0) {
                return res.redirect('/client/docker-hosting');
            }

            const assignment = assignments[0];

            // Get environment
            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [clientId]
            );

            if (environments.length === 0) {
                req.flash('error', 'No environment found');
                return res.redirect('/client/docker-hosting/containers');
            }

            let container = null;
            let logs = [];

            try {
                const portainerService = require('../services/portainerService');
                const containerInfo = await portainerService.getContainerDetails(environments[0].portainer_endpoint_id, containerId);

                container = {
                    id: containerInfo.Id,
                    name: containerInfo.Name?.replace(/^\//, '') || 'unnamed',
                    image: containerInfo.Config?.Image || '',
                    state: containerInfo.State?.Status || 'unknown',
                    health: containerInfo.State?.Health?.Status,
                    created: containerInfo.Created,
                    started: containerInfo.State?.StartedAt,
                    command: containerInfo.Config?.Cmd?.join(' ') || '',
                    env: containerInfo.Config?.Env || [],
                    ports: Object.entries(containerInfo.NetworkSettings?.Ports || {}).map(([k, v]) => ({
                        private: k,
                        public: v?.[0]?.HostPort ? `${v[0].HostIp || '0.0.0.0'}:${v[0].HostPort}` : null
                    })),
                    networks: containerInfo.NetworkSettings?.Networks || {},
                    mounts: containerInfo.Mounts || [],
                    cpu: '0%',
                    memory: '0 MB',
                    memoryLimit: 'Unlimited',
                    memoryPercent: 0
                };

                // Get logs
                const rawLogs = await portainerService.getContainerLogs(environments[0].portainer_endpoint_id, containerId, 100);
                logs = rawLogs.split('\n').filter(l => l.trim());
            } catch (err) {
                console.error('Container detail error:', err);
                req.flash('error', 'Failed to get container details');
                return res.redirect('/client/docker-hosting/containers');
            }

            res.render('client/docker-hosting/containers/detail', {
                pageTitle: container.name,
                assignment,
                container,
                logs,
                user: req.session,
                messages: req.flash(),
                csrfToken: req.csrfToken ? req.csrfToken() : ''
            });
        } catch (error) {
            console.error('Container detail error:', error);
            req.flash('error', 'Failed to load container');
            res.redirect('/client/docker-hosting/containers');
        }
    },

    // Container Action (start/stop/restart/pause/unpause)
    dockerHostingContainerAction: async (req, res) => {
        try {
            const clientId = req.session.userId;
            const { id, action } = req.params;

            if (!['start', 'stop', 'restart', 'pause', 'unpause'].includes(action)) {
                return res.json({ success: false, message: 'Invalid action' });
            }

            // Verify ownership
            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [clientId]
            );

            if (environments.length === 0) {
                return res.json({ success: false, message: 'No environment found' });
            }

            const portainerService = require('../services/portainerService');
            await portainerService.containerAction(environments[0].portainer_endpoint_id, id, action);

            // Log activity
            const [assignments] = await db.query(
                'SELECT id FROM client_docker_assignments WHERE client_id = ? AND status = "active" LIMIT 1',
                [clientId]
            );

            if (assignments.length > 0) {
                await db.query(`
                    INSERT INTO docker_activity_logs (assignment_id, action, resource_type, resource_id, status, created_at)
                    VALUES (?, ?, 'container', ?, 'success', NOW())
                `, [assignments[0].id, action, id]);
            }

            res.json({ success: true, message: `Container ${action} successful` });
        } catch (error) {
            console.error('Container action error:', error);
            res.json({ success: false, message: error.message || 'Action failed' });
        }
    },

    // Delete Container
    dockerHostingContainerDelete: async (req, res) => {
        try {
            const clientId = req.session.userId;
            const containerId = req.params.id;

            // Verify ownership
            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [clientId]
            );

            if (environments.length === 0) {
                return res.json({ success: false, message: 'No environment found' });
            }

            const portainerService = require('../services/portainerService');

            // Stop container first if running
            try {
                await portainerService.containerAction(environments[0].portainer_endpoint_id, containerId, 'stop');
            } catch (e) { /* ignore if already stopped */ }

            // Delete container
            await portainerService.deleteContainer(environments[0].portainer_endpoint_id, containerId);

            // Log activity
            const [assignments] = await db.query(
                'SELECT id FROM client_docker_assignments WHERE client_id = ? AND status = "active" LIMIT 1',
                [clientId]
            );

            if (assignments.length > 0) {
                await db.query(`
                    INSERT INTO docker_activity_logs (assignment_id, action, resource_type, resource_id, status, created_at)
                    VALUES (?, 'delete', 'container', ?, 'success', NOW())
                `, [assignments[0].id, containerId]);
            }

            res.json({ success: true, message: 'Container deleted successfully' });
        } catch (error) {
            console.error('Container delete error:', error);
            res.json({ success: false, message: error.message || 'Delete failed' });
        }
    },

    // Container Logs Page
    dockerHostingContainerLogsPage: async (req, res) => {
        try {
            const clientId = req.session.userId;
            const containerId = req.params.id;

            // Get assignment
            const [assignments] = await db.query(`
                SELECT cda.*, dhp.name as package_name
                FROM client_docker_assignments cda
                JOIN docker_hosting_packages dhp ON cda.package_id = dhp.id
                WHERE cda.client_id = ? AND cda.status = 'active'
                LIMIT 1
            `, [clientId]);

            if (assignments.length === 0) {
                return res.redirect('/client/docker-hosting');
            }

            const assignment = assignments[0];

            // Get environment
            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [clientId]
            );

            if (environments.length === 0) {
                req.flash('error', 'No environment found');
                return res.redirect('/client/docker-hosting/containers');
            }

            // Get container info
            let container = null;
            try {
                const portainerService = require('../services/portainerService');
                const containerInfo = await portainerService.getContainerDetails(environments[0].portainer_endpoint_id, containerId);

                container = {
                    id: containerInfo.Id,
                    name: containerInfo.Name?.replace(/^\//, '') || 'unnamed',
                    image: containerInfo.Config?.Image || '',
                    state: containerInfo.State?.Status || 'unknown'
                };
            } catch (err) {
                console.error('Container info error:', err);
                req.flash('error', 'Failed to get container info');
                return res.redirect('/client/docker-hosting/containers');
            }

            res.render('client/docker-hosting/containers/logs', {
                pageTitle: `Logs - ${container.name}`,
                assignment,
                container,
                user: req.session,
                messages: req.flash(),
                csrfToken: req.csrfToken ? req.csrfToken() : ''
            });
        } catch (error) {
            console.error('Container logs page error:', error);
            req.flash('error', 'Failed to load logs page');
            res.redirect('/client/docker-hosting/containers');
        }
    },

    // Get Container Logs (API)
    dockerHostingContainerLogs: async (req, res) => {
        try {
            const clientId = req.session.userId;
            const containerId = req.params.id;
            const lines = parseInt(req.query.lines) || 100;

            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [clientId]
            );

            if (environments.length === 0) {
                return res.json({ success: false, message: 'No environment found' });
            }

            const portainerService = require('../services/portainerService');
            const rawLogs = await portainerService.getContainerLogs(environments[0].portainer_endpoint_id, containerId, lines);
            const logs = rawLogs.split('\n').filter(l => l.trim());

            res.json({ success: true, logs });
        } catch (error) {
            console.error('Container logs error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // ==================== DOCKER HOSTING API ENDPOINTS ====================

    // Get real-time stats for all containers
    dockerHostingRealtimeStats: async (req, res) => {
        try {
            const clientId = req.session.userId;

            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [clientId]
            );

            if (environments.length === 0) {
                return res.json({ success: false, message: 'No environment found' });
            }

            const portainerService = require('../services/portainerService');
            const endpointId = environments[0].portainer_endpoint_id;

            // Get all containers
            const containers = await portainerService.getContainers(endpointId);

            // Get stats for each running container
            const statsPromises = containers
                .filter(c => c.State === 'running')
                .map(async (c) => {
                    try {
                        const stats = await portainerService.getContainerStats(endpointId, c.Id);

                        // Calculate CPU percentage
                        let cpuPercent = 0;
                        if (stats.cpu_stats && stats.precpu_stats) {
                            const cpuDelta = stats.cpu_stats.cpu_usage.total_usage - stats.precpu_stats.cpu_usage.total_usage;
                            const systemDelta = stats.cpu_stats.system_cpu_usage - stats.precpu_stats.system_cpu_usage;
                            const numCpus = stats.cpu_stats.online_cpus || 1;
                            if (systemDelta > 0) {
                                cpuPercent = (cpuDelta / systemDelta) * numCpus * 100;
                            }
                        }

                        // Calculate memory usage
                        let memUsage = 0;
                        let memLimit = 0;
                        let memPercent = 0;
                        if (stats.memory_stats) {
                            memUsage = stats.memory_stats.usage || 0;
                            memLimit = stats.memory_stats.limit || 0;
                            if (memLimit > 0) {
                                memPercent = (memUsage / memLimit) * 100;
                            }
                        }

                        // Network I/O
                        let netRx = 0;
                        let netTx = 0;
                        if (stats.networks) {
                            Object.values(stats.networks).forEach(net => {
                                netRx += net.rx_bytes || 0;
                                netTx += net.tx_bytes || 0;
                            });
                        }

                        return {
                            id: c.Id,
                            name: c.Names[0]?.replace(/^\//, '') || 'unnamed',
                            cpu: cpuPercent.toFixed(2),
                            memory: {
                                usage: (memUsage / 1024 / 1024).toFixed(2),
                                limit: (memLimit / 1024 / 1024 / 1024).toFixed(2),
                                percent: memPercent.toFixed(2)
                            },
                            network: {
                                rx: (netRx / 1024 / 1024).toFixed(2),
                                tx: (netTx / 1024 / 1024).toFixed(2)
                            }
                        };
                    } catch (err) {
                        return {
                            id: c.Id,
                            name: c.Names[0]?.replace(/^\//, '') || 'unnamed',
                            cpu: '0',
                            memory: { usage: '0', limit: '0', percent: '0' },
                            network: { rx: '0', tx: '0' },
                            error: err.message
                        };
                    }
                });

            const containerStats = await Promise.all(statsPromises);

            // Calculate totals
            let totalCpu = 0;
            let totalMemory = 0;
            let totalMemoryLimit = 0;

            containerStats.forEach(s => {
                totalCpu += parseFloat(s.cpu) || 0;
                totalMemory += parseFloat(s.memory.usage) || 0;
                totalMemoryLimit += parseFloat(s.memory.limit) * 1024 || 0; // Convert GB to MB
            });

            res.json({
                success: true,
                timestamp: Date.now(),
                containers: containerStats,
                totals: {
                    cpu: totalCpu.toFixed(2),
                    memory: totalMemory.toFixed(2),
                    memoryLimit: totalMemoryLimit.toFixed(2)
                }
            });
        } catch (error) {
            console.error('Realtime stats error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Get quick deploy templates
    dockerHostingTemplates: async (req, res) => {
        try {
            const [templates] = await db.query(`
                SELECT id, name, description, icon, category, docker_compose, is_official
                FROM deployment_templates
                WHERE is_active = TRUE
                ORDER BY is_official DESC, category, name
            `);

            // Group by category
            const grouped = {};
            templates.forEach(t => {
                if (!grouped[t.category]) {
                    grouped[t.category] = [];
                }
                grouped[t.category].push(t);
            });

            res.json({ success: true, templates, grouped });
        } catch (error) {
            console.error('Templates error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Quick deploy from template
    dockerHostingQuickDeploy: async (req, res) => {
        try {
            const clientId = req.session.userId;
            const { template_id, stack_name, env_vars } = req.body;

            // Verify assignment and limits
            const [assignments] = await db.query(`
                SELECT cda.*, dhp.container_limit
                FROM client_docker_assignments cda
                JOIN docker_hosting_packages dhp ON cda.package_id = dhp.id
                WHERE cda.client_id = ? AND cda.status = 'active'
                LIMIT 1
            `, [clientId]);

            if (assignments.length === 0) {
                return res.json({ success: false, message: 'No active hosting package' });
            }

            // Get environment
            const [environments] = await db.query(
                'SELECT * FROM client_environments WHERE client_id = ? AND status = "active" LIMIT 1',
                [clientId]
            );

            if (environments.length === 0) {
                return res.json({ success: false, message: 'No environment found' });
            }

            // Get template
            const [templates] = await db.query(
                'SELECT * FROM deployment_templates WHERE id = ? AND is_active = TRUE',
                [template_id]
            );

            if (templates.length === 0) {
                return res.json({ success: false, message: 'Template not found' });
            }

            const template = templates[0];
            const portainerService = require('../services/portainerService');
            const endpointId = environments[0].portainer_endpoint_id;

            // Check container limit
            const containers = await portainerService.getContainers(endpointId);
            if (containers.length >= assignments[0].container_limit) {
                return res.json({ success: false, message: `Container limit reached (${assignments[0].container_limit})` });
            }

            // Replace env vars in compose if provided
            let composeContent = template.docker_compose;
            if (env_vars && typeof env_vars === 'object') {
                Object.entries(env_vars).forEach(([key, value]) => {
                    composeContent = composeContent.replace(new RegExp(`\\$\\{${key}\\}`, 'g'), value);
                    composeContent = composeContent.replace(new RegExp(`\\$${key}`, 'g'), value);
                });
            }

            // Deploy stack
            const result = await portainerService.deployStack(
                endpointId,
                stack_name || `${template.name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
                composeContent,
                env_vars ? Object.entries(env_vars).map(([name, value]) => ({ name, value })) : []
            );

            // Log activity
            await db.query(`
                INSERT INTO docker_activity_logs (assignment_id, action, resource_type, resource_name, status, details, created_at)
                VALUES (?, 'deploy', 'stack', ?, 'success', ?, NOW())
            `, [assignments[0].id, stack_name || template.name, JSON.stringify({ template_id, stack_id: result.Id })]);

            res.json({
                success: true,
                message: `${template.name} deployed successfully`,
                stack: result
            });
        } catch (error) {
            console.error('Quick deploy error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Get historical stats (stored in database)
    dockerHostingHistoricalStats: async (req, res) => {
        try {
            const clientId = req.session.userId;
            const hours = parseInt(req.query.hours) || 24;

            const [assignments] = await db.query(
                'SELECT id FROM client_docker_assignments WHERE client_id = ? AND status = "active" LIMIT 1',
                [clientId]
            );

            if (assignments.length === 0) {
                return res.json({ success: false, message: 'No active assignment' });
            }

            // Get historical stats from database
            const [stats] = await db.query(`
                SELECT cpu_percent, memory_percent, memory_used_mb, network_rx_mb, network_tx_mb, recorded_at
                FROM docker_resource_stats
                WHERE assignment_id = ?
                AND recorded_at >= DATE_SUB(NOW(), INTERVAL ? HOUR)
                ORDER BY recorded_at ASC
            `, [assignments[0].id, hours]);

            // Format for Chart.js
            const labels = stats.map(s => new Date(s.recorded_at).toLocaleTimeString());
            const cpuData = stats.map(s => parseFloat(s.cpu_percent) || 0);
            const memoryData = stats.map(s => parseFloat(s.memory_percent) || 0);
            const networkRxData = stats.map(s => parseFloat(s.network_rx_mb) || 0);
            const networkTxData = stats.map(s => parseFloat(s.network_tx_mb) || 0);

            res.json({
                success: true,
                labels,
                datasets: {
                    cpu: cpuData,
                    memory: memoryData,
                    networkRx: networkRxData,
                    networkTx: networkTxData
                }
            });
        } catch (error) {
            console.error('Historical stats error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // ==================== SSH Docker Management ====================

    // List Docker containers from client's SSH servers
    sshDockerContainers: async (req, res) => {
        try {
            const userId = req.session.userId;

            // Get client's Docker-enabled servers
            const [servers] = await db.query(
                'SELECT * FROM client_servers WHERE user_id = ? AND docker_enabled = TRUE AND status = "active"',
                [userId]
            );

            // Get containers from each server
            let allContainers = [];
            for (const server of servers) {
                const [containers] = await db.query(
                    'SELECT * FROM ssh_docker_containers WHERE server_id = ? ORDER BY container_name',
                    [server.id]
                );
                containers.forEach(c => {
                    c.server = server;
                });
                allContainers = allContainers.concat(containers);
            }

            res.render('client/servers/docker-containers', {
                pageTitle: 'Docker Containers',
                servers,
                containers: allContainers
            });
        } catch (error) {
            console.error('SSH Docker containers error:', error);
            req.flash('error', 'Error loading Docker containers');
            res.redirect('/client/servers');
        }
    },

    // Scan a server for Docker containers
    sshDockerScan: async (req, res) => {
        try {
            const userId = req.session.userId;
            const serverId = req.params.id;

            // Verify ownership
            const [servers] = await db.query(
                'SELECT * FROM client_servers WHERE id = ? AND user_id = ? AND docker_enabled = TRUE',
                [serverId, userId]
            );

            if (servers.length === 0) {
                return res.json({ success: false, message: 'Server not found or Docker not enabled' });
            }

            const server = servers[0];
            const result = await sshDockerService.scanServer(server);

            if (result.success) {
                res.json({
                    success: true,
                    message: `Found ${result.containerCount} containers`,
                    containerCount: result.containerCount
                });
            } else {
                res.json({ success: false, message: result.error });
            }
        } catch (error) {
            console.error('SSH Docker scan error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Container action (start/stop/restart)
    sshDockerContainerAction: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { serverId, containerId } = req.params;
            const { action } = req.body;

            // Verify ownership
            const [servers] = await db.query(
                'SELECT * FROM client_servers WHERE id = ? AND user_id = ? AND docker_enabled = TRUE',
                [serverId, userId]
            );

            if (servers.length === 0) {
                return res.json({ success: false, message: 'Server not found or access denied' });
            }

            const server = servers[0];
            let result;

            switch (action) {
                case 'start':
                    result = await sshDockerService.startContainer(server, containerId);
                    break;
                case 'stop':
                    result = await sshDockerService.stopContainer(server, containerId);
                    break;
                case 'restart':
                    result = await sshDockerService.restartContainer(server, containerId);
                    break;
                default:
                    return res.json({ success: false, message: 'Invalid action' });
            }

            // Log activity
            await logActivity(userId, 'docker_action', `${action} container ${containerId} on ${server.name}`, req.ip, req.get('user-agent'));

            res.json(result);
        } catch (error) {
            console.error('SSH Docker action error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Get container logs
    sshDockerContainerLogs: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { serverId, containerId } = req.params;
            const { lines = 100 } = req.query;

            // Verify ownership
            const [servers] = await db.query(
                'SELECT * FROM client_servers WHERE id = ? AND user_id = ? AND docker_enabled = TRUE',
                [serverId, userId]
            );

            if (servers.length === 0) {
                return res.json({ success: false, message: 'Server not found or access denied' });
            }

            const result = await sshDockerService.getContainerLogs(servers[0], containerId, parseInt(lines));
            res.json(result);
        } catch (error) {
            console.error('SSH Docker logs error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Docker terminal page
    sshDockerTerminal: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { serverId, containerId } = req.params;

            // Verify ownership
            const [servers] = await db.query(
                'SELECT * FROM client_servers WHERE id = ? AND user_id = ? AND docker_enabled = TRUE',
                [serverId, userId]
            );

            if (servers.length === 0) {
                req.flash('error', 'Server not found or access denied');
                return res.redirect('/client/servers/docker');
            }

            const server = servers[0];

            // Get container info
            const [containers] = await db.query(
                'SELECT * FROM ssh_docker_containers WHERE server_id = ? AND container_id = ?',
                [serverId, containerId]
            );

            if (containers.length === 0) {
                req.flash('error', 'Container not found');
                return res.redirect('/client/servers/docker');
            }

            res.render('client/servers/docker-terminal', {
                pageTitle: 'Docker Terminal',
                server,
                container: containers[0]
            });
        } catch (error) {
            console.error('SSH Docker terminal error:', error);
            req.flash('error', 'Error loading Docker terminal');
            res.redirect('/client/servers/docker');
        }
    },

    // ==================== TWO-FACTOR AUTHENTICATION ====================

    // 2FA Verification Page (after login)
    verify2FA: async (req, res) => {
        if (!req.session.pending2FA) {
            return res.redirect('/client/login');
        }

        // Check rate limit
        const rateLimit = await twoFactorService.checkRateLimit(
            req.session.pendingUserId,
            req.ip
        );

        res.render('client/verify-2fa', {
            pageTitle: 'Two-Factor Authentication',
            email: req.session.pendingUserEmail,
            rateLimited: rateLimit.limited,
            resetTime: rateLimit.resetTime
        });
    },

    // 2FA Verification POST
    verify2FAPost: async (req, res) => {
        if (!req.session.pending2FA) {
            return res.redirect('/client/login');
        }

        const { code, recovery_code } = req.body;
        const userId = req.session.pendingUserId;

        try {
            // Check rate limit
            const rateLimit = await twoFactorService.checkRateLimit(userId, req.ip);
            if (rateLimit.limited) {
                req.flash('error', `Too many failed attempts. Try again after ${rateLimit.resetTime.toLocaleTimeString()}`);
                return res.redirect('/client/verify-2fa');
            }

            // Get user's 2FA secret
            const status = await twoFactorService.get2FAStatus(userId);
            let verified = false;

            if (recovery_code) {
                // Verify recovery code
                verified = await twoFactorService.verifyRecoveryCode(userId, recovery_code);
                if (verified) {
                    await logActivity(userId, '2fa_recovery', 'Used recovery code for login', req.ip, req.get('user-agent'));
                }
            } else if (code) {
                // Verify TOTP code
                verified = twoFactorService.verifyToken(status.secret, code);
            }

            // Log attempt
            await twoFactorService.logAttempt(userId, req.ip, verified);

            if (!verified) {
                req.flash('error', 'Invalid verification code');
                return res.redirect('/client/verify-2fa');
            }

            // Set full session
            req.session.userId = req.session.pendingUserId;
            req.session.userEmail = req.session.pendingUserEmail;
            req.session.userName = req.session.pendingUserName;
            req.session.role = req.session.pendingUserRole;

            // Clear pending flags
            delete req.session.pending2FA;
            delete req.session.pendingUserId;
            delete req.session.pendingUserEmail;
            delete req.session.pendingUserName;
            delete req.session.pendingUserRole;

            // Create session record for tracking
            try {
                const sessionData = await sessionManagementService.createSession(userId, req);
                req.session.sessionToken = sessionData.sessionToken;
            } catch (sessionError) {
                console.error('Session tracking error:', sessionError);
            }

            // Log activity
            await logActivity(userId, 'login', 'User logged in with 2FA', req.ip, req.get('user-agent'));

            req.flash('success', 'Welcome back!');
            res.redirect('/client/dashboard');
        } catch (error) {
            console.error('2FA verification error:', error);
            req.flash('error', 'Verification failed. Please try again.');
            res.redirect('/client/verify-2fa');
        }
    },

    // 2FA Settings Page
    twoFactorSettings: async (req, res) => {
        try {
            const userId = req.session.userId;
            const status = await twoFactorService.get2FAStatus(userId);
            const remainingCodes = await twoFactorService.getRemainingRecoveryCodesCount(userId);

            res.render('client/settings/two-factor', {
                pageTitle: 'Two-Factor Authentication',
                twoFactorEnabled: status.enabled,
                remainingCodes: remainingCodes
            });
        } catch (error) {
            console.error('2FA settings error:', error);
            req.flash('error', 'Error loading 2FA settings');
            res.redirect('/client/profile');
        }
    },

    // Enable 2FA - Generate secret and show QR code
    enable2FA: async (req, res) => {
        try {
            const userId = req.session.userId;
            const email = req.session.userEmail;

            // Check if already enabled
            const status = await twoFactorService.get2FAStatus(userId);
            if (status.enabled) {
                req.flash('error', '2FA is already enabled');
                return res.redirect('/client/settings/two-factor');
            }

            // Generate new secret
            const secretData = await twoFactorService.generateSecret(email);

            // Store secret temporarily in session for verification
            req.session.pending2FASecret = secretData.secret;

            res.render('client/settings/two-factor-setup', {
                pageTitle: 'Enable Two-Factor Authentication',
                qrCode: secretData.qr_code,
                secret: secretData.secret
            });
        } catch (error) {
            console.error('2FA enable error:', error);
            req.flash('error', 'Error enabling 2FA');
            res.redirect('/client/settings/two-factor');
        }
    },

    // Verify 2FA Setup - Confirm the code works before enabling
    verify2FASetup: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { code } = req.body;
            const secret = req.session.pending2FASecret;

            if (!secret) {
                req.flash('error', 'Setup session expired. Please try again.');
                return res.redirect('/client/settings/two-factor');
            }

            // Verify the code
            const verified = twoFactorService.verifyToken(secret, code);

            if (!verified) {
                req.flash('error', 'Invalid code. Please try again.');
                return res.redirect('/client/settings/two-factor/enable');
            }

            // Enable 2FA
            await twoFactorService.enable2FA(userId, secret);

            // Generate recovery codes
            const recoveryCodes = twoFactorService.generateRecoveryCodes(10);
            await twoFactorService.saveRecoveryCodes(userId, recoveryCodes);

            // Clear session secret
            delete req.session.pending2FASecret;

            // Log activity
            await logActivity(userId, '2fa_enabled', 'Two-factor authentication enabled', req.ip, req.get('user-agent'));

            // Show recovery codes
            res.render('client/settings/two-factor-recovery', {
                pageTitle: 'Recovery Codes',
                recoveryCodes: recoveryCodes
            });
        } catch (error) {
            console.error('2FA setup verification error:', error);
            req.flash('error', 'Error verifying 2FA setup');
            res.redirect('/client/settings/two-factor');
        }
    },

    // Disable 2FA
    disable2FA: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { password } = req.body;

            // Verify password
            const [users] = await db.query('SELECT password FROM users WHERE id = ?', [userId]);
            if (users.length === 0) {
                req.flash('error', 'User not found');
                return res.redirect('/client/settings/two-factor');
            }

            const isMatch = await bcrypt.compare(password, users[0].password);
            if (!isMatch) {
                req.flash('error', 'Invalid password');
                return res.redirect('/client/settings/two-factor');
            }

            // Disable 2FA
            await twoFactorService.disable2FA(userId);

            // Log activity
            await logActivity(userId, '2fa_disabled', 'Two-factor authentication disabled', req.ip, req.get('user-agent'));

            req.flash('success', 'Two-factor authentication has been disabled');
            res.redirect('/client/settings/two-factor');
        } catch (error) {
            console.error('2FA disable error:', error);
            req.flash('error', 'Error disabling 2FA');
            res.redirect('/client/settings/two-factor');
        }
    },

    // Regenerate Recovery Codes
    regenerateRecoveryCodes: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { password } = req.body;

            // Verify password
            const [users] = await db.query('SELECT password FROM users WHERE id = ?', [userId]);
            if (users.length === 0) {
                req.flash('error', 'User not found');
                return res.redirect('/client/settings/two-factor');
            }

            const isMatch = await bcrypt.compare(password, users[0].password);
            if (!isMatch) {
                req.flash('error', 'Invalid password');
                return res.redirect('/client/settings/two-factor');
            }

            // Generate new recovery codes
            const recoveryCodes = twoFactorService.generateRecoveryCodes(10);
            await twoFactorService.saveRecoveryCodes(userId, recoveryCodes);

            // Log activity
            await logActivity(userId, '2fa_recovery_regenerated', 'Recovery codes regenerated', req.ip, req.get('user-agent'));

            // Show recovery codes
            res.render('client/settings/two-factor-recovery', {
                pageTitle: 'New Recovery Codes',
                recoveryCodes: recoveryCodes
            });
        } catch (error) {
            console.error('Recovery codes regeneration error:', error);
            req.flash('error', 'Error regenerating recovery codes');
            res.redirect('/client/settings/two-factor');
        }
    },

    // ==================== SESSION MANAGEMENT ====================

    // My Sessions - View all active sessions
    mySessions: async (req, res) => {
        try {
            const userId = req.session.userId;
            const sessions = await sessionManagementService.getUserSessions(userId);

            // Get current session token from cookie or session
            const currentSessionToken = req.session.sessionToken || null;

            res.render('client/settings/sessions', {
                pageTitle: 'My Sessions',
                sessions,
                currentSessionToken,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Error loading sessions:', error);
            req.flash('error', 'Error loading sessions');
            res.redirect('/client/dashboard');
        }
    },

    // Terminate a specific session
    mySessionsTerminate: async (req, res) => {
        try {
            const userId = req.session.userId;
            const sessionId = parseInt(req.params.id);

            // Verify session belongs to user
            const session = await sessionManagementService.getSession(sessionId, userId);
            if (!session) {
                return res.json({ success: false, message: 'Session not found' });
            }

            await sessionManagementService.terminateSession(sessionId, userId, 'user_terminated');
            await logActivity(userId, 'session_terminated', `Terminated session ${sessionId}`, req.ip, req.get('user-agent'));

            res.json({ success: true, message: 'Session terminated' });
        } catch (error) {
            console.error('Error terminating session:', error);
            res.json({ success: false, message: 'Error terminating session' });
        }
    },

    // Terminate all sessions except current
    mySessionsTerminateAll: async (req, res) => {
        try {
            const userId = req.session.userId;
            const currentSessionToken = req.session.sessionToken;

            // Get current session ID
            let currentSessionId = null;
            if (currentSessionToken) {
                const [sessions] = await db.query(
                    'SELECT id FROM user_sessions WHERE session_token = ? AND user_id = ?',
                    [currentSessionToken, userId]
                );
                if (sessions.length > 0) {
                    currentSessionId = sessions[0].id;
                }
            }

            const count = await sessionManagementService.terminateAllExceptCurrent(userId, currentSessionId || 0);
            await logActivity(userId, 'sessions_terminated_all', `Terminated ${count} other sessions`, req.ip, req.get('user-agent'));

            res.json({ success: true, message: `${count} session(s) terminated` });
        } catch (error) {
            console.error('Error terminating sessions:', error);
            res.json({ success: false, message: 'Error terminating sessions' });
        }
    },

    // ==================== API KEY MANAGEMENT ====================

    // API Keys List
    apiKeysList: async (req, res) => {
        try {
            const userId = req.session.userId;
            const keys = await apiKeyService.getUserApiKeys(userId);

            res.render('client/api-keys/index', {
                pageTitle: 'API Keys',
                activePage: 'api-keys',
                keys,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('API Keys list error:', error);
            req.flash('error', 'Error loading API keys');
            res.redirect('/client/dashboard');
        }
    },

    // Create API Key Form
    apiKeyNew: async (req, res) => {
        try {
            const scopes = await apiKeyService.getAvailableScopes();

            res.render('client/api-keys/create', {
                pageTitle: 'Create API Key',
                activePage: 'api-keys',
                scopes,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('API Key create form error:', error);
            req.flash('error', 'Error loading form');
            res.redirect('/client/api-keys');
        }
    },

    // Create API Key POST
    apiKeyCreate: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { name, scopes, expires_in } = req.body;

            if (!name || name.trim().length === 0) {
                req.flash('error', 'Key name is required');
                return res.redirect('/client/api-keys/new');
            }

            // Calculate expiry
            let expiresAt = null;
            if (expires_in && expires_in !== 'never') {
                const days = parseInt(expires_in);
                if (!isNaN(days) && days > 0) {
                    expiresAt = new Date();
                    expiresAt.setDate(expiresAt.getDate() + days);
                }
            }

            // Parse scopes
            const selectedScopes = Array.isArray(scopes) ? scopes : (scopes ? [scopes] : []);

            const result = await apiKeyService.createApiKey(userId, name.trim(), selectedScopes, expiresAt);

            await logActivity(userId, 'api_key_created', `Created API key: ${name}`, req.ip, req.get('user-agent'));

            // Store the key temporarily in session to show once
            req.session.newApiKey = result.key;
            req.session.newApiKeyName = name;

            req.flash('success', 'API key created successfully. Copy it now - it won\'t be shown again!');
            res.redirect('/client/api-keys/created');
        } catch (error) {
            console.error('Create API key error:', error);
            req.flash('error', 'Error creating API key');
            res.redirect('/client/api-keys/new');
        }
    },

    // Show newly created key (one-time view)
    apiKeyCreated: async (req, res) => {
        const key = req.session.newApiKey;
        const keyName = req.session.newApiKeyName;

        // Clear from session immediately
        delete req.session.newApiKey;
        delete req.session.newApiKeyName;

        if (!key) {
            req.flash('error', 'No new API key to display');
            return res.redirect('/client/api-keys');
        }

        res.render('client/api-keys/created', {
            pageTitle: 'API Key Created',
            activePage: 'api-keys',
            apiKey: key,
            keyName: keyName
        });
    },

    // View API Key Details
    apiKeyView: async (req, res) => {
        try {
            const userId = req.session.userId;
            const keyId = req.params.id;

            const key = await apiKeyService.getApiKeyById(keyId, userId);
            if (!key) {
                req.flash('error', 'API key not found');
                return res.redirect('/client/api-keys');
            }

            const usageLogs = await apiKeyService.getKeyUsageLogs(keyId, userId, 50);

            res.render('client/api-keys/view', {
                pageTitle: 'API Key Details',
                activePage: 'api-keys',
                key,
                usageLogs,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('API Key view error:', error);
            req.flash('error', 'Error loading API key');
            res.redirect('/client/api-keys');
        }
    },

    // Revoke API Key
    apiKeyRevoke: async (req, res) => {
        try {
            const userId = req.session.userId;
            const keyId = req.params.id;

            const success = await apiKeyService.revokeApiKey(keyId, userId);

            if (success) {
                await logActivity(userId, 'api_key_revoked', `Revoked API key #${keyId}`, req.ip, req.get('user-agent'));
                req.flash('success', 'API key revoked successfully');
            } else {
                req.flash('error', 'Failed to revoke API key');
            }

            res.redirect('/client/api-keys');
        } catch (error) {
            console.error('Revoke API key error:', error);
            req.flash('error', 'Error revoking API key');
            res.redirect('/client/api-keys');
        }
    },

    // Delete API Key
    apiKeyDelete: async (req, res) => {
        try {
            const userId = req.session.userId;
            const keyId = req.params.id;

            const success = await apiKeyService.deleteApiKey(keyId, userId);

            if (success) {
                await logActivity(userId, 'api_key_deleted', `Deleted API key #${keyId}`, req.ip, req.get('user-agent'));
                req.flash('success', 'API key deleted successfully');
            } else {
                req.flash('error', 'Failed to delete API key');
            }

            res.redirect('/client/api-keys');
        } catch (error) {
            console.error('Delete API key error:', error);
            req.flash('error', 'Error deleting API key');
            res.redirect('/client/api-keys');
        }
    },

    // ==================== WEBHOOKS ====================

    // Webhooks List
    webhooksList: async (req, res) => {
        try {
            const userId = req.session.userId;
            const webhooks = await webhookService.getUserWebhooks(userId);

            res.render('client/webhooks/index', {
                pageTitle: 'Webhooks',
                activePage: 'webhooks',
                webhooks,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Webhooks list error:', error);
            req.flash('error', 'Error loading webhooks');
            res.redirect('/client/dashboard');
        }
    },

    // Create Webhook Form
    webhookNew: async (req, res) => {
        try {
            const eventTypes = await webhookService.getEventTypes();

            res.render('client/webhooks/create', {
                pageTitle: 'Create Webhook',
                activePage: 'webhooks',
                eventTypes,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Webhook create form error:', error);
            req.flash('error', 'Error loading form');
            res.redirect('/client/webhooks');
        }
    },

    // Create Webhook POST
    webhookCreate: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { name, url, events, retry_count, retry_delay, timeout_seconds } = req.body;

            if (!name || !url) {
                req.flash('error', 'Name and URL are required');
                return res.redirect('/client/webhooks/new');
            }

            const selectedEvents = Array.isArray(events) ? events : (events ? [events] : []);

            if (selectedEvents.length === 0) {
                req.flash('error', 'Please select at least one event');
                return res.redirect('/client/webhooks/new');
            }

            const result = await webhookService.createWebhook(userId, {
                name,
                url,
                events: selectedEvents,
                retryCount: parseInt(retry_count) || 3,
                retryDelay: parseInt(retry_delay) || 60,
                timeoutSeconds: parseInt(timeout_seconds) || 30
            });

            await logActivity(userId, 'webhook_created', `Created webhook: ${name}`, req.ip, req.get('user-agent'));

            // Store secret temporarily to show once
            req.session.newWebhookSecret = result.secret;
            req.session.newWebhookName = name;
            req.session.newWebhookId = result.id;

            req.flash('success', 'Webhook created successfully');
            res.redirect('/client/webhooks/created');
        } catch (error) {
            console.error('Create webhook error:', error);
            req.flash('error', error.message || 'Error creating webhook');
            res.redirect('/client/webhooks/new');
        }
    },

    // Show newly created webhook (one-time view for secret)
    webhookCreated: async (req, res) => {
        const secret = req.session.newWebhookSecret;
        const webhookName = req.session.newWebhookName;
        const webhookId = req.session.newWebhookId;

        // Clear from session immediately
        delete req.session.newWebhookSecret;
        delete req.session.newWebhookName;
        delete req.session.newWebhookId;

        if (!secret) {
            req.flash('error', 'No webhook to display');
            return res.redirect('/client/webhooks');
        }

        res.render('client/webhooks/created', {
            pageTitle: 'Webhook Created',
            activePage: 'webhooks',
            secret,
            webhookName,
            webhookId
        });
    },

    // View Webhook Details
    webhookView: async (req, res) => {
        try {
            const userId = req.session.userId;
            const webhookId = req.params.id;

            const webhook = await webhookService.getWebhook(webhookId, userId);
            if (!webhook) {
                req.flash('error', 'Webhook not found');
                return res.redirect('/client/webhooks');
            }

            const deliveries = await webhookService.getDeliveryLogs(webhookId, userId, 50);

            res.render('client/webhooks/view', {
                pageTitle: 'Webhook Details',
                activePage: 'webhooks',
                webhook,
                deliveries,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Webhook view error:', error);
            req.flash('error', 'Error loading webhook');
            res.redirect('/client/webhooks');
        }
    },

    // Edit Webhook Form
    webhookEdit: async (req, res) => {
        try {
            const userId = req.session.userId;
            const webhookId = req.params.id;

            const webhook = await webhookService.getWebhook(webhookId, userId);
            if (!webhook) {
                req.flash('error', 'Webhook not found');
                return res.redirect('/client/webhooks');
            }

            const eventTypes = await webhookService.getEventTypes();

            res.render('client/webhooks/edit', {
                pageTitle: 'Edit Webhook',
                activePage: 'webhooks',
                webhook,
                eventTypes,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Webhook edit form error:', error);
            req.flash('error', 'Error loading webhook');
            res.redirect('/client/webhooks');
        }
    },

    // Update Webhook POST
    webhookUpdate: async (req, res) => {
        try {
            const userId = req.session.userId;
            const webhookId = req.params.id;
            const { name, url, events, is_active, retry_count, retry_delay, timeout_seconds } = req.body;

            const selectedEvents = Array.isArray(events) ? events : (events ? [events] : []);

            const success = await webhookService.updateWebhook(webhookId, userId, {
                name,
                url,
                events: selectedEvents,
                isActive: is_active === 'on',
                retryCount: parseInt(retry_count) || 3,
                retryDelay: parseInt(retry_delay) || 60,
                timeoutSeconds: parseInt(timeout_seconds) || 30
            });

            if (success) {
                await logActivity(userId, 'webhook_updated', `Updated webhook: ${name}`, req.ip, req.get('user-agent'));
                req.flash('success', 'Webhook updated successfully');
            } else {
                req.flash('error', 'Failed to update webhook');
            }

            res.redirect(`/client/webhooks/${webhookId}`);
        } catch (error) {
            console.error('Update webhook error:', error);
            req.flash('error', error.message || 'Error updating webhook');
            res.redirect(`/client/webhooks/${req.params.id}/edit`);
        }
    },

    // Toggle Webhook Active Status
    webhookToggle: async (req, res) => {
        try {
            const userId = req.session.userId;
            const webhookId = req.params.id;
            const { active } = req.body;

            const success = await webhookService.toggleWebhook(webhookId, userId, active === 'true');

            res.json({ success });
        } catch (error) {
            console.error('Toggle webhook error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Regenerate Webhook Secret
    webhookRegenerateSecret: async (req, res) => {
        try {
            const userId = req.session.userId;
            const webhookId = req.params.id;

            const newSecret = await webhookService.regenerateSecret(webhookId, userId);

            if (newSecret) {
                await logActivity(userId, 'webhook_secret_regenerated', `Regenerated secret for webhook #${webhookId}`, req.ip, req.get('user-agent'));
                res.json({ success: true, secret: newSecret });
            } else {
                res.json({ success: false, message: 'Webhook not found' });
            }
        } catch (error) {
            console.error('Regenerate secret error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Retry Failed Delivery
    webhookRetryDelivery: async (req, res) => {
        try {
            const userId = req.session.userId;
            const deliveryId = req.params.deliveryId;

            await webhookService.retryDelivery(deliveryId, userId);

            res.json({ success: true, message: 'Retry initiated' });
        } catch (error) {
            console.error('Retry delivery error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Test Webhook
    webhookTest: async (req, res) => {
        try {
            const userId = req.session.userId;
            const webhookId = req.params.id;

            // Get webhook and verify ownership
            const webhook = await webhookService.getWebhookById(webhookId, userId);
            if (!webhook) {
                return res.json({ success: false, error: 'Webhook not found' });
            }

            // Trigger a test event
            const testPayload = {
                test: true,
                message: 'This is a test webhook payload from Code0.space',
                timestamp: new Date().toISOString(),
                webhook_id: webhookId,
                webhook_name: webhook.name
            };

            await webhookService.triggerEvent('test.ping', testPayload, userId);

            res.json({ success: true, message: 'Test payload sent' });
        } catch (error) {
            console.error('Test webhook error:', error);
            res.json({ success: false, error: error.message });
        }
    },

    // Delete Webhook
    webhookDelete: async (req, res) => {
        try {
            const userId = req.session.userId;
            const webhookId = req.params.id;

            const success = await webhookService.deleteWebhook(webhookId, userId);

            if (success) {
                await logActivity(userId, 'webhook_deleted', `Deleted webhook #${webhookId}`, req.ip, req.get('user-agent'));
                req.flash('success', 'Webhook deleted successfully');
            } else {
                req.flash('error', 'Failed to delete webhook');
            }

            res.redirect('/client/webhooks');
        } catch (error) {
            console.error('Delete webhook error:', error);
            req.flash('error', 'Error deleting webhook');
            res.redirect('/client/webhooks');
        }
    },

    // Recent Deliveries (AJAX)
    webhookDeliveries: async (req, res) => {
        try {
            const userId = req.session.userId;
            const deliveries = await webhookService.getUserRecentDeliveries(userId, 50);

            res.json({ success: true, deliveries });
        } catch (error) {
            console.error('Webhook deliveries error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // =====================
    // Backup Management (Client)
    // =====================

    // Backup Dashboard
    backupDashboard: async (req, res) => {
        try {
            const userId = req.session.userId;
            const stats = await backupService.getBackupStats(userId);
            const recentBackups = await backupService.getBackups(userId, { limit: 5 });
            const schedules = await backupService.getSchedules(userId, { limit: 5 });

            res.render('client/backups/index', {
                pageTitle: 'Backups',
                stats,
                recentBackups,
                schedules,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Backup dashboard error:', error);
            req.flash('error', 'Error loading backup dashboard');
            res.redirect('/client/dashboard');
        }
    },

    // Backups List
    backupsList: async (req, res) => {
        try {
            const userId = req.session.userId;
            const backups = await backupService.getBackups(userId);

            res.render('client/backups/list', {
                pageTitle: 'My Backups',
                backups,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Backups list error:', error);
            req.flash('error', 'Error loading backups');
            res.redirect('/client/backups');
        }
    },

    // Backup Detail
    backupView: async (req, res) => {
        try {
            const userId = req.session.userId;
            const backup = await backupService.getBackupById(req.params.id, userId);

            if (!backup) {
                req.flash('error', 'Backup not found');
                return res.redirect('/client/backups');
            }

            const logs = await backupService.getBackupLogs({ backup_id: backup.id, limit: 20 });

            res.render('client/backups/view', {
                pageTitle: 'Backup Details',
                backup,
                logs,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Backup view error:', error);
            req.flash('error', 'Error loading backup');
            res.redirect('/client/backups');
        }
    },

    // New Manual Backup Form
    backupNew: async (req, res) => {
        try {
            const userId = req.session.userId;

            // Get user's servers for backup sources
            const [servers] = await db.query(
                'SELECT id, name, ip_address FROM servers WHERE user_id = ?',
                [userId]
            );

            const storageProviders = await backupService.getStorageProviders(userId);

            res.render('client/backups/create', {
                pageTitle: 'Create Backup',
                servers,
                storageProviders,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Backup new error:', error);
            req.flash('error', 'Error loading backup form');
            res.redirect('/client/backups');
        }
    },

    // Create Manual Backup
    backupCreate: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { backup_name, source_type, source_id, storage_provider, compression_type } = req.body;

            // Get source name
            let source_name = 'Unknown';
            if (source_type === 'server') {
                const [server] = await db.query('SELECT name FROM servers WHERE id = ? AND user_id = ?', [source_id, userId]);
                if (server.length > 0) source_name = server[0].name;
            }

            // Calculate expiration (30 days for manual backups)
            const expires_at = new Date();
            expires_at.setDate(expires_at.getDate() + 30);

            const backupId = await backupService.createBackup(userId, {
                backup_name,
                backup_type: 'manual',
                source_type,
                source_id,
                source_name,
                storage_provider: storage_provider || 'local',
                compression_type: compression_type || 'gzip',
                expires_at
            });

            await logActivity(userId, 'backup_created', `Created manual backup: ${backup_name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Backup job created. It will start processing shortly.');
            res.redirect(`/client/backups/${backupId}`);
        } catch (error) {
            console.error('Backup create error:', error);
            req.flash('error', 'Error creating backup: ' + error.message);
            res.redirect('/client/backups/new');
        }
    },

    // Delete Backup
    backupDelete: async (req, res) => {
        try {
            const userId = req.session.userId;
            await backupService.deleteBackup(req.params.id, userId);

            await logActivity(userId, 'backup_deleted', `Deleted backup #${req.params.id}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Backup deleted successfully');
            res.redirect('/client/backups');
        } catch (error) {
            console.error('Backup delete error:', error);
            req.flash('error', 'Error deleting backup: ' + error.message);
            res.redirect('/client/backups');
        }
    },

    // Schedules List
    schedulesList: async (req, res) => {
        try {
            const userId = req.session.userId;
            const schedules = await backupService.getSchedules(userId);

            res.render('client/backups/schedules', {
                pageTitle: 'Backup Schedules',
                schedules,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Schedules list error:', error);
            req.flash('error', 'Error loading schedules');
            res.redirect('/client/backups');
        }
    },

    // New Schedule Form
    scheduleNew: async (req, res) => {
        try {
            const userId = req.session.userId;

            const [servers] = await db.query(
                'SELECT id, name, ip_address FROM servers WHERE user_id = ?',
                [userId]
            );

            const storageProviders = await backupService.getStorageProviders(userId);

            res.render('client/backups/schedule-form', {
                pageTitle: 'Create Backup Schedule',
                schedule: null,
                servers,
                storageProviders,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Schedule new error:', error);
            req.flash('error', 'Error loading schedule form');
            res.redirect('/client/backups/schedules');
        }
    },

    // Create Schedule
    scheduleCreate: async (req, res) => {
        try {
            const userId = req.session.userId;
            const {
                name, description, schedule_type, retention_days, max_backups,
                source_type, source_id, storage_provider,
                include_databases, include_files, compression_type
            } = req.body;

            const scheduleId = await backupService.createSchedule(userId, {
                name,
                description,
                schedule_type,
                retention_days: parseInt(retention_days) || 30,
                max_backups: parseInt(max_backups) || 10,
                source_type,
                source_id,
                storage_provider: storage_provider || 'local',
                include_databases: include_databases === 'on',
                include_files: include_files === 'on',
                compression_type: compression_type || 'gzip'
            });

            await logActivity(userId, 'schedule_created', `Created backup schedule: ${name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Backup schedule created successfully');
            res.redirect(`/client/backups/schedules/${scheduleId}`);
        } catch (error) {
            console.error('Schedule create error:', error);
            req.flash('error', 'Error creating schedule: ' + error.message);
            res.redirect('/client/backups/schedules/new');
        }
    },

    // Schedule Detail
    scheduleView: async (req, res) => {
        try {
            const userId = req.session.userId;
            const schedule = await backupService.getScheduleById(req.params.id, userId);

            if (!schedule) {
                req.flash('error', 'Schedule not found');
                return res.redirect('/client/backups/schedules');
            }

            const backups = await backupService.getBackups(userId, { schedule_id: schedule.id, limit: 10 });

            res.render('client/backups/schedule-view', {
                pageTitle: 'Schedule Details',
                schedule,
                backups,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Schedule view error:', error);
            req.flash('error', 'Error loading schedule');
            res.redirect('/client/backups/schedules');
        }
    },

    // Edit Schedule Form
    scheduleEdit: async (req, res) => {
        try {
            const userId = req.session.userId;
            const schedule = await backupService.getScheduleById(req.params.id, userId);

            if (!schedule) {
                req.flash('error', 'Schedule not found');
                return res.redirect('/client/backups/schedules');
            }

            const [servers] = await db.query(
                'SELECT id, name, ip_address FROM servers WHERE user_id = ?',
                [userId]
            );

            const storageProviders = await backupService.getStorageProviders(userId);

            res.render('client/backups/schedule-form', {
                pageTitle: 'Edit Backup Schedule',
                schedule,
                servers,
                storageProviders,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Schedule edit error:', error);
            req.flash('error', 'Error loading schedule');
            res.redirect('/client/backups/schedules');
        }
    },

    // Update Schedule
    scheduleUpdate: async (req, res) => {
        try {
            const userId = req.session.userId;
            const scheduleId = req.params.id;
            const {
                name, description, schedule_type, retention_days, max_backups,
                storage_provider, include_databases, include_files, compression_type, is_active
            } = req.body;

            await backupService.updateSchedule(scheduleId, userId, {
                name,
                description,
                schedule_type,
                retention_days: parseInt(retention_days) || 30,
                max_backups: parseInt(max_backups) || 10,
                storage_provider,
                include_databases: include_databases === 'on',
                include_files: include_files === 'on',
                compression_type,
                is_active: is_active === 'on'
            });

            await logActivity(userId, 'schedule_updated', `Updated backup schedule #${scheduleId}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Schedule updated successfully');
            res.redirect(`/client/backups/schedules/${scheduleId}`);
        } catch (error) {
            console.error('Schedule update error:', error);
            req.flash('error', 'Error updating schedule: ' + error.message);
            res.redirect(`/client/backups/schedules/${req.params.id}/edit`);
        }
    },

    // Toggle Schedule
    scheduleToggle: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { active } = req.body;

            await backupService.toggleSchedule(req.params.id, userId, active === 'true');

            res.json({ success: true });
        } catch (error) {
            console.error('Schedule toggle error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Delete Schedule
    scheduleDelete: async (req, res) => {
        try {
            const userId = req.session.userId;
            await backupService.deleteSchedule(req.params.id, userId);

            await logActivity(userId, 'schedule_deleted', `Deleted backup schedule #${req.params.id}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Schedule deleted successfully');
            res.redirect('/client/backups/schedules');
        } catch (error) {
            console.error('Schedule delete error:', error);
            req.flash('error', 'Error deleting schedule: ' + error.message);
            res.redirect('/client/backups/schedules');
        }
    },

    // Storage Providers List
    storageProvidersList: async (req, res) => {
        try {
            const userId = req.session.userId;
            const providers = await backupService.getStorageProviders(userId);

            res.render('client/backups/storage-providers', {
                pageTitle: 'Storage Providers',
                providers,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Storage providers error:', error);
            req.flash('error', 'Error loading storage providers');
            res.redirect('/client/backups');
        }
    },

    // New Storage Provider Form
    storageProviderNew: async (req, res) => {
        try {
            res.render('client/backups/storage-provider-form', {
                pageTitle: 'Add Storage Provider',
                provider: null,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Storage provider new error:', error);
            req.flash('error', 'Error loading form');
            res.redirect('/client/backups/storage');
        }
    },

    // Create Storage Provider
    storageProviderCreate: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { name, provider_type, endpoint, bucket, region, path_prefix, access_key, secret_key, local_path } = req.body;

            let config = {};
            if (provider_type === 's3') {
                config = { access_key, secret_key };
            } else if (provider_type === 'local') {
                config = { path: local_path || '/var/backups' };
            }

            await backupService.createStorageProvider(userId, {
                name,
                provider_type,
                config,
                endpoint,
                bucket,
                region,
                path_prefix
            });

            await logActivity(userId, 'storage_provider_created', `Created storage provider: ${name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Storage provider added successfully');
            res.redirect('/client/backups/storage');
        } catch (error) {
            console.error('Storage provider create error:', error);
            req.flash('error', 'Error creating storage provider: ' + error.message);
            res.redirect('/client/backups/storage/new');
        }
    },

    // Test Storage Provider
    storageProviderTest: async (req, res) => {
        try {
            const userId = req.session.userId;
            const result = await backupService.testStorageProvider(req.params.id, userId);
            res.json(result);
        } catch (error) {
            console.error('Storage provider test error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Delete Storage Provider
    storageProviderDelete: async (req, res) => {
        try {
            const userId = req.session.userId;
            await backupService.deleteStorageProvider(req.params.id, userId);

            await logActivity(userId, 'storage_provider_deleted', `Deleted storage provider #${req.params.id}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Storage provider deleted successfully');
            res.redirect('/client/backups/storage');
        } catch (error) {
            console.error('Storage provider delete error:', error);
            req.flash('error', 'Error deleting storage provider: ' + error.message);
            res.redirect('/client/backups/storage');
        }
    },

    // Restore Form
    restoreNew: async (req, res) => {
        try {
            const userId = req.session.userId;
            const backup = await backupService.getBackupById(req.params.backupId, userId);

            if (!backup) {
                req.flash('error', 'Backup not found');
                return res.redirect('/client/backups');
            }

            res.render('client/backups/restore', {
                pageTitle: 'Restore Backup',
                backup,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Restore form error:', error);
            req.flash('error', 'Error loading restore form');
            res.redirect('/client/backups');
        }
    },

    // Create Restore
    restoreCreate: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { backup_id, target_type, restore_databases, restore_files, overwrite_existing } = req.body;

            const restoreId = await backupService.createRestore(userId, {
                backup_id,
                target_type: target_type || 'original',
                restore_databases: restore_databases === 'on',
                restore_files: restore_files === 'on',
                overwrite_existing: overwrite_existing === 'on'
            });

            await logActivity(userId, 'restore_created', `Started restore from backup #${backup_id}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Restore job started. You can monitor progress below.');
            res.redirect(`/client/backups/restores/${restoreId}`);
        } catch (error) {
            console.error('Restore create error:', error);
            req.flash('error', 'Error starting restore: ' + error.message);
            res.redirect(`/client/backups/${req.body.backup_id}`);
        }
    },

    // Restore List
    restoresList: async (req, res) => {
        try {
            const userId = req.session.userId;
            const restores = await backupService.getRestores(userId);

            res.render('client/backups/restores', {
                pageTitle: 'Restore History',
                restores,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Restores list error:', error);
            req.flash('error', 'Error loading restore history');
            res.redirect('/client/backups');
        }
    },

    // Restore Detail
    restoreView: async (req, res) => {
        try {
            const userId = req.session.userId;
            const restore = await backupService.getRestoreById(req.params.id, userId);

            if (!restore) {
                req.flash('error', 'Restore not found');
                return res.redirect('/client/backups/restores');
            }

            const logs = await backupService.getBackupLogs({ restore_id: restore.id, limit: 20 });

            res.render('client/backups/restore-view', {
                pageTitle: 'Restore Details',
                restore,
                logs,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Restore view error:', error);
            req.flash('error', 'Error loading restore details');
            res.redirect('/client/backups/restores');
        }
    }
};

module.exports = clientController;

