const db = require('../../config/database');

// Provider presets
const PROVIDER_PRESETS = {
    zoho: {
        smtp_host: 'smtppro.zoho.com',
        smtp_port: '465',
        smtp_secure: 'true',
        imap_host: 'imappro.zoho.com',
        imap_port: '993',
        imap_secure: 'true'
    },
    gmail: {
        smtp_host: 'smtp.gmail.com',
        smtp_port: '587',
        smtp_secure: 'false',
        imap_host: 'imap.gmail.com',
        imap_port: '993',
        imap_secure: 'true'
    },
    outlook: {
        smtp_host: 'smtp.office365.com',
        smtp_port: '587',
        smtp_secure: 'false',
        imap_host: 'outlook.office365.com',
        imap_port: '993',
        imap_secure: 'true'
    },
    yahoo: {
        smtp_host: 'smtp.mail.yahoo.com',
        smtp_port: '465',
        smtp_secure: 'true',
        imap_host: 'imap.mail.yahoo.com',
        imap_port: '993',
        imap_secure: 'true'
    }
};

// Get all settings as object
async function getSettings() {
    const [rows] = await db.query('SELECT setting_key, setting_value, setting_type FROM email_settings');
    const settings = {};
    rows.forEach(row => {
        settings[row.setting_key] = row.setting_value;
    });
    return settings;
}

// Update a setting
async function updateSetting(key, value) {
    await db.query('UPDATE email_settings SET setting_value = ? WHERE setting_key = ?', [value, key]);
}

module.exports = {
    // Display email settings page
    index: async (req, res) => {
        try {
            const settings = await getSettings();
            const [openCount] = await db.query("SELECT COUNT(*) as count FROM tickets WHERE status IN ('open', 'awaiting_reply')");

            res.render('admin/email-settings/index', {
                pageTitle: 'Email Configuration',
                activePage: 'email-settings',
                settings,
                providers: Object.keys(PROVIDER_PRESETS),
                openTickets: openCount[0]?.count || 0
            });
        } catch (err) {
            console.error('Email settings error:', err);
            req.flash('error', 'Error loading email settings');
            res.redirect('/admin/dashboard');
        }
    },

    // Save email settings
    save: async (req, res) => {
        try {
            const {
                email_provider,
                smtp_enabled, smtp_host, smtp_port, smtp_secure, smtp_user, smtp_pass, smtp_from_email, smtp_from_name,
                imap_enabled, imap_host, imap_port, imap_secure, imap_user, imap_pass, imap_mailbox, imap_fetch_interval
            } = req.body;

            // Update all settings
            await updateSetting('email_provider', email_provider || 'custom');

            // SMTP settings
            await updateSetting('smtp_enabled', smtp_enabled === 'on' ? 'true' : 'false');
            await updateSetting('smtp_host', smtp_host || '');
            await updateSetting('smtp_port', smtp_port || '465');
            await updateSetting('smtp_secure', smtp_secure === 'on' ? 'true' : 'false');
            await updateSetting('smtp_user', smtp_user || '');
            if (smtp_pass) { // Only update if provided (don't clear existing)
                await updateSetting('smtp_pass', smtp_pass);
            }
            await updateSetting('smtp_from_email', smtp_from_email || '');
            await updateSetting('smtp_from_name', smtp_from_name || '');

            // IMAP settings
            await updateSetting('imap_enabled', imap_enabled === 'on' ? 'true' : 'false');
            await updateSetting('imap_host', imap_host || '');
            await updateSetting('imap_port', imap_port || '993');
            await updateSetting('imap_secure', imap_secure === 'on' ? 'true' : 'false');
            await updateSetting('imap_user', imap_user || '');
            if (imap_pass) { // Only update if provided
                await updateSetting('imap_pass', imap_pass);
            }
            await updateSetting('imap_mailbox', imap_mailbox || 'INBOX');
            await updateSetting('imap_fetch_interval', imap_fetch_interval || '5');

            req.flash('success', 'Email settings saved successfully');
            res.redirect('/admin/email-settings');
        } catch (err) {
            console.error('Save email settings error:', err);
            req.flash('error', 'Error saving email settings');
            res.redirect('/admin/email-settings');
        }
    },

    // Test SMTP connection
    testSmtp: async (req, res) => {
        try {
            const settings = await getSettings();

            if (settings.smtp_enabled !== 'true') {
                return res.json({ success: false, error: 'SMTP is not enabled' });
            }

            const nodemailer = require('nodemailer');
            const transporter = nodemailer.createTransport({
                host: settings.smtp_host,
                port: parseInt(settings.smtp_port),
                secure: settings.smtp_secure === 'true',
                auth: {
                    user: settings.smtp_user,
                    pass: settings.smtp_pass
                }
            });

            await transporter.verify();
            res.json({ success: true, message: 'SMTP connection successful!' });
        } catch (err) {
            console.error('SMTP test error:', err);
            res.json({ success: false, error: err.message });
        }
    },

    // Test IMAP connection
    testImap: async (req, res) => {
        try {
            const settings = await getSettings();

            if (settings.imap_enabled !== 'true') {
                return res.json({ success: false, error: 'IMAP is not enabled' });
            }

            const Imap = require('imap');

            const imap = new Imap({
                user: settings.imap_user,
                password: settings.imap_pass,
                host: settings.imap_host,
                port: parseInt(settings.imap_port),
                tls: settings.imap_secure === 'true',
                tlsOptions: { rejectUnauthorized: false }
            });

            const result = await new Promise((resolve, reject) => {
                const timeout = setTimeout(() => {
                    imap.end();
                    reject(new Error('Connection timeout'));
                }, 15000);

                imap.once('ready', () => {
                    clearTimeout(timeout);
                    imap.openBox(settings.imap_mailbox || 'INBOX', true, (err, box) => {
                        if (err) {
                            imap.end();
                            reject(err);
                            return;
                        }
                        const result = {
                            success: true,
                            message: 'IMAP connection successful!',
                            totalMessages: box.messages.total,
                            unseenMessages: box.messages.unseen || 0
                        };
                        imap.end();
                        resolve(result);
                    });
                });

                imap.once('error', (err) => {
                    clearTimeout(timeout);
                    reject(err);
                });

                imap.connect();
            });

            res.json(result);
        } catch (err) {
            console.error('IMAP test error:', err);
            res.json({ success: false, error: err.message });
        }
    },

    // Get provider preset
    getPreset: async (req, res) => {
        const provider = req.params.provider;
        if (PROVIDER_PRESETS[provider]) {
            res.json({ success: true, preset: PROVIDER_PRESETS[provider] });
        } else {
            res.json({ success: false, error: 'Unknown provider' });
        }
    },

    // Export getSettings for use in other services
    getSettings
};
