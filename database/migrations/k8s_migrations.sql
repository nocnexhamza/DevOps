-- K8s Migration Management System
-- Phase 1: Migration Foundation
-- Created: January 2, 2026

-- =============================================
-- MIGRATIONS TABLE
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
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (source_cluster_id) REFERENCES k8s_clusters(id) ON DELETE SET NULL,
    FOREIGN KEY (target_cluster_id) REFERENCES k8s_clusters(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_status (status),
    INDEX idx_dates (scheduled_start, scheduled_end)
);

-- =============================================
-- MIGRATION INVENTORIES TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_migration_inventories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    migration_id INT,
    cluster_id INT NOT NULL,
    scan_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    resource_type ENUM('deployment', 'statefulset', 'daemonset', 'service', 'ingress', 'configmap', 'secret', 'pvc', 'pv', 'serviceaccount', 'role', 'rolebinding', 'clusterrole', 'clusterrolebinding', 'networkpolicy', 'crd', 'job', 'cronjob', 'hpa', 'other') NOT NULL,
    resource_name VARCHAR(255) NOT NULL,
    namespace VARCHAR(255) DEFAULT 'default',
    labels JSON,
    annotations JSON,
    yaml_content LONGTEXT,
    metadata_json JSON COMMENT 'Additional metadata like replicas, images, ports, etc.',
    dependencies JSON COMMENT 'Related resources this depends on',
    issues JSON COMMENT 'Detected issues or warnings',
    status ENUM('discovered', 'reviewed', 'approved', 'migrated', 'verified', 'failed') DEFAULT 'discovered',
    migrated_at DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (migration_id) REFERENCES k8s_migrations(id) ON DELETE CASCADE,
    FOREIGN KEY (cluster_id) REFERENCES k8s_clusters(id) ON DELETE CASCADE,
    INDEX idx_migration (migration_id),
    INDEX idx_cluster (cluster_id),
    INDEX idx_type (resource_type),
    INDEX idx_namespace (namespace),
    UNIQUE KEY unique_resource (cluster_id, resource_type, namespace, resource_name)
);

