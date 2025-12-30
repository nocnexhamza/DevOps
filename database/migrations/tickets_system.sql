-- =====================================================
-- TICKETS SYSTEM MIGRATION
-- Support ticket system with email integration
-- =====================================================

-- Departments table (support, sales, info, etc.)
CREATE TABLE IF NOT EXISTS departments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Tickets table
CREATE TABLE IF NOT EXISTS tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_number VARCHAR(20) NOT NULL UNIQUE,
    department_id INT NOT NULL,
    user_id INT NULL,
    subject VARCHAR(500) NOT NULL,
    status ENUM('open', 'in_progress', 'awaiting_reply', 'resolved', 'closed') DEFAULT 'open',
    priority ENUM('low', 'medium', 'high', 'urgent') DEFAULT 'medium',

    -- Email tracking
    from_email VARCHAR(255) NOT NULL,
    from_name VARCHAR(255),
    email_message_id VARCHAR(500),
    email_thread_id VARCHAR(500),

    -- Assignment
    assigned_to INT NULL,

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    last_reply_at TIMESTAMP NULL,
    resolved_at TIMESTAMP NULL,
    closed_at TIMESTAMP NULL,

    FOREIGN KEY (department_id) REFERENCES departments(id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (assigned_to) REFERENCES admin_users(id) ON DELETE SET NULL,
    INDEX idx_ticket_number (ticket_number),
    INDEX idx_status (status),
    INDEX idx_department (department_id),
    INDEX idx_from_email (from_email),
    INDEX idx_email_thread (email_thread_id)
);

-- Ticket messages/replies
CREATE TABLE IF NOT EXISTS ticket_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,

    -- Sender info
    sender_type ENUM('customer', 'admin', 'system') NOT NULL,
    sender_id INT NULL,
    sender_email VARCHAR(255) NOT NULL,
    sender_name VARCHAR(255),

    -- Message content
    message TEXT NOT NULL,
    message_html TEXT,

    -- Email tracking
    email_message_id VARCHAR(500),
    is_internal_note BOOLEAN DEFAULT FALSE,

    -- Attachments stored as JSON array
    attachments JSON,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
    INDEX idx_ticket (ticket_id),
    INDEX idx_email_message_id (email_message_id)
);

-- Email fetch log (to track which emails have been processed)
CREATE TABLE IF NOT EXISTS email_fetch_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email_account VARCHAR(255) NOT NULL,
    email_uid INT NOT NULL,
    email_message_id VARCHAR(500),
    processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('processed', 'failed', 'skipped') DEFAULT 'processed',
    error_message TEXT,

    UNIQUE KEY unique_email (email_account, email_uid),
    INDEX idx_message_id (email_message_id)
);

-- Insert default departments
INSERT INTO departments (name, slug, email, description) VALUES
('Support', 'support', 'support@code0.space', 'Technical support and general inquiries'),
('Sales', 'sales', 'sales@code0.space', 'Sales inquiries and quotes'),
('Info', 'info', 'info@code0.space', 'General information requests')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- =====================================================
-- END OF MIGRATION
-- =====================================================
