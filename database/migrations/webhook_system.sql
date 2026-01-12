-- Webhook System Migration
-- Allows clients to set up webhooks for various platform events

-- Webhook endpoints configured by users
CREATE TABLE IF NOT EXISTS webhooks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    url VARCHAR(500) NOT NULL,
    secret VARCHAR(255) NULL,
    events JSON NOT NULL,
    headers JSON DEFAULT NULL,
    is_active TINYINT(1) DEFAULT 1,
    retry_count INT DEFAULT 3,
    retry_delay INT DEFAULT 60,
    timeout_seconds INT DEFAULT 30,
    last_triggered_at TIMESTAMP NULL,
    last_success_at TIMESTAMP NULL,
    last_failure_at TIMESTAMP NULL,
    failure_count INT DEFAULT 0,
    success_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_active (user_id, is_active),
    INDEX idx_events ((CAST(events AS CHAR(500))))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Webhook delivery log
CREATE TABLE IF NOT EXISTS webhook_deliveries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    webhook_id INT NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    event_id VARCHAR(100) NULL,
    payload JSON NOT NULL,
    response_status INT NULL,
    response_body TEXT NULL,
    response_time_ms INT NULL,
    attempt_number INT DEFAULT 1,
    status ENUM('pending', 'success', 'failed', 'retrying') DEFAULT 'pending',
    error_message TEXT NULL,
    next_retry_at TIMESTAMP NULL,
    delivered_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (webhook_id) REFERENCES webhooks(id) ON DELETE CASCADE,
    INDEX idx_webhook_status (webhook_id, status),
    INDEX idx_status_retry (status, next_retry_at),
    INDEX idx_event_type (event_type),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Available webhook event types
CREATE TABLE IF NOT EXISTS webhook_event_types (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL,
    payload_example JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Insert default event types
INSERT INTO webhook_event_types (name, description, category, payload_example) VALUES
-- Deployment Events
('deployment.started', 'Triggered when a deployment begins', 'Deployments', '{"deployment_id": 123, "container_name": "my-app", "image": "nginx:latest", "status": "started"}'),
('deployment.completed', 'Triggered when a deployment completes successfully', 'Deployments', '{"deployment_id": 123, "container_name": "my-app", "status": "completed", "duration_seconds": 45}'),
('deployment.failed', 'Triggered when a deployment fails', 'Deployments', '{"deployment_id": 123, "container_name": "my-app", "status": "failed", "error": "Image pull failed"}'),

-- Container Events
('container.started', 'Triggered when a container starts', 'Containers', '{"container_id": "abc123", "container_name": "my-app", "status": "running"}'),
('container.stopped', 'Triggered when a container stops', 'Containers', '{"container_id": "abc123", "container_name": "my-app", "status": "stopped"}'),
('container.restarted', 'Triggered when a container restarts', 'Containers', '{"container_id": "abc123", "container_name": "my-app", "restart_count": 3}'),
('container.health_changed', 'Triggered when container health status changes', 'Containers', '{"container_id": "abc123", "container_name": "my-app", "health": "unhealthy", "previous_health": "healthy"}'),

-- Server Events
('server.connected', 'Triggered when a server connection is established', 'Servers', '{"server_id": 1, "server_name": "production-01", "status": "connected"}'),
('server.disconnected', 'Triggered when a server connection is lost', 'Servers', '{"server_id": 1, "server_name": "production-01", "status": "disconnected"}'),
('server.health_check_failed', 'Triggered when a server health check fails', 'Servers', '{"server_id": 1, "server_name": "production-01", "check_type": "ssh", "error": "Connection refused"}'),

-- SSL Certificate Events
('ssl.expiring_soon', 'Triggered when SSL certificate is expiring within threshold', 'SSL', '{"certificate_id": 1, "domain": "example.com", "expires_at": "2026-02-01", "days_remaining": 30}'),
('ssl.expired', 'Triggered when SSL certificate has expired', 'SSL', '{"certificate_id": 1, "domain": "example.com", "expired_at": "2026-01-01"}'),
('ssl.renewed', 'Triggered when SSL certificate is renewed', 'SSL', '{"certificate_id": 1, "domain": "example.com", "new_expiry": "2026-04-01"}'),

-- Backup Events
('backup.started', 'Triggered when a backup begins', 'Backups', '{"backup_id": 1, "target": "server-01", "type": "full"}'),
('backup.completed', 'Triggered when a backup completes', 'Backups', '{"backup_id": 1, "target": "server-01", "size_bytes": 1048576, "duration_seconds": 120}'),
('backup.failed', 'Triggered when a backup fails', 'Backups', '{"backup_id": 1, "target": "server-01", "error": "Disk full"}'),

-- Resource Alerts
('alert.cpu_high', 'Triggered when CPU usage exceeds threshold', 'Alerts', '{"resource": "server-01", "cpu_percent": 95, "threshold": 90}'),
('alert.memory_high', 'Triggered when memory usage exceeds threshold', 'Alerts', '{"resource": "server-01", "memory_percent": 92, "threshold": 85}'),
('alert.disk_high', 'Triggered when disk usage exceeds threshold', 'Alerts', '{"resource": "server-01", "disk_percent": 88, "threshold": 80}'),

-- Billing Events
('invoice.created', 'Triggered when a new invoice is generated', 'Billing', '{"invoice_id": 1, "amount": 99.99, "currency": "USD"}'),
('invoice.paid', 'Triggered when an invoice is paid', 'Billing', '{"invoice_id": 1, "amount": 99.99, "payment_method": "credit_card"}'),
('invoice.overdue', 'Triggered when an invoice becomes overdue', 'Billing', '{"invoice_id": 1, "amount": 99.99, "days_overdue": 7}');
