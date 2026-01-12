-- =====================================================
-- DOCKER HOSTS ENHANCEMENT
-- Add Docker scanning capabilities to client_servers
-- Created: 2026-01-08
-- =====================================================

-- Add docker-related columns to client_servers table
-- Using stored procedure to check if column exists before adding

DELIMITER //

DROP PROCEDURE IF EXISTS add_docker_columns//

CREATE PROCEDURE add_docker_columns()
BEGIN
    -- docker_enabled
    IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'client_servers' AND COLUMN_NAME = 'docker_enabled') THEN
        ALTER TABLE client_servers ADD COLUMN docker_enabled BOOLEAN DEFAULT FALSE COMMENT 'Enable Docker container scanning for this server';
    END IF;

    -- docker_socket_path
    IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'client_servers' AND COLUMN_NAME = 'docker_socket_path') THEN
        ALTER TABLE client_servers ADD COLUMN docker_socket_path VARCHAR(255) DEFAULT '/var/run/docker.sock' COMMENT 'Docker socket path on the server';
    END IF;

    -- docker_api_version
    IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'client_servers' AND COLUMN_NAME = 'docker_api_version') THEN
        ALTER TABLE client_servers ADD COLUMN docker_api_version VARCHAR(20) DEFAULT NULL COMMENT 'Docker API version if known';
    END IF;

    -- last_docker_scan
    IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'client_servers' AND COLUMN_NAME = 'last_docker_scan') THEN
        ALTER TABLE client_servers ADD COLUMN last_docker_scan TIMESTAMP NULL COMMENT 'Last time containers were scanned';
    END IF;

    -- docker_container_count
    IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'client_servers' AND COLUMN_NAME = 'docker_container_count') THEN
        ALTER TABLE client_servers ADD COLUMN docker_container_count INT DEFAULT 0 COMMENT 'Cached container count from last scan';
    END IF;

    -- docker_scan_status
    IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'client_servers' AND COLUMN_NAME = 'docker_scan_status') THEN
        ALTER TABLE client_servers ADD COLUMN docker_scan_status ENUM('never', 'success', 'failed') DEFAULT 'never' COMMENT 'Status of last Docker scan';
    END IF;

    -- docker_scan_error
    IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'client_servers' AND COLUMN_NAME = 'docker_scan_error') THEN
        ALTER TABLE client_servers ADD COLUMN docker_scan_error TEXT NULL COMMENT 'Error message from last failed scan';
    END IF;
END//

DELIMITER ;

CALL add_docker_columns();
DROP PROCEDURE IF EXISTS add_docker_columns;

-- Create table for cached container data from SSH hosts
CREATE TABLE IF NOT EXISTS ssh_docker_containers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    server_id INT NOT NULL,
    container_id VARCHAR(64) NOT NULL,
    container_name VARCHAR(255) NOT NULL,
    image VARCHAR(255),
    status VARCHAR(50),
    state VARCHAR(50),
    created_at_docker TIMESTAMP NULL,
    ports JSON,
    labels JSON,
    networks JSON,

    -- Resource usage (cached from last scan)
    cpu_percent DECIMAL(5,2) DEFAULT 0,
    memory_usage_mb INT DEFAULT 0,
    memory_limit_mb INT DEFAULT 0,

    -- Metadata
    scanned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY uk_server_container (server_id, container_id),
    INDEX idx_server (server_id),
    INDEX idx_status (status),
    FOREIGN KEY (server_id) REFERENCES client_servers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Create table for Docker images on SSH hosts
CREATE TABLE IF NOT EXISTS ssh_docker_images (
    id INT PRIMARY KEY AUTO_INCREMENT,
    server_id INT NOT NULL,
    image_id VARCHAR(64) NOT NULL,
    repository VARCHAR(255),
    tag VARCHAR(128) DEFAULT 'latest',
    size_bytes BIGINT DEFAULT 0,
    created_at_docker TIMESTAMP NULL,
    scanned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY uk_server_image (server_id, image_id),
    INDEX idx_server (server_id),
    FOREIGN KEY (server_id) REFERENCES client_servers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Activity log for Docker operations via SSH
CREATE TABLE IF NOT EXISTS ssh_docker_activity_logs (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    server_id INT NOT NULL,
    user_id INT,
    action VARCHAR(50) NOT NULL,
    container_id VARCHAR(64),
    container_name VARCHAR(255),
    details JSON,
    status ENUM('success', 'failed') DEFAULT 'success',
    error_message TEXT,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_server (server_id),
    INDEX idx_user (user_id),
    INDEX idx_action (action),
    INDEX idx_created (created_at),
    FOREIGN KEY (server_id) REFERENCES client_servers(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
