-- GitOps System Database Migration
-- Run: mysql -u root -p your_database < database/migrations/gitops_system.sql

-- Git Repository Connections
CREATE TABLE IF NOT EXISTS gitops_repositories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    provider ENUM('github', 'gitlab', 'bitbucket', 'azure-devops', 'custom') NOT NULL,
    url VARCHAR(500) NOT NULL,
    branch VARCHAR(100) DEFAULT 'main',
    path VARCHAR(255) DEFAULT '/',
    auth_type ENUM('token', 'ssh', 'oauth', 'none') DEFAULT 'token',
    auth_token VARCHAR(500),
    ssh_key TEXT,
    webhook_secret VARCHAR(255),
    webhook_url VARCHAR(500),
    status ENUM('connected', 'error', 'syncing', 'pending') DEFAULT 'pending',
    last_commit_sha VARCHAR(100),
    last_commit_message TEXT,
    last_commit_author VARCHAR(100),
    last_synced TIMESTAMP NULL,
    last_error TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_name (name),
    INDEX idx_provider (provider),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- GitOps Applications (deployments linked to git repos)
CREATE TABLE IF NOT EXISTS gitops_applications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    repository_id INT NOT NULL,
    cluster_id INT NOT NULL,
    namespace VARCHAR(100) DEFAULT 'default',
    path VARCHAR(255) NOT NULL COMMENT 'Path to manifests in repo',
    sync_policy ENUM('manual', 'auto') DEFAULT 'manual',
    prune BOOLEAN DEFAULT FALSE COMMENT 'Auto-delete resources not in git',
    self_heal BOOLEAN DEFAULT FALSE COMMENT 'Auto-revert manual changes',
    target_revision VARCHAR(100) DEFAULT 'HEAD',
    status ENUM('synced', 'out-of-sync', 'syncing', 'error', 'unknown') DEFAULT 'unknown',
    health_status ENUM('healthy', 'degraded', 'progressing', 'suspended', 'missing', 'unknown') DEFAULT 'unknown',
    sync_status_message TEXT,
    last_synced_revision VARCHAR(100),
    resources_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_repository (repository_id),
    INDEX idx_cluster (cluster_id),
    INDEX idx_status (status),
    FOREIGN KEY (repository_id) REFERENCES gitops_repositories(id) ON DELETE CASCADE,
    FOREIGN KEY (cluster_id) REFERENCES selfhosted_k8s_clusters(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- GitOps Sync History
CREATE TABLE IF NOT EXISTS gitops_sync_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    application_id INT NOT NULL,
    revision VARCHAR(100) NOT NULL,
    commit_message TEXT,
    commit_author VARCHAR(100),
    status ENUM('succeeded', 'failed', 'running', 'cancelled') NOT NULL,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    finished_at TIMESTAMP NULL,
    duration_seconds INT,
    resources_created INT DEFAULT 0,
    resources_updated INT DEFAULT 0,
    resources_deleted INT DEFAULT 0,
    error_message TEXT,
    manifests_applied TEXT COMMENT 'JSON list of applied manifests',
    INDEX idx_application (application_id),
    INDEX idx_status (status),
    INDEX idx_started (started_at),
    FOREIGN KEY (application_id) REFERENCES gitops_applications(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- GitOps Webhooks Log
CREATE TABLE IF NOT EXISTS gitops_webhooks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    repository_id INT NOT NULL,
    event_type VARCHAR(50) NOT NULL,
    payload JSON,
    signature VARCHAR(255),
    verified BOOLEAN DEFAULT FALSE,
    processed BOOLEAN DEFAULT FALSE,
    processing_result TEXT,
    received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMP NULL,
    INDEX idx_repository (repository_id),
    INDEX idx_event (event_type),
    INDEX idx_processed (processed),
    FOREIGN KEY (repository_id) REFERENCES gitops_repositories(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SELECT 'GitOps system tables created successfully' AS status;
