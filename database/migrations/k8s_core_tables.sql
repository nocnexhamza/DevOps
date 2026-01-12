-- =============================================
-- K8s Core Tables Migration
-- Creates foundation tables for K8s management
-- =============================================

-- =============================================
-- K8S CLUSTERS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_clusters (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    cluster_type ENUM('development', 'staging', 'production', 'dr') DEFAULT 'development',
    provider ENUM('aws_eks', 'gcp_gke', 'azure_aks', 'self_hosted', 'rancher', 'other') DEFAULT 'self_hosted',
    api_endpoint VARCHAR(500),
    kubeconfig_encrypted TEXT,
    version VARCHAR(50),
    region VARCHAR(100),
    node_count INT DEFAULT 0,
    status ENUM('active', 'inactive', 'maintenance', 'error') DEFAULT 'active',
    health_status ENUM('healthy', 'degraded', 'critical', 'unknown') DEFAULT 'unknown',
    last_health_check DATETIME,
    metadata JSON,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_status (status),
    INDEX idx_provider (provider),
    INDEX idx_type (cluster_type)
);

-- =============================================
-- USERS TABLE (if not exists)
-- =============================================
CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255),
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    full_name VARCHAR(255),
    role ENUM('admin', 'user', 'viewer') DEFAULT 'user',
    status ENUM('active', 'inactive', 'suspended') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- =============================================
-- K8S MIGRATIONS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_migrations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    source_cluster_id INT,
    target_cluster_id INT,
    status ENUM('planning', 'pre_migration', 'cutover', 'hypercare', 'completed', 'failed', 'cancelled') DEFAULT 'planning',
    phase_data JSON COMMENT 'Stores phase-specific data and progress',
    scheduled_start DATETIME,
    scheduled_end DATETIME,
    actual_start DATETIME,
    actual_end DATETIME,
    rollback_plan TEXT,
    notes TEXT,
    created_by INT,
    assigned_to JSON COMMENT 'Array of user IDs assigned to this migration',
    started_at DATETIME,
    completed_at DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_status (status),
    INDEX idx_dates (scheduled_start, scheduled_end)
);

-- =============================================
-- MIGRATION INVENTORIES TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_migration_inventories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    migration_id INT,
    cluster_id INT,
    scan_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    resource_type VARCHAR(100) NOT NULL,
    resource_name VARCHAR(255) NOT NULL,
    namespace VARCHAR(255) DEFAULT 'default',
    labels JSON,
    annotations JSON,
    yaml_content LONGTEXT,
    metadata_json JSON,
    dependencies JSON,
    issues JSON,
    status ENUM('discovered', 'reviewed', 'approved', 'migrated', 'verified', 'failed') DEFAULT 'discovered',
    migrated_at DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_migration (migration_id),
    INDEX idx_cluster (cluster_id),
    INDEX idx_type (resource_type),
    INDEX idx_namespace (namespace)
);

-- =============================================
-- MIGRATION CHECKLIST TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_migration_checklists (
    id INT PRIMARY KEY AUTO_INCREMENT,
    migration_id INT NOT NULL,
    phase VARCHAR(50) NOT NULL,
    task_order INT DEFAULT 0,
    task_title VARCHAR(255) NOT NULL,
    task_description TEXT,
    is_required BOOLEAN DEFAULT TRUE,
    is_completed BOOLEAN DEFAULT FALSE,
    status ENUM('pending', 'in_progress', 'completed', 'skipped', 'blocked') DEFAULT 'pending',
    completed_by INT,
    completed_at DATETIME,
    notes TEXT,
    blockers TEXT,
    evidence_url VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_migration_phase (migration_id, phase),
    INDEX idx_order (task_order)
);

-- =============================================
-- MIGRATION COMPARISON RESULTS
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_migration_comparisons (
    id INT PRIMARY KEY AUTO_INCREMENT,
    migration_id INT NOT NULL,
    comparison_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    comparison_type VARCHAR(50) NOT NULL,
    source_data JSON,
    target_data JSON,
    differences JSON,
    compatibility_score INT,
    warnings JSON,
    recommendations JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- MIGRATION LOGS
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_migration_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    migration_id INT NOT NULL,
    log_type VARCHAR(50) NOT NULL,
    message TEXT NOT NULL,
    details JSON,
    user_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_migration (migration_id),
    INDEX idx_type (log_type)
);

-- =============================================
-- CI/CD INTEGRATIONS
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_cicd_integrations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    client_id INT,
    name VARCHAR(255) NOT NULL,
    provider ENUM('gitlab', 'jenkins', 'github', 'azure_devops', 'bitbucket') NOT NULL,
    api_url VARCHAR(500),
    api_token_encrypted TEXT,
    webhook_secret VARCHAR(255),
    target_cluster_id INT,
    target_namespace VARCHAR(255),
    config JSON,
    is_enabled BOOLEAN DEFAULT TRUE,
    last_sync DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_provider (provider),
    INDEX idx_client (client_id)
);

