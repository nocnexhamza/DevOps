-- Backup Management Tables
-- Migration for automated backup scheduling, storage integration, and restore functionality

-- Backup Schedules - Define backup policies
CREATE TABLE IF NOT EXISTS backup_schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    schedule_type ENUM('hourly', 'daily', 'weekly', 'monthly', 'custom') NOT NULL DEFAULT 'daily',
    cron_expression VARCHAR(100) DEFAULT NULL COMMENT 'For custom schedules',
    retention_days INT DEFAULT 30 COMMENT 'Days to keep backups',
    max_backups INT DEFAULT 10 COMMENT 'Maximum backups to retain',
    is_active TINYINT(1) DEFAULT 1,

    -- What to backup
    backup_type ENUM('full', 'incremental', 'differential') DEFAULT 'full',
    include_databases TINYINT(1) DEFAULT 1,
    include_files TINYINT(1) DEFAULT 1,
    include_containers TINYINT(1) DEFAULT 0,

    -- Source configuration
    source_type ENUM('server', 'container', 'kubernetes', 'database') NOT NULL,
    source_id INT NOT NULL COMMENT 'ID of server, container, or k8s resource',
    source_details JSON DEFAULT NULL COMMENT 'Additional source configuration',

    -- Storage configuration
    storage_provider ENUM('local', 's3', 'gcs', 'azure', 'sftp', 'ftp') NOT NULL DEFAULT 'local',
    storage_config JSON NOT NULL COMMENT 'Provider-specific configuration',

    -- Encryption
    encryption_enabled TINYINT(1) DEFAULT 0,
    encryption_key_id INT DEFAULT NULL,

    -- Compression
    compression_enabled TINYINT(1) DEFAULT 1,
    compression_type ENUM('gzip', 'bzip2', 'lz4', 'zstd') DEFAULT 'gzip',

    -- Notifications
    notify_on_success TINYINT(1) DEFAULT 0,
    notify_on_failure TINYINT(1) DEFAULT 1,
    notification_emails JSON DEFAULT NULL,

    -- Timing
    last_run_at TIMESTAMP NULL,
    next_run_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_active (user_id, is_active),
    INDEX idx_next_run (next_run_at, is_active),
    INDEX idx_source (source_type, source_id)
);

-- Backups - Individual backup records
CREATE TABLE IF NOT EXISTS backups (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    schedule_id INT DEFAULT NULL COMMENT 'NULL for manual backups',

    -- Backup identification
    backup_name VARCHAR(200) NOT NULL,
    backup_type ENUM('scheduled', 'manual', 'pre-update', 'pre-migration') NOT NULL DEFAULT 'scheduled',

    -- Source information
    source_type ENUM('server', 'container', 'kubernetes', 'database') NOT NULL,
    source_id INT NOT NULL,
    source_name VARCHAR(200),
    source_details JSON DEFAULT NULL,

    -- Status tracking
    status ENUM('pending', 'running', 'completed', 'failed', 'cancelled', 'expired') NOT NULL DEFAULT 'pending',
    progress INT DEFAULT 0 COMMENT 'Percentage 0-100',
    status_message TEXT,

    -- File information
    file_path VARCHAR(500),
    file_name VARCHAR(255),
    file_size BIGINT DEFAULT 0 COMMENT 'Size in bytes',
    checksum VARCHAR(128) COMMENT 'SHA256 hash for verification',

    -- Storage information
    storage_provider ENUM('local', 's3', 'gcs', 'azure', 'sftp', 'ftp') NOT NULL,
    storage_location VARCHAR(500),
    storage_config JSON DEFAULT NULL,

    -- Metadata
    compression_type ENUM('none', 'gzip', 'bzip2', 'lz4', 'zstd') DEFAULT 'gzip',
    encryption_enabled TINYINT(1) DEFAULT 0,

    -- Content details
    files_count INT DEFAULT 0,
    databases_count INT DEFAULT 0,
    containers_count INT DEFAULT 0,
    content_summary JSON DEFAULT NULL COMMENT 'Summary of backed up content',

    -- Timing
    started_at TIMESTAMP NULL,
    completed_at TIMESTAMP NULL,
    expires_at TIMESTAMP NULL COMMENT 'When backup should be auto-deleted',
    duration_seconds INT DEFAULT 0,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (schedule_id) REFERENCES backup_schedules(id) ON DELETE SET NULL,
    INDEX idx_user_status (user_id, status),
    INDEX idx_schedule (schedule_id),
    INDEX idx_expires (expires_at),
    INDEX idx_source (source_type, source_id),
    INDEX idx_created (created_at)
);