-- =============================================
-- MIGRATION CHECKLIST TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_migration_checklists (
    id INT PRIMARY KEY AUTO_INCREMENT,
    migration_id INT NOT NULL,
    phase ENUM('pre_migration', 'd_minus_7', 'd_minus_3', 'd_minus_1', 'cutover_day', 'hypercare', 'post_migration') NOT NULL,
    task_order INT DEFAULT 0,
    task_title VARCHAR(255) NOT NULL,
    task_description TEXT,
    is_required BOOLEAN DEFAULT TRUE,
    is_completed BOOLEAN DEFAULT FALSE,
    completed_by INT,
    completed_at DATETIME,
    notes TEXT,
    blockers TEXT,
    evidence_url VARCHAR(500) COMMENT 'Link to evidence/screenshot',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (migration_id) REFERENCES k8s_migrations(id) ON DELETE CASCADE,
    FOREIGN KEY (completed_by) REFERENCES users(id) ON DELETE SET NULL,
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
    comparison_type ENUM('version', 'resources', 'quotas', 'policies', 'full') NOT NULL,
    source_data JSON,
    target_data JSON,
    differences JSON COMMENT 'Detected differences',
    compatibility_score INT COMMENT 'Compatibility percentage 0-100',
    warnings JSON,
    errors JSON,
    recommendations JSON,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (migration_id) REFERENCES k8s_migrations(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_migration (migration_id)
);

-- =============================================
-- MIGRATION ACTIVITY LOG
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_migration_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    migration_id INT NOT NULL,
    action VARCHAR(100) NOT NULL,
    action_type ENUM('info', 'warning', 'error', 'success', 'milestone') DEFAULT 'info',
    description TEXT,
    metadata JSON,
    performed_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (migration_id) REFERENCES k8s_migrations(id) ON DELETE CASCADE,
    FOREIGN KEY (performed_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_migration (migration_id),
    INDEX idx_type (action_type),
    INDEX idx_date (created_at)
);

-- =============================================
-- DEFAULT CHECKLIST TEMPLATES
-- =============================================
CREATE TABLE IF NOT EXISTS k8s_checklist_templates (
    id INT PRIMARY KEY AUTO_INCREMENT,
    phase ENUM('pre_migration', 'd_minus_7', 'd_minus_3', 'd_minus_1', 'cutover_day', 'hypercare', 'post_migration') NOT NULL,
    task_order INT DEFAULT 0,
    task_title VARCHAR(255) NOT NULL,
    task_description TEXT,
    is_required BOOLEAN DEFAULT TRUE,
    category VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- INSERT DEFAULT CHECKLIST TEMPLATES
-- =============================================
INSERT INTO k8s_checklist_templates (phase, task_order, task_title, task_description, is_required, category) VALUES
-- Pre-Migration (D-7)
('d_minus_7', 1, 'Verify source cluster access', 'Confirm kubectl access and permissions to source cluster', TRUE, 'Access'),
('d_minus_7', 2, 'Verify target cluster access', 'Confirm kubectl access and permissions to target cluster', TRUE, 'Access'),
('d_minus_7', 3, 'Run inventory scan', 'Execute full resource inventory scan on source cluster', TRUE, 'Discovery'),
('d_minus_7', 4, 'Review resource inventory', 'Review and approve all discovered resources', TRUE, 'Discovery'),
('d_minus_7', 5, 'Check version compatibility', 'Verify Kubernetes version compatibility between clusters', TRUE, 'Compatibility'),
('d_minus_7', 6, 'Verify storage classes', 'Ensure required storage classes exist in target', TRUE, 'Storage'),
('d_minus_7', 7, 'Check ingress configuration', 'Review and plan ingress/DNS migration', TRUE, 'Network'),
('d_minus_7', 8, 'Review secrets management', 'Plan for secrets migration (external secrets, vault, etc.)', TRUE, 'Security'),
('d_minus_7', 9, 'Notify stakeholders', 'Send migration notification to all stakeholders', TRUE, 'Communication'),
('d_minus_7', 10, 'Create backup plan', 'Document rollback and backup procedures', TRUE, 'Planning'),

-- D-3 Tasks
('d_minus_3', 1, 'Dry run deployment', 'Perform dry-run deployment to target cluster', TRUE, 'Testing'),
('d_minus_3', 2, 'Validate network policies', 'Test network policies in target cluster', TRUE, 'Network'),
('d_minus_3', 3, 'Test application connectivity', 'Verify application can connect to databases/services', TRUE, 'Testing'),
('d_minus_3', 4, 'Verify monitoring setup', 'Ensure monitoring/alerting is configured for target', TRUE, 'Monitoring'),
('d_minus_3', 5, 'Review resource quotas', 'Confirm resource quotas are set correctly', TRUE, 'Resources'),
('d_minus_3', 6, 'Final stakeholder notification', 'Send reminder notification with cutover schedule', TRUE, 'Communication'),

-- D-1 Tasks
('d_minus_1', 1, 'Final backup of source', 'Create final backup of source cluster resources', TRUE, 'Backup'),
('d_minus_1', 2, 'Freeze changes on source', 'Implement change freeze on source cluster', TRUE, 'Control'),
('d_minus_1', 3, 'War room setup', 'Prepare war room and communication channels', TRUE, 'Communication'),
('d_minus_1', 4, 'Verify team availability', 'Confirm all team members available for cutover', TRUE, 'Team'),
('d_minus_1', 5, 'Pre-cutover health check', 'Final health check of both clusters', TRUE, 'Validation'),

-- Cutover Day Tasks
('cutover_day', 1, 'Start cutover window', 'Begin official cutover maintenance window', TRUE, 'Execution'),
('cutover_day', 2, 'Scale down source workloads', 'Scale down deployments in source cluster', TRUE, 'Execution'),
('cutover_day', 3, 'Migrate persistent data', 'Execute data migration for PVCs if required', TRUE, 'Data'),
('cutover_day', 4, 'Deploy to target cluster', 'Apply all resources to target cluster', TRUE, 'Execution'),
('cutover_day', 5, 'Verify deployments healthy', 'Confirm all pods are running and healthy', TRUE, 'Validation'),
('cutover_day', 6, 'Switch DNS/Ingress', 'Update DNS records and ingress to target', TRUE, 'Network'),
('cutover_day', 7, 'Smoke test applications', 'Execute smoke tests on migrated applications', TRUE, 'Testing'),
('cutover_day', 8, 'Stakeholder sign-off', 'Get stakeholder approval that migration is successful', TRUE, 'Approval'),

-- Hypercare Tasks
('hypercare', 1, 'Monitor error rates', 'Watch error rates and latency for 24-48 hours', TRUE, 'Monitoring'),
('hypercare', 2, 'Review logs for issues', 'Check application logs for errors or warnings', TRUE, 'Monitoring'),
('hypercare', 3, 'Verify backup jobs', 'Confirm backup jobs are running on target', TRUE, 'Backup'),
('hypercare', 4, 'Performance validation', 'Compare performance metrics with baseline', TRUE, 'Performance'),
('hypercare', 5, 'Document issues', 'Log any issues encountered during hypercare', FALSE, 'Documentation'),

-- Post-Migration Tasks
('post_migration', 1, 'Decommission source resources', 'Remove or archive source cluster resources', FALSE, 'Cleanup'),
('post_migration', 2, 'Update documentation', 'Update runbooks and documentation', TRUE, 'Documentation'),
('post_migration', 3, 'Migration retrospective', 'Conduct lessons learned session', TRUE, 'Review'),
('post_migration', 4, 'Final sign-off', 'Get final migration completion sign-off', TRUE, 'Approval'),
('post_migration', 5, 'Close migration ticket', 'Close migration project/ticket', TRUE, 'Closure');
