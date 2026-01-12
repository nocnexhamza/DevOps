-- Scheduled Tasks Migration
-- Supports task scheduling for backups, maintenance, scripts, and webhooks

-- Check and create scheduled_tasks table
CREATE TABLE IF NOT EXISTS scheduled_tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    task_type ENUM('ssh_command', 'backup', 'http_webhook', 'docker_action', 'notification') NOT NULL,
    target_type ENUM('server', 'container', 'cluster', 'custom') DEFAULT 'server',
    target_id INT NULL,

    -- Task configuration (JSON)
    config JSON NOT NULL,

    -- Schedule (cron format)
    cron_expression VARCHAR(100) NOT NULL,
    timezone VARCHAR(50) DEFAULT 'UTC',

    -- Status
    is_enabled TINYINT(1) DEFAULT 1,
    last_run_at TIMESTAMP NULL,
    last_run_status ENUM('success', 'failed', 'running', 'skipped') NULL,
    next_run_at TIMESTAMP NULL,

    -- Failure handling
    retry_on_failure TINYINT(1) DEFAULT 0,
    max_retries INT DEFAULT 3,
    retry_count INT DEFAULT 0,
    notify_on_failure TINYINT(1) DEFAULT 1,
    notify_email VARCHAR(255) NULL,

    -- Timeouts
    timeout_seconds INT DEFAULT 300,

    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_next_run (next_run_at, is_enabled),
    INDEX idx_user_tasks (user_id, is_enabled),
    INDEX idx_task_type (task_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Task execution logs
CREATE TABLE IF NOT EXISTS scheduled_task_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    task_id INT NOT NULL,
    execution_id VARCHAR(36) NOT NULL,
    status ENUM('started', 'running', 'success', 'failed', 'timeout', 'skipped') NOT NULL,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP NULL,
    duration_seconds INT NULL,

    -- Output
    output TEXT,
    error_message TEXT,
    exit_code INT NULL,

    -- Retry info
    retry_attempt INT DEFAULT 0,

    -- Metadata
    triggered_by ENUM('schedule', 'manual', 'retry') DEFAULT 'schedule',
    triggered_by_user_id INT NULL,

    FOREIGN KEY (task_id) REFERENCES scheduled_tasks(id) ON DELETE CASCADE,
    INDEX idx_task_logs (task_id, started_at),
    INDEX idx_execution_id (execution_id),
    INDEX idx_status (status, started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Task templates (pre-configured tasks)
CREATE TABLE IF NOT EXISTS scheduled_task_templates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    task_type ENUM('ssh_command', 'backup', 'http_webhook', 'docker_action', 'notification') NOT NULL,
    config_template JSON NOT NULL,
    default_cron VARCHAR(100) NOT NULL,
    icon VARCHAR(50) DEFAULT 'fa-clock',
    category VARCHAR(50) DEFAULT 'general',
    is_system TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Insert default templates
INSERT INTO scheduled_task_templates (name, description, task_type, config_template, default_cron, icon, category, is_system) VALUES
('Daily Server Backup', 'Create a backup of server files using tar', 'ssh_command',
 '{"command": "tar -czf /backup/backup-$(date +%Y%m%d).tar.gz /var/www", "working_dir": "/"}',
 '0 2 * * *', 'fa-database', 'backup', 1),

('MySQL Database Backup', 'Backup MySQL database to file', 'ssh_command',
 '{"command": "mysqldump -u ${DB_USER} -p${DB_PASS} ${DB_NAME} > /backup/db-$(date +%Y%m%d).sql", "working_dir": "/"}',
 '0 3 * * *', 'fa-database', 'backup', 1),

('Clear Temp Files', 'Remove temporary files older than 7 days', 'ssh_command',
 '{"command": "find /tmp -type f -mtime +7 -delete", "working_dir": "/"}',
 '0 4 * * 0', 'fa-broom', 'maintenance', 1),

('Clear Log Files', 'Truncate log files larger than 100MB', 'ssh_command',
 '{"command": "find /var/log -name \"*.log\" -size +100M -exec truncate -s 0 {} \\;", "working_dir": "/"}',
 '0 5 * * 0', 'fa-file-alt', 'maintenance', 1),

('Docker Cleanup', 'Remove unused Docker images and containers', 'ssh_command',
 '{"command": "docker system prune -af --volumes", "working_dir": "/"}',
 '0 6 * * 0', 'fa-docker', 'maintenance', 1),

('SSL Certificate Check', 'Check SSL certificate expiry', 'ssh_command',
 '{"command": "echo | openssl s_client -servername ${DOMAIN} -connect ${DOMAIN}:443 2>/dev/null | openssl x509 -noout -dates", "working_dir": "/"}',
 '0 8 * * 1', 'fa-lock', 'monitoring', 1),

('Disk Space Alert', 'Alert if disk usage exceeds 80%', 'ssh_command',
 '{"command": "df -h / | awk \\\"NR==2 {gsub(/%/,\\\"\\\"); if(\\$5 > 80) print \\\"WARNING: Disk usage is \\\" \\$5 \\\"%\\\"}\\\"", "working_dir": "/"}',
 '0 */6 * * *', 'fa-hdd', 'monitoring', 1),

('Restart Service', 'Restart a specific service', 'ssh_command',
 '{"command": "systemctl restart ${SERVICE_NAME}", "working_dir": "/"}',
 '0 0 * * 0', 'fa-sync', 'maintenance', 1),

('HTTP Health Check', 'Check if a URL is accessible', 'http_webhook',
 '{"url": "${HEALTH_URL}", "method": "GET", "expected_status": 200}',
 '*/5 * * * *', 'fa-globe', 'monitoring', 1),

('Webhook Notification', 'Send a webhook notification', 'http_webhook',
 '{"url": "${WEBHOOK_URL}", "method": "POST", "headers": {"Content-Type": "application/json"}, "body": {"event": "scheduled_task"}}',
 '0 9 * * *', 'fa-bell', 'notification', 1);

SELECT 'Scheduled Tasks Migration Complete' as status;