-- Restore Operations
CREATE TABLE IF NOT EXISTS backup_restores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    backup_id INT NOT NULL,

    -- Target information
    target_type ENUM('original', 'new_server', 'new_container', 'download') NOT NULL DEFAULT 'original',
    target_id INT DEFAULT NULL COMMENT 'ID if restoring to different target',
    target_details JSON DEFAULT NULL,

    -- Status tracking
    status ENUM('pending', 'downloading', 'extracting', 'restoring', 'completed', 'failed', 'cancelled') NOT NULL DEFAULT 'pending',
    progress INT DEFAULT 0,
    status_message TEXT,

    -- Options
    restore_databases TINYINT(1) DEFAULT 1,
    restore_files TINYINT(1) DEFAULT 1,
    restore_containers TINYINT(1) DEFAULT 0,
    overwrite_existing TINYINT(1) DEFAULT 0,

    -- Results
    files_restored INT DEFAULT 0,
    databases_restored INT DEFAULT 0,
    containers_restored INT DEFAULT 0,
    errors_count INT DEFAULT 0,
    error_log JSON DEFAULT NULL,

    -- Timing
    started_at TIMESTAMP NULL,
    completed_at TIMESTAMP NULL,
    duration_seconds INT DEFAULT 0,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (backup_id) REFERENCES backups(id) ON DELETE CASCADE,
    INDEX idx_user_status (user_id, status),
    INDEX idx_backup (backup_id)
);

-- Storage Providers - Configured backup destinations
CREATE TABLE IF NOT EXISTS backup_storage_providers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,

    name VARCHAR(100) NOT NULL,
    provider_type ENUM('local', 's3', 'gcs', 'azure', 'sftp', 'ftp') NOT NULL,

    -- Configuration (encrypted in application)
    config JSON NOT NULL COMMENT 'Provider-specific configuration',

    -- S3-compatible settings
    endpoint VARCHAR(500) DEFAULT NULL COMMENT 'Custom endpoint for S3-compatible storage',
    bucket VARCHAR(255) DEFAULT NULL,
    region VARCHAR(50) DEFAULT NULL,
    path_prefix VARCHAR(255) DEFAULT NULL,

    -- Status
    is_active TINYINT(1) DEFAULT 1,
    is_default TINYINT(1) DEFAULT 0,
    last_test_at TIMESTAMP NULL,
    last_test_status ENUM('success', 'failed') DEFAULT NULL,
    last_test_message TEXT,

    -- Usage statistics
    total_backups INT DEFAULT 0,
    total_size BIGINT DEFAULT 0,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_active (user_id, is_active),
    INDEX idx_user_default (user_id, is_default)
);

-- Backup Logs - Detailed operation logging
CREATE TABLE IF NOT EXISTS backup_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    backup_id INT DEFAULT NULL,
    restore_id INT DEFAULT NULL,
    schedule_id INT DEFAULT NULL,
    user_id INT NOT NULL,

    log_type ENUM('info', 'warning', 'error', 'debug') NOT NULL DEFAULT 'info',
    operation ENUM('backup_start', 'backup_progress', 'backup_complete', 'backup_failed',
                   'restore_start', 'restore_progress', 'restore_complete', 'restore_failed',
                   'upload_start', 'upload_complete', 'download_start', 'download_complete',
                   'cleanup', 'retention_applied', 'notification_sent') NOT NULL,
    message TEXT NOT NULL,
    details JSON DEFAULT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (backup_id) REFERENCES backups(id) ON DELETE CASCADE,
    FOREIGN KEY (restore_id) REFERENCES backup_restores(id) ON DELETE CASCADE,
    FOREIGN KEY (schedule_id) REFERENCES backup_schedules(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_backup (backup_id),
    INDEX idx_restore (restore_id),
    INDEX idx_created (created_at)
);

-- Backup Encryption Keys
CREATE TABLE IF NOT EXISTS backup_encryption_keys (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,

    key_name VARCHAR(100) NOT NULL,
    key_type ENUM('aes-256', 'aes-128') NOT NULL DEFAULT 'aes-256',

    -- The actual key is encrypted with the master key
    encrypted_key TEXT NOT NULL,
    key_hash VARCHAR(64) NOT NULL COMMENT 'For verification without decryption',

    is_active TINYINT(1) DEFAULT 1,
    is_default TINYINT(1) DEFAULT 0,

    last_used_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_active (user_id, is_active)
);

-- Insert default event types for webhooks (if not already added)
INSERT IGNORE INTO webhook_event_types (category, name, description, payload_example) VALUES
('Backups', 'backup.started', 'A backup operation has started', '{"backup_id": 1, "source": "server-1", "type": "scheduled"}'),
('Backups', 'backup.completed', 'A backup completed successfully', '{"backup_id": 1, "size_bytes": 1073741824, "duration_seconds": 120}'),
('Backups', 'backup.failed', 'A backup operation failed', '{"backup_id": 1, "error": "Connection timeout"}'),
('Backups', 'backup.restore_started', 'A restore operation has started', '{"restore_id": 1, "backup_id": 1, "target": "server-1"}'),
('Backups', 'backup.restore_completed', 'A restore completed successfully', '{"restore_id": 1, "files_restored": 150}'),
('Backups', 'backup.restore_failed', 'A restore operation failed', '{"restore_id": 1, "error": "Insufficient disk space"}'),
('Backups', 'backup.expiring', 'A backup is about to expire', '{"backup_id": 1, "expires_in_days": 3}'),
('Backups', 'backup.deleted', 'A backup was deleted', '{"backup_id": 1, "reason": "retention_policy"}');
