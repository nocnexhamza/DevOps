-- Container Registry Integration Migration
-- Run: mysql -u root -p'password' database_name < database/migrations/container_registry.sql

-- Container Registries
CREATE TABLE IF NOT EXISTS container_registries (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    type ENUM('dockerhub', 'harbor', 'gcr', 'ecr', 'acr', 'gitlab', 'ghcr', 'custom') NOT NULL DEFAULT 'dockerhub',

    -- Connection Details
    url VARCHAR(500),
    username VARCHAR(255),
    password_encrypted TEXT,
    access_token TEXT,

    -- Docker Hub specific
    dockerhub_namespace VARCHAR(255),

    -- Harbor specific
    harbor_project VARCHAR(255),

    -- AWS ECR specific
    aws_region VARCHAR(50),
    aws_account_id VARCHAR(50),

    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,
    status ENUM('connected', 'disconnected', 'error') DEFAULT 'disconnected',
    last_check TIMESTAMP NULL,
    error_message TEXT,

    -- Stats Cache
    repositories_count INT DEFAULT 0,
    images_count INT DEFAULT 0,
    total_size_bytes BIGINT DEFAULT 0,

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by INT,

    UNIQUE KEY unique_registry (type, url, username),
    INDEX idx_type (type),
    INDEX idx_status (status)
);

-- Registry Images Cache
CREATE TABLE IF NOT EXISTS registry_images (
    id INT PRIMARY KEY AUTO_INCREMENT,
    registry_id INT NOT NULL,
    repository VARCHAR(255) NOT NULL,
    tag VARCHAR(255) NOT NULL DEFAULT 'latest',

    -- Image Info
    digest VARCHAR(255),
    size_bytes BIGINT DEFAULT 0,
    architecture VARCHAR(50),
    os VARCHAR(50),

    -- Metadata
    labels JSON,
    created_at_registry TIMESTAMP NULL,
    pushed_at TIMESTAMP NULL,

    -- Vulnerability Scan
    vulnerability_count INT DEFAULT 0,
    last_scan TIMESTAMP NULL,
    scan_status ENUM('pending', 'scanning', 'completed', 'failed') DEFAULT 'pending',

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_image (registry_id, repository, tag),
    FOREIGN KEY (registry_id) REFERENCES container_registries(id) ON DELETE CASCADE,
    INDEX idx_repository (repository)
);

-- Registry Webhooks
CREATE TABLE IF NOT EXISTS registry_webhooks (
    id INT PRIMARY KEY AUTO_INCREMENT,
    registry_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,

    -- Webhook Config
    event_types JSON,
    target_url VARCHAR(500),
    secret VARCHAR(255),

    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    last_triggered TIMESTAMP NULL,
    trigger_count INT DEFAULT 0,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (registry_id) REFERENCES container_registries(id) ON DELETE CASCADE
);

-- Add registry type to kube_integrations if not exists
INSERT INTO kube_integrations (name, type, api_url, status, is_active) VALUES
('Docker Hub', 'harbor', 'https://hub.docker.com', 'disconnected', false)
ON DUPLICATE KEY UPDATE name = VALUES(name);
