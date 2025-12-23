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

            res.render('client/invoice-detail', {
                pageTitle: 'Invoice Details',
                invoice: invoices[0]
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading invoice');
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

    // Tickets
    tickets: async (req, res) => {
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
    },

    // New ticket
    ticketNew: async (req, res) => {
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
    },

    // Create ticket
    ticketCreate: async (req, res) => {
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

            await logActivity(userId, 'ticket_create', `Support ticket ${ticketNumber} created`, req.ip, req.get('user-agent'));

            req.flash('success', 'Support ticket created successfully');
            res.redirect('/client/tickets');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error creating ticket');
            res.redirect('/client/tickets/new');
        }
    },

    // Ticket detail
    ticketDetail: async (req, res) => {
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
    },

    // Ticket reply
    ticketReply: async (req, res) => {
        try {
            const userId = req.session.userId;
            const ticketId = req.params.id;
            const { message } = req.body;

            // Verify ticket ownership
            const [tickets] = await db.query(
                'SELECT * FROM support_tickets WHERE id = ? AND user_id = ?',
                [ticketId, userId]
            );

            if (tickets.length === 0) {
                req.flash('error', 'Ticket not found');
                return res.redirect('/client/tickets');
            }

            // Add reply
            await db.query(
                'INSERT INTO ticket_replies (ticket_id, user_id, message) VALUES (?, ?, ?)',
                [ticketId, userId, message]
            );

            // Update ticket status to open if it was closed
            await db.query(
                'UPDATE support_tickets SET status = ? WHERE id = ?',
                ['open', ticketId]
            );

            await logActivity(userId, 'ticket_reply', `Replied to ticket #${tickets[0].ticket_number}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Reply added successfully');
            res.redirect('/client/tickets/' + ticketId);
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error adding reply');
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

            // Calculate total
            let total = 0;
            cart.forEach(item => {
                total += parseFloat(item.price) * item.quantity;
            });

            // Generate order number
            const orderNumber = 'ORD-' + Date.now();

            // Create order
            const [orderResult] = await db.query(
                `INSERT INTO orders (user_id, order_number, total, status, notes, created_at)
                 VALUES (?, ?, ?, 'pending', ?, NOW())`,
                [userId, orderNumber, total, notes || null]
            );

            const orderId = orderResult.insertId;

            // Create order items
            for (const item of cart) {
                await db.query(
                    `INSERT INTO order_items (order_id, product_id, product_name, quantity, price, total)
                     VALUES (?, ?, ?, ?, ?, ?)`,
                    [orderId, item.product_id, item.name, item.quantity, item.price, parseFloat(item.price) * item.quantity]
                );
            }

            // Generate invoice number
            const invoiceNumber = 'INV-' + Date.now();

            // Create invoice
            const [invoiceResult] = await db.query(
                `INSERT INTO invoices (user_id, invoice_number, amount, status, due_date, created_at)
                 VALUES (?, ?, ?, 'unpaid', DATE_ADD(NOW(), INTERVAL 7 DAY), NOW())`,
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
    }
};

module.exports = clientController;

