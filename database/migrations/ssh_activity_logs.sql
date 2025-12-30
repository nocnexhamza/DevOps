-- SSH Activity Logging Tables
-- Run this migration to enable SSH session and command tracking

-- 1. SSH Sessions Table - tracks each connection session
CREATE TABLE IF NOT EXISTS ssh_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    server_id INT NOT NULL,
    user_id INT NOT NULL,
    session_uuid VARCHAR(36) NOT NULL UNIQUE,
    ip_address VARCHAR(45),
    user_agent TEXT,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP NULL,
    duration_seconds INT NULL,
    status ENUM('active', 'closed', 'disconnected', 'error') DEFAULT 'active',
    bytes_sent BIGINT DEFAULT 0,
    bytes_received BIGINT DEFAULT 0,
    command_count INT DEFAULT 0,
    error_message TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_session_server (server_id),
    INDEX idx_session_user (user_id),
    INDEX idx_session_uuid (session_uuid),
    INDEX idx_session_started (started_at),
    INDEX idx_session_status (status),
    FOREIGN KEY (server_id) REFERENCES client_servers(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 2. SSH Command Logs Table - tracks individual commands
CREATE TABLE IF NOT EXISTS ssh_command_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    server_id INT NOT NULL,
    user_id INT NOT NULL,
    command TEXT NOT NULL,
    executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_cmd_session (session_id),
    INDEX idx_cmd_server (server_id),
    INDEX idx_cmd_user (user_id),
    INDEX idx_cmd_executed (executed_at),
    FOREIGN KEY (session_id) REFERENCES ssh_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (server_id) REFERENCES client_servers(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. Update existing server_connection_logs if needed (add session reference)
-- Note: Run these separately if the column/index already exists
-- ALTER TABLE server_connection_logs ADD COLUMN session_id INT NULL;
-- ALTER TABLE server_connection_logs ADD INDEX idx_conn_session (session_id);
