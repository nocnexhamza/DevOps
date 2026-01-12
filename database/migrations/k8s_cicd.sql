-- CI/CD Integration Hub Database Schema
-- Phase 2: GitLab, Jenkins, and Pipeline Management

-- CI/CD Integrations Table
CREATE TABLE IF NOT EXISTS k8s_cicd_integrations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    client_id INT,
    provider ENUM('gitlab', 'jenkins', 'github_actions', 'azure_devops', 'bitbucket') NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    api_url VARCHAR(500),
    credentials_encrypted TEXT,
    webhook_secret VARCHAR(255),
    repo_url VARCHAR(500),
    branch_pattern VARCHAR(255) DEFAULT 'main',
    target_cluster_id INT,
    target_namespace VARCHAR(255),
    auto_deploy BOOLEAN DEFAULT FALSE,
    is_enabled BOOLEAN DEFAULT TRUE,
    last_sync_at DATETIME,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_client_id (client_id),
    INDEX idx_target_cluster (target_cluster_id),
    INDEX idx_created_by (created_by),
    INDEX idx_provider (provider)
);

-- Pipeline Events Table (stores all pipeline runs)
CREATE TABLE IF NOT EXISTS k8s_pipeline_events (
    id INT PRIMARY KEY AUTO_INCREMENT,
    integration_id INT NOT NULL,
    event_type ENUM('push', 'merge_request', 'tag', 'manual', 'scheduled', 'webhook') NOT NULL,
    pipeline_id VARCHAR(255),
    commit_sha VARCHAR(64),
    commit_message TEXT,
    branch VARCHAR(255),
    author VARCHAR(255),
    status ENUM('pending', 'running', 'success', 'failed', 'cancelled', 'skipped') DEFAULT 'pending',
    stages_json JSON,
    artifacts_json JSON,
    triggered_at DATETIME,
    started_at DATETIME,
    completed_at DATETIME,
    duration_seconds INT,
    logs_url VARCHAR(500),
    error_message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (integration_id) REFERENCES k8s_cicd_integrations(id) ON DELETE CASCADE,
    INDEX idx_integration_status (integration_id, status),
    INDEX idx_triggered_at (triggered_at),
    INDEX idx_commit_sha (commit_sha)
);

-- Pipeline Stages Table (detailed stage tracking)
CREATE TABLE IF NOT EXISTS k8s_pipeline_stages (
    id INT PRIMARY KEY AUTO_INCREMENT,
    event_id INT NOT NULL,
    stage_name VARCHAR(255) NOT NULL,
    stage_order INT DEFAULT 0,
    status ENUM('pending', 'running', 'success', 'failed', 'cancelled', 'skipped') DEFAULT 'pending',
    started_at DATETIME,
    completed_at DATETIME,
    duration_seconds INT,
    logs TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES k8s_pipeline_events(id) ON DELETE CASCADE
);

-- Pipeline Jobs Table (individual jobs within stages)
CREATE TABLE IF NOT EXISTS k8s_pipeline_jobs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    stage_id INT NOT NULL,
    job_name VARCHAR(255) NOT NULL,
    job_id VARCHAR(255),
    status ENUM('pending', 'running', 'success', 'failed', 'cancelled', 'skipped') DEFAULT 'pending',
    runner_name VARCHAR(255),
    started_at DATETIME,
    completed_at DATETIME,
    duration_seconds INT,
    artifacts_json JSON,
    logs_url VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (stage_id) REFERENCES k8s_pipeline_stages(id) ON DELETE CASCADE
);

-- Deployment Triggers Table (link pipelines to K8s deployments)
CREATE TABLE IF NOT EXISTS k8s_deployment_triggers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    integration_id INT NOT NULL,
    event_id INT,
    cluster_id INT NOT NULL,
    namespace VARCHAR(255) NOT NULL,
    deployment_name VARCHAR(255) NOT NULL,
    image_tag VARCHAR(255),
    trigger_type ENUM('automatic', 'manual', 'rollback') DEFAULT 'automatic',
    status ENUM('pending', 'in_progress', 'success', 'failed', 'rolled_back') DEFAULT 'pending',
    triggered_by INT,
    triggered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME,
    rollback_to VARCHAR(255),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (integration_id) REFERENCES k8s_cicd_integrations(id) ON DELETE CASCADE,
    FOREIGN KEY (event_id) REFERENCES k8s_pipeline_events(id) ON DELETE SET NULL,
    INDEX idx_cluster_id (cluster_id),
    INDEX idx_triggered_by (triggered_by),
    INDEX idx_cluster_namespace (cluster_id, namespace)
);

-- Webhook Logs Table (for debugging)
CREATE TABLE IF NOT EXISTS k8s_webhook_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    integration_id INT,
    provider VARCHAR(50) NOT NULL,
    event_type VARCHAR(100),
    payload_json JSON,
    headers_json JSON,
    ip_address VARCHAR(45),
    processed BOOLEAN DEFAULT FALSE,
    error_message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (integration_id) REFERENCES k8s_cicd_integrations(id) ON DELETE SET NULL,
    INDEX idx_created_at (created_at)
);

-- Pipeline Metrics Table (for dashboard stats)
CREATE TABLE IF NOT EXISTS k8s_pipeline_metrics (
    id INT PRIMARY KEY AUTO_INCREMENT,
    integration_id INT NOT NULL,
    date DATE NOT NULL,
    total_runs INT DEFAULT 0,
    successful_runs INT DEFAULT 0,
    failed_runs INT DEFAULT 0,
    avg_duration_seconds INT DEFAULT 0,
    deployments_triggered INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_integration_date (integration_id, date),
    FOREIGN KEY (integration_id) REFERENCES k8s_cicd_integrations(id) ON DELETE CASCADE
);

-- Additional indexes are created inline with tables above
