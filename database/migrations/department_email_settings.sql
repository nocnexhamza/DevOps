-- =====================================================
-- DEPARTMENT EMAIL SETTINGS MIGRATION
-- Add IMAP/SMTP configuration per department
-- =====================================================

-- Add email configuration columns to departments
ALTER TABLE departments
ADD COLUMN imap_host VARCHAR(255) NULL,
ADD COLUMN imap_port INT DEFAULT 993,
ADD COLUMN imap_secure BOOLEAN DEFAULT TRUE,
ADD COLUMN smtp_host VARCHAR(255) NULL,
ADD COLUMN smtp_port INT DEFAULT 465,
ADD COLUMN smtp_secure BOOLEAN DEFAULT TRUE,
ADD COLUMN email_password VARCHAR(500) NULL COMMENT 'Encrypted password',
ADD COLUMN auto_fetch BOOLEAN DEFAULT FALSE,
ADD COLUMN fetch_interval INT DEFAULT 5 COMMENT 'Fetch interval in minutes',
ADD COLUMN last_fetch TIMESTAMP NULL,
ADD COLUMN email_signature TEXT NULL;

-- Add ticket counts to track per department
ALTER TABLE departments
ADD COLUMN ticket_count INT DEFAULT 0,
ADD COLUMN open_ticket_count INT DEFAULT 0;
