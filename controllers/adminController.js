const db = require('../config/database');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { logActivity } = require('../services/activityLogService');
const upload = require('../config/upload');
const rateLimitService = require('../services/rateLimitService');
const twoFactorService = require('../services/twoFactorService');
const auditExportService = require('../services/auditExportService');
const scheduledTaskService = require('../services/scheduledTaskService');
const sessionManagementService = require('../services/sessionManagementService');
const domainService = require('../services/domainService');
const k8sNatService = require('../services/k8sNatService');
const sslCertificateService = require('../services/sslCertificateService');
const apiKeyService = require('../services/apiKeyService');
const webhookService = require('../services/webhookService');
const backupService = require('../services/backupService');

// Encryption helper for SSH credentials
const encryptCredential = (text) => {
    if (!text) return null;
    try {
        const cipher = crypto.createCipheriv('aes-256-cbc',
            crypto.scryptSync(process.env.SESSION_SECRET || 'default-secret-key', 'salt', 32),
            Buffer.alloc(16, 0));
        let encrypted = cipher.update(text, 'utf8', 'hex');
        encrypted += cipher.final('hex');
        return encrypted;
    } catch (e) {
        console.error('Encryption error:', e);
        return null;
    }
};

// Admin Controller - All methods extracted from server.js
// Complete implementation of all admin panel functionality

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

            // Check if 2FA is enabled
            if (user.two_factor_enabled) {
                // Set pending 2FA session
                req.session.pending2FA = true;
                req.session.pendingUserId = user.id;
                req.session.pendingUserEmail = user.email;
                req.session.pendingUserName = user.full_name;
                req.session.pendingUserRole = user.role;
                req.session.pendingUserDepartment = user.department || user.role;
                return res.redirect('/admin/verify-2fa');
            }

            // Set session
            req.session.userId = user.id;
            req.session.userEmail = user.email;
            req.session.userName = user.full_name;
            req.session.role = user.role;
            req.session.department = user.department || user.role;

            // Create session record for tracking
            try {
                const sessionData = await sessionManagementService.createSession(user.id, req);
                req.session.sessionToken = sessionData.sessionToken;
            } catch (sessionError) {
                console.error('Session tracking error:', sessionError);
            }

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
                openTickets: openTickets[0].count
            });
        } catch (error) {
            console.error('Error loading admin profile:', error);
            req.flash('error', 'Error loading profile');
            res.redirect('/admin/dashboard');
        }
    },

    // Update profile
    updateProfile: async (req, res) => {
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
            req.session.userName = full_name;

            await logActivity(adminId, 'profile_update', 'Admin profile updated', req.ip, req.get('user-agent'));

            req.flash('success', 'Profile updated successfully');
            res.redirect('/admin/profile');
        } catch (error) {
            console.error('Error updating admin profile:', error);
            req.flash('error', 'Error updating profile');
            res.redirect('/admin/profile');
        }
    },

    // Change password
    changePassword: async (req, res) => {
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

            await logActivity(adminId, 'password_change', 'Admin changed password', req.ip, req.get('user-agent'));

            req.flash('success', 'Password changed successfully');
            res.redirect('/admin/profile');
        } catch (error) {
            console.error('Error changing password:', error);
            req.flash('error', 'Error changing password');
            res.redirect('/admin/profile');
        }
    },

    // Clients list
    clients: async (req, res) => {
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

            const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

            res.render('admin/clients/index', {
                pageTitle: 'Clients Management',
                activePage: 'clients',
                clients,
                openTickets: openTickets[0].count
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading clients');
            res.redirect('/admin/dashboard');
        }
    },

    // Client new
    clientNew: async (req, res) => {
        const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");
        res.render('admin/clients/new', {
            pageTitle: 'Add New Client',
            activePage: 'clients',
            openTickets: openTickets[0].count
        });
    },

    // Client create
    clientCreate: async (req, res) => {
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

            await logActivity(req.session.userId, 'client_create', `Client ${email} created`, req.ip, req.get('user-agent'));

            req.flash('success', 'Client created successfully');
            res.redirect('/admin/clients');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error creating client');
            res.redirect('/admin/clients/new');
        }
    },

    // Client view
    clientView: async (req, res) => {
        try {
            const clientId = req.params.id;

            const [clients] = await db.query(`
                SELECT id, email, full_name, company_name, phone, address, city, country, status, role,
                       created_at, updated_at, last_login, tax_id, website, industry, state, postal_code,
                       timezone, admin_notes, login_count, email_verified
                FROM users WHERE id = ? AND role = ?
            `, [clientId, 'client']);

            if (clients.length === 0) {
                req.flash('error', 'Client not found');
                return res.redirect('/admin/clients');
            }

            // Convert to plain object to avoid any prototype pollution
            const client = { ...clients[0] };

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

            const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

            res.render('admin/clients/view', {
                pageTitle: 'Client Details',
                activePage: 'clients',
                client,
                projects: projects.map(p => ({ ...p })),
                invoices: invoices.map(i => ({ ...i })),
                tickets: tickets.map(t => ({ ...t })),
                services: services.map(s => ({ ...s })),
                openTickets: openTickets[0].count
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading client details');
            res.redirect('/admin/clients');
        }
    },

    // Client edit
    clientEdit: async (req, res) => {
        try {
            const clientId = req.params.id;
            const [clients] = await db.query(`
                SELECT id, email, full_name, company_name, phone, address, city, country, status, role,
                       created_at, updated_at, last_login, tax_id, website, industry, state, postal_code,
                       timezone, admin_notes, login_count, email_verified
                FROM users WHERE id = ? AND role = ?
            `, [clientId, 'client']);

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

            const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

            res.render('admin/clients/edit', {
                pageTitle: 'Edit Client',
                activePage: 'clients',
                client: { ...clients[0] },
                stats: {
                    projects: projectCount[0].count,
                    invoices: invoiceCount[0].count,
                    tickets: ticketCount[0].count,
                    servers: serverCount[0].count
                },
                activities: activities.map(a => ({ ...a })),
                openTickets: openTickets[0].count
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading client');
            res.redirect('/admin/clients');
        }
    },

    // Client update
    clientUpdate: async (req, res) => {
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

            await logActivity(req.session.userId, 'client_update', `Client ${email} updated`, req.ip, req.get('user-agent'));

            req.flash('success', 'Client updated successfully');
            res.redirect('/admin/clients/' + clientId);
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error updating client');
            res.redirect('/admin/clients/' + clientId + '/edit');
        }
    },

    // Client status update (suspend/activate)
    clientStatus: async (req, res) => {
        const clientId = req.params.id;
        const { status } = req.body;

        try {
            if (!['active', 'suspended', 'pending'].includes(status)) {
                req.flash('error', 'Invalid status');
                return res.redirect('/admin/clients/' + clientId + '/edit');
            }

            await db.query('UPDATE users SET status = ?, updated_at = NOW() WHERE id = ? AND role = ?', [status, clientId, 'client']);

            await logActivity(req.session.userId, 'client_status', `Client status changed to ${status}`, req.ip, req.get('user-agent'));

            req.flash('success', `Client ${status === 'active' ? 'activated' : status === 'suspended' ? 'suspended' : 'set to pending'} successfully`);
            res.redirect('/admin/clients/' + clientId + '/edit');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error updating client status');
            res.redirect('/admin/clients/' + clientId + '/edit');
        }
    },

    // Client delete
    clientDelete: async (req, res) => {
        try {
            const clientId = req.params.id;
            await db.query('DELETE FROM users WHERE id = ? AND role = ?', [clientId, 'client']);

            await logActivity(req.session.userId, 'client_delete', `Client deleted`, req.ip, req.get('user-agent'));

            req.flash('success', 'Client deleted successfully');
            res.redirect('/admin/clients');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error deleting client');
            res.redirect('/admin/clients');
        }
    },

    // Client reset password
    clientResetPassword: async (req, res) => {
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

            await logActivity(req.session.userId, 'client_password_reset', `Password reset for client`, req.ip, req.get('user-agent'));

            req.flash('success', 'Password reset successfully');
            res.redirect('/admin/clients/' + clientId);
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error resetting password');
            res.redirect('/admin/clients/' + clientId + '/edit');
        }
    },

    // Client login as
    clientLoginAs: async (req, res) => {
        try {
            const clientId = req.params.id;
            const [clients] = await db.query('SELECT * FROM users WHERE id = ? AND role = ?', [clientId, 'client']);

            if (clients.length === 0) {
                req.flash('error', 'Client not found');
                return res.redirect('/admin/clients');
            }

            // Store admin session
            req.session.impersonatedBy = {
                adminId: req.session.userId,
                adminEmail: req.session.userEmail,
                adminFullName: req.session.userName,
                adminRole: req.session.role
            };

            // Set client session
            req.session.userId = clients[0].id;
            req.session.userEmail = clients[0].email;
            req.session.userName = clients[0].full_name;
            req.session.role = clients[0].role;

            await logActivity(req.session.userId, 'admin_impersonate', `Admin logged in as client ${clients[0].email}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Logged in as client');
            res.redirect('/client/dashboard');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error logging in as client');
            res.redirect('/admin/clients');
        }
    },

    // Projects
    projects: async (req, res) => {
        try {
            const [projects] = await db.query(`
                SELECT p.*, u.full_name as client_name, u.email as client_email
                FROM projects p
                LEFT JOIN users u ON p.user_id = u.id
                ORDER BY p.created_at DESC
            `);

            res.render('admin/projects/index', {
                pageTitle: 'Projects Management',
                activePage: 'projects',
                projects
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading projects');
            res.redirect('/admin/dashboard');
        }
    },

    projectNew: async (req, res) => {
        try {
            const [clients] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");

            res.render('admin/projects/new', {
                pageTitle: 'New Project',
                activePage: 'projects',
                clients
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading form');
            res.redirect('/admin/projects');
        }
    },

    projectCreate: async (req, res) => {
        const { user_id, project_name, project_type, description, status, budget, deadline } = req.body;

        try {
            await db.query(`
                INSERT INTO projects (user_id, project_name, project_type, description, status, budget, deadline)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, [user_id, project_name, project_type || null, description || null, status || 'pending', budget || null, deadline || null]);

            await logActivity(req.session.userId, 'project_create', `Project ${project_name} created`, req.ip, req.get('user-agent'));

            req.flash('success', 'Project created successfully');
            res.redirect('/admin/projects');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error creating project');
            res.redirect('/admin/projects/new');
        }
    },

    projectView: async (req, res) => {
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
                project: projects[0]
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading project');
            res.redirect('/admin/projects');
        }
    },

    projectEdit: async (req, res) => {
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
                clients
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading project');
            res.redirect('/admin/projects');
        }
    },

    projectUpdate: async (req, res) => {
        const projectId = req.params.id;
        const { user_id, project_name, project_type, description, status, budget, deadline } = req.body;

        try {
            await db.query(`
                UPDATE projects SET
                    user_id = ?, project_name = ?, project_type = ?, description = ?,
                    status = ?, budget = ?, deadline = ?, updated_at = NOW()
                WHERE id = ?
            `, [user_id, project_name, project_type || null, description || null, status, budget || null, deadline || null, projectId]);

            await logActivity(req.session.userId, 'project_update', `Project ${project_name} updated`, req.ip, req.get('user-agent'));

            req.flash('success', 'Project updated successfully');
            res.redirect('/admin/projects/' + projectId);
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error updating project');
            res.redirect('/admin/projects/' + projectId + '/edit');
        }
    },

    projectDelete: async (req, res) => {
        try {
            const projectId = req.params.id;
            await db.query('DELETE FROM projects WHERE id = ?', [projectId]);

            await logActivity(req.session.userId, 'project_delete', `Project deleted`, req.ip, req.get('user-agent'));

            req.flash('success', 'Project deleted successfully');
            res.redirect('/admin/projects');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error deleting project');
            res.redirect('/admin/projects');
        }
    },

    // Invoices
    invoices: async (req, res) => {
        try {
            const [invoices] = await db.query(`
                SELECT i.*, u.full_name as client_name, u.email as client_email
                FROM invoices i
                LEFT JOIN users u ON i.user_id = u.id
                ORDER BY i.created_at DESC
            `);

            // Calculate totals
            const totalPaid = invoices.filter(i => i.status === 'paid').reduce((sum, i) => sum + parseFloat(i.amount || i.total || 0), 0);
            const totalUnpaid = invoices.filter(i => i.status === 'unpaid').reduce((sum, i) => sum + parseFloat(i.amount || i.total || 0), 0);
            const totalOverdue = invoices.filter(i => i.status === 'overdue').reduce((sum, i) => sum + parseFloat(i.amount || i.total || 0), 0);

            res.render('admin/invoices/index', {
                pageTitle: 'Invoices Management',
                activePage: 'invoices',
                invoices,
                totals: { paid: totalPaid, unpaid: totalUnpaid, overdue: totalOverdue }
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading invoices');
            res.redirect('/admin/dashboard');
        }
    },

    invoiceNew: async (req, res) => {
        try {
            const [clients] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");
            const [projects] = await db.query("SELECT id, project_name, user_id FROM projects ORDER BY project_name");

            res.render('admin/invoices/new', {
                pageTitle: 'New Invoice',
                activePage: 'invoices',
                clients,
                projects
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading form');
            res.redirect('/admin/invoices');
        }
    },

    invoiceCreate: async (req, res) => {
        const { user_id, project_id, amount, due_date, status, notes } = req.body;

        try {
            // Generate invoice number
            const invoiceNumber = 'INV-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2, 6).toUpperCase();

            await db.query(`
                INSERT INTO invoices (user_id, project_id, invoice_number, amount, due_date, status, notes)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, [user_id, project_id || null, invoiceNumber, amount, due_date || null, status || 'unpaid', notes || null]);

            await logActivity(req.session.userId, 'invoice_create', `Invoice ${invoiceNumber} created`, req.ip, req.get('user-agent'));

            req.flash('success', 'Invoice created successfully');
            res.redirect('/admin/invoices');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error creating invoice');
            res.redirect('/admin/invoices/new');
        }
    },

    invoiceView: async (req, res) => {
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
                invoice: invoices[0]
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading invoice');
            res.redirect('/admin/invoices');
        }
    },

    invoiceUpdate: async (req, res) => {
        const invoiceId = req.params.id;
        const { amount, due_date, status, notes } = req.body;

        try {
            await db.query(`
                UPDATE invoices SET
                    amount = ?, due_date = ?, status = ?, notes = ?, updated_at = NOW()
                WHERE id = ?
            `, [amount, due_date || null, status, notes || null, invoiceId]);

            await logActivity(req.session.userId, 'invoice_update', `Invoice #${invoiceId} updated`, req.ip, req.get('user-agent'));

            req.flash('success', 'Invoice updated successfully');
            res.redirect('/admin/invoices/' + invoiceId);
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error updating invoice');
            res.redirect('/admin/invoices/' + invoiceId);
        }
    },

    invoiceMarkPaid: async (req, res) => {
        const invoiceId = req.params.id;

        try {
            await db.query('UPDATE invoices SET status = ?, paid_at = NOW(), updated_at = NOW() WHERE id = ?', ['paid', invoiceId]);

            await logActivity(req.session.userId, 'invoice_mark_paid', `Invoice #${invoiceId} marked as paid`, req.ip, req.get('user-agent'));

            req.flash('success', 'Invoice marked as paid');
            res.redirect('/admin/invoices/' + invoiceId);
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error updating invoice');
            res.redirect('/admin/invoices/' + invoiceId);
        }
    },

    invoiceSend: async (req, res) => {
        const invoiceId = req.params.id;
        const transporter = require('../services/emailService');

        try {
            const [invoices] = await db.query(`
                SELECT i.*, u.email as client_email, u.full_name as client_name
                FROM invoices i
                LEFT JOIN users u ON i.user_id = u.id
                WHERE i.id = ?
            `, [invoiceId]);

            if (invoices.length === 0) {
                req.flash('error', 'Invoice not found');
                return res.redirect('/admin/invoices');
            }

            const invoice = invoices[0];

            // Send email (simplified - you may want to use email templates)
            const mailOptions = {
                from: process.env.SMTP_USER || 'noreply@code0.space',
                to: invoice.client_email,
                subject: `Invoice ${invoice.invoice_number} from Code0.space`,
                html: `
                    <h2>Invoice ${invoice.invoice_number}</h2>
                    <p>Dear ${invoice.client_name},</p>
                    <p>Please find your invoice attached.</p>
                    <p>Amount: $${invoice.amount}</p>
                    <p>Due Date: ${invoice.due_date}</p>
                    <p>Thank you for your business!</p>
                `
            };

            try {
                await transporter.sendMail(mailOptions);
                await logActivity(req.session.userId, 'invoice_send', `Invoice ${invoice.invoice_number} sent to client`, req.ip, req.get('user-agent'));
                req.flash('success', 'Invoice sent successfully');
            } catch (emailError) {
                console.error('Email error:', emailError);
                req.flash('error', 'Invoice saved but email failed to send');
            }

            res.redirect('/admin/invoices/' + invoiceId);
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error sending invoice');
            res.redirect('/admin/invoices/' + invoiceId);
        }
    },

    invoiceDelete: async (req, res) => {
        try {
            const invoiceId = req.params.id;
            await db.query('DELETE FROM invoices WHERE id = ?', [invoiceId]);

            await logActivity(req.session.userId, 'invoice_delete', `Invoice deleted`, req.ip, req.get('user-agent'));

            req.flash('success', 'Invoice deleted successfully');
            res.redirect('/admin/invoices');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error deleting invoice');
            res.redirect('/admin/invoices');
        }
    },

    // Tickets
    tickets: async (req, res) => {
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
    },

    ticketView: async (req, res) => {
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
                replies
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading ticket');
            res.redirect('/admin/tickets');
        }
    },

    ticketReply: async (req, res) => {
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

            await logActivity(adminId, 'ticket_reply', `Replied to ticket #${ticketId}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Reply sent successfully');
            res.redirect('/admin/tickets/' + ticketId);
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error sending reply');
            res.redirect('/admin/tickets/' + ticketId);
        }
    },

    ticketStatus: async (req, res) => {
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

            await logActivity(req.session.userId, 'ticket_status_update', `Ticket #${ticketId} status updated`, req.ip, req.get('user-agent'));

            req.flash('success', 'Ticket updated successfully');
            res.redirect('/admin/tickets/' + ticketId);
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error updating ticket');
            res.redirect('/admin/tickets/' + ticketId);
        }
    },

    ticketAssign: async (req, res) => {
        const ticketId = req.params.id;
        const { assigned_to } = req.body;

        try {
            await db.query('UPDATE support_tickets SET assigned_to = ?, updated_at = NOW() WHERE id = ?', [assigned_to || null, ticketId]);

            await logActivity(req.session.userId, 'ticket_assign', `Ticket #${ticketId} assigned`, req.ip, req.get('user-agent'));

            req.flash('success', 'Ticket assigned successfully');
            res.redirect('/admin/tickets/' + ticketId);
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error assigning ticket');
            res.redirect('/admin/tickets/' + ticketId);
        }
    },

    // Payments
    payments: async (req, res) => {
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

            res.render('admin/payments/index', {
                pageTitle: 'Payments Management',
                activePage: 'payments',
                payments
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading payments');
            res.redirect('/admin/dashboard');
        }
    },

    paymentGateways: async (req, res) => {
        try {
            // Fetch payment gateways
            let gateways = [];
            try {
                const [gatewayRows] = await db.query('SELECT * FROM payment_gateways ORDER BY display_order');
                
                // Parse JSON fields
                gateways = gatewayRows.map(g => ({
                    ...g,
                    credentials: typeof g.credentials === 'string' ? JSON.parse(g.credentials) : g.credentials,
                    settings: typeof g.settings === 'string' ? JSON.parse(g.settings) : g.settings
                }));
            } catch (e) {
                // Table might not exist yet - that's OK
                console.log('Payment gateways table may not exist yet');
                gateways = [];
            }

            // Fetch payment settings
            const [settings] = await db.query("SELECT * FROM site_settings WHERE setting_group = 'payment'");
            const paymentSettings = {};
            settings.forEach(s => {
                paymentSettings[s.setting_key] = s.setting_value;
            });

            // Determine activePage based on route
            const activePage = req.path.includes('payment-gateways') ? 'payment-gateways' : 'payments';

            res.render('admin/payments/gateways', {
                pageTitle: 'Payment Gateways',
                activePage: activePage,
                gateways: gateways,
                settings: paymentSettings,
                success: req.query.success,
                error: req.query.error
            });
        } catch (error) {
            console.error('Error loading payment gateways:', error);
            res.render('admin/payments/gateways', {
                pageTitle: 'Payment Gateways',
                activePage: 'payment-gateways',
                gateways: [],
                settings: {},
                error: 'Error loading payment gateways'
            });
        }
    },

    paymentGatewaysUpdate: async (req, res) => {
        try {
            const settings = req.body;
            for (const [key, value] of Object.entries(settings)) {
                await db.query(`
                    INSERT INTO site_settings (setting_key, setting_value, setting_group)
                    VALUES (?, ?, 'payment')
                    ON DUPLICATE KEY UPDATE setting_value = ?
                `, [key, value, value]);
            }

            await logActivity(req.session.userId, 'payment_gateways_update', 'Payment gateways updated', req.ip, req.get('user-agent'));

            req.flash('success', 'Payment gateways updated successfully');
            res.redirect('/admin/payments/gateways');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error updating payment gateways');
            res.redirect('/admin/payments/gateways');
        }
    },

    paymentTransactions: async (req, res) => {
        try {
            let transactions = [];
            try {
                const [result] = await db.query(`
                    SELECT p.*, u.full_name as client_name, i.invoice_number
                    FROM payments p
                    LEFT JOIN users u ON p.user_id = u.id
                    LEFT JOIN invoices i ON p.invoice_id = i.id
                    ORDER BY p.id DESC
                `);
                transactions = result;
            } catch (e) {
                // Table might not exist
            }

            // Determine activePage based on route
            const activePage = req.path === '/transactions' || req.path.includes('/transactions') ? 'transactions' : 'payments';

            res.render('admin/payments/transactions', {
                pageTitle: 'Payment Transactions',
                activePage: activePage,
                transactions
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading transactions');
            res.redirect('/admin/payments');
        }
    },

    // Services
    services: async (req, res) => {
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

            res.render('admin/services/index', {
                pageTitle: 'Services Management',
                activePage: 'services',
                services
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading services');
            res.redirect('/admin/dashboard');
        }
    },

    // Documents
    documents: async (req, res) => {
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

            res.render('admin/documents/index', {
                pageTitle: 'Documents Management',
                activePage: 'documents',
                documents
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading documents');
            res.redirect('/admin/dashboard');
        }
    },

    // Users
    users: async (req, res) => {
        try {
            const [users] = await db.query(`
                SELECT * FROM users
                WHERE role != 'client'
                ORDER BY created_at DESC
            `);

            res.render('admin/users/index', {
                pageTitle: 'Staff & Users',
                activePage: 'users',
                users
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading users');
            res.redirect('/admin/dashboard');
        }
    },

    userNew: (req, res) => {
        res.render('admin/users/new', {
            pageTitle: 'Add Staff User',
            activePage: 'users'
        });
    },

    userCreate: async (req, res) => {
        const { full_name, email, password, role, department, status } = req.body;

        try {
            // Check if email exists
            const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
            if (existing.length > 0) {
                req.flash('error', 'Email already exists');
                return res.redirect('/admin/users/new');
            }

            // Hash password
            const hashedPassword = await bcrypt.hash(password, 10);

            // Insert user
            await db.query(`
                INSERT INTO users (full_name, email, password, role, department, status)
                VALUES (?, ?, ?, ?, ?, ?)
            `, [full_name, email, hashedPassword, role, department || null, status || 'active']);

            await logActivity(req.session.userId, 'user_create', `Staff user ${email} created`, req.ip, req.get('user-agent'));

            req.flash('success', 'Staff user created successfully');
            res.redirect('/admin/users');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error creating user');
            res.redirect('/admin/users/new');
        }
    },

    userUpdate: async (req, res) => {
        const userId = req.params.id;
        const { full_name, email, role, department, status } = req.body;

        try {
            // Check if email exists for another user
            const [existing] = await db.query('SELECT id FROM users WHERE email = ? AND id != ?', [email, userId]);
            if (existing.length > 0) {
                req.flash('error', 'Email already exists for another user');
                return res.redirect('/admin/users');
            }

            await db.query(`
                UPDATE users SET
                    full_name = ?, email = ?, role = ?, department = ?, status = ?, updated_at = NOW()
                WHERE id = ?
            `, [full_name, email, role, department || null, status, userId]);

            await logActivity(req.session.userId, 'user_update', `Staff user ${email} updated`, req.ip, req.get('user-agent'));

            req.flash('success', 'User updated successfully');
            res.redirect('/admin/users');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error updating user');
            res.redirect('/admin/users');
        }
    },

    userDelete: async (req, res) => {
        try {
            const userId = req.params.id;
            await db.query('DELETE FROM users WHERE id = ? AND role != ?', [userId, 'client']);

            await logActivity(req.session.userId, 'user_delete', `Staff user deleted`, req.ip, req.get('user-agent'));

            req.flash('success', 'User deleted successfully');
            res.redirect('/admin/users');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error deleting user');
            res.redirect('/admin/users');
        }
    },

    // Products
    products: async (req, res) => {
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
                query: req.query
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading products');
            res.redirect('/admin/dashboard');
        }
    },

    productNew: async (req, res) => {
        try {
            const [categories] = await db.query('SELECT * FROM product_categories WHERE status = "active" ORDER BY display_order ASC');

            res.render('admin/products/new', {
                pageTitle: 'Add Product',
                activePage: 'products',
                categories
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading form');
            res.redirect('/admin/products');
        }
    },

    productCreate: async (req, res) => {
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

            // Handle image upload
            let imagePath = image || null;
            if (req.file) {
                imagePath = '/images/' + req.file.filename;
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
                imagePath,
                status || 'active',
                display_order || 0,
                is_featured ? 1 : 0
            ]);

            await logActivity(req.session.userId, 'product_create', `Product ${name} created`, req.ip, req.get('user-agent'));

            req.flash('success', 'Product created successfully');
            res.redirect('/admin/products');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error creating product');
            res.redirect('/admin/products/new');
        }
    },

    productEdit: async (req, res) => {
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

            res.render('admin/products/edit', {
                pageTitle: 'Edit Product',
                activePage: 'products',
                product,
                categories
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading product');
            res.redirect('/admin/products');
        }
    },

    productUpdate: async (req, res) => {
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

            // Handle image upload
            let imagePath = image || null;
            if (req.file) {
                imagePath = '/images/' + req.file.filename;
            } else if (image) {
                // Keep existing image if provided
                imagePath = image;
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
                imagePath,
                status || 'active',
                display_order || 0,
                is_featured ? 1 : 0,
                req.params.id
            ]);

            await logActivity(req.session.userId, 'product_update', `Product ${name} updated`, req.ip, req.get('user-agent'));

            req.flash('success', 'Product updated successfully');
            res.redirect(`/admin/products/${req.params.id}/edit`);
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error updating product');
            res.redirect(`/admin/products/${req.params.id}/edit`);
        }
    },

    productDelete: async (req, res) => {
        try {
            await db.query('DELETE FROM products WHERE id = ?', [req.params.id]);

            await logActivity(req.session.userId, 'product_delete', `Product deleted`, req.ip, req.get('user-agent'));

            req.flash('success', 'Product deleted successfully');
            res.redirect('/admin/products');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error deleting product');
            res.redirect('/admin/products');
        }
    },

    productCategories: async (req, res) => {
        try {
            const [categories] = await db.query(`
                SELECT pc.*, COUNT(p.id) as product_count
                FROM product_categories pc
                LEFT JOIN products p ON pc.id = p.category_id
                GROUP BY pc.id
                ORDER BY pc.display_order ASC
            `);

            res.render('admin/products/categories', {
                pageTitle: 'Product Categories',
                activePage: 'product-categories',
                categories
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading categories');
            res.redirect('/admin/dashboard');
        }
    },

    // Orders
    orders: async (req, res) => {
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
            const [pendingOrders] = await db.query("SELECT COUNT(*) as count FROM orders WHERE status = 'pending'");
            const [openTickets] = await db.query("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'");

            res.render('admin/orders/index', {
                pageTitle: 'Orders',
                activePage: 'orders',
                orders,
                query: req.query,
                pendingOrders: pendingOrders[0].count,
                openTickets: openTickets[0].count
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading orders');
            res.redirect('/admin/dashboard');
        }
    },

    orderView: async (req, res) => {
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
    },

    orderStatusUpdate: async (req, res) => {
        try {
            const { status, admin_notes } = req.body;

            await db.query(`
                UPDATE orders SET status = ?, admin_notes = ?, updated_at = NOW()
                WHERE id = ?
            `, [status, admin_notes || null, req.params.id]);

            await logActivity(req.session.userId, 'order_status_update', `Order #${req.params.id} status updated to ${status}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Order status updated');
            res.redirect(`/admin/orders/${req.params.id}`);
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error updating order');
            res.redirect(`/admin/orders/${req.params.id}`);
        }
    },

    // Blog
    blog: async (req, res) => {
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

            res.render('admin/blog/index', {
                pageTitle: 'Blog Posts',
                activePage: 'blog',
                posts,
                categories,
                stats,
                filter
            });
        } catch (error) {
            console.error('Error loading blog posts:', error);
            req.flash('error', 'Error loading blog posts');
            res.redirect('/admin/dashboard');
        }
    },

    blogNew: (req, res) => {
        db.query('SELECT * FROM blog_categories ORDER BY name')
            .then(([categories]) => {
                res.render('admin/blog/form', {
                    pageTitle: 'New Blog Post',
                    activePage: 'blog',
                    post: null,
                    categories
                });
            })
            .catch(error => {
                console.error('Error loading form:', error);
                req.flash('error', 'Error loading form');
                res.redirect('/admin/blog');
            });
    },

    blogCreate: async (req, res) => {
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
            `, [title, finalSlug, excerpt || null, content, featuredImage, req.session.userId, category_id || null, tagsJson, status, publishedAt, meta_title || null, meta_description || null]);

            await logActivity(req.session.userId, 'blog_create', `Blog post ${title} created`, req.ip, req.get('user-agent'));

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
    },

    blogEdit: async (req, res) => {
        try {
            const [posts] = await db.query('SELECT * FROM blog_posts WHERE id = ?', [req.params.id]);
            if (posts.length === 0) {
                req.flash('error', 'Post not found');
                return res.redirect('/admin/blog');
            }

            const [categories] = await db.query('SELECT * FROM blog_categories ORDER BY name');

            res.render('admin/blog/form', {
                pageTitle: 'Edit Blog Post',
                activePage: 'blog',
                post: posts[0],
                categories
            });
        } catch (error) {
            console.error('Error loading post:', error);
            req.flash('error', 'Error loading post');
            res.redirect('/admin/blog');
        }
    },

    blogUpdate: async (req, res) => {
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

            await logActivity(req.session.userId, 'blog_update', `Blog post ${title} updated`, req.ip, req.get('user-agent'));

            req.flash('success', 'Blog post updated successfully');
            res.redirect('/admin/blog');
        } catch (error) {
            console.error('Error updating blog post:', error);
            req.flash('error', 'Error updating blog post');
            res.redirect(`/admin/blog/${req.params.id}/edit`);
        }
    },

    blogDelete: async (req, res) => {
        try {
            await db.query('DELETE FROM blog_posts WHERE id = ?', [req.params.id]);

            await logActivity(req.session.userId, 'blog_delete', `Blog post deleted`, req.ip, req.get('user-agent'));

            req.flash('success', 'Blog post deleted successfully');
            res.redirect('/admin/blog');
        } catch (error) {
            console.error('Error deleting blog post:', error);
            req.flash('error', 'Error deleting blog post');
            res.redirect('/admin/blog');
        }
    },

    // Knowledgebase
    knowledgebase: async (req, res) => {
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

            res.render('admin/knowledgebase/index', {
                pageTitle: 'Knowledgebase',
                activePage: 'knowledgebase',
                articles,
                categories,
                stats,
                filter
            });
        } catch (error) {
            console.error('Error loading KB articles:', error);
            req.flash('error', 'Error loading knowledgebase');
            res.redirect('/admin/dashboard');
        }
    },

    knowledgebaseNew: async (req, res) => {
        try {
            const [categories] = await db.query("SELECT * FROM kb_categories WHERE status = 'active' ORDER BY display_order, name");

            res.render('admin/knowledgebase/form', {
                pageTitle: 'New Article',
                activePage: 'knowledgebase',
                article: null,
                categories
            });
        } catch (error) {
            console.error('Error loading form:', error);
            req.flash('error', 'Error loading form');
            res.redirect('/admin/knowledgebase');
        }
    },

    knowledgebaseCreate: async (req, res) => {
        try {
            const { title, slug, content, category_id, status, display_order } = req.body;

            const finalSlug = slug || title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim();

            await db.query(`
                INSERT INTO kb_articles (title, slug, content, category_id, author_id, status, display_order)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, [title, finalSlug, content, category_id, req.session.userId, status, display_order || 0]);

            await logActivity(req.session.userId, 'kb_article_create', `KB article ${title} created`, req.ip, req.get('user-agent'));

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
    },

    knowledgebaseEdit: async (req, res) => {
        try {
            const [articles] = await db.query('SELECT * FROM kb_articles WHERE id = ?', [req.params.id]);
            if (articles.length === 0) {
                req.flash('error', 'Article not found');
                return res.redirect('/admin/knowledgebase');
            }

            const [categories] = await db.query("SELECT * FROM kb_categories WHERE status = 'active' ORDER BY display_order, name");

            res.render('admin/knowledgebase/form', {
                pageTitle: 'Edit Article',
                activePage: 'knowledgebase',
                article: articles[0],
                categories
            });
        } catch (error) {
            console.error('Error loading article:', error);
            req.flash('error', 'Error loading article');
            res.redirect('/admin/knowledgebase');
        }
    },

    knowledgebaseUpdate: async (req, res) => {
        try {
            const { title, slug, content, category_id, status, display_order } = req.body;

            const finalSlug = slug || title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim();

            await db.query(`
                UPDATE kb_articles SET
                    title = ?, slug = ?, content = ?, category_id = ?, status = ?, display_order = ?, updated_at = NOW()
                WHERE id = ?
            `, [title, finalSlug, content, category_id, status, display_order || 0, req.params.id]);

            await logActivity(req.session.userId, 'kb_article_update', `KB article ${title} updated`, req.ip, req.get('user-agent'));

            req.flash('success', 'Article updated successfully');
            res.redirect('/admin/knowledgebase');
        } catch (error) {
            console.error('Error updating article:', error);
            req.flash('error', 'Error updating article');
            res.redirect(`/admin/knowledgebase/${req.params.id}/edit`);
        }
    },

    knowledgebaseDelete: async (req, res) => {
        try {
            await db.query('DELETE FROM kb_articles WHERE id = ?', [req.params.id]);

            await logActivity(req.session.userId, 'kb_article_delete', `KB article deleted`, req.ip, req.get('user-agent'));

            req.flash('success', 'Article deleted successfully');
            res.redirect('/admin/knowledgebase');
        } catch (error) {
            console.error('Error deleting article:', error);
            req.flash('error', 'Error deleting article');
            res.redirect('/admin/knowledgebase');
        }
    },

    // Email Templates
    emailTemplates: async (req, res) => {
        try {
            const [templates] = await db.query('SELECT * FROM email_templates ORDER BY name');

            res.render('admin/email-templates/index', {
                pageTitle: 'Email Templates',
                activePage: 'email-templates',
                templates
            });
        } catch (error) {
            console.error('Error loading email templates:', error);
            req.flash('error', 'Error loading email templates');
            res.redirect('/admin/dashboard');
        }
    },

    emailTemplateEdit: async (req, res) => {
        try {
            const [templates] = await db.query('SELECT * FROM email_templates WHERE id = ?', [req.params.id]);
            if (templates.length === 0) {
                req.flash('error', 'Template not found');
                return res.redirect('/admin/email-templates');
            }

            res.render('admin/email-templates/edit', {
                pageTitle: 'Edit Email Template',
                activePage: 'email-templates',
                template: templates[0]
            });
        } catch (error) {
            console.error('Error loading template:', error);
            req.flash('error', 'Error loading template');
            res.redirect('/admin/email-templates');
        }
    },

    emailTemplateUpdate: async (req, res) => {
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

            await logActivity(req.session.userId, 'email_template_update', `Email template ${name} updated`, req.ip, req.get('user-agent'));

            req.flash('success', 'Email template updated successfully');
            res.redirect('/admin/email-templates');
        } catch (error) {
            console.error('Error updating template:', error);
            req.flash('error', 'Error updating template');
            res.redirect(`/admin/email-templates/${req.params.id}/edit`);
        }
    },

    // SEO
    seo: async (req, res) => {
        try {
            const [seoSettings] = await db.query('SELECT * FROM seo_settings ORDER BY page_key');

            res.render('admin/seo/index', {
                pageTitle: 'SEO Settings',
                activePage: 'seo',
                seoSettings
            });
        } catch (error) {
            console.error('Error loading SEO settings:', error);
            req.flash('error', 'Error loading SEO settings');
            res.redirect('/admin/dashboard');
        }
    },

    seoUpdate: async (req, res) => {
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

            await logActivity(req.session.userId, 'seo_update', `SEO settings updated for ${page_key}`, req.ip, req.get('user-agent'));

            req.flash('success', 'SEO settings saved successfully');
            res.redirect('/admin/seo');
        } catch (error) {
            console.error('Error saving SEO settings:', error);
            req.flash('error', 'Error saving SEO settings');
            res.redirect('/admin/seo');
        }
    },

    // Appearance
    appearance: async (req, res) => {
        try {
            const [settingsRows] = await db.query('SELECT setting_key, setting_value FROM site_settings');
            const settings = {};
            settingsRows.forEach(row => {
                settings[row.setting_key] = row.setting_value;
            });

            res.render('admin/appearance/index', {
                pageTitle: 'Appearance Settings',
                activePage: 'appearance',
                settings
            });
        } catch (error) {
            console.error('Error loading appearance settings:', error);
            req.flash('error', 'Error loading appearance settings');
            res.redirect('/admin/dashboard');
        }
    },

    appearanceUpdate: async (req, res) => {
        try {
            const { site_name, site_logo, site_favicon, primary_color, secondary_color, footer_text } = req.body;

            // Handle file uploads
            let logoPath = site_logo || null;
            let faviconPath = site_favicon || null;

            if (req.files) {
                if (req.files.site_logo && req.files.site_logo[0]) {
                    logoPath = '/images/' + req.files.site_logo[0].filename;
                }
                if (req.files.site_favicon && req.files.site_favicon[0]) {
                    faviconPath = '/images/' + req.files.site_favicon[0].filename;
                }
            }

            // Update settings
            const settingsToUpdate = {
                site_name,
                site_logo: logoPath,
                site_favicon: faviconPath,
                primary_color,
                secondary_color,
                footer_text
            };

            for (const [key, value] of Object.entries(settingsToUpdate)) {
                if (value !== undefined) {
                    await db.query(`
                        INSERT INTO site_settings (setting_key, setting_value, updated_at)
                        VALUES (?, ?, NOW())
                        ON DUPLICATE KEY UPDATE setting_value = ?, updated_at = NOW()
                    `, [key, value, value]);
                }
            }

            await logActivity(req.session.userId, 'appearance_update', 'Appearance settings updated', req.ip, req.get('user-agent'));

            req.flash('success', 'Appearance settings updated successfully');
            res.redirect('/admin/appearance');
        } catch (error) {
            console.error('Error updating appearance:', error);
            req.flash('error', 'Error updating appearance settings');
            res.redirect('/admin/appearance');
        }
    },

    // Settings
    settings: async (req, res) => {
        try {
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

            res.render('admin/settings/index', {
                pageTitle: 'Settings',
                activePage: 'settings',
                settings
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading settings');
            res.redirect('/admin/dashboard');
        }
    },

    settingsUpdate: async (req, res) => {
        try {
            const settings = req.body;

            for (const [key, value] of Object.entries(settings)) {
                await db.query(`
                    INSERT INTO site_settings (setting_key, setting_value, updated_at)
                    VALUES (?, ?, NOW())
                    ON DUPLICATE KEY UPDATE setting_value = ?, updated_at = NOW()
                `, [key, value, value]);
            }

            // Clear rate limit cache if any rate limit settings were changed
            const hasRateLimitSettings = Object.keys(settings).some(key => key.startsWith('rate_limit'));
            if (hasRateLimitSettings) {
                rateLimitService.clearCache();
                console.log('Rate limit cache cleared after settings update');
            }

            await logActivity(req.session.userId, 'settings_update', 'Settings updated', req.ip, req.get('user-agent'));

            req.flash('success', 'Settings updated successfully');
            res.redirect('/admin/settings');
        } catch (error) {
            console.error('Error updating settings:', error);
            req.flash('error', 'Error updating settings');
            res.redirect('/admin/settings');
        }
    },

    // Logs
    logs: async (req, res) => {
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

            res.render('admin/logs/index', {
                pageTitle: 'Activity Logs',
                activePage: 'logs',
                logs,
                stats
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading logs');
            res.redirect('/admin/dashboard');
        }
    },

    // Servers
    servers: async (req, res) => {
        try {
            const { client_id, server_type, status, search } = req.query;
            let query = `
                SELECT cs.*, u.full_name as client_name, u.email as client_email,
                       cs.health_status, cs.last_health_check, cs.avg_response_time,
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
                query: req.query,
                filters: req.query
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading servers');
            res.redirect('/admin/dashboard');
        }
    },

    serverView: async (req, res) => {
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
            let logs = [];
            try {
                const [logRows] = await db.query(`
                    SELECT * FROM server_connection_logs
                    WHERE server_id = ?
                    ORDER BY created_at DESC
                    LIMIT 50
                `, [req.params.id]);
                logs = logRows;
            } catch (e) {
                // Table might not exist
            }

            res.render('admin/servers/view', {
                pageTitle: 'Server Details',
                activePage: 'servers',
                server,
                logs
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading server');
            res.redirect('/admin/servers');
        }
    },

    serverConnect: async (req, res) => {
        try {
            const [servers] = await db.query('SELECT * FROM client_servers WHERE id = ?', [req.params.id]);

            if (servers.length === 0) {
                req.flash('error', 'Server not found');
                return res.redirect('/admin/servers');
            }

            // Log admin connection attempt
            try {
                await db.query(`
                    INSERT INTO server_connection_logs (server_id, action, ip_address, user_agent)
                    VALUES (?, 'admin_connect', ?, ?)
                `, [req.params.id, req.ip, req.get('User-Agent')]);
            } catch (e) {
                // Table might not exist
            }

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
    },

    // Server New - Show form to add new server
    serverNew: async (req, res) => {
        try {
            const [clients] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");

            res.render('admin/servers/form', {
                pageTitle: 'Add Server',
                activePage: 'servers',
                server: null,
                clients,
                isEdit: false
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading form');
            res.redirect('/admin/servers');
        }
    },

    // Server Create - Add new server
    serverCreate: async (req, res) => {
        try {
            const {
                user_id, name, hostname, port, username, password,
                private_key, auth_type, server_type, os_type, status, notes, docker_enabled
            } = req.body;

            // Encrypt credentials before storing
            const encryptedPassword = password ? encryptCredential(password) : null;
            const encryptedKey = private_key ? encryptCredential(private_key) : null;
            const dockerEnabledValue = docker_enabled === '1' || docker_enabled === 'on' || docker_enabled === true ? 1 : 0;

            await db.query(`
                INSERT INTO client_servers
                (user_id, name, hostname, port, username, password_encrypted, ssh_key, auth_method, server_type, os_type, status, notes, docker_enabled, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
            `, [
                user_id, name, hostname, port || 22, username,
                encryptedPassword, encryptedKey, auth_type || 'password',
                server_type || 'vps', os_type || null, status || 'active', notes || null, dockerEnabledValue
            ]);

            await logActivity(req.session.userId, 'server_create', `Server "${name}" created for client #${user_id}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Server added successfully');
            res.redirect('/admin/servers');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error creating server');
            res.redirect('/admin/servers/new');
        }
    },

    // Server Edit - Show edit form
    serverEdit: async (req, res) => {
        try {
            const [servers] = await db.query('SELECT * FROM client_servers WHERE id = ?', [req.params.id]);

            if (servers.length === 0) {
                req.flash('error', 'Server not found');
                return res.redirect('/admin/servers');
            }

            const [clients] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");

            res.render('admin/servers/form', {
                pageTitle: 'Edit Server',
                activePage: 'servers',
                server: servers[0],
                clients,
                isEdit: true
            });
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error loading server');
            res.redirect('/admin/servers');
        }
    },

    // Server Update - Update server details
    serverUpdate: async (req, res) => {
        try {
            const serverId = req.params.id;
            const {
                user_id, name, hostname, port, username, password,
                private_key, auth_type, server_type, os_type, status, notes, docker_enabled
            } = req.body;

            // Check if server exists
            const [existing] = await db.query('SELECT * FROM client_servers WHERE id = ?', [serverId]);
            if (existing.length === 0) {
                req.flash('error', 'Server not found');
                return res.redirect('/admin/servers');
            }

            const dockerEnabledValue = docker_enabled === '1' || docker_enabled === 'on' || docker_enabled === true ? 1 : 0;

            // Build update query - only update password/key if provided
            let updateQuery = `
                UPDATE client_servers SET
                    user_id = ?, name = ?, hostname = ?, port = ?, username = ?,
                    auth_method = ?, server_type = ?, os_type = ?, status = ?, notes = ?, docker_enabled = ?, updated_at = NOW()
            `;
            let params = [user_id, name, hostname, port || 22, username, auth_type, server_type, os_type, status, notes, dockerEnabledValue];

            // Only update password if provided (encrypt before storing)
            if (password && password.trim()) {
                const encryptedPassword = encryptCredential(password);
                updateQuery = `
                    UPDATE client_servers SET
                        user_id = ?, name = ?, hostname = ?, port = ?, username = ?, password_encrypted = ?,
                        auth_method = ?, server_type = ?, os_type = ?, status = ?, notes = ?, docker_enabled = ?, updated_at = NOW()
                `;
                params = [user_id, name, hostname, port || 22, username, encryptedPassword, auth_type, server_type, os_type, status, notes, dockerEnabledValue];
            }

            // Only update private key if provided (encrypt before storing)
            if (private_key && private_key.trim()) {
                const encryptedKey = encryptCredential(private_key);
                updateQuery = `
                    UPDATE client_servers SET
                        user_id = ?, name = ?, hostname = ?, port = ?, username = ?, ssh_key = ?,
                        auth_method = ?, server_type = ?, os_type = ?, status = ?, notes = ?, docker_enabled = ?, updated_at = NOW()
                `;
                params = [user_id, name, hostname, port || 22, username, encryptedKey, auth_type, server_type, os_type, status, notes, dockerEnabledValue];
            }

            updateQuery += ' WHERE id = ?';
            params.push(serverId);

            await db.query(updateQuery, params);

            await logActivity(req.session.userId, 'server_update', `Server "${name}" updated`, req.ip, req.get('user-agent'));

            req.flash('success', 'Server updated successfully');
            res.redirect(`/admin/servers/${serverId}`);
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error updating server');
            res.redirect(`/admin/servers/${req.params.id}/edit`);
        }
    },

    // Server Status - Update server status (enable/disable)
    serverStatus: async (req, res) => {
        try {
            const serverId = req.params.id;
            const { status } = req.body;

            if (!['active', 'inactive'].includes(status)) {
                req.flash('error', 'Invalid status');
                return res.redirect(`/admin/servers/${serverId}`);
            }

            await db.query('UPDATE client_servers SET status = ?, updated_at = NOW() WHERE id = ?', [status, serverId]);

            await logActivity(req.session.userId, 'server_status', `Server #${serverId} status changed to ${status}`, req.ip, req.get('user-agent'));

            req.flash('success', `Server ${status === 'active' ? 'enabled' : 'disabled'} successfully`);
            res.redirect(`/admin/servers/${serverId}`);
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error updating server status');
            res.redirect(`/admin/servers/${req.params.id}`);
        }
    },

    // Server Delete - Delete a server
    serverDelete: async (req, res) => {
        try {
            const serverId = req.params.id;

            // Get server name for logging
            const [servers] = await db.query('SELECT name FROM client_servers WHERE id = ?', [serverId]);
            const serverName = servers.length > 0 ? servers[0].name : 'Unknown';

            // Delete connection logs first
            try {
                await db.query('DELETE FROM server_connection_logs WHERE server_id = ?', [serverId]);
            } catch (e) {
                // Table might not exist
            }

            // Delete server
            await db.query('DELETE FROM client_servers WHERE id = ?', [serverId]);

            await logActivity(req.session.userId, 'server_delete', `Server "${serverName}" deleted`, req.ip, req.get('user-agent'));

            req.flash('success', 'Server deleted successfully');
            res.redirect('/admin/servers');
        } catch (error) {
            console.error(error);
            req.flash('error', 'Error deleting server');
            res.redirect('/admin/servers');
        }
    },

    // SSH Activity Logs - View all SSH sessions and commands
    sshActivityLogs: async (req, res) => {
        try {
            const page = parseInt(req.query.page) || 1;
            const limit = 20;
            const offset = (page - 1) * limit;

            // Build filter conditions
            const filters = {
                server_id: req.query.server_id || '',
                user_id: req.query.user_id || '',
                status: req.query.status || '',
                date_range: req.query.date_range || 'week'
            };

            let whereConditions = [];
            let params = [];

            if (filters.server_id) {
                whereConditions.push('s.server_id = ?');
                params.push(filters.server_id);
            }
            if (filters.user_id) {
                whereConditions.push('s.user_id = ?');
                params.push(filters.user_id);
            }
            if (filters.status) {
                whereConditions.push('s.status = ?');
                params.push(filters.status);
            }

            // Date range filter
            let dateFilter = '';
            switch (filters.date_range) {
                case 'today':
                    dateFilter = 'AND s.started_at >= CURDATE()';
                    break;
                case 'week':
                    dateFilter = 'AND s.started_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)';
                    break;
                case 'month':
                    dateFilter = 'AND s.started_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)';
                    break;
                case 'all':
                    dateFilter = '';
                    break;
                default:
                    dateFilter = 'AND s.started_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)';
            }

            const whereClause = whereConditions.length > 0
                ? 'WHERE ' + whereConditions.join(' AND ') + ' ' + dateFilter
                : (dateFilter ? 'WHERE 1=1 ' + dateFilter : '');

            // Get sessions with server and user names
            const [sessions] = await db.query(`
                SELECT s.*,
                       cs.name as server_name,
                       u.full_name as user_name
                FROM ssh_sessions s
                LEFT JOIN client_servers cs ON s.server_id = cs.id
                LEFT JOIN users u ON s.user_id = u.id
                ${whereClause}
                ORDER BY s.started_at DESC
                LIMIT ? OFFSET ?
            `, [...params, limit, offset]);

            // Get total count for pagination
            const [countResult] = await db.query(`
                SELECT COUNT(*) as total FROM ssh_sessions s ${whereClause}
            `, params);
            const totalSessions = countResult[0].total;
            const totalPages = Math.ceil(totalSessions / limit);

            // Get stats
            const [statsResult] = await db.query(`
                SELECT
                    COUNT(*) as totalSessions,
                    SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as activeSessions,
                    SUM(command_count) as totalCommands,
                    COUNT(DISTINCT user_id) as uniqueUsers
                FROM ssh_sessions
            `);
            const stats = statsResult[0];

            // Get all servers for filter dropdown
            const [servers] = await db.query('SELECT id, name FROM client_servers ORDER BY name');

            // Get all users who have sessions for filter dropdown
            const [users] = await db.query(`
                SELECT DISTINCT u.id, u.full_name as name
                FROM ssh_sessions s
                JOIN users u ON s.user_id = u.id
                ORDER BY u.full_name
            `);

            // Build query string for pagination (excluding page)
            const queryParams = [];
            if (filters.server_id) queryParams.push(`server_id=${filters.server_id}`);
            if (filters.user_id) queryParams.push(`user_id=${filters.user_id}`);
            if (filters.status) queryParams.push(`status=${filters.status}`);
            if (filters.date_range) queryParams.push(`date_range=${filters.date_range}`);
            const queryString = queryParams.join('&');

            res.render('admin/servers/activity-logs', {
                pageTitle: 'SSH Activity Logs',
                activePage: 'ssh-activity',
                sessions,
                stats,
                servers,
                users,
                filters,
                pagination: {
                    currentPage: page,
                    totalPages,
                    totalSessions
                },
                queryString
            });
        } catch (error) {
            console.error('SSH Activity Logs Error:', error);
            req.flash('error', 'Error loading SSH activity logs');
            res.redirect('/admin/servers');
        }
    },

    // SSH Session Commands - Get commands for a specific session (JSON API)
    sshSessionCommands: async (req, res) => {
        try {
            const sessionId = req.params.sessionId;

            const [commands] = await db.query(`
                SELECT command, executed_at
                FROM ssh_command_logs
                WHERE session_id = ?
                ORDER BY executed_at ASC
            `, [sessionId]);

            res.json({ success: true, commands });
        } catch (error) {
            console.error('SSH Session Commands Error:', error);
            res.json({ success: false, error: 'Failed to load commands' });
        }
    },

    // ==================== TWO-FACTOR AUTHENTICATION ====================

    // 2FA Verification Page (after login)
    verify2FA: async (req, res) => {
        if (!req.session.pending2FA) {
            return res.redirect('/admin/login');
        }

        const rateLimit = await twoFactorService.checkRateLimit(
            req.session.pendingUserId,
            req.ip
        );

        res.render('admin/verify-2fa', {
            pageTitle: 'Two-Factor Authentication',
            email: req.session.pendingUserEmail,
            rateLimited: rateLimit.limited,
            resetTime: rateLimit.resetTime
        });
    },

    // 2FA Verification POST
    verify2FAPost: async (req, res) => {
        if (!req.session.pending2FA) {
            return res.redirect('/admin/login');
        }

        const { code, recovery_code } = req.body;
        const userId = req.session.pendingUserId;

        try {
            const rateLimit = await twoFactorService.checkRateLimit(userId, req.ip);
            if (rateLimit.limited) {
                req.flash('error', `Too many failed attempts. Try again after ${rateLimit.resetTime.toLocaleTimeString()}`);
                return res.redirect('/admin/verify-2fa');
            }

            const status = await twoFactorService.get2FAStatus(userId);
            let verified = false;

            if (recovery_code) {
                verified = await twoFactorService.verifyRecoveryCode(userId, recovery_code);
                if (verified) {
                    await logActivity(userId, '2fa_recovery', 'Admin used recovery code for login', req.ip, req.get('user-agent'));
                }
            } else if (code) {
                verified = twoFactorService.verifyToken(status.secret, code);
            }

            await twoFactorService.logAttempt(userId, req.ip, verified);

            if (!verified) {
                req.flash('error', 'Invalid verification code');
                return res.redirect('/admin/verify-2fa');
            }

            req.session.userId = req.session.pendingUserId;
            req.session.userEmail = req.session.pendingUserEmail;
            req.session.userName = req.session.pendingUserName;
            req.session.role = req.session.pendingUserRole;
            req.session.department = req.session.pendingUserDepartment;

            delete req.session.pending2FA;
            delete req.session.pendingUserId;
            delete req.session.pendingUserEmail;
            delete req.session.pendingUserName;
            delete req.session.pendingUserRole;
            delete req.session.pendingUserDepartment;

            // Create session record for tracking
            try {
                const sessionData = await sessionManagementService.createSession(userId, req);
                req.session.sessionToken = sessionData.sessionToken;
            } catch (sessionError) {
                console.error('Session tracking error:', sessionError);
            }

            await logActivity(userId, 'admin_login', 'Admin logged in with 2FA', req.ip, req.get('user-agent'));

            req.flash('success', 'Welcome to Admin Panel!');
            res.redirect('/admin/dashboard');
        } catch (error) {
            console.error('2FA verification error:', error);
            req.flash('error', 'Verification failed. Please try again.');
            res.redirect('/admin/verify-2fa');
        }
    },

    // 2FA Settings Page
    twoFactorSettings: async (req, res) => {
        try {
            const userId = req.session.userId;
            const status = await twoFactorService.get2FAStatus(userId);
            const remainingCodes = await twoFactorService.getRemainingRecoveryCodesCount(userId);

            res.render('admin/settings/two-factor', {
                pageTitle: 'Two-Factor Authentication',
                activePage: 'security',
                twoFactorEnabled: status.enabled,
                remainingCodes: remainingCodes
            });
        } catch (error) {
            console.error('2FA settings error:', error);
            req.flash('error', 'Error loading 2FA settings');
            res.redirect('/admin/dashboard');
        }
    },

    // Enable 2FA
    enable2FA: async (req, res) => {
        try {
            const userId = req.session.userId;
            const email = req.session.userEmail;

            const status = await twoFactorService.get2FAStatus(userId);
            if (status.enabled) {
                req.flash('error', '2FA is already enabled');
                return res.redirect('/admin/settings/two-factor');
            }

            const secretData = await twoFactorService.generateSecret(email);
            req.session.pending2FASecret = secretData.secret;

            res.render('admin/settings/two-factor-setup', {
                pageTitle: 'Enable Two-Factor Authentication',
                activePage: 'security',
                qrCode: secretData.qr_code,
                secret: secretData.secret
            });
        } catch (error) {
            console.error('2FA enable error:', error);
            req.flash('error', 'Error enabling 2FA');
            res.redirect('/admin/settings/two-factor');
        }
    },

    // Verify 2FA Setup
    verify2FASetup: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { code } = req.body;
            const secret = req.session.pending2FASecret;

            if (!secret) {
                req.flash('error', 'Setup session expired. Please try again.');
                return res.redirect('/admin/settings/two-factor');
            }

            const verified = twoFactorService.verifyToken(secret, code);
            if (!verified) {
                req.flash('error', 'Invalid code. Please try again.');
                return res.redirect('/admin/settings/two-factor/enable');
            }

            await twoFactorService.enable2FA(userId, secret);
            const recoveryCodes = twoFactorService.generateRecoveryCodes(10);
            await twoFactorService.saveRecoveryCodes(userId, recoveryCodes);

            delete req.session.pending2FASecret;
            await logActivity(userId, '2fa_enabled', 'Admin enabled two-factor authentication', req.ip, req.get('user-agent'));

            res.render('admin/settings/two-factor-recovery', {
                pageTitle: 'Recovery Codes',
                activePage: 'security',
                recoveryCodes: recoveryCodes
            });
        } catch (error) {
            console.error('2FA setup verification error:', error);
            req.flash('error', 'Error verifying 2FA setup');
            res.redirect('/admin/settings/two-factor');
        }
    },

    // Disable 2FA
    disable2FA: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { password } = req.body;

            const [users] = await db.query('SELECT password FROM users WHERE id = ?', [userId]);
            if (users.length === 0) {
                req.flash('error', 'User not found');
                return res.redirect('/admin/settings/two-factor');
            }

            const isMatch = await bcrypt.compare(password, users[0].password);
            if (!isMatch) {
                req.flash('error', 'Invalid password');
                return res.redirect('/admin/settings/two-factor');
            }

            await twoFactorService.disable2FA(userId);
            await logActivity(userId, '2fa_disabled', 'Admin disabled two-factor authentication', req.ip, req.get('user-agent'));

            req.flash('success', 'Two-factor authentication has been disabled');
            res.redirect('/admin/settings/two-factor');
        } catch (error) {
            console.error('2FA disable error:', error);
            req.flash('error', 'Error disabling 2FA');
            res.redirect('/admin/settings/two-factor');
        }
    },

    // Regenerate Recovery Codes
    regenerateRecoveryCodes: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { password } = req.body;

            const [users] = await db.query('SELECT password FROM users WHERE id = ?', [userId]);
            if (users.length === 0) {
                req.flash('error', 'User not found');
                return res.redirect('/admin/settings/two-factor');
            }

            const isMatch = await bcrypt.compare(password, users[0].password);
            if (!isMatch) {
                req.flash('error', 'Invalid password');
                return res.redirect('/admin/settings/two-factor');
            }

            const recoveryCodes = twoFactorService.generateRecoveryCodes(10);
            await twoFactorService.saveRecoveryCodes(userId, recoveryCodes);
            await logActivity(userId, '2fa_recovery_regenerated', 'Admin regenerated recovery codes', req.ip, req.get('user-agent'));

            res.render('admin/settings/two-factor-recovery', {
                pageTitle: 'New Recovery Codes',
                activePage: 'security',
                recoveryCodes: recoveryCodes
            });
        } catch (error) {
            console.error('Recovery codes regeneration error:', error);
            req.flash('error', 'Error regenerating recovery codes');
            res.redirect('/admin/settings/two-factor');
        }
    },

    // ==================== AUDIT LOG EXPORT ====================

    // Export Activity Logs
    exportActivityLogs: async (req, res) => {
        try {
            const { date_from, date_to, action, user_id, limit } = req.query;

            const csv = await auditExportService.exportActivityLogs({
                dateFrom: date_from,
                dateTo: date_to,
                action,
                userId: user_id,
                limit: limit || 10000
            });

            // Log this export
            await logActivity(req.session.userId, 'export_activity_logs', 'Exported activity logs', req.ip, req.get('user-agent'));

            const filename = `activity-logs-${new Date().toISOString().split('T')[0]}.csv`;
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            res.send(csv);
        } catch (error) {
            console.error('Export activity logs error:', error);
            req.flash('error', 'Error exporting activity logs');
            res.redirect('/admin/logs');
        }
    },

    // Export SSH Logs
    exportSSHLogs: async (req, res) => {
        try {
            const { date_from, date_to, server_id, user_id, status, limit } = req.query;

            const csv = await auditExportService.exportSSHLogs({
                dateFrom: date_from,
                dateTo: date_to,
                serverId: server_id,
                userId: user_id,
                status,
                limit: limit || 10000
            });

            await logActivity(req.session.userId, 'export_ssh_logs', 'Exported SSH logs', req.ip, req.get('user-agent'));

            const filename = `ssh-logs-${new Date().toISOString().split('T')[0]}.csv`;
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            res.send(csv);
        } catch (error) {
            console.error('Export SSH logs error:', error);
            req.flash('error', 'Error exporting SSH logs');
            res.redirect('/admin/servers/activity-logs');
        }
    },

    // Export SSH Commands
    exportSSHCommands: async (req, res) => {
        try {
            const { session_id, date_from, date_to, limit } = req.query;

            const csv = await auditExportService.exportSSHCommands({
                sessionId: session_id,
                dateFrom: date_from,
                dateTo: date_to,
                limit: limit || 10000
            });

            await logActivity(req.session.userId, 'export_ssh_commands', 'Exported SSH commands', req.ip, req.get('user-agent'));

            const filename = `ssh-commands-${new Date().toISOString().split('T')[0]}.csv`;
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            res.send(csv);
        } catch (error) {
            console.error('Export SSH commands error:', error);
            req.flash('error', 'Error exporting SSH commands');
            res.redirect('/admin/servers/activity-logs');
        }
    },

    // Export Docker Logs
    exportDockerLogs: async (req, res) => {
        try {
            const { date_from, date_to, user_id, action, limit } = req.query;

            const csv = await auditExportService.exportDockerLogs({
                dateFrom: date_from,
                dateTo: date_to,
                userId: user_id,
                action,
                limit: limit || 10000
            });

            await logActivity(req.session.userId, 'export_docker_logs', 'Exported Docker logs', req.ip, req.get('user-agent'));

            const filename = `docker-logs-${new Date().toISOString().split('T')[0]}.csv`;
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            res.send(csv);
        } catch (error) {
            console.error('Export Docker logs error:', error);
            req.flash('error', 'Error exporting Docker logs');
            res.redirect('/admin/logs');
        }
    },

    // Export Monitoring Logs
    exportMonitoringLogs: async (req, res) => {
        try {
            const { date_from, date_to, user_id, action_type, limit } = req.query;

            const csv = await auditExportService.exportMonitoringLogs({
                dateFrom: date_from,
                dateTo: date_to,
                userId: user_id,
                actionType: action_type,
                limit: limit || 10000
            });

            await logActivity(req.session.userId, 'export_monitoring_logs', 'Exported monitoring logs', req.ip, req.get('user-agent'));

            const filename = `monitoring-logs-${new Date().toISOString().split('T')[0]}.csv`;
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            res.send(csv);
        } catch (error) {
            console.error('Export monitoring logs error:', error);
            req.flash('error', 'Error exporting monitoring logs');
            res.redirect('/admin/logs');
        }
    },

    // Export 2FA Logs
    export2FALogs: async (req, res) => {
        try {
            const { date_from, date_to, user_id, success, limit } = req.query;

            const csv = await auditExportService.export2FALogs({
                dateFrom: date_from,
                dateTo: date_to,
                userId: user_id,
                success,
                limit: limit || 10000
            });

            await logActivity(req.session.userId, 'export_2fa_logs', 'Exported 2FA logs', req.ip, req.get('user-agent'));

            const filename = `2fa-logs-${new Date().toISOString().split('T')[0]}.csv`;
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            res.send(csv);
        } catch (error) {
            console.error('Export 2FA logs error:', error);
            req.flash('error', 'Error exporting 2FA logs');
            res.redirect('/admin/logs');
        }
    },

    // ==================== SCHEDULED TASKS ====================

    // List all scheduled tasks
    scheduledTasksList: async (req, res) => {
        try {
            const { task_type, is_enabled, user_id } = req.query;

            const tasks = await scheduledTaskService.getAllTasks({
                task_type,
                is_enabled: is_enabled !== undefined ? is_enabled === 'true' : undefined,
                user_id
            });

            const stats = await scheduledTaskService.getTaskStats();
            const templates = await scheduledTaskService.getTemplates();

            // Get users for filter dropdown
            const [users] = await db.query('SELECT id, email, full_name FROM users ORDER BY full_name');

            // Get servers for target dropdown
            const [servers] = await db.query('SELECT id, name, hostname FROM client_servers WHERE status = "active" ORDER BY name');

            res.render('admin/scheduled-tasks/index', {
                pageTitle: 'Scheduled Tasks',
                tasks,
                stats,
                templates,
                users,
                servers,
                filters: { task_type, is_enabled, user_id }
            });
        } catch (error) {
            console.error('Scheduled tasks list error:', error);
            req.flash('error', 'Error loading scheduled tasks');
            res.redirect('/admin/dashboard');
        }
    },

    // Show create task form
    scheduledTasksCreate: async (req, res) => {
        try {
            const templates = await scheduledTaskService.getTemplates();

            // Get servers for target dropdown
            const [servers] = await db.query('SELECT id, name, hostname FROM client_servers WHERE status = "active" ORDER BY name');

            // Get users for assignment
            const [users] = await db.query('SELECT id, email, full_name FROM users ORDER BY full_name');

            res.render('admin/scheduled-tasks/form', {
                pageTitle: 'Create Scheduled Task',
                task: null,
                templates,
                servers,
                users,
                isEdit: false
            });
        } catch (error) {
            console.error('Scheduled task create form error:', error);
            req.flash('error', 'Error loading form');
            res.redirect('/admin/scheduled-tasks');
        }
    },

    // Store new task
    scheduledTasksStore: async (req, res) => {
        try {
            const {
                name, description, task_type, target_type, target_id,
                cron_expression, timezone, user_id,
                retry_on_failure, max_retries, notify_on_failure, notify_email,
                timeout_seconds,
                // Config fields
                command, url, method, headers, body, expected_status,
                docker_action, container_name, image
            } = req.body;

            // Build config based on task type
            let config = {};
            switch (task_type) {
                case 'ssh_command':
                case 'backup':
                    config = { command };
                    break;
                case 'http_webhook':
                    config = {
                        url,
                        method: method || 'GET',
                        headers: headers ? JSON.parse(headers) : {},
                        body: body ? JSON.parse(body) : null,
                        expected_status: expected_status ? parseInt(expected_status) : null
                    };
                    break;
                case 'docker_action':
                    config = {
                        action: docker_action,
                        container_name,
                        image,
                        command
                    };
                    break;
                case 'notification':
                    config = { message: description };
                    break;
            }

            const taskId = await scheduledTaskService.createTask(user_id || req.session.userId, {
                name,
                description,
                task_type,
                target_type,
                target_id: target_id || null,
                config,
                cron_expression,
                timezone: timezone || 'UTC',
                retry_on_failure: retry_on_failure === 'on',
                max_retries: parseInt(max_retries) || 3,
                notify_on_failure: notify_on_failure === 'on',
                notify_email,
                timeout_seconds: parseInt(timeout_seconds) || 300
            });

            await logActivity(req.session.userId, 'create_scheduled_task', `Created scheduled task: ${name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Scheduled task created successfully');
            res.redirect('/admin/scheduled-tasks');
        } catch (error) {
            console.error('Create scheduled task error:', error);
            req.flash('error', `Error creating task: ${error.message}`);
            res.redirect('/admin/scheduled-tasks/create');
        }
    },

    // Show edit task form
    scheduledTasksEdit: async (req, res) => {
        try {
            const { id } = req.params;
            const task = await scheduledTaskService.getTask(id);

            if (!task) {
                req.flash('error', 'Task not found');
                return res.redirect('/admin/scheduled-tasks');
            }

            const templates = await scheduledTaskService.getTemplates();
            const [servers] = await db.query('SELECT id, name, hostname FROM client_servers WHERE status = "active" ORDER BY name');
            const [users] = await db.query('SELECT id, email, full_name FROM users ORDER BY full_name');

            res.render('admin/scheduled-tasks/form', {
                pageTitle: 'Edit Scheduled Task',
                task,
                templates,
                servers,
                users,
                isEdit: true
            });
        } catch (error) {
            console.error('Scheduled task edit form error:', error);
            req.flash('error', 'Error loading task');
            res.redirect('/admin/scheduled-tasks');
        }
    },

    // Update task
    scheduledTasksUpdate: async (req, res) => {
        try {
            const { id } = req.params;
            const {
                name, description, task_type, target_type, target_id,
                cron_expression, timezone, is_enabled,
                retry_on_failure, max_retries, notify_on_failure, notify_email,
                timeout_seconds,
                command, url, method, headers, body, expected_status,
                docker_action, container_name, image
            } = req.body;

            const task = await scheduledTaskService.getTask(id);
            if (!task) {
                req.flash('error', 'Task not found');
                return res.redirect('/admin/scheduled-tasks');
            }

            // Build config based on task type
            let config = {};
            switch (task_type) {
                case 'ssh_command':
                case 'backup':
                    config = { command };
                    break;
                case 'http_webhook':
                    config = {
                        url,
                        method: method || 'GET',
                        headers: headers ? JSON.parse(headers) : {},
                        body: body ? JSON.parse(body) : null,
                        expected_status: expected_status ? parseInt(expected_status) : null
                    };
                    break;
                case 'docker_action':
                    config = {
                        action: docker_action,
                        container_name,
                        image,
                        command
                    };
                    break;
                case 'notification':
                    config = { message: description };
                    break;
            }

            await scheduledTaskService.updateTask(id, task.user_id, {
                name,
                description,
                task_type,
                target_type,
                target_id: target_id || null,
                config,
                cron_expression,
                timezone: timezone || 'UTC',
                is_enabled: is_enabled === 'on',
                retry_on_failure: retry_on_failure === 'on',
                max_retries: parseInt(max_retries) || 3,
                notify_on_failure: notify_on_failure === 'on',
                notify_email,
                timeout_seconds: parseInt(timeout_seconds) || 300
            });

            await logActivity(req.session.userId, 'update_scheduled_task', `Updated scheduled task: ${name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Scheduled task updated successfully');
            res.redirect('/admin/scheduled-tasks');
        } catch (error) {
            console.error('Update scheduled task error:', error);
            req.flash('error', `Error updating task: ${error.message}`);
            res.redirect(`/admin/scheduled-tasks/${req.params.id}/edit`);
        }
    },

    // Delete task
    scheduledTasksDelete: async (req, res) => {
        try {
            const { id } = req.params;
            const task = await scheduledTaskService.getTask(id);

            if (!task) {
                req.flash('error', 'Task not found');
                return res.redirect('/admin/scheduled-tasks');
            }

            await scheduledTaskService.deleteTask(id, task.user_id);
            await logActivity(req.session.userId, 'delete_scheduled_task', `Deleted scheduled task: ${task.name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Scheduled task deleted successfully');
            res.redirect('/admin/scheduled-tasks');
        } catch (error) {
            console.error('Delete scheduled task error:', error);
            req.flash('error', 'Error deleting task');
            res.redirect('/admin/scheduled-tasks');
        }
    },

    // Toggle task enabled/disabled
    scheduledTasksToggle: async (req, res) => {
        try {
            const { id } = req.params;
            const { enabled } = req.body;

            const task = await scheduledTaskService.getTask(id);
            if (!task) {
                return res.json({ success: false, message: 'Task not found' });
            }

            await scheduledTaskService.toggleTask(id, task.user_id, enabled === 'true' || enabled === true);
            await logActivity(req.session.userId, 'toggle_scheduled_task', `${enabled ? 'Enabled' : 'Disabled'} scheduled task: ${task.name}`, req.ip, req.get('user-agent'));

            res.json({ success: true });
        } catch (error) {
            console.error('Toggle scheduled task error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Run task manually
    scheduledTasksRun: async (req, res) => {
        try {
            const { id } = req.params;
            const task = await scheduledTaskService.getTask(id);

            if (!task) {
                return res.json({ success: false, message: 'Task not found' });
            }

            // Run task asynchronously
            scheduledTaskService.runTaskManually(id, task.user_id).then(result => {
                console.log(`Manual task ${id} completed:`, result.success ? 'success' : 'failed');
            }).catch(err => {
                console.error(`Manual task ${id} error:`, err);
            });

            await logActivity(req.session.userId, 'run_scheduled_task', `Manually ran scheduled task: ${task.name}`, req.ip, req.get('user-agent'));

            res.json({ success: true, message: 'Task execution started' });
        } catch (error) {
            console.error('Run scheduled task error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // View task logs
    scheduledTasksLogs: async (req, res) => {
        try {
            const { id } = req.params;
            const task = await scheduledTaskService.getTask(id);

            if (!task) {
                req.flash('error', 'Task not found');
                return res.redirect('/admin/scheduled-tasks');
            }

            const logs = await scheduledTaskService.getTaskLogs(id, 100);

            res.render('admin/scheduled-tasks/logs', {
                pageTitle: `Task Logs: ${task.name}`,
                task,
                logs
            });
        } catch (error) {
            console.error('Scheduled task logs error:', error);
            req.flash('error', 'Error loading task logs');
            res.redirect('/admin/scheduled-tasks');
        }
    },

    // View all recent logs
    scheduledTasksAllLogs: async (req, res) => {
        try {
            const logs = await scheduledTaskService.getRecentLogs(null, 200);
            const stats = await scheduledTaskService.getTaskStats();

            res.render('admin/scheduled-tasks/all-logs', {
                pageTitle: 'All Task Execution Logs',
                logs,
                stats
            });
        } catch (error) {
            console.error('All scheduled task logs error:', error);
            req.flash('error', 'Error loading logs');
            res.redirect('/admin/scheduled-tasks');
        }
    },

    // ==================== SESSION MANAGEMENT ====================

    // Admin: View all active sessions
    sessionsList: async (req, res) => {
        try {
            const { user_id, ip_address, role } = req.query;

            const sessions = await sessionManagementService.getAllActiveSessions({
                user_id,
                ip_address,
                role
            });

            const stats = await sessionManagementService.getSessionStats();

            // Get users for filter dropdown
            const [users] = await db.query('SELECT id, email, full_name FROM users ORDER BY full_name');

            res.render('admin/sessions/index', {
                pageTitle: 'Active Sessions',
                sessions,
                stats,
                users,
                filters: { user_id, ip_address, role }
            });
        } catch (error) {
            console.error('Sessions list error:', error);
            req.flash('error', 'Error loading sessions');
            res.redirect('/admin/dashboard');
        }
    },

    // Admin: Terminate a specific session
    sessionsTerminate: async (req, res) => {
        try {
            const { id } = req.params;

            await sessionManagementService.adminTerminateSession(id, req.session.userId, 'admin_terminated');
            await logActivity(req.session.userId, 'terminate_session', `Terminated session #${id}`, req.ip, req.get('user-agent'));

            res.json({ success: true, message: 'Session terminated' });
        } catch (error) {
            console.error('Session terminate error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Admin: Terminate all sessions for a user
    sessionsTerminateUser: async (req, res) => {
        try {
            const { userId } = req.params;

            const count = await sessionManagementService.adminTerminateUserSessions(userId, req.session.userId);
            await logActivity(req.session.userId, 'terminate_user_sessions', `Terminated ${count} sessions for user #${userId}`, req.ip, req.get('user-agent'));

            res.json({ success: true, message: `${count} session(s) terminated` });
        } catch (error) {
            console.error('Terminate user sessions error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // User: View own sessions
    mySessions: async (req, res) => {
        try {
            const sessions = await sessionManagementService.getUserSessions(req.session.userId);

            // Mark current session
            const currentSessionToken = req.session.sessionToken;

            res.render('admin/settings/sessions', {
                pageTitle: 'My Sessions',
                activePage: 'security',
                sessions,
                currentSessionToken
            });
        } catch (error) {
            console.error('My sessions error:', error);
            req.flash('error', 'Error loading sessions');
            res.redirect('/admin/dashboard');
        }
    },

    // User: Terminate own session
    mySessionsTerminate: async (req, res) => {
        try {
            const { id } = req.params;

            // Prevent terminating current session through this endpoint
            const session = await sessionManagementService.getSession(id, req.session.userId);
            if (!session) {
                return res.json({ success: false, message: 'Session not found' });
            }

            if (session.session_token === req.session.sessionToken) {
                return res.json({ success: false, message: 'Cannot terminate current session. Use logout instead.' });
            }

            await sessionManagementService.terminateSession(id, req.session.userId, 'user_terminated');
            await logActivity(req.session.userId, 'terminate_own_session', `Terminated own session #${id}`, req.ip, req.get('user-agent'));

            res.json({ success: true, message: 'Session terminated' });
        } catch (error) {
            console.error('Terminate own session error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // User: Terminate all other sessions
    mySessionsTerminateAll: async (req, res) => {
        try {
            const currentSession = await sessionManagementService.getUserSessions(req.session.userId);
            const current = currentSession.find(s => s.session_token === req.session.sessionToken);

            if (!current) {
                return res.json({ success: false, message: 'Current session not found' });
            }

            const count = await sessionManagementService.terminateAllExceptCurrent(req.session.userId, current.id);
            await logActivity(req.session.userId, 'terminate_all_sessions', `Terminated ${count} other sessions`, req.ip, req.get('user-agent'));

            res.json({ success: true, message: `${count} session(s) terminated` });
        } catch (error) {
            console.error('Terminate all sessions error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // ==================== DOMAIN MANAGEMENT ====================

    // Domains List
    domainsList: async (req, res) => {
        try {
            const domains = await domainService.getAllDomains(req.query);
            const stats = await domainService.getDomainStats();

            res.render('admin/domains/index', {
                pageTitle: 'Domain Management',
                activePage: 'domains',
                domains,
                stats,
                filters: req.query,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Domains list error:', error);
            req.flash('error', 'Error loading domains');
            res.redirect('/admin/dashboard');
        }
    },

    // New Domain Form
    domainsNew: async (req, res) => {
        try {
            const [users] = await db.query('SELECT id, full_name, email FROM users ORDER BY full_name');

            res.render('admin/domains/form', {
                pageTitle: 'Add Domain',
                activePage: 'domains',
                domain: null,
                users,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('New domain form error:', error);
            req.flash('error', 'Error loading form');
            res.redirect('/admin/domains');
        }
    },

    // Create Domain
    domainsCreate: async (req, res) => {
        try {
            const { domain_name, user_id, verification_method, dns_provider, registrar, expiry_date } = req.body;

            await domainService.addDomain(user_id || req.session.userId, domain_name, {
                verificationMethod: verification_method,
                dnsProvider: dns_provider,
                registrar,
                expiryDate: expiry_date || null
            });

            await logActivity(req.session.userId, 'domain_added', `Added domain: ${domain_name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Domain added successfully. Please verify ownership.');
            res.redirect('/admin/domains');
        } catch (error) {
            console.error('Create domain error:', error);
            req.flash('error', error.message || 'Error adding domain');
            res.redirect('/admin/domains/new');
        }
    },

    // View Domain
    domainsView: async (req, res) => {
        try {
            const domain = await domainService.getDomain(req.params.id);
            if (!domain) {
                req.flash('error', 'Domain not found');
                return res.redirect('/admin/domains');
            }

            const dnsRecords = await domainService.getDnsRecords(domain.id);
            const instructions = domainService.getVerificationInstructions(domain);

            res.render('admin/domains/view', {
                pageTitle: domain.domain_name,
                activePage: 'domains',
                domain,
                dnsRecords,
                instructions,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('View domain error:', error);
            req.flash('error', 'Error loading domain');
            res.redirect('/admin/domains');
        }
    },

    // Edit Domain Form
    domainsEdit: async (req, res) => {
        try {
            const domain = await domainService.getDomain(req.params.id);
            if (!domain) {
                req.flash('error', 'Domain not found');
                return res.redirect('/admin/domains');
            }

            const [users] = await db.query('SELECT id, full_name, email FROM users ORDER BY full_name');

            res.render('admin/domains/form', {
                pageTitle: 'Edit Domain',
                activePage: 'domains',
                domain,
                users,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Edit domain form error:', error);
            req.flash('error', 'Error loading form');
            res.redirect('/admin/domains');
        }
    },

    // Update Domain
    domainsUpdate: async (req, res) => {
        try {
            const domain = await domainService.getDomain(req.params.id);
            if (!domain) {
                req.flash('error', 'Domain not found');
                return res.redirect('/admin/domains');
            }

            await domainService.updateDomain(req.params.id, domain.user_id, req.body);
            await logActivity(req.session.userId, 'domain_updated', `Updated domain: ${domain.domain_name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Domain updated successfully');
            res.redirect(`/admin/domains/${req.params.id}`);
        } catch (error) {
            console.error('Update domain error:', error);
            req.flash('error', error.message || 'Error updating domain');
            res.redirect(`/admin/domains/${req.params.id}/edit`);
        }
    },

    // Verify Domain
    domainsVerify: async (req, res) => {
        try {
            const domain = await domainService.getDomain(req.params.id);
            if (!domain) {
                return res.json({ success: false, message: 'Domain not found' });
            }

            const result = await domainService.verifyDomain(req.params.id, domain.user_id);
            await logActivity(req.session.userId, 'domain_verify_attempt', `Verification ${result.success ? 'succeeded' : 'failed'} for: ${domain.domain_name}`, req.ip, req.get('user-agent'));

            res.json(result);
        } catch (error) {
            console.error('Verify domain error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Delete Domain
    domainsDelete: async (req, res) => {
        try {
            const domain = await domainService.getDomain(req.params.id);
            if (!domain) {
                req.flash('error', 'Domain not found');
                return res.redirect('/admin/domains');
            }

            await domainService.deleteDomain(req.params.id, domain.user_id);
            await logActivity(req.session.userId, 'domain_deleted', `Deleted domain: ${domain.domain_name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Domain deleted successfully');
            res.redirect('/admin/domains');
        } catch (error) {
            console.error('Delete domain error:', error);
            req.flash('error', 'Error deleting domain');
            res.redirect('/admin/domains');
        }
    },

    // DNS Records Page
    domainsDns: async (req, res) => {
        try {
            const domain = await domainService.getDomain(req.params.id);
            if (!domain) {
                req.flash('error', 'Domain not found');
                return res.redirect('/admin/domains');
            }

            const dnsRecords = await domainService.getDnsRecords(domain.id);

            res.render('admin/domains/dns', {
                pageTitle: `DNS Records - ${domain.domain_name}`,
                activePage: 'domains',
                domain,
                dnsRecords,
                recordTypes: ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV', 'CAA'],
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('DNS records error:', error);
            req.flash('error', 'Error loading DNS records');
            res.redirect('/admin/domains');
        }
    },

    // Add DNS Record
    domainsDnsAdd: async (req, res) => {
        try {
            const domain = await domainService.getDomain(req.params.id);
            if (!domain) {
                req.flash('error', 'Domain not found');
                return res.redirect('/admin/domains');
            }

            const { record_type, name, content, ttl, priority } = req.body;

            await domainService.addDnsRecord(domain.id, domain.user_id, {
                type: record_type,
                name: name || '@',
                content,
                ttl: parseInt(ttl) || 3600,
                priority: priority ? parseInt(priority) : null
            });

            await logActivity(req.session.userId, 'dns_record_added', `Added ${record_type} record for: ${domain.domain_name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'DNS record added successfully');
            res.redirect(`/admin/domains/${req.params.id}/dns`);
        } catch (error) {
            console.error('Add DNS record error:', error);
            req.flash('error', error.message || 'Error adding DNS record');
            res.redirect(`/admin/domains/${req.params.id}/dns`);
        }
    },

    // Delete DNS Record
    domainsDnsDelete: async (req, res) => {
        try {
            const domain = await domainService.getDomain(req.params.id);
            if (!domain) {
                return res.json({ success: false, message: 'Domain not found' });
            }

            const deleted = await domainService.deleteDnsRecord(req.params.recordId, domain.id, domain.user_id);

            if (deleted) {
                await logActivity(req.session.userId, 'dns_record_deleted', `Deleted DNS record for: ${domain.domain_name}`, req.ip, req.get('user-agent'));
                res.json({ success: true });
            } else {
                res.json({ success: false, message: 'Record not found or is system-managed' });
            }
        } catch (error) {
            console.error('Delete DNS record error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // ==================== K8S NAT MANAGEMENT ====================

    // K8s NAT Dashboard
    k8sNatDashboard: async (req, res) => {
        try {
            const stats = await k8sNatService.getNatStats();
            const recentRules = await k8sNatService.getAllNatRules({ limit: 10 });

            res.render('admin/k8s-nat/index', {
                pageTitle: 'Kubernetes NAT Management',
                activePage: 'k8s-nat',
                stats,
                recentRules,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('K8s NAT dashboard error:', error);
            req.flash('error', 'Error loading NAT dashboard');
            res.redirect('/admin/dashboard');
        }
    },

    // NAT Rules List
    k8sNatRulesList: async (req, res) => {
        try {
            const { rule_type, status, user_id } = req.query;
            const filters = {};
            if (rule_type) filters.ruleType = rule_type;
            if (status) filters.status = status;
            if (user_id) filters.userId = user_id;

            const rules = await k8sNatService.getAllNatRules(filters);
            const stats = await k8sNatService.getNatStats();

            // Get users for filter
            const [users] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");

            res.render('admin/k8s-nat/rules', {
                pageTitle: 'NAT Rules',
                activePage: 'k8s-nat',
                rules,
                stats,
                users,
                filters: { rule_type, status, user_id },
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('NAT rules list error:', error);
            req.flash('error', 'Error loading NAT rules');
            res.redirect('/admin/k8s-nat');
        }
    },

    // Create NAT Rule Form
    k8sNatRuleNew: async (req, res) => {
        try {
            const [users] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");

            res.render('admin/k8s-nat/rule-form', {
                pageTitle: 'Create NAT Rule',
                activePage: 'k8s-nat',
                rule: null,
                users,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('NAT rule form error:', error);
            req.flash('error', 'Error loading form');
            res.redirect('/admin/k8s-nat/rules');
        }
    },

    // Create NAT Rule
    k8sNatRuleCreate: async (req, res) => {
        try {
            const { user_id, name, description, namespace, rule_type, protocol,
                    source_type, source_name, source_port, source_ip, source_cidr,
                    dest_type, dest_name, dest_port, dest_ip, dest_cidr,
                    external_port, external_ip, node_port } = req.body;

            const rule = await k8sNatService.createNatRule(user_id, {
                name,
                description,
                namespace: namespace || 'default',
                ruleType: rule_type,
                protocol: protocol || 'TCP',
                sourceType: source_type,
                sourceName: source_name,
                sourcePort: source_port ? parseInt(source_port) : null,
                sourceIp: source_ip,
                sourceCidr: source_cidr,
                destType: dest_type,
                destName: dest_name,
                destPort: parseInt(dest_port),
                destIp: dest_ip,
                destCidr: dest_cidr,
                externalPort: external_port ? parseInt(external_port) : null,
                externalIp: external_ip,
                nodePort: node_port ? parseInt(node_port) : null
            });

            await k8sNatService.logActivity(req.session.userId, rule.id, rule_type, 'created', `Created NAT rule: ${name}`, req.ip);
            await logActivity(req.session.userId, 'k8s_nat_rule_created', `Created NAT rule: ${name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'NAT rule created successfully');
            res.redirect('/admin/k8s-nat/rules');
        } catch (error) {
            console.error('Create NAT rule error:', error);
            req.flash('error', error.message || 'Error creating NAT rule');
            res.redirect('/admin/k8s-nat/rules/new');
        }
    },

    // View NAT Rule
    k8sNatRuleView: async (req, res) => {
        try {
            const rule = await k8sNatService.getNatRule(req.params.id);
            if (!rule) {
                req.flash('error', 'NAT rule not found');
                return res.redirect('/admin/k8s-nat/rules');
            }

            // Get owner details
            const [owner] = await db.query('SELECT id, full_name, email FROM users WHERE id = ?', [rule.user_id]);

            res.render('admin/k8s-nat/rule-view', {
                pageTitle: `NAT Rule: ${rule.name}`,
                activePage: 'k8s-nat',
                rule,
                owner: owner[0],
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('View NAT rule error:', error);
            req.flash('error', 'Error loading NAT rule');
            res.redirect('/admin/k8s-nat/rules');
        }
    },

    // Edit NAT Rule Form
    k8sNatRuleEdit: async (req, res) => {
        try {
            const rule = await k8sNatService.getNatRule(req.params.id);
            if (!rule) {
                req.flash('error', 'NAT rule not found');
                return res.redirect('/admin/k8s-nat/rules');
            }

            const [users] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");

            res.render('admin/k8s-nat/rule-form', {
                pageTitle: `Edit NAT Rule: ${rule.name}`,
                activePage: 'k8s-nat',
                rule,
                users,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Edit NAT rule error:', error);
            req.flash('error', 'Error loading NAT rule');
            res.redirect('/admin/k8s-nat/rules');
        }
    },

    // Update NAT Rule
    k8sNatRuleUpdate: async (req, res) => {
        try {
            const rule = await k8sNatService.getNatRule(req.params.id);
            if (!rule) {
                req.flash('error', 'NAT rule not found');
                return res.redirect('/admin/k8s-nat/rules');
            }

            const { name, description, namespace, protocol,
                    source_name, source_port, source_ip, source_cidr,
                    dest_name, dest_port, dest_ip, dest_cidr,
                    external_port, external_ip, node_port, is_enabled } = req.body;

            await k8sNatService.updateNatRule(req.params.id, rule.user_id, {
                name,
                description,
                namespace,
                protocol,
                source_name,
                source_port: source_port ? parseInt(source_port) : null,
                source_ip,
                source_cidr,
                dest_name,
                dest_port: parseInt(dest_port),
                dest_ip,
                dest_cidr,
                external_port: external_port ? parseInt(external_port) : null,
                external_ip,
                node_port: node_port ? parseInt(node_port) : null,
                is_enabled: is_enabled === 'on' ? 1 : 0
            });

            await k8sNatService.logActivity(req.session.userId, req.params.id, rule.rule_type, 'updated', `Updated NAT rule: ${name}`, req.ip);
            await logActivity(req.session.userId, 'k8s_nat_rule_updated', `Updated NAT rule: ${name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'NAT rule updated successfully');
            res.redirect('/admin/k8s-nat/rules');
        } catch (error) {
            console.error('Update NAT rule error:', error);
            req.flash('error', error.message || 'Error updating NAT rule');
            res.redirect(`/admin/k8s-nat/rules/${req.params.id}/edit`);
        }
    },

    // Toggle NAT Rule
    k8sNatRuleToggle: async (req, res) => {
        try {
            const rule = await k8sNatService.getNatRule(req.params.id);
            if (!rule) {
                return res.json({ success: false, message: 'NAT rule not found' });
            }

            const newState = await k8sNatService.toggleNatRule(req.params.id, rule.user_id);
            await k8sNatService.logActivity(req.session.userId, req.params.id, rule.rule_type, newState ? 'enabled' : 'disabled', `Rule toggled`, req.ip);

            res.json({ success: true, enabled: newState });
        } catch (error) {
            console.error('Toggle NAT rule error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Apply NAT Rule
    k8sNatRuleApply: async (req, res) => {
        try {
            const rule = await k8sNatService.getNatRule(req.params.id);
            if (!rule) {
                return res.json({ success: false, message: 'NAT rule not found' });
            }

            const result = await k8sNatService.applyNatRule(req.params.id, rule.user_id);
            await k8sNatService.logActivity(req.session.userId, req.params.id, rule.rule_type, 'applied', `Rule applied`, req.ip);

            res.json({ success: true, result });
        } catch (error) {
            console.error('Apply NAT rule error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Delete NAT Rule
    k8sNatRuleDelete: async (req, res) => {
        try {
            const rule = await k8sNatService.getNatRule(req.params.id);
            if (!rule) {
                req.flash('error', 'NAT rule not found');
                return res.redirect('/admin/k8s-nat/rules');
            }

            await k8sNatService.deleteNatRule(req.params.id, rule.user_id);
            await k8sNatService.logActivity(req.session.userId, req.params.id, rule.rule_type, 'deleted', `Deleted NAT rule: ${rule.name}`, req.ip);
            await logActivity(req.session.userId, 'k8s_nat_rule_deleted', `Deleted NAT rule: ${rule.name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'NAT rule deleted successfully');
            res.redirect('/admin/k8s-nat/rules');
        } catch (error) {
            console.error('Delete NAT rule error:', error);
            req.flash('error', 'Error deleting NAT rule');
            res.redirect('/admin/k8s-nat/rules');
        }
    },

    // Port Forwards List
    k8sPortForwardsList: async (req, res) => {
        try {
            const [forwards] = await db.query(`
                SELECT pf.*, u.full_name as owner_name, u.email as owner_email
                FROM k8s_port_forwards pf
                JOIN users u ON pf.user_id = u.id
                ORDER BY pf.created_at DESC
            `);

            const [users] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");

            res.render('admin/k8s-nat/port-forwards', {
                pageTitle: 'Port Forwards',
                activePage: 'k8s-nat',
                forwards,
                users,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Port forwards list error:', error);
            req.flash('error', 'Error loading port forwards');
            res.redirect('/admin/k8s-nat');
        }
    },

    // Stop Port Forward
    k8sPortForwardStop: async (req, res) => {
        try {
            const [forward] = await db.query('SELECT * FROM k8s_port_forwards WHERE id = ?', [req.params.id]);
            if (forward.length === 0) {
                return res.json({ success: false, message: 'Port forward not found' });
            }

            await k8sNatService.stopPortForward(req.params.id, forward[0].user_id);
            await k8sNatService.logActivity(req.session.userId, req.params.id, 'port_forward', 'stopped', `Port forward stopped`, req.ip);

            res.json({ success: true });
        } catch (error) {
            console.error('Stop port forward error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Ingress Rules List
    k8sIngressRulesList: async (req, res) => {
        try {
            const [rules] = await db.query(`
                SELECT ir.*, u.full_name as owner_name, u.email as owner_email
                FROM k8s_ingress_rules ir
                JOIN users u ON ir.user_id = u.id
                ORDER BY ir.created_at DESC
            `);

            // Parse JSON fields
            const parsedRules = rules.map(rule => ({
                ...rule,
                tls_hosts: JSON.parse(rule.tls_hosts || '[]'),
                rules: JSON.parse(rule.rules || '[]'),
                annotations: JSON.parse(rule.annotations || '{}')
            }));

            res.render('admin/k8s-nat/ingress', {
                pageTitle: 'Ingress Rules',
                activePage: 'k8s-nat',
                rules: parsedRules,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Ingress rules list error:', error);
            req.flash('error', 'Error loading ingress rules');
            res.redirect('/admin/k8s-nat');
        }
    },

    // Create Ingress Rule Form
    k8sIngressRuleNew: async (req, res) => {
        try {
            const [users] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");

            res.render('admin/k8s-nat/ingress-form', {
                pageTitle: 'Create Ingress Rule',
                activePage: 'k8s-nat',
                rule: null,
                users,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Ingress form error:', error);
            req.flash('error', 'Error loading form');
            res.redirect('/admin/k8s-nat/ingress');
        }
    },

    // Create Ingress Rule
    k8sIngressRuleCreate: async (req, res) => {
        try {
            const { user_id, name, description, namespace, ingress_class,
                    tls_enabled, tls_secret_name, tls_hosts,
                    rules, annotations } = req.body;

            const parsedRules = typeof rules === 'string' ? JSON.parse(rules) : (rules || []);
            const parsedAnnotations = typeof annotations === 'string' ? JSON.parse(annotations) : (annotations || {});
            const parsedTlsHosts = typeof tls_hosts === 'string' ? tls_hosts.split(',').map(h => h.trim()).filter(h => h) : (tls_hosts || []);

            await k8sNatService.createIngressRule(user_id, {
                name,
                description,
                namespace: namespace || 'default',
                ingressClass: ingress_class || 'nginx',
                tlsEnabled: tls_enabled === 'on',
                tlsSecretName: tls_secret_name,
                tlsHosts: parsedTlsHosts,
                rules: parsedRules,
                annotations: parsedAnnotations
            });

            await logActivity(req.session.userId, 'k8s_ingress_created', `Created ingress rule: ${name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Ingress rule created successfully');
            res.redirect('/admin/k8s-nat/ingress');
        } catch (error) {
            console.error('Create ingress rule error:', error);
            req.flash('error', error.message || 'Error creating ingress rule');
            res.redirect('/admin/k8s-nat/ingress/new');
        }
    },

    // Network Policies List
    k8sNetworkPoliciesList: async (req, res) => {
        try {
            const [policies] = await db.query(`
                SELECT np.*, u.full_name as owner_name, u.email as owner_email
                FROM k8s_network_policies np
                JOIN users u ON np.user_id = u.id
                ORDER BY np.created_at DESC
            `);

            // Parse JSON fields
            const parsedPolicies = policies.map(policy => ({
                ...policy,
                pod_selector: JSON.parse(policy.pod_selector || '{}'),
                ingress_rules: JSON.parse(policy.ingress_rules || '[]'),
                egress_rules: JSON.parse(policy.egress_rules || '[]')
            }));

            res.render('admin/k8s-nat/network-policies', {
                pageTitle: 'Network Policies',
                activePage: 'k8s-nat',
                policies: parsedPolicies,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Network policies list error:', error);
            req.flash('error', 'Error loading network policies');
            res.redirect('/admin/k8s-nat');
        }
    },

    // NAT Activity Log
    k8sNatActivityLog: async (req, res) => {
        try {
            const { page = 1, user_id, rule_type, action } = req.query;
            const limit = 50;
            const offset = (page - 1) * limit;

            let whereClause = '1=1';
            const params = [];

            if (user_id) {
                whereClause += ' AND nal.user_id = ?';
                params.push(user_id);
            }
            if (rule_type) {
                whereClause += ' AND nal.rule_type = ?';
                params.push(rule_type);
            }
            if (action) {
                whereClause += ' AND nal.action = ?';
                params.push(action);
            }

            const [logs] = await db.query(`
                SELECT nal.*, u.full_name as user_name, u.email as user_email
                FROM k8s_nat_activity_log nal
                JOIN users u ON nal.user_id = u.id
                WHERE ${whereClause}
                ORDER BY nal.created_at DESC
                LIMIT ? OFFSET ?
            `, [...params, limit, offset]);

            const [[{ total }]] = await db.query(`
                SELECT COUNT(*) as total FROM k8s_nat_activity_log nal WHERE ${whereClause}
            `, params);

            const [users] = await db.query("SELECT id, full_name, email FROM users ORDER BY full_name");

            res.render('admin/k8s-nat/activity-log', {
                pageTitle: 'NAT Activity Log',
                activePage: 'k8s-nat',
                logs,
                users,
                filters: { user_id, rule_type, action },
                pagination: {
                    current: parseInt(page),
                    total: Math.ceil(total / limit),
                    hasNext: offset + limit < total,
                    hasPrev: page > 1
                },
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('NAT activity log error:', error);
            req.flash('error', 'Error loading activity log');
            res.redirect('/admin/k8s-nat');
        }
    },

    // ==================== SSL CERTIFICATE MANAGER ====================

    // SSL Dashboard
    sslDashboard: async (req, res) => {
        try {
            const stats = await sslCertificateService.getCertificateStats();
            const expiringCerts = await sslCertificateService.getExpiringCertificates(30);
            const recentCerts = await sslCertificateService.getAllCertificates({ limit: 10 });

            res.render('admin/ssl/index', {
                pageTitle: 'SSL Certificate Manager',
                activePage: 'ssl',
                stats,
                expiringCerts,
                recentCerts,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('SSL dashboard error:', error);
            req.flash('error', 'Error loading SSL dashboard');
            res.redirect('/admin/dashboard');
        }
    },

    // SSL Certificates List
    sslCertificatesList: async (req, res) => {
        try {
            const { status, cert_type, user_id } = req.query;
            const filters = {};
            if (status) filters.status = status;
            if (cert_type) filters.certType = cert_type;
            if (user_id) filters.userId = user_id;

            const certificates = await sslCertificateService.getAllCertificates(filters);
            const stats = await sslCertificateService.getCertificateStats();

            const [users] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");

            res.render('admin/ssl/certificates', {
                pageTitle: 'SSL Certificates',
                activePage: 'ssl',
                certificates,
                stats,
                users,
                filters: { status, cert_type, user_id },
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('SSL certificates list error:', error);
            req.flash('error', 'Error loading certificates');
            res.redirect('/admin/ssl');
        }
    },

    // New Certificate Form
    sslCertificateNew: async (req, res) => {
        try {
            const [users] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name");
            const [domains] = await db.query("SELECT id, domain_name, user_id FROM domains WHERE is_verified = 1 ORDER BY domain_name");

            res.render('admin/ssl/certificate-form', {
                pageTitle: 'Add SSL Certificate',
                activePage: 'ssl',
                certificate: null,
                users,
                domains,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('New certificate form error:', error);
            req.flash('error', 'Error loading form');
            res.redirect('/admin/ssl/certificates');
        }
    },

    // Create Certificate
    sslCertificateCreate: async (req, res) => {
        try {
            const { user_id, domain_id, name, common_name, san_domains, cert_type,
                    certificate, private_key, ca_bundle, auto_renew, challenge_type } = req.body;

            let certData = {
                name,
                commonName: common_name,
                sanDomains: san_domains ? san_domains.split(',').map(d => d.trim()).filter(d => d) : [],
                certType: cert_type || 'lets_encrypt',
                domainId: domain_id || null,
                autoRenew: auto_renew === 'on',
                challengeType: challenge_type || 'http-01',
                status: 'pending'
            };

            // If custom certificate uploaded, parse it
            if (certificate && private_key) {
                try {
                    const parsed = sslCertificateService.parseCertificate(certificate);
                    certData = {
                        ...certData,
                        certificate,
                        privateKey: private_key,
                        caBundle: ca_bundle || null,
                        issuer: parsed.issuer,
                        issuerOrganization: parsed.issuerOrganization,
                        validFrom: parsed.validFrom,
                        validTo: parsed.validTo,
                        serialNumber: parsed.serialNumber,
                        fingerprint: parsed.fingerprint,
                        sanDomains: parsed.sanDomains.length > 0 ? parsed.sanDomains : certData.sanDomains,
                        status: 'active'
                    };

                    // Verify key pair matches
                    if (!sslCertificateService.verifyKeyPair(certificate, private_key)) {
                        throw new Error('Private key does not match certificate');
                    }
                } catch (parseError) {
                    req.flash('error', `Certificate parsing error: ${parseError.message}`);
                    return res.redirect('/admin/ssl/certificates/new');
                }
            }

            await sslCertificateService.createCertificate(user_id, certData);
            await logActivity(req.session.userId, 'ssl_cert_created', `Created SSL certificate: ${name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'SSL certificate created successfully');
            res.redirect('/admin/ssl/certificates');
        } catch (error) {
            console.error('Create certificate error:', error);
            req.flash('error', error.message || 'Error creating certificate');
            res.redirect('/admin/ssl/certificates/new');
        }
    },

    // View Certificate
    sslCertificateView: async (req, res) => {
        try {
            const certificate = await sslCertificateService.getCertificate(req.params.id);
            if (!certificate) {
                req.flash('error', 'Certificate not found');
                return res.redirect('/admin/ssl/certificates');
            }

            const [owner] = await db.query('SELECT id, full_name, email FROM users WHERE id = ?', [certificate.user_id]);
            const renewalHistory = await sslCertificateService.getRenewalHistory(certificate.id);

            res.render('admin/ssl/certificate-view', {
                pageTitle: `SSL Certificate: ${certificate.name}`,
                activePage: 'ssl',
                certificate,
                owner: owner[0],
                renewalHistory,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('View certificate error:', error);
            req.flash('error', 'Error loading certificate');
            res.redirect('/admin/ssl/certificates');
        }
    },

    // Renew Certificate
    sslCertificateRenew: async (req, res) => {
        try {
            const certificate = await sslCertificateService.getCertificate(req.params.id);
            if (!certificate) {
                return res.json({ success: false, message: 'Certificate not found' });
            }

            await sslCertificateService.renewCertificate(certificate.id);
            await logActivity(req.session.userId, 'ssl_cert_renewed', `Renewed SSL certificate: ${certificate.name}`, req.ip, req.get('user-agent'));

            res.json({ success: true, message: 'Certificate renewal initiated' });
        } catch (error) {
            console.error('Renew certificate error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Delete Certificate
    sslCertificateDelete: async (req, res) => {
        try {
            const certificate = await sslCertificateService.getCertificate(req.params.id);
            if (!certificate) {
                req.flash('error', 'Certificate not found');
                return res.redirect('/admin/ssl/certificates');
            }

            await sslCertificateService.deleteCertificate(certificate.id, certificate.user_id);
            await logActivity(req.session.userId, 'ssl_cert_deleted', `Deleted SSL certificate: ${certificate.name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Certificate deleted successfully');
            res.redirect('/admin/ssl/certificates');
        } catch (error) {
            console.error('Delete certificate error:', error);
            req.flash('error', 'Error deleting certificate');
            res.redirect('/admin/ssl/certificates');
        }
    },

    // Check Remote Certificate
    sslCheckRemote: async (req, res) => {
        try {
            const { hostname, port } = req.body;
            const result = await sslCertificateService.checkRemoteCertificate(hostname, parseInt(port) || 443);

            res.json(result);
        } catch (error) {
            console.error('Check remote certificate error:', error);
            res.json({ valid: false, error: error.message });
        }
    },

    // Expiring Certificates
    sslExpiringList: async (req, res) => {
        try {
            const days = parseInt(req.query.days) || 30;
            const certificates = await sslCertificateService.getExpiringCertificates(days);

            res.render('admin/ssl/expiring', {
                pageTitle: 'Expiring Certificates',
                activePage: 'ssl',
                certificates,
                days,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Expiring certificates error:', error);
            req.flash('error', 'Error loading expiring certificates');
            res.redirect('/admin/ssl');
        }
    },

    // ACME Accounts
    sslAcmeAccounts: async (req, res) => {
        try {
            const [accounts] = await db.query(`
                SELECT a.*, u.full_name as owner_name, u.email as owner_email
                FROM acme_accounts a
                JOIN users u ON a.user_id = u.id
                ORDER BY a.created_at DESC
            `);

            res.render('admin/ssl/acme-accounts', {
                pageTitle: 'ACME Accounts',
                activePage: 'ssl',
                accounts,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('ACME accounts error:', error);
            req.flash('error', 'Error loading ACME accounts');
            res.redirect('/admin/ssl');
        }
    },

    // SSL Renewal Log
    sslRenewalLog: async (req, res) => {
        try {
            const { page = 1, action, cert_id } = req.query;
            const limit = 50;
            const offset = (page - 1) * limit;

            let whereClause = '1=1';
            const params = [];

            if (action) {
                whereClause += ' AND l.action = ?';
                params.push(action);
            }
            if (cert_id) {
                whereClause += ' AND l.certificate_id = ?';
                params.push(cert_id);
            }

            const [logs] = await db.query(`
                SELECT l.*, c.name as cert_name, c.common_name
                FROM ssl_renewal_log l
                JOIN ssl_certificates c ON l.certificate_id = c.id
                WHERE ${whereClause}
                ORDER BY l.created_at DESC
                LIMIT ? OFFSET ?
            `, [...params, limit, offset]);

            const [[{ total }]] = await db.query(`
                SELECT COUNT(*) as total FROM ssl_renewal_log l WHERE ${whereClause}
            `, params);

            res.render('admin/ssl/renewal-log', {
                pageTitle: 'SSL Renewal Log',
                activePage: 'ssl',
                logs,
                filters: { action, cert_id },
                pagination: {
                    current: parseInt(page),
                    total: Math.ceil(total / limit),
                    hasNext: offset + limit < total,
                    hasPrev: page > 1
                },
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('SSL renewal log error:', error);
            req.flash('error', 'Error loading renewal log');
            res.redirect('/admin/ssl');
        }
    },

    // ==================== API KEY MANAGEMENT ====================

    // API Keys Dashboard
    apiKeysDashboard: async (req, res) => {
        try {
            const stats = await apiKeyService.getApiKeyStats();
            const recentUsage = await apiKeyService.getRecentUsage(20);
            const keys = await apiKeyService.getAllApiKeys({ limit: 10 });

            res.render('admin/api-keys/index', {
                pageTitle: 'API Key Management',
                activePage: 'api-keys',
                stats,
                recentUsage,
                keys,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('API Keys dashboard error:', error);
            req.flash('error', 'Error loading API keys dashboard');
            res.redirect('/admin/dashboard');
        }
    },

    // API Keys List
    apiKeysList: async (req, res) => {
        try {
            const { status, search, user_id } = req.query;
            const keys = await apiKeyService.getAllApiKeys({ status, search, userId: user_id });
            const [users] = await db.query("SELECT id, full_name, email FROM users ORDER BY full_name");

            res.render('admin/api-keys/list', {
                pageTitle: 'All API Keys',
                activePage: 'api-keys',
                keys,
                users,
                filters: { status, search, user_id },
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('API Keys list error:', error);
            req.flash('error', 'Error loading API keys');
            res.redirect('/admin/api-keys');
        }
    },

    // API Key Details
    apiKeyView: async (req, res) => {
        try {
            const key = await apiKeyService.adminGetKeyDetails(req.params.id);

            if (!key) {
                req.flash('error', 'API key not found');
                return res.redirect('/admin/api-keys');
            }

            res.render('admin/api-keys/view', {
                pageTitle: 'API Key Details',
                activePage: 'api-keys',
                key,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('API Key view error:', error);
            req.flash('error', 'Error loading API key details');
            res.redirect('/admin/api-keys');
        }
    },

    // Revoke API Key
    apiKeyRevoke: async (req, res) => {
        try {
            const success = await apiKeyService.adminRevokeKey(req.params.id);

            if (success) {
                await logActivity(req.session.userId, 'api_key_revoked', `Revoked API key #${req.params.id}`, req.ip, req.get('user-agent'));
                req.flash('success', 'API key revoked successfully');
            } else {
                req.flash('error', 'Failed to revoke API key');
            }

            res.redirect('/admin/api-keys');
        } catch (error) {
            console.error('Revoke API key error:', error);
            req.flash('error', 'Error revoking API key');
            res.redirect('/admin/api-keys');
        }
    },

    // Delete API Key
    apiKeyDelete: async (req, res) => {
        try {
            const success = await apiKeyService.adminDeleteKey(req.params.id);

            if (success) {
                await logActivity(req.session.userId, 'api_key_deleted', `Deleted API key #${req.params.id}`, req.ip, req.get('user-agent'));
                req.flash('success', 'API key deleted successfully');
            } else {
                req.flash('error', 'Failed to delete API key');
            }

            res.redirect('/admin/api-keys');
        } catch (error) {
            console.error('Delete API key error:', error);
            req.flash('error', 'Error deleting API key');
            res.redirect('/admin/api-keys');
        }
    },

    // API Usage Logs
    apiUsageLogs: async (req, res) => {
        try {
            const logs = await apiKeyService.getRecentUsage(100);

            res.render('admin/api-keys/usage-logs', {
                pageTitle: 'API Usage Logs',
                activePage: 'api-keys',
                logs,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('API usage logs error:', error);
            req.flash('error', 'Error loading usage logs');
            res.redirect('/admin/api-keys');
        }
    },

    // API Scopes List
    apiScopesList: async (req, res) => {
        try {
            const scopes = await apiKeyService.getAvailableScopes();

            res.render('admin/api-keys/scopes', {
                pageTitle: 'API Scopes',
                activePage: 'api-keys',
                scopes,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('API scopes list error:', error);
            req.flash('error', 'Error loading scopes');
            res.redirect('/admin/api-keys');
        }
    },

    // ==================== WEBHOOK MANAGEMENT ====================

    // Webhooks Dashboard
    webhooksDashboard: async (req, res) => {
        try {
            const stats = await webhookService.getWebhookStats();
            const recentDeliveries = await webhookService.getRecentDeliveries(20);
            const webhooks = await webhookService.getAllWebhooks({ limit: 10 });

            res.render('admin/webhooks/index', {
                pageTitle: 'Webhook Management',
                activePage: 'webhooks',
                stats,
                recentDeliveries,
                webhooks,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Webhooks dashboard error:', error);
            req.flash('error', 'Error loading webhooks dashboard');
            res.redirect('/admin/dashboard');
        }
    },

    // Webhooks List
    webhooksList: async (req, res) => {
        try {
            const { user_id, is_active } = req.query;
            const webhooks = await webhookService.getAllWebhooks({
                userId: user_id,
                isActive: is_active !== undefined ? is_active === '1' : undefined
            });
            const [users] = await db.query("SELECT id, full_name, email FROM users ORDER BY full_name");

            res.render('admin/webhooks/list', {
                pageTitle: 'All Webhooks',
                activePage: 'webhooks',
                webhooks,
                users,
                filters: { user_id, is_active },
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Webhooks list error:', error);
            req.flash('error', 'Error loading webhooks');
            res.redirect('/admin/webhooks');
        }
    },

    // Webhook Deliveries
    webhookDeliveries: async (req, res) => {
        try {
            const deliveries = await webhookService.getRecentDeliveries(100);

            res.render('admin/webhooks/deliveries', {
                pageTitle: 'Webhook Deliveries',
                activePage: 'webhooks',
                deliveries,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Webhook deliveries error:', error);
            req.flash('error', 'Error loading deliveries');
            res.redirect('/admin/webhooks');
        }
    },

    // Event Types
    webhookEventTypes: async (req, res) => {
        try {
            const eventTypes = await webhookService.getEventTypes();

            res.render('admin/webhooks/event-types', {
                pageTitle: 'Webhook Event Types',
                activePage: 'webhooks',
                eventTypes,
                messages: {
                    success: req.flash('success'),
                    error: req.flash('error')
                }
            });
        } catch (error) {
            console.error('Event types error:', error);
            req.flash('error', 'Error loading event types');
            res.redirect('/admin/webhooks');
        }
    },

    // Delete Webhook (Admin)
    webhookDelete: async (req, res) => {
        try {
            const success = await webhookService.adminDeleteWebhook(req.params.id);

            if (success) {
                await logActivity(req.session.userId, 'webhook_deleted', `Deleted webhook #${req.params.id}`, req.ip, req.get('user-agent'));
                req.flash('success', 'Webhook deleted successfully');
            } else {
                req.flash('error', 'Failed to delete webhook');
            }

            res.redirect('/admin/webhooks/list');
        } catch (error) {
            console.error('Delete webhook error:', error);
            req.flash('error', 'Error deleting webhook');
            res.redirect('/admin/webhooks/list');
        }
    },

    // Process Webhook Retries (manual trigger)
    webhookProcessRetries: async (req, res) => {
        try {
            const count = await webhookService.processRetries();
            res.json({ success: true, processed: count });
        } catch (error) {
            console.error('Process retries error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // =====================
    // Backup Management (Admin)
    // =====================

    // Backup Dashboard
    backupDashboard: async (req, res) => {
        try {
            const stats = await backupService.getAdminBackupStats();

            res.render('admin/backups/index', {
                pageTitle: 'Backup Management',
                activePage: 'backups',
                stats,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Backup dashboard error:', error);
            req.flash('error', 'Error loading backup dashboard');
            res.redirect('/admin/dashboard');
        }
    },

    // All Backups List
    backupsList: async (req, res) => {
        try {
            // Get all backups with user info
            const [backups] = await db.query(`
                SELECT b.*, u.email as user_email, bs.name as schedule_name
                FROM backups b
                JOIN users u ON b.user_id = u.id
                LEFT JOIN backup_schedules bs ON b.schedule_id = bs.id
                ORDER BY b.created_at DESC
                LIMIT 100
            `);

            res.render('admin/backups/list', {
                pageTitle: 'All Backups',
                activePage: 'backups-list',
                backups,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Backups list error:', error);
            req.flash('error', 'Error loading backups');
            res.redirect('/admin/backups');
        }
    },

    // All Schedules
    backupSchedules: async (req, res) => {
        try {
            const [schedules] = await db.query(`
                SELECT bs.*, u.email as user_email,
                       (SELECT COUNT(*) FROM backups WHERE schedule_id = bs.id) as backup_count,
                       (SELECT MAX(created_at) FROM backups WHERE schedule_id = bs.id) as last_backup_at
                FROM backup_schedules bs
                JOIN users u ON bs.user_id = u.id
                ORDER BY bs.created_at DESC
            `);

            res.render('admin/backups/schedules', {
                pageTitle: 'Backup Schedules',
                activePage: 'backup-schedules',
                schedules,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Backup schedules error:', error);
            req.flash('error', 'Error loading schedules');
            res.redirect('/admin/backups');
        }
    },

    // Storage Providers
    backupStorageProviders: async (req, res) => {
        try {
            const [providers] = await db.query(`
                SELECT sp.*, u.email as user_email
                FROM backup_storage_providers sp
                JOIN users u ON sp.user_id = u.id
                ORDER BY sp.created_at DESC
            `);

            res.render('admin/backups/storage-providers', {
                pageTitle: 'Storage Providers',
                activePage: 'backup-storage',
                providers,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Storage providers error:', error);
            req.flash('error', 'Error loading storage providers');
            res.redirect('/admin/backups');
        }
    },

    // Restore Operations
    backupRestores: async (req, res) => {
        try {
            const [restores] = await db.query(`
                SELECT r.*, u.email as user_email, b.backup_name, b.source_type, b.source_name
                FROM backup_restores r
                JOIN users u ON r.user_id = u.id
                JOIN backups b ON r.backup_id = b.id
                ORDER BY r.created_at DESC
                LIMIT 100
            `);

            res.render('admin/backups/restores', {
                pageTitle: 'Restore Operations',
                activePage: 'backup-restores',
                restores,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Restore operations error:', error);
            req.flash('error', 'Error loading restore operations');
            res.redirect('/admin/backups');
        }
    },

    // Backup Logs
    backupLogs: async (req, res) => {
        try {
            const [logs] = await db.query(`
                SELECT l.*, u.email as user_email
                FROM backup_logs l
                JOIN users u ON l.user_id = u.id
                ORDER BY l.created_at DESC
                LIMIT 200
            `);

            res.render('admin/backups/logs', {
                pageTitle: 'Backup Logs',
                activePage: 'backup-logs',
                logs,
                messages: { success: req.flash('success'), error: req.flash('error') }
            });
        } catch (error) {
            console.error('Backup logs error:', error);
            req.flash('error', 'Error loading backup logs');
            res.redirect('/admin/backups');
        }
    },

    // Delete Backup (Admin)
    backupDelete: async (req, res) => {
        try {
            const backupId = req.params.id;

            // Get backup info first
            const [backup] = await db.query('SELECT user_id FROM backups WHERE id = ?', [backupId]);
            if (backup.length === 0) {
                req.flash('error', 'Backup not found');
                return res.redirect('/admin/backups/list');
            }

            await backupService.deleteBackup(backupId, backup[0].user_id);
            await logActivity(req.session.userId, 'backup_deleted', `Deleted backup #${backupId}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Backup deleted successfully');
            res.redirect('/admin/backups/list');
        } catch (error) {
            console.error('Delete backup error:', error);
            req.flash('error', 'Error deleting backup: ' + error.message);
            res.redirect('/admin/backups/list');
        }
    },

    // Run Retention Cleanup
    backupRunRetention: async (req, res) => {
        try {
            await backupService.applyRetentionPolicies();
            const expiredCount = await backupService.cleanupExpiredBackups();

            res.json({ success: true, message: `Retention policies applied. ${expiredCount} expired backups cleaned up.` });
        } catch (error) {
            console.error('Retention cleanup error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Toggle Schedule (Admin)
    backupToggleSchedule: async (req, res) => {
        try {
            const scheduleId = req.params.id;
            const { active } = req.body;

            // Get schedule user_id first
            const [schedule] = await db.query('SELECT user_id FROM backup_schedules WHERE id = ?', [scheduleId]);
            if (schedule.length === 0) {
                return res.json({ success: false, message: 'Schedule not found' });
            }

            await backupService.toggleSchedule(scheduleId, schedule[0].user_id, active === 'true');
            res.json({ success: true });
        } catch (error) {
            console.error('Toggle schedule error:', error);
            res.json({ success: false, message: error.message });
        }
    }
};

module.exports = adminController;

