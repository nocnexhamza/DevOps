-- =====================================================
-- EMAIL SETTINGS MIGRATION
-- Store email configuration in database
-- =====================================================

CREATE TABLE IF NOT EXISTS email_settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(100) NOT NULL UNIQUE,
    setting_value TEXT,
    setting_type ENUM('text', 'password', 'number', 'boolean') DEFAULT 'text',
    description VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Default SMTP settings
INSERT INTO email_settings (setting_key, setting_value, setting_type, description) VALUES
('smtp_enabled', 'false', 'boolean', 'Enable SMTP for sending emails'),
('smtp_host', '', 'text', 'SMTP server hostname'),
('smtp_port', '465', 'number', 'SMTP server port'),
('smtp_secure', 'true', 'boolean', 'Use SSL/TLS for SMTP'),
('smtp_user', '', 'text', 'SMTP username/email'),
('smtp_pass', '', 'password', 'SMTP password or app password'),
('smtp_from_email', '', 'text', 'Default from email address'),
('smtp_from_name', 'Code0.space Support', 'text', 'Default from name')
ON DUPLICATE KEY UPDATE setting_key = setting_key;

-- Default IMAP settings
INSERT INTO email_settings (setting_key, setting_value, setting_type, description) VALUES
('imap_enabled', 'false', 'boolean', 'Enable IMAP for fetching emails'),
('imap_host', '', 'text', 'IMAP server hostname'),
('imap_port', '993', 'number', 'IMAP server port'),
('imap_secure', 'true', 'boolean', 'Use SSL/TLS for IMAP'),
('imap_user', '', 'text', 'IMAP username/email'),
('imap_pass', '', 'password', 'IMAP password or app password'),
('imap_mailbox', 'INBOX', 'text', 'Mailbox to fetch from'),
('imap_fetch_interval', '5', 'number', 'Fetch interval in minutes (0 = manual only)')
ON DUPLICATE KEY UPDATE setting_key = setting_key;

-- Provider presets (for quick configuration)
INSERT INTO email_settings (setting_key, setting_value, setting_type, description) VALUES
('email_provider', 'custom', 'text', 'Email provider preset (zoho, gmail, outlook, custom)')
ON DUPLICATE KEY UPDATE setting_key = setting_key;
