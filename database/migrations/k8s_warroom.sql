-- =====================================================
-- K8s War Room Command Center Migration
-- Phase 3: Real-time Dashboard, Timeline, Notifications
-- =====================================================

-- =====================================================
-- NOTIFICATION CHANNELS
-- Slack, Teams, Email, Custom Webhooks
-- =====================================================

CREATE TABLE IF NOT EXISTS k8s_notification_channels (
    id INT PRIMARY KEY AUTO_INCREMENT,
    client_id INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    channel_type ENUM('slack', 'teams', 'email', 'discord', 'webhook') NOT NULL,
    webhook_url VARCHAR(500),
    email_addresses TEXT, -- JSON array for email type
    config JSON, -- Additional configuration (bot token, etc.)
    events_filter JSON, -- Which events to notify about
    is_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_client_enabled (client_id, is_enabled),
    INDEX idx_channel_type (channel_type)
);

-- =====================================================
-- NOTIFICATION LOG
-- Track all sent notifications
-- =====================================================

CREATE TABLE IF NOT EXISTS k8s_notifications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    channel_id INT NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    event_source VARCHAR(100), -- migration, pipeline, cluster, deployment
    source_id INT, -- ID of the related entity
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    metadata JSON, -- Additional event data
    status ENUM('pending', 'sent', 'failed', 'retrying') DEFAULT 'pending',
    attempts INT DEFAULT 0,
    last_attempt_at DATETIME,
    error_message TEXT,
    sent_at DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (channel_id) REFERENCES k8s_notification_channels(id) ON DELETE CASCADE,
    INDEX idx_channel_status (channel_id, status),
    INDEX idx_event_source (event_source, source_id),
    INDEX idx_created (created_at)
);

-- =====================================================
-- WAR ROOM SESSIONS
-- Track active migration/operation sessions
-- =====================================================

CREATE TABLE IF NOT EXISTS k8s_warroom_sessions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    session_type ENUM('migration', 'incident', 'maintenance', 'deployment', 'drill') NOT NULL,
    related_migration_id INT,
    status ENUM('scheduled', 'active', 'paused', 'completed', 'cancelled') DEFAULT 'scheduled',
    severity ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
    scheduled_start DATETIME,
    scheduled_end DATETIME,
    actual_start DATETIME,
    actual_end DATETIME,
    participants JSON, -- Array of user IDs
    notification_channels JSON, -- Array of channel IDs
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_status (status),
    INDEX idx_scheduled (scheduled_start, scheduled_end),
    INDEX idx_created_by (created_by)
);

-- =====================================================
-- WAR ROOM TIMELINE EVENTS
-- Track all activities during a session
-- =====================================================

CREATE TABLE IF NOT EXISTS k8s_warroom_timeline (
    id INT PRIMARY KEY AUTO_INCREMENT,
    session_id INT NOT NULL,
    event_type ENUM(
        'session_start', 'session_end', 'session_pause', 'session_resume',
        'task_start', 'task_complete', 'task_failed', 'task_blocked',
        'decision_made', 'approval_requested', 'approval_granted', 'approval_denied',
        'issue_reported', 'issue_resolved', 'blocker_added', 'blocker_removed',
        'rollback_initiated', 'rollback_complete',
        'notification_sent', 'escalation',
        'note', 'checkpoint', 'milestone'
    ) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    metadata JSON, -- Additional event-specific data
    user_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES k8s_warroom_sessions(id) ON DELETE CASCADE,
    INDEX idx_session_time (session_id, created_at)
);

-- =====================================================
-- DECISION AUTHORITY WORKFLOW
-- Approval chains for critical operations
-- =====================================================

CREATE TABLE IF NOT EXISTS k8s_approval_workflows (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    operation_type VARCHAR(100) NOT NULL, -- migration_start, rollback, production_deploy, etc.
    approval_chain JSON, -- Array of approver user IDs or roles in order
    min_approvals INT DEFAULT 1,
    require_all BOOLEAN DEFAULT FALSE, -- Require all in chain vs just min_approvals
    timeout_hours INT DEFAULT 24,
    auto_reject_on_timeout BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_operation_active (operation_type, is_active)
);

CREATE TABLE IF NOT EXISTS k8s_approval_requests (
    id INT PRIMARY KEY AUTO_INCREMENT,
    workflow_id INT NOT NULL,
    session_id INT,
    operation_type VARCHAR(100) NOT NULL,
    operation_details JSON NOT NULL, -- What's being approved
    title VARCHAR(255) NOT NULL,
    description TEXT,
    urgency ENUM('low', 'normal', 'high', 'critical') DEFAULT 'normal',
    status ENUM('pending', 'approved', 'rejected', 'expired', 'cancelled') DEFAULT 'pending',
    requested_by INT NOT NULL,
    expires_at DATETIME,
    resolved_at DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (workflow_id) REFERENCES k8s_approval_workflows(id) ON DELETE CASCADE,
    FOREIGN KEY (session_id) REFERENCES k8s_warroom_sessions(id) ON DELETE SET NULL,
    INDEX idx_status (status),
    INDEX idx_requester (requested_by),
    INDEX idx_expires (expires_at)
);

CREATE TABLE IF NOT EXISTS k8s_approval_responses (
    id INT PRIMARY KEY AUTO_INCREMENT,
    request_id INT NOT NULL,
    approver_id INT NOT NULL,
    decision ENUM('approved', 'rejected') NOT NULL,
    comments TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (request_id) REFERENCES k8s_approval_requests(id) ON DELETE CASCADE,
    UNIQUE KEY unique_response (request_id, approver_id)
);