-- =============================================
-- PIPELINE EVENTS
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_pipeline_events (
    id INT PRIMARY KEY AUTO_INCREMENT,
    integration_id INT NOT NULL,
    pipeline_id VARCHAR(255),
    event_type VARCHAR(100) NOT NULL,
    status ENUM('pending', 'running', 'success', 'failed', 'cancelled') DEFAULT 'pending',
    branch VARCHAR(255),
    commit_sha VARCHAR(100),
    commit_message TEXT,
    author VARCHAR(255),
    started_at DATETIME,
    finished_at DATETIME,
    duration_seconds INT,
    stages JSON,
    logs TEXT,
    metadata JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_integration (integration_id),
    INDEX idx_status (status),
    INDEX idx_pipeline (pipeline_id)
);

-- =============================================
-- PIPELINE STAGES
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_pipeline_stages (
    id INT PRIMARY KEY AUTO_INCREMENT,
    event_id INT NOT NULL,
    stage_name VARCHAR(255) NOT NULL,
    status ENUM('pending', 'running', 'success', 'failed', 'skipped') DEFAULT 'pending',
    started_at DATETIME,
    finished_at DATETIME,
    duration_seconds INT,
    logs TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_event (event_id)
);

-- =============================================
-- PIPELINE JOBS
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_pipeline_jobs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    stage_id INT,
    event_id INT NOT NULL,
    job_name VARCHAR(255) NOT NULL,
    status ENUM('pending', 'running', 'success', 'failed', 'skipped') DEFAULT 'pending',
    runner VARCHAR(255),
    started_at DATETIME,
    finished_at DATETIME,
    duration_seconds INT,
    logs LONGTEXT,
    artifacts JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_stage (stage_id),
    INDEX idx_event (event_id)
);

-- =============================================
-- DEPLOYMENT TRIGGERS
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_deployment_triggers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    integration_id INT NOT NULL,
    trigger_type ENUM('push', 'tag', 'merge_request', 'manual', 'schedule') NOT NULL,
    branch_pattern VARCHAR(255),
    target_namespace VARCHAR(255),
    deployment_config JSON,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_integration (integration_id)
);

-- =============================================
-- WEBHOOK LOGS
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_webhook_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    integration_id INT,
    event_type VARCHAR(100),
    payload JSON,
    headers JSON,
    processing_status ENUM('received', 'processed', 'failed', 'ignored') DEFAULT 'received',
    error_message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_integration (integration_id),
    INDEX idx_status (processing_status)
);

-- =============================================
-- PIPELINE METRICS (Daily Aggregates)
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_pipeline_metrics (
    id INT PRIMARY KEY AUTO_INCREMENT,
    integration_id INT NOT NULL,
    metric_date DATE NOT NULL,
    total_pipelines INT DEFAULT 0,
    successful_pipelines INT DEFAULT 0,
    failed_pipelines INT DEFAULT 0,
    avg_duration_seconds INT DEFAULT 0,
    total_deployments INT DEFAULT 0,
    successful_deployments INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_metric (integration_id, metric_date),
    INDEX idx_date (metric_date)
);

-- =============================================
-- CHECKLIST TEMPLATES
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_checklist_templates (
    id INT PRIMARY KEY AUTO_INCREMENT,
    phase VARCHAR(50) NOT NULL,
    task_order INT DEFAULT 0,
    task_title VARCHAR(255) NOT NULL,
    task_description TEXT,
    is_required BOOLEAN DEFAULT TRUE,
    category VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default checklist templates
INSERT INTO k8s_checklist_templates (phase, task_order, task_title, task_description, is_required, category) VALUES
-- Pre-Migration
('pre_migration', 1, 'Document current architecture', 'Create diagrams and documentation of existing setup', TRUE, 'Documentation'),
('pre_migration', 2, 'Inventory all workloads', 'List all deployments, services, and configurations', TRUE, 'Inventory'),
('pre_migration', 3, 'Identify dependencies', 'Map all internal and external dependencies', TRUE, 'Analysis'),
('pre_migration', 4, 'Review resource quotas', 'Verify target cluster has sufficient resources', TRUE, 'Planning'),
('pre_migration', 5, 'Backup all configurations', 'Export YAML manifests and secrets', TRUE, 'Backup'),
('pre_migration', 6, 'Test rollback procedure', 'Verify rollback process works', TRUE, 'Testing'),
('pre_migration', 7, 'Notify stakeholders', 'Send migration notification to all teams', TRUE, 'Communication'),
-- Cutover
('cutover', 1, 'Stop traffic to source', 'Redirect or stop incoming traffic', TRUE, 'Traffic'),
('cutover', 2, 'Final data sync', 'Sync any remaining data', TRUE, 'Data'),
('cutover', 3, 'Deploy to target cluster', 'Apply manifests to target', TRUE, 'Deployment'),
('cutover', 4, 'Verify deployments healthy', 'Check all pods are running', TRUE, 'Verification'),
('cutover', 5, 'Update DNS/routing', 'Point traffic to new cluster', TRUE, 'Traffic'),
('cutover', 6, 'Smoke tests', 'Run basic functionality tests', TRUE, 'Testing'),
-- Hypercare
('hypercare', 1, 'Monitor error rates', 'Watch for increased errors', TRUE, 'Monitoring'),
('hypercare', 2, 'Check performance metrics', 'Compare latency and throughput', TRUE, 'Monitoring'),
('hypercare', 3, 'Verify integrations', 'Test all external integrations', TRUE, 'Testing'),
('hypercare', 4, 'Review logs for issues', 'Check application logs', TRUE, 'Monitoring'),
('hypercare', 5, 'Get stakeholder sign-off', 'Confirm migration success', TRUE, 'Approval');
