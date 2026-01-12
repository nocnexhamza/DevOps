-- API Key Management Migration
-- Allows clients to create API keys for automation

-- API Keys table
CREATE TABLE IF NOT EXISTS api_keys (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    key_prefix VARCHAR(10) NOT NULL,
    key_hash VARCHAR(255) NOT NULL,
    scopes JSON DEFAULT NULL,
    last_used_at TIMESTAMP NULL,
    last_used_ip VARCHAR(45) NULL,
    expires_at TIMESTAMP NULL,
    status ENUM('active', 'revoked', 'expired') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_key_prefix (key_prefix),
    INDEX idx_user_status (user_id, status),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- API Key Usage Logs
CREATE TABLE IF NOT EXISTS api_key_usage_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    api_key_id INT NOT NULL,
    endpoint VARCHAR(255) NOT NULL,
    method VARCHAR(10) NOT NULL,
    ip_address VARCHAR(45) NULL,
    user_agent VARCHAR(500) NULL,
    response_status INT NULL,
    response_time_ms INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (api_key_id) REFERENCES api_keys(id) ON DELETE CASCADE,
    INDEX idx_api_key_created (api_key_id, created_at),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Available API Scopes/Permissions
CREATE TABLE IF NOT EXISTS api_scopes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    description VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Insert default scopes
INSERT INTO api_scopes (name, description, category) VALUES
('servers:read', 'View server information', 'Servers'),
('servers:write', 'Create and update servers', 'Servers'),
('servers:delete', 'Delete servers', 'Servers'),
('containers:read', 'View container information', 'Containers'),
('containers:write', 'Create and manage containers', 'Containers'),
('containers:execute', 'Execute commands in containers', 'Containers'),
('deployments:read', 'View deployments', 'Deployments'),
('deployments:write', 'Create and trigger deployments', 'Deployments'),
('monitoring:read', 'View monitoring data', 'Monitoring'),
('ssl:read', 'View SSL certificates', 'SSL'),
('ssl:write', 'Manage SSL certificates', 'SSL'),
('dns:read', 'View DNS records', 'DNS'),
('dns:write', 'Manage DNS records', 'DNS'),
('billing:read', 'View billing information', 'Billing'),
('profile:read', 'View profile information', 'Profile'),
('profile:write', 'Update profile information', 'Profile');