-- =====================================================
-- CLUSTER HEALTH SNAPSHOTS
-- For real-time dashboard
-- =====================================================

CREATE TABLE IF NOT EXISTS k8s_cluster_health (
    id INT PRIMARY KEY AUTO_INCREMENT,
    cluster_id INT NOT NULL,
    environment_id INT, -- Portainer environment ID
    health_status ENUM('healthy', 'degraded', 'critical', 'unknown') DEFAULT 'unknown',
    node_count INT DEFAULT 0,
    node_ready INT DEFAULT 0,
    pod_total INT DEFAULT 0,
    pod_running INT DEFAULT 0,
    pod_pending INT DEFAULT 0,
    pod_failed INT DEFAULT 0,
    cpu_usage_percent DECIMAL(5,2),
    memory_usage_percent DECIMAL(5,2),
    storage_usage_percent DECIMAL(5,2),
    alerts_count INT DEFAULT 0,
    critical_alerts INT DEFAULT 0,
    events_last_hour INT DEFAULT 0,
    metadata JSON, -- Additional metrics
    checked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_cluster_time (cluster_id, checked_at),
    INDEX idx_health (health_status)
);

-- =====================================================
-- REAL-TIME EVENT STREAM
-- For WebSocket broadcasting
-- =====================================================

CREATE TABLE IF NOT EXISTS k8s_event_stream (
    id INT PRIMARY KEY AUTO_INCREMENT,
    cluster_id INT,
    session_id INT,
    event_type VARCHAR(100) NOT NULL,
    severity ENUM('info', 'warning', 'error', 'critical') DEFAULT 'info',
    source VARCHAR(100), -- pod, node, deployment, etc.
    source_name VARCHAR(255),
    namespace VARCHAR(255),
    message TEXT NOT NULL,
    metadata JSON,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_cluster_time (cluster_id, created_at),
    INDEX idx_session (session_id),
    INDEX idx_severity (severity),
    INDEX idx_unread (is_read, created_at)
);

-- =====================================================
-- COMMUNICATION LOG
-- Track all team communications during sessions
-- =====================================================

CREATE TABLE IF NOT EXISTS k8s_warroom_communications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    session_id INT NOT NULL,
    user_id INT NOT NULL,
    message_type ENUM('chat', 'announcement', 'status_update', 'escalation') DEFAULT 'chat',
    message TEXT NOT NULL,
    attachments JSON, -- Links, screenshots, etc.
    is_pinned BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES k8s_warroom_sessions(id) ON DELETE CASCADE,
    INDEX idx_session_time (session_id, created_at),
    INDEX idx_pinned (session_id, is_pinned)
);

-- =====================================================
-- DEFAULT APPROVAL WORKFLOWS
-- =====================================================

INSERT INTO k8s_approval_workflows (name, description, operation_type, approval_chain, min_approvals, require_all, timeout_hours) VALUES
('Migration Start Approval', 'Requires approval before starting a migration', 'migration_start', '["admin"]', 1, FALSE, 24),
('Production Rollback', 'Emergency rollback requires quick approval', 'rollback', '["admin"]', 1, FALSE, 1),
('Production Deployment', 'Production deployments need sign-off', 'production_deploy', '["admin"]', 1, FALSE, 12),
('Maintenance Window Extension', 'Extend scheduled maintenance window', 'maintenance_extend', '["admin"]', 1, FALSE, 2),
('Database Migration', 'Database schema changes require approval', 'database_migration', '["admin"]', 2, FALSE, 24),
('Critical Config Change', 'Changes to critical configurations', 'critical_config', '["admin"]', 1, FALSE, 4);

-- =====================================================
-- VIEWS FOR REPORTING
-- =====================================================

CREATE OR REPLACE VIEW v_active_sessions AS
SELECT
    s.*,
    (SELECT COUNT(*) FROM k8s_warroom_timeline WHERE session_id = s.id) as event_count,
    (SELECT COUNT(*) FROM k8s_approval_requests WHERE session_id = s.id AND status = 'pending') as pending_approvals
FROM k8s_warroom_sessions s
WHERE s.status IN ('scheduled', 'active', 'paused');

CREATE OR REPLACE VIEW v_pending_approvals AS
SELECT
    ar.*,
    aw.name as workflow_name,
    s.name as session_name,
    TIMESTAMPDIFF(HOUR, ar.created_at, NOW()) as hours_pending
FROM k8s_approval_requests ar
JOIN k8s_approval_workflows aw ON ar.workflow_id = aw.id
LEFT JOIN k8s_warroom_sessions s ON ar.session_id = s.id
WHERE ar.status = 'pending';

CREATE OR REPLACE VIEW v_notification_stats AS
SELECT
    nc.id as channel_id,
    nc.name as channel_name,
    nc.channel_type,
    COUNT(n.id) as total_notifications,
    SUM(CASE WHEN n.status = 'sent' THEN 1 ELSE 0 END) as sent_count,
    SUM(CASE WHEN n.status = 'failed' THEN 1 ELSE 0 END) as failed_count,
    MAX(n.sent_at) as last_sent
FROM k8s_notification_channels nc
LEFT JOIN k8s_notifications n ON nc.id = n.channel_id
GROUP BY nc.id, nc.name, nc.channel_type;
