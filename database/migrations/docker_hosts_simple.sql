-- Docker Hosts Enhancement - Simple Migration
-- Run this file to add Docker management columns

-- Add columns one by one (will error if already exists, that's OK)
ALTER TABLE client_servers ADD COLUMN docker_enabled BOOLEAN DEFAULT FALSE;
ALTER TABLE client_servers ADD COLUMN docker_socket_path VARCHAR(255) DEFAULT '/var/run/docker.sock';
ALTER TABLE client_servers ADD COLUMN docker_api_version VARCHAR(20) DEFAULT NULL;
ALTER TABLE client_servers ADD COLUMN last_docker_scan TIMESTAMP NULL;
ALTER TABLE client_servers ADD COLUMN docker_container_count INT DEFAULT 0;
ALTER TABLE client_servers ADD COLUMN docker_scan_status ENUM('never', 'success', 'failed') DEFAULT 'never';
ALTER TABLE client_servers ADD COLUMN docker_scan_error TEXT NULL;

-- Create tables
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
    cpu_percent DECIMAL(5,2) DEFAULT 0,
    memory_usage_mb INT DEFAULT 0,
    memory_limit_mb INT DEFAULT 0,
    scanned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_server_container (server_id, container_id),
    INDEX idx_server (server_id),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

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
    INDEX idx_server (server_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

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
    INDEX idx_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
