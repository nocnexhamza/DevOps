-- =====================================================
-- SERVER HEALTH MONITORING MIGRATION
-- Track server health, uptime, and response times
-- =====================================================

-- Add health-related columns to client_servers (using ALTER IGNORE for safety)
ALTER TABLE client_servers
ADD COLUMN health_status ENUM('online', 'offline', 'degraded', 'unknown') DEFAULT 'unknown',
ADD COLUMN last_health_check TIMESTAMP NULL,
ADD COLUMN avg_response_time INT DEFAULT NULL COMMENT 'Average response time in ms',
ADD COLUMN uptime_percentage DECIMAL(5,2) DEFAULT NULL,
ADD COLUMN health_check_enabled BOOLEAN DEFAULT TRUE,
ADD COLUMN health_check_interval INT DEFAULT 5 COMMENT 'Check interval in minutes';

-- Server health checks history
CREATE TABLE IF NOT EXISTS server_health_checks (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    server_id INT NOT NULL,
    status ENUM('online', 'offline', 'timeout', 'error') NOT NULL,
    response_time_ms INT NULL COMMENT 'Response time in milliseconds',
    error_message VARCHAR(255) NULL,
    checked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_health_server (server_id),
    INDEX idx_health_checked (checked_at),
    INDEX idx_health_status (status),

    FOREIGN KEY (server_id) REFERENCES client_servers(id) ON DELETE CASCADE
);

-- Server uptime records (daily aggregates)
CREATE TABLE IF NOT EXISTS server_uptime_daily (
    id INT AUTO_INCREMENT PRIMARY KEY,
    server_id INT NOT NULL,
    date DATE NOT NULL,
    total_checks INT DEFAULT 0,
    successful_checks INT DEFAULT 0,
    failed_checks INT DEFAULT 0,
    avg_response_time_ms INT NULL,
    min_response_time_ms INT NULL,
    max_response_time_ms INT NULL,
    uptime_percentage DECIMAL(5,2) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_server_date (server_id, date),
    INDEX idx_uptime_server (server_id),
    INDEX idx_uptime_date (date),

    FOREIGN KEY (server_id) REFERENCES client_servers(id) ON DELETE CASCADE
);

-- Server incidents (downtime events)
CREATE TABLE IF NOT EXISTS server_incidents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    server_id INT NOT NULL,
    started_at TIMESTAMP NOT NULL,
    ended_at TIMESTAMP NULL,
    duration_seconds INT NULL,
    incident_type ENUM('downtime', 'high_latency', 'connection_refused', 'timeout') NOT NULL,
    error_message TEXT NULL,
    resolved BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_incident_server (server_id),
    INDEX idx_incident_started (started_at),
    INDEX idx_incident_resolved (resolved),

    FOREIGN KEY (server_id) REFERENCES client_servers(id) ON DELETE CASCADE
);
