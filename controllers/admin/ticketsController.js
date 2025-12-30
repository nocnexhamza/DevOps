const db = require('../../config/database');
const { ImapService, fetchSupportEmails } = require('../../services/imapService');
const { sendEmail } = require('../../services/emailService');

// Helper for activity logging
async function logActivity(userId, action, details, ip, userAgent) {
    try {
        await db.query(
            'INSERT INTO activity_logs (user_id, action, details, ip_address, user_agent) VALUES (?, ?, ?, ?, ?)',
            [userId, action, details, ip, userAgent]
        );
    } catch (err) {
        console.error('Activity log error:', err);
    }
}

module.exports = {
    // List all tickets
    index: async (req, res) => {
        try {
            const { status, department, search, page = 1 } = req.query;
            const limit = 20;
            const offset = (page - 1) * limit;

            let query = `
                SELECT t.*, d.name as department_name, d.slug as department_slug,
                       u.full_name as client_name, a.full_name as assigned_name,
                       (SELECT COUNT(*) FROM ticket_messages WHERE ticket_id = t.id) as message_count
                FROM tickets t
                LEFT JOIN departments d ON t.department_id = d.id
                LEFT JOIN users u ON t.user_id = u.id
                LEFT JOIN admin_users a ON t.assigned_to = a.id
                WHERE 1=1
            `;
            const params = [];

            if (status && status !== 'all') {
                query += ' AND t.status = ?';
                params.push(status);
            }

            if (department) {
                query += ' AND d.slug = ?';
                params.push(department);
            }

            if (search) {
                query += ' AND (t.ticket_number LIKE ? OR t.subject LIKE ? OR t.from_email LIKE ?)';
                params.push(`%${search}%`, `%${search}%`, `%${search}%`);
            }

            query += ' ORDER BY t.updated_at DESC LIMIT ? OFFSET ?';
            params.push(limit, offset);

            const [tickets] = await db.query(query, params);

            // Get counts
            const [counts] = await db.query(`
                SELECT
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open,
                    SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
                    SUM(CASE WHEN status = 'awaiting_reply' THEN 1 ELSE 0 END) as awaiting_reply,
                    SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) as resolved,
                    SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) as closed
                FROM tickets
            `);

            // Get departments
            const [departments] = await db.query('SELECT * FROM departments WHERE is_active = TRUE');

            res.render('admin/tickets/index', {
                pageTitle: 'Support Tickets',
                activePage: 'tickets',
                tickets,
                counts: counts[0],
                departments,
                filters: { status, department, search },
                currentPage: parseInt(page),
                openTickets: counts[0].open || 0
            });

        } catch (err) {
            console.error('Tickets list error:', err);
            req.flash('error', 'Error loading tickets');
            res.redirect('/admin/dashboard');
        }
    },

    // View single ticket
    view: async (req, res) => {
        try {
            const ticketId = req.params.id;

            const [tickets] = await db.query(`
                SELECT t.*, d.name as department_name, d.email as department_email,
                       u.full_name as client_name, u.email as client_email,
                       a.full_name as assigned_name
                FROM tickets t
                LEFT JOIN departments d ON t.department_id = d.id
                LEFT JOIN users u ON t.user_id = u.id
                LEFT JOIN admin_users a ON t.assigned_to = a.id
                WHERE t.id = ?
            `, [ticketId]);

            if (tickets.length === 0) {
                req.flash('error', 'Ticket not found');
                return res.redirect('/admin/tickets');
            }

            const ticket = tickets[0];

            // Get messages
            const [messages] = await db.query(`
                SELECT * FROM ticket_messages
                WHERE ticket_id = ?
                ORDER BY created_at ASC
            `, [ticketId]);

            // Get admin users for assignment
            const [admins] = await db.query('SELECT id, full_name as name FROM admin_users WHERE status = "active"');

            // Get departments
            const [departments] = await db.query('SELECT * FROM departments WHERE is_active = TRUE');

            const [openCount] = await db.query("SELECT COUNT(*) as count FROM tickets WHERE status IN ('open', 'awaiting_reply')");

            res.render('admin/tickets/view', {
                pageTitle: `Ticket #${ticket.ticket_number}`,
                activePage: 'tickets',
                ticket,
                messages,
                admins,
                departments,
                openTickets: openCount[0].count
            });

        } catch (err) {
            console.error('Ticket view error:', err);
            req.flash('error', 'Error loading ticket');
            res.redirect('/admin/tickets');
        }
    },

    // Reply to ticket
    reply: async (req, res) => {
        const ticketId = req.params.id;
        try {
            const { message, is_internal } = req.body;
            const adminId = req.session.userId;

            // Get ticket and department info
            const [tickets] = await db.query(`
                SELECT t.*, d.email as department_email, d.name as department_name
                FROM tickets t
                JOIN departments d ON t.department_id = d.id
                WHERE t.id = ?
            `, [ticketId]);

            if (tickets.length === 0) {
                req.flash('error', 'Ticket not found');
                return res.redirect('/admin/tickets');
            }

            const ticket = tickets[0];

            // Get admin info
            const [admins] = await db.query('SELECT full_name, email FROM admin_users WHERE id = ?', [adminId]);
            const admin = admins[0];

            // Add message to ticket
            await db.query(`
                INSERT INTO ticket_messages
                (ticket_id, sender_type, sender_id, sender_email, sender_name, message, is_internal_note)
                VALUES (?, 'admin', ?, ?, ?, ?, ?)
            `, [ticketId, adminId, admin.email || ticket.department_email, admin.full_name, message, is_internal === 'on']);

            // Update ticket status
            if (!is_internal) {
                await db.query(`
                    UPDATE tickets SET status = 'in_progress', last_reply_at = NOW(), updated_at = NOW() WHERE id = ?
                `, [ticketId]);

                // Send email reply to customer
                const emailHtml = `
                    <div style="font-family: Arial, sans-serif; max-width: 600px;">
                        <h2>Reply to Ticket #${ticket.ticket_number}</h2>
                        <p><strong>Subject:</strong> ${ticket.subject}</p>
                        <hr>
                        <div style="background: #f5f5f5; padding: 15px; border-radius: 5px;">
                            ${message.replace(/\n/g, '<br>')}
                        </div>
                        <hr>
                        <p style="color: #666; font-size: 12px;">
                            To reply, simply respond to this email or visit your support portal.
                            <br>Reference: ${ticket.ticket_number}
                        </p>
                    </div>
                `;

                await sendEmail({
                    to: ticket.from_email,
                    subject: `Re: ${ticket.subject} [${ticket.ticket_number}]`,
                    html: emailHtml
                });
            }

            await logActivity(adminId, 'ticket_reply', `Replied to ticket #${ticket.ticket_number}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Reply sent successfully');
            res.redirect(`/admin/tickets/${ticketId}`);

        } catch (err) {
            console.error('Ticket reply error:', err);
            req.flash('error', 'Error sending reply');
            res.redirect(`/admin/tickets/${ticketId}`);
        }
    },

    // Update ticket status
    updateStatus: async (req, res) => {
        const ticketId = req.params.id;
        try {
            const { status, priority, assigned_to, department_id } = req.body;

            let updates = ['updated_at = NOW()'];
            const params = [];

            if (status) {
                updates.push('status = ?');
                params.push(status);
                if (status === 'resolved') updates.push('resolved_at = NOW()');
                if (status === 'closed') updates.push('closed_at = NOW()');
            }

            if (priority) {
                updates.push('priority = ?');
                params.push(priority);
            }

            if (assigned_to !== undefined) {
                updates.push('assigned_to = ?');
                params.push(assigned_to || null);
            }

            if (department_id) {
                updates.push('department_id = ?');
                params.push(department_id);
            }

            params.push(ticketId);

            await db.query(`UPDATE tickets SET ${updates.join(', ')} WHERE id = ?`, params);

            await logActivity(req.session.userId, 'ticket_update', `Updated ticket #${ticketId}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Ticket updated successfully');
            res.redirect(`/admin/tickets/${ticketId}`);

        } catch (err) {
            console.error('Ticket status update error:', err);
            req.flash('error', 'Error updating ticket');
            res.redirect(`/admin/tickets/${ticketId}`);
        }
    },

    // Fetch emails from IMAP
    fetchEmails: async (req, res) => {
        try {
            console.log('Starting email fetch...');
            const results = await fetchSupportEmails();

            await logActivity(req.session.userId, 'email_fetch',
                `Fetched emails: ${results.processed} processed, ${results.errors} errors, ${results.skipped} skipped`,
                req.ip, req.get('user-agent'));

            req.flash('success', `Fetched emails: ${results.processed} new tickets/replies, ${results.skipped} skipped`);
            res.redirect('/admin/tickets');

        } catch (err) {
            console.error('Email fetch error:', err);
            req.flash('error', `Error fetching emails: ${err.message}`);
            res.redirect('/admin/tickets');
        }
    },

    // API endpoint for fetching emails (for cron jobs)
    fetchEmailsApi: async (req, res) => {
        try {
            const results = await fetchSupportEmails();
            res.json({ success: true, results });
        } catch (err) {
            console.error('Email fetch API error:', err);
            res.status(500).json({ success: false, error: err.message });
        }
    },

    // Departments management (Configuration section)
    departments: async (req, res) => {
        try {
            const [departments] = await db.query(`
                SELECT d.*,
                    (SELECT COUNT(*) FROM tickets WHERE department_id = d.id) as ticket_count,
                    (SELECT COUNT(*) FROM tickets WHERE department_id = d.id AND status IN ('open', 'in_progress')) as open_ticket_count
                FROM departments d
                ORDER BY d.name
            `);
            const [openCount] = await db.query("SELECT COUNT(*) as count FROM tickets WHERE status IN ('open', 'awaiting_reply')");

            res.render('admin/config/departments', {
                pageTitle: 'Departments',
                activePage: 'departments',
                departments,
                openTickets: openCount[0].count
            });

        } catch (err) {
            console.error('Departments error:', err);
            req.flash('error', 'Error loading departments');
            res.redirect('/admin/dashboard');
        }
    },

    // Delete department
    deleteDepartment: async (req, res) => {
        try {
            const { id } = req.params;

            // Check if department has tickets
            const [tickets] = await db.query('SELECT COUNT(*) as count FROM tickets WHERE department_id = ?', [id]);
            if (tickets[0].count > 0) {
                req.flash('error', 'Cannot delete department with existing tickets. Reassign or delete tickets first.');
                return res.redirect('/admin/departments');
            }

            await db.query('DELETE FROM departments WHERE id = ?', [id]);
            await logActivity(req.session.userId, 'dept_delete', `Deleted department #${id}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Department deleted successfully');
            res.redirect('/admin/departments');

        } catch (err) {
            console.error('Delete department error:', err);
            req.flash('error', 'Error deleting department');
            res.redirect('/admin/departments');
        }
    },

    // Email configuration page
    emailConfig: async (req, res) => {
        try {
            const [departments] = await db.query('SELECT * FROM departments ORDER BY name');
            const [openCount] = await db.query("SELECT COUNT(*) as count FROM tickets WHERE status IN ('open', 'awaiting_reply')");

            res.render('admin/config/email-config', {
                pageTitle: 'Email Configuration',
                activePage: 'email-config',
                departments,
                openTickets: openCount[0].count
            });

        } catch (err) {
            console.error('Email config error:', err);
            req.flash('error', 'Error loading email configuration');
            res.redirect('/admin/dashboard');
        }
    },

    // Ticket settings page
    ticketSettings: async (req, res) => {
        try {
            const [settings] = await db.query("SELECT * FROM site_settings WHERE setting_key LIKE 'ticket_%'");
            const settingsObj = {};
            settings.forEach(s => { settingsObj[s.setting_key] = s.setting_value; });

            const [openCount] = await db.query("SELECT COUNT(*) as count FROM tickets WHERE status IN ('open', 'awaiting_reply')");

            res.render('admin/config/ticket-settings', {
                pageTitle: 'Ticket Settings',
                activePage: 'ticket-settings',
                settings: settingsObj,
                openTickets: openCount[0].count
            });

        } catch (err) {
            console.error('Ticket settings error:', err);
            req.flash('error', 'Error loading ticket settings');
            res.redirect('/admin/dashboard');
        }
    },

    // Save ticket settings
    saveTicketSettings: async (req, res) => {
        try {
            const settings = req.body;

            for (const [key, value] of Object.entries(settings)) {
                if (key.startsWith('ticket_')) {
                    await db.query(`
                        INSERT INTO site_settings (setting_key, setting_value)
                        VALUES (?, ?)
                        ON DUPLICATE KEY UPDATE setting_value = ?
                    `, [key, value, value]);
                }
            }

            await logActivity(req.session.userId, 'ticket_settings', 'Updated ticket settings', req.ip, req.get('user-agent'));

            req.flash('success', 'Ticket settings saved successfully');
            res.redirect('/admin/ticket-settings');

        } catch (err) {
            console.error('Save ticket settings error:', err);
            req.flash('error', 'Error saving ticket settings');
            res.redirect('/admin/ticket-settings');
        }
    },

    // Create/update department
    saveDepartment: async (req, res) => {
        try {
            const { id, name, slug, email, description, is_active } = req.body;

            if (id) {
                await db.query(`
                    UPDATE departments SET name = ?, slug = ?, email = ?, description = ?, is_active = ?
                    WHERE id = ?
                `, [name, slug, email, description, is_active === 'on', id]);
            } else {
                await db.query(`
                    INSERT INTO departments (name, slug, email, description, is_active)
                    VALUES (?, ?, ?, ?, ?)
                `, [name, slug, email, description, is_active === 'on']);
            }

            req.flash('success', 'Department saved successfully');
            res.redirect('/admin/departments');

        } catch (err) {
            console.error('Save department error:', err);
            req.flash('error', 'Error saving department');
            res.redirect('/admin/departments');
        }
    },

    // Save email configuration for department
    saveEmailConfig: async (req, res) => {
        try {
            const {
                department_id,
                imap_host, imap_port, imap_secure,
                smtp_host, smtp_port, smtp_secure,
                email_password, auto_fetch, fetch_interval, email_signature
            } = req.body;

            // Encrypt password if provided
            let encryptedPassword = null;
            if (email_password && email_password.trim()) {
                const crypto = require('crypto');
                const algorithm = 'aes-256-cbc';
                const key = Buffer.from(process.env.ENCRYPTION_KEY || 'your-32-character-secret-key!!', 'utf8').slice(0, 32);
                const iv = crypto.randomBytes(16);
                const cipher = crypto.createCipheriv(algorithm, key, iv);
                let encrypted = cipher.update(email_password, 'utf8', 'hex');
                encrypted += cipher.final('hex');
                encryptedPassword = iv.toString('hex') + ':' + encrypted;
            }

            let query = `
                UPDATE departments SET
                    imap_host = ?, imap_port = ?, imap_secure = ?,
                    smtp_host = ?, smtp_port = ?, smtp_secure = ?,
                    auto_fetch = ?, fetch_interval = ?, email_signature = ?
            `;
            let params = [
                imap_host || null, imap_port || 993, imap_secure === 'on',
                smtp_host || null, smtp_port || 465, smtp_secure === 'on',
                auto_fetch === 'on', fetch_interval || 5, email_signature || null
            ];

            if (encryptedPassword) {
                query += `, email_password = ?`;
                params.push(encryptedPassword);
            }

            query += ` WHERE id = ?`;
            params.push(department_id);

            await db.query(query, params);

            await logActivity(req.session.userId, 'dept_email_config', `Updated email config for department #${department_id}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Email configuration saved successfully');
            res.redirect('/admin/email-config');

        } catch (err) {
            console.error('Save email config error:', err);
            req.flash('error', 'Error saving email configuration');
            res.redirect('/admin/email-config');
        }
    },

    // Create ticket manually
    createTicket: async (req, res) => {
        try {
            const { department_id, priority, from_name, from_email, subject, message, send_notification } = req.body;

            // Generate ticket number
            const ticketNumber = 'TKT-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2, 5).toUpperCase();

            // Insert ticket
            const [result] = await db.query(`
                INSERT INTO tickets (ticket_number, department_id, subject, status, priority, from_email, from_name)
                VALUES (?, ?, ?, 'open', ?, ?, ?)
            `, [ticketNumber, department_id, subject, priority || 'medium', from_email, from_name]);

            const ticketId = result.insertId;

            // Insert first message
            await db.query(`
                INSERT INTO ticket_messages (ticket_id, sender_type, sender_email, sender_name, message)
                VALUES (?, 'customer', ?, ?, ?)
            `, [ticketId, from_email, from_name, message]);

            // Update department ticket count
            await db.query(`
                UPDATE departments SET ticket_count = ticket_count + 1, open_ticket_count = open_ticket_count + 1
                WHERE id = ?
            `, [department_id]);

            // Send notification email if requested
            if (send_notification === 'on') {
                try {
                    const [depts] = await db.query('SELECT name, email FROM departments WHERE id = ?', [department_id]);
                    const dept = depts[0];

                    await sendEmail({
                        to: from_email,
                        subject: `Ticket Created: ${subject} [${ticketNumber}]`,
                        html: `
                            <div style="font-family: Arial, sans-serif; max-width: 600px;">
                                <h2>Your Support Ticket Has Been Created</h2>
                                <p>Hello ${from_name},</p>
                                <p>We have received your request and created a support ticket.</p>
                                <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
                                    <tr>
                                        <td style="padding: 10px; border: 1px solid #ddd; background: #f5f5f5;"><strong>Ticket Number</strong></td>
                                        <td style="padding: 10px; border: 1px solid #ddd;">${ticketNumber}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 10px; border: 1px solid #ddd; background: #f5f5f5;"><strong>Subject</strong></td>
                                        <td style="padding: 10px; border: 1px solid #ddd;">${subject}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 10px; border: 1px solid #ddd; background: #f5f5f5;"><strong>Department</strong></td>
                                        <td style="padding: 10px; border: 1px solid #ddd;">${dept.name}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 10px; border: 1px solid #ddd; background: #f5f5f5;"><strong>Priority</strong></td>
                                        <td style="padding: 10px; border: 1px solid #ddd;">${priority || 'Medium'}</td>
                                    </tr>
                                </table>
                                <p>Our team will review your request and respond as soon as possible.</p>
                                <hr>
                                <p style="color: #666; font-size: 12px;">Reference: ${ticketNumber}</p>
                            </div>
                        `
                    });
                } catch (emailErr) {
                    console.error('Failed to send ticket notification:', emailErr);
                }
            }

            await logActivity(req.session.userId, 'ticket_create', `Created ticket #${ticketNumber}`, req.ip, req.get('user-agent'));

            req.flash('success', `Ticket ${ticketNumber} created successfully`);
            res.redirect(`/admin/tickets/${ticketId}`);

        } catch (err) {
            console.error('Create ticket error:', err);
            req.flash('error', 'Error creating ticket');
            res.redirect('/admin/tickets/departments');
        }
    },

    // Test IMAP connection
    testIMAP: async (req, res) => {
        try {
            const { host, port, secure, email, password } = req.body;

            if (!host || !password) {
                return res.json({ success: false, message: 'Host and password are required' });
            }

            // Get department email
            const [depts] = await db.query('SELECT email FROM departments WHERE id = ?', [email]);
            if (depts.length === 0) {
                return res.json({ success: false, message: 'Department not found' });
            }

            const Imap = require('imap');
            const imap = new Imap({
                user: depts[0].email,
                password: password,
                host: host,
                port: parseInt(port) || 993,
                tls: secure !== false,
                tlsOptions: { rejectUnauthorized: false },
                connTimeout: 10000
            });

            const result = await new Promise((resolve) => {
                const timeout = setTimeout(() => {
                    imap.end();
                    resolve({ success: false, message: 'Connection timeout' });
                }, 15000);

                imap.once('ready', () => {
                    clearTimeout(timeout);
                    imap.end();
                    resolve({ success: true, message: 'IMAP connection successful!' });
                });

                imap.once('error', (err) => {
                    clearTimeout(timeout);
                    resolve({ success: false, message: err.message || 'Connection failed' });
                });

                imap.connect();
            });

            res.json(result);

        } catch (err) {
            console.error('IMAP test error:', err);
            res.json({ success: false, message: err.message || 'Connection test failed' });
        }
    },

    // Test SMTP connection
    testSMTP: async (req, res) => {
        try {
            const { host, port, secure, email, password } = req.body;

            if (!host || !password) {
                return res.json({ success: false, message: 'Host and password are required' });
            }

            // Get department email
            const [depts] = await db.query('SELECT email FROM departments WHERE id = ?', [email]);
            if (depts.length === 0) {
                return res.json({ success: false, message: 'Department not found' });
            }

            const nodemailer = require('nodemailer');
            const transporter = nodemailer.createTransport({
                host: host,
                port: parseInt(port) || 465,
                secure: secure !== false,
                auth: {
                    user: depts[0].email,
                    pass: password
                },
                connectionTimeout: 10000
            });

            await transporter.verify();
            res.json({ success: true, message: 'SMTP connection successful!' });

        } catch (err) {
            console.error('SMTP test error:', err);
            res.json({ success: false, message: err.message || 'Connection test failed' });
        }
    }
};
