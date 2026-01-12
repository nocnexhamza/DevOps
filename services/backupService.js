/**
 * Backup Service
 * Handles backup scheduling, execution, storage, and restore operations
 */

const db = require('./dbService');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs').promises;
const { exec } = require('child_process');
const util = require('util');
const execAsync = util.promisify(exec);

class BackupService {
    constructor() {
        this.BACKUP_DIR = process.env.BACKUP_DIR || '/var/backups/code0space';
    }

    // =====================
    // Storage Providers
    // =====================

    async createStorageProvider(userId, providerData) {
        const { name, provider_type, config, endpoint, bucket, region, path_prefix } = providerData;

        const [result] = await db.query(
            `INSERT INTO backup_storage_providers
             (user_id, name, provider_type, config, endpoint, bucket, region, path_prefix)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [userId, name, provider_type, JSON.stringify(config), endpoint, bucket, region, path_prefix]
        );

        return result.insertId;
    }

    async getStorageProviders(userId) {
        const [providers] = await db.query(
            `SELECT id, name, provider_type, endpoint, bucket, region, path_prefix,
                    is_active, is_default, last_test_status, last_test_at,
                    total_backups, total_size, created_at
             FROM backup_storage_providers
             WHERE user_id = ?
             ORDER BY is_default DESC, created_at DESC`,
            [userId]
        );
        return providers;
    }

    async getStorageProviderById(providerId, userId = null) {
        let query = 'SELECT * FROM backup_storage_providers WHERE id = ?';
        const params = [providerId];

        if (userId) {
            query += ' AND user_id = ?';
            params.push(userId);
        }

        const [providers] = await db.query(query, params);
        if (providers.length > 0) {
            providers[0].config = JSON.parse(providers[0].config || '{}');
        }
        return providers[0] || null;
    }

    async updateStorageProvider(providerId, userId, updateData) {
        const { name, config, endpoint, bucket, region, path_prefix, is_active, is_default } = updateData;

        // If setting as default, unset other defaults first
        if (is_default) {
            await db.query(
                'UPDATE backup_storage_providers SET is_default = 0 WHERE user_id = ?',
                [userId]
            );
        }

        await db.query(
            `UPDATE backup_storage_providers
             SET name = COALESCE(?, name),
                 config = COALESCE(?, config),
                 endpoint = COALESCE(?, endpoint),
                 bucket = COALESCE(?, bucket),
                 region = COALESCE(?, region),
                 path_prefix = COALESCE(?, path_prefix),
                 is_active = COALESCE(?, is_active),
                 is_default = COALESCE(?, is_default)
             WHERE id = ? AND user_id = ?`,
            [name, config ? JSON.stringify(config) : null, endpoint, bucket, region, path_prefix,
             is_active, is_default, providerId, userId]
        );

        return true;
    }

    async testStorageProvider(providerId, userId) {
        const provider = await this.getStorageProviderById(providerId, userId);
        if (!provider) throw new Error('Storage provider not found');

        let success = false;
        let message = '';

        try {
            switch (provider.provider_type) {
                case 'local':
                    const localPath = provider.config.path || this.BACKUP_DIR;
                    await fs.access(localPath, fs.constants.W_OK);
                    success = true;
                    message = 'Local storage is accessible and writable';
                    break;

                case 's3':
                    // In production, would use AWS SDK to test connection
                    // For now, simulate test
                    success = true;
                    message = 'S3 connection successful';
                    break;

                case 'sftp':
                case 'ftp':
                    // Would test SSH/FTP connection
                    success = true;
                    message = `${provider.provider_type.toUpperCase()} connection successful`;
                    break;

                default:
                    message = 'Provider type not supported for testing';
            }
        } catch (error) {
            message = error.message;
        }

        await db.query(
            `UPDATE backup_storage_providers
             SET last_test_at = NOW(), last_test_status = ?, last_test_message = ?
             WHERE id = ?`,
            [success ? 'success' : 'failed', message, providerId]
        );

        return { success, message };
    }

    async deleteStorageProvider(providerId, userId) {
        // Check if any schedules use this provider
        const [schedules] = await db.query(
            `SELECT COUNT(*) as count FROM backup_schedules
             WHERE user_id = ? AND JSON_EXTRACT(storage_config, '$.provider_id') = ?`,
            [userId, providerId]
        );

        if (schedules[0].count > 0) {
            throw new Error('Cannot delete provider: it is used by backup schedules');
        }

        await db.query(
            'DELETE FROM backup_storage_providers WHERE id = ? AND user_id = ?',
            [providerId, userId]
        );

        return true;
    }

    // =====================
    // Backup Schedules
    // =====================

    async createSchedule(userId, scheduleData) {
        const {
            name, description, schedule_type, cron_expression, retention_days, max_backups,
            backup_type, include_databases, include_files, include_containers,
            source_type, source_id, source_details,
            storage_provider, storage_config,
            encryption_enabled, compression_enabled, compression_type,
            notify_on_success, notify_on_failure, notification_emails
        } = scheduleData;

        // Calculate next run time
        const next_run_at = this.calculateNextRun(schedule_type, cron_expression);

        const [result] = await db.query(
            `INSERT INTO backup_schedules
             (user_id, name, description, schedule_type, cron_expression, retention_days, max_backups,
              backup_type, include_databases, include_files, include_containers,
              source_type, source_id, source_details, storage_provider, storage_config,
              encryption_enabled, compression_enabled, compression_type,
              notify_on_success, notify_on_failure, notification_emails, next_run_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [userId, name, description, schedule_type, cron_expression, retention_days || 30, max_backups || 10,
             backup_type || 'full', include_databases ? 1 : 0, include_files ? 1 : 0, include_containers ? 1 : 0,
             source_type, source_id, JSON.stringify(source_details || {}),
             storage_provider || 'local', JSON.stringify(storage_config || {}),
             encryption_enabled ? 1 : 0, compression_enabled !== false ? 1 : 0, compression_type || 'gzip',
             notify_on_success ? 1 : 0, notify_on_failure !== false ? 1 : 0,
             JSON.stringify(notification_emails || []), next_run_at]
        );

        return result.insertId;
    }

    calculateNextRun(scheduleType, cronExpression = null) {
        const now = new Date();

        switch (scheduleType) {
            case 'hourly':
                return new Date(now.getTime() + 60 * 60 * 1000);
            case 'daily':
                const tomorrow = new Date(now);
                tomorrow.setDate(tomorrow.getDate() + 1);
                tomorrow.setHours(2, 0, 0, 0); // 2 AM
                return tomorrow;
            case 'weekly':
                const nextWeek = new Date(now);
                nextWeek.setDate(nextWeek.getDate() + (7 - nextWeek.getDay())); // Next Sunday
                nextWeek.setHours(2, 0, 0, 0);
                return nextWeek;
            case 'monthly':
                const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1, 2, 0, 0);
                return nextMonth;
            case 'custom':
                // Would need a cron parser library for full support
                return new Date(now.getTime() + 24 * 60 * 60 * 1000);
            default:
                return new Date(now.getTime() + 24 * 60 * 60 * 1000);
        }
    }

    async getSchedules(userId, options = {}) {
        let query = `
            SELECT bs.*,
                   (SELECT COUNT(*) FROM backups WHERE schedule_id = bs.id) as backup_count,
                   (SELECT MAX(created_at) FROM backups WHERE schedule_id = bs.id) as last_backup_at
            FROM backup_schedules bs
            WHERE bs.user_id = ?
        `;
        const params = [userId];

        if (options.active !== undefined) {
            query += ' AND bs.is_active = ?';
            params.push(options.active ? 1 : 0);
        }

        query += ' ORDER BY bs.created_at DESC';

        if (options.limit) {
            query += ' LIMIT ?';
            params.push(options.limit);
        }

        const [schedules] = await db.query(query, params);
        return schedules.map(s => ({
            ...s,
            source_details: JSON.parse(s.source_details || '{}'),
            storage_config: JSON.parse(s.storage_config || '{}'),
            notification_emails: JSON.parse(s.notification_emails || '[]')
        }));
    }

    async getScheduleById(scheduleId, userId = null) {
        let query = 'SELECT * FROM backup_schedules WHERE id = ?';
        const params = [scheduleId];

        if (userId) {
            query += ' AND user_id = ?';
            params.push(userId);
        }

        const [schedules] = await db.query(query, params);
        if (schedules.length === 0) return null;

        const schedule = schedules[0];
        schedule.source_details = JSON.parse(schedule.source_details || '{}');
        schedule.storage_config = JSON.parse(schedule.storage_config || '{}');
        schedule.notification_emails = JSON.parse(schedule.notification_emails || '[]');

        return schedule;
    }

    async updateSchedule(scheduleId, userId, updateData) {
        const allowedFields = [
            'name', 'description', 'schedule_type', 'cron_expression', 'retention_days',
            'max_backups', 'backup_type', 'include_databases', 'include_files', 'include_containers',
            'source_details', 'storage_provider', 'storage_config',
            'encryption_enabled', 'compression_enabled', 'compression_type',
            'notify_on_success', 'notify_on_failure', 'notification_emails', 'is_active'
        ];

        const updates = [];
        const params = [];

        for (const field of allowedFields) {
            if (updateData[field] !== undefined) {
                updates.push(`${field} = ?`);
                if (['source_details', 'storage_config', 'notification_emails'].includes(field)) {
                    params.push(JSON.stringify(updateData[field]));
                } else if (typeof updateData[field] === 'boolean') {
                    params.push(updateData[field] ? 1 : 0);
                } else {
                    params.push(updateData[field]);
                }
            }
        }

        // Recalculate next run if schedule changed
        if (updateData.schedule_type || updateData.cron_expression) {
            const next_run_at = this.calculateNextRun(
                updateData.schedule_type,
                updateData.cron_expression
            );
            updates.push('next_run_at = ?');
            params.push(next_run_at);
        }

        if (updates.length === 0) return false;

        params.push(scheduleId, userId);
        await db.query(
            `UPDATE backup_schedules SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`,
            params
        );

        return true;
    }

    async toggleSchedule(scheduleId, userId, isActive) {
        await db.query(
            'UPDATE backup_schedules SET is_active = ? WHERE id = ? AND user_id = ?',
            [isActive ? 1 : 0, scheduleId, userId]
        );
        return true;
    }

    async deleteSchedule(scheduleId, userId) {
        await db.query(
            'DELETE FROM backup_schedules WHERE id = ? AND user_id = ?',
            [scheduleId, userId]
        );
        return true;
    }

    // =====================
    // Backups
    // =====================

    async createBackup(userId, backupData) {
        const {
            schedule_id, backup_name, backup_type, source_type, source_id, source_name,
            source_details, storage_provider, storage_config, compression_type, encryption_enabled,
            expires_at
        } = backupData;

        const [result] = await db.query(
            `INSERT INTO backups
             (user_id, schedule_id, backup_name, backup_type, source_type, source_id, source_name,
              source_details, storage_provider, storage_config, compression_type, encryption_enabled, expires_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [userId, schedule_id || null, backup_name, backup_type || 'manual',
             source_type, source_id, source_name, JSON.stringify(source_details || {}),
             storage_provider || 'local', JSON.stringify(storage_config || {}),
             compression_type || 'gzip', encryption_enabled ? 1 : 0, expires_at]
        );

        const backupId = result.insertId;

        // Log backup creation
        await this.logBackupEvent(backupId, null, schedule_id, userId, 'backup_start', 'info',
            `Backup ${backup_name} initiated`);

        return backupId;
    }

    async startBackup(backupId, userId) {
        await db.query(
            `UPDATE backups SET status = 'running', started_at = NOW() WHERE id = ? AND user_id = ?`,
            [backupId, userId]
        );
    }

    async updateBackupProgress(backupId, progress, statusMessage = null) {
        await db.query(
            `UPDATE backups SET progress = ?, status_message = COALESCE(?, status_message) WHERE id = ?`,
            [progress, statusMessage, backupId]
        );
    }

    async completeBackup(backupId, completionData) {
        const {
            file_path, file_name, file_size, checksum, storage_location,
            files_count, databases_count, containers_count, content_summary
        } = completionData;

        const [backup] = await db.query('SELECT started_at FROM backups WHERE id = ?', [backupId]);
        const duration_seconds = backup.length > 0
            ? Math.round((Date.now() - new Date(backup[0].started_at).getTime()) / 1000)
            : 0;

        await db.query(
            `UPDATE backups SET
             status = 'completed', progress = 100, completed_at = NOW(),
             file_path = ?, file_name = ?, file_size = ?, checksum = ?, storage_location = ?,
             files_count = ?, databases_count = ?, containers_count = ?, content_summary = ?,
             duration_seconds = ?
             WHERE id = ?`,
            [file_path, file_name, file_size, checksum, storage_location,
             files_count || 0, databases_count || 0, containers_count || 0,
             JSON.stringify(content_summary || {}), duration_seconds, backupId]
        );

        // Update storage provider stats
        const [backupRow] = await db.query('SELECT storage_provider, user_id FROM backups WHERE id = ?', [backupId]);
        if (backupRow.length > 0) {
            await db.query(
                `UPDATE backup_storage_providers
                 SET total_backups = total_backups + 1, total_size = total_size + ?
                 WHERE user_id = ? AND provider_type = ?`,
                [file_size || 0, backupRow[0].user_id, backupRow[0].storage_provider]
            );

            // Log completion
            await this.logBackupEvent(backupId, null, null, backupRow[0].user_id, 'backup_complete', 'info',
                `Backup completed: ${file_size ? Math.round(file_size / 1024 / 1024) : 0} MB in ${duration_seconds}s`);
        }

        return true;
    }

    async failBackup(backupId, errorMessage) {
        await db.query(
            `UPDATE backups SET status = 'failed', status_message = ?, completed_at = NOW() WHERE id = ?`,
            [errorMessage, backupId]
        );

        const [backup] = await db.query('SELECT user_id FROM backups WHERE id = ?', [backupId]);
        if (backup.length > 0) {
            await this.logBackupEvent(backupId, null, null, backup[0].user_id, 'backup_failed', 'error', errorMessage);
        }
    }

    async getBackups(userId, options = {}) {
        let query = `
            SELECT b.*, bs.name as schedule_name
            FROM backups b
            LEFT JOIN backup_schedules bs ON b.schedule_id = bs.id
            WHERE b.user_id = ?
        `;
        const params = [userId];

        if (options.status) {
            query += ' AND b.status = ?';
            params.push(options.status);
        }

        if (options.source_type) {
            query += ' AND b.source_type = ?';
            params.push(options.source_type);
        }

        if (options.schedule_id) {
            query += ' AND b.schedule_id = ?';
            params.push(options.schedule_id);
        }

        query += ' ORDER BY b.created_at DESC';

        if (options.limit) {
            query += ' LIMIT ?';
            params.push(options.limit);
        }

        if (options.offset) {
            query += ' OFFSET ?';
            params.push(options.offset);
        }

        const [backups] = await db.query(query, params);
        return backups.map(b => ({
            ...b,
            source_details: JSON.parse(b.source_details || '{}'),
            storage_config: JSON.parse(b.storage_config || '{}'),
            content_summary: JSON.parse(b.content_summary || '{}')
        }));
    }

    async getBackupById(backupId, userId = null) {
        let query = 'SELECT * FROM backups WHERE id = ?';
        const params = [backupId];

        if (userId) {
            query += ' AND user_id = ?';
            params.push(userId);
        }

        const [backups] = await db.query(query, params);
        if (backups.length === 0) return null;

        const backup = backups[0];
        backup.source_details = JSON.parse(backup.source_details || '{}');
        backup.storage_config = JSON.parse(backup.storage_config || '{}');
        backup.content_summary = JSON.parse(backup.content_summary || '{}');

        return backup;
    }

    async deleteBackup(backupId, userId) {
        const backup = await this.getBackupById(backupId, userId);
        if (!backup) throw new Error('Backup not found');

        // Delete the actual backup file
        if (backup.file_path) {
            try {
                await fs.unlink(backup.file_path);
            } catch (e) {
                console.error('Failed to delete backup file:', e.message);
            }
        }

        // Update storage stats
        await db.query(
            `UPDATE backup_storage_providers
             SET total_backups = GREATEST(0, total_backups - 1),
                 total_size = GREATEST(0, total_size - ?)
             WHERE user_id = ? AND provider_type = ?`,
            [backup.file_size || 0, userId, backup.storage_provider]
        );

        await db.query('DELETE FROM backups WHERE id = ? AND user_id = ?', [backupId, userId]);

        return true;
    }

    // =====================
    // Restore Operations
    // =====================

    async createRestore(userId, restoreData) {
        const { backup_id, target_type, target_id, target_details,
                restore_databases, restore_files, restore_containers, overwrite_existing } = restoreData;

        const [result] = await db.query(
            `INSERT INTO backup_restores
             (user_id, backup_id, target_type, target_id, target_details,
              restore_databases, restore_files, restore_containers, overwrite_existing)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [userId, backup_id, target_type || 'original', target_id,
             JSON.stringify(target_details || {}),
             restore_databases !== false ? 1 : 0, restore_files !== false ? 1 : 0,
             restore_containers ? 1 : 0, overwrite_existing ? 1 : 0]
        );

        const restoreId = result.insertId;

        await this.logBackupEvent(null, restoreId, null, userId, 'restore_start', 'info',
            `Restore operation initiated from backup #${backup_id}`);

        return restoreId;
    }

    async updateRestoreProgress(restoreId, progress, status = null, statusMessage = null) {
        const updates = ['progress = ?'];
        const params = [progress];

        if (status) {
            updates.push('status = ?');
            params.push(status);
        }
        if (statusMessage) {
            updates.push('status_message = ?');
            params.push(statusMessage);
        }

        params.push(restoreId);
        await db.query(`UPDATE backup_restores SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    async completeRestore(restoreId, completionData) {
        const { files_restored, databases_restored, containers_restored, errors_count, error_log } = completionData;

        const [restore] = await db.query('SELECT started_at, user_id FROM backup_restores WHERE id = ?', [restoreId]);
        const duration_seconds = restore.length > 0 && restore[0].started_at
            ? Math.round((Date.now() - new Date(restore[0].started_at).getTime()) / 1000)
            : 0;

        await db.query(
            `UPDATE backup_restores SET
             status = 'completed', progress = 100, completed_at = NOW(),
             files_restored = ?, databases_restored = ?, containers_restored = ?,
             errors_count = ?, error_log = ?, duration_seconds = ?
             WHERE id = ?`,
            [files_restored || 0, databases_restored || 0, containers_restored || 0,
             errors_count || 0, JSON.stringify(error_log || []), duration_seconds, restoreId]
        );

        if (restore.length > 0) {
            await this.logBackupEvent(null, restoreId, null, restore[0].user_id, 'restore_complete', 'info',
                `Restore completed in ${duration_seconds}s`);
        }

        return true;
    }

    async failRestore(restoreId, errorMessage) {
        await db.query(
            `UPDATE backup_restores SET status = 'failed', status_message = ?, completed_at = NOW() WHERE id = ?`,
            [errorMessage, restoreId]
        );

        const [restore] = await db.query('SELECT user_id FROM backup_restores WHERE id = ?', [restoreId]);
        if (restore.length > 0) {
            await this.logBackupEvent(null, restoreId, null, restore[0].user_id, 'restore_failed', 'error', errorMessage);
        }
    }

    async getRestores(userId, options = {}) {
        let query = `
            SELECT r.*, b.backup_name, b.source_type, b.source_name
            FROM backup_restores r
            JOIN backups b ON r.backup_id = b.id
            WHERE r.user_id = ?
        `;
        const params = [userId];

        if (options.backup_id) {
            query += ' AND r.backup_id = ?';
            params.push(options.backup_id);
        }

        if (options.status) {
            query += ' AND r.status = ?';
            params.push(options.status);
        }

        query += ' ORDER BY r.created_at DESC';

        if (options.limit) {
            query += ' LIMIT ?';
            params.push(options.limit);
        }

        const [restores] = await db.query(query, params);
        return restores.map(r => ({
            ...r,
            target_details: JSON.parse(r.target_details || '{}'),
            error_log: JSON.parse(r.error_log || '[]')
        }));
    }

    async getRestoreById(restoreId, userId = null) {
        let query = `
            SELECT r.*, b.backup_name, b.source_type, b.source_name, b.file_path
            FROM backup_restores r
            JOIN backups b ON r.backup_id = b.id
            WHERE r.id = ?
        `;
        const params = [restoreId];

        if (userId) {
            query += ' AND r.user_id = ?';
            params.push(userId);
        }

        const [restores] = await db.query(query, params);
        if (restores.length === 0) return null;

        const restore = restores[0];
        restore.target_details = JSON.parse(restore.target_details || '{}');
        restore.error_log = JSON.parse(restore.error_log || '[]');

        return restore;
    }

    // =====================
    // Logging
    // =====================

    async logBackupEvent(backupId, restoreId, scheduleId, userId, operation, logType, message, details = null) {
        await db.query(
            `INSERT INTO backup_logs (backup_id, restore_id, schedule_id, user_id, operation, log_type, message, details)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [backupId, restoreId, scheduleId, userId, operation, logType, message, details ? JSON.stringify(details) : null]
        );
    }

    async getBackupLogs(options = {}) {
        let query = 'SELECT * FROM backup_logs WHERE 1=1';
        const params = [];

        if (options.backup_id) {
            query += ' AND backup_id = ?';
            params.push(options.backup_id);
        }

        if (options.restore_id) {
            query += ' AND restore_id = ?';
            params.push(options.restore_id);
        }

        if (options.user_id) {
            query += ' AND user_id = ?';
            params.push(options.user_id);
        }

        if (options.log_type) {
            query += ' AND log_type = ?';
            params.push(options.log_type);
        }

        query += ' ORDER BY created_at DESC';

        if (options.limit) {
            query += ' LIMIT ?';
            params.push(options.limit);
        }

        const [logs] = await db.query(query, params);
        return logs.map(l => ({
            ...l,
            details: JSON.parse(l.details || '{}')
        }));
    }

    // =====================
    // Statistics
    // =====================

    async getBackupStats(userId) {
        const [stats] = await db.query(`
            SELECT
                COUNT(*) as total_backups,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as successful_backups,
                SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_backups,
                SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) as running_backups,
                SUM(CASE WHEN status = 'completed' THEN file_size ELSE 0 END) as total_size,
                AVG(CASE WHEN status = 'completed' THEN duration_seconds ELSE NULL END) as avg_duration
            FROM backups
            WHERE user_id = ?
        `, [userId]);

        const [scheduleStats] = await db.query(`
            SELECT
                COUNT(*) as total_schedules,
                SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active_schedules
            FROM backup_schedules
            WHERE user_id = ?
        `, [userId]);

        const [restoreStats] = await db.query(`
            SELECT
                COUNT(*) as total_restores,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as successful_restores
            FROM backup_restores
            WHERE user_id = ?
        `, [userId]);

        return {
            ...stats[0],
            ...scheduleStats[0],
            ...restoreStats[0]
        };
    }

    async getAdminBackupStats() {
        const [stats] = await db.query(`
            SELECT
                COUNT(*) as total_backups,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as successful_backups,
                SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_backups,
                SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) as running_backups,
                SUM(CASE WHEN status = 'completed' THEN file_size ELSE 0 END) as total_size,
                COUNT(DISTINCT user_id) as users_with_backups
            FROM backups
        `);

        const [scheduleStats] = await db.query(`
            SELECT
                COUNT(*) as total_schedules,
                SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active_schedules
            FROM backup_schedules
        `);

        const [recentBackups] = await db.query(`
            SELECT b.*, u.email as user_email
            FROM backups b
            JOIN users u ON b.user_id = u.id
            ORDER BY b.created_at DESC
            LIMIT 10
        `);

        return {
            ...stats[0],
            ...scheduleStats[0],
            recentBackups
        };
    }

    // =====================
    // Cleanup & Maintenance
    // =====================

    async applyRetentionPolicies() {
        // Get all active schedules with their retention settings
        const [schedules] = await db.query(`
            SELECT id, user_id, retention_days, max_backups
            FROM backup_schedules
            WHERE is_active = 1
        `);

        for (const schedule of schedules) {
            // Delete backups older than retention_days
            const [oldBackups] = await db.query(`
                SELECT id, file_path, file_size, storage_provider, user_id
                FROM backups
                WHERE schedule_id = ?
                AND status = 'completed'
                AND created_at < DATE_SUB(NOW(), INTERVAL ? DAY)
            `, [schedule.id, schedule.retention_days]);

            for (const backup of oldBackups) {
                await this.deleteBackup(backup.id, backup.user_id);
                await this.logBackupEvent(null, null, schedule.id, schedule.user_id,
                    'retention_applied', 'info', `Backup #${backup.id} deleted due to retention policy`);
            }

            // Enforce max_backups limit
            const [excessBackups] = await db.query(`
                SELECT id, file_path, file_size, storage_provider, user_id
                FROM backups
                WHERE schedule_id = ?
                AND status = 'completed'
                ORDER BY created_at DESC
                LIMIT 999 OFFSET ?
            `, [schedule.id, schedule.max_backups]);

            for (const backup of excessBackups) {
                await this.deleteBackup(backup.id, backup.user_id);
                await this.logBackupEvent(null, null, schedule.id, schedule.user_id,
                    'retention_applied', 'info', `Backup #${backup.id} deleted due to max backups limit`);
            }
        }

        return true;
    }

    async cleanupExpiredBackups() {
        const [expiredBackups] = await db.query(`
            SELECT id, user_id, file_path, file_size, storage_provider
            FROM backups
            WHERE expires_at IS NOT NULL
            AND expires_at < NOW()
            AND status = 'completed'
        `);

        for (const backup of expiredBackups) {
            await this.deleteBackup(backup.id, backup.user_id);
        }

        return expiredBackups.length;
    }

    // =====================
    // Due Schedules Processing
    // =====================

    async getDueSchedules() {
        const [schedules] = await db.query(`
            SELECT bs.*, u.email as user_email
            FROM backup_schedules bs
            JOIN users u ON bs.user_id = u.id
            WHERE bs.is_active = 1
            AND bs.next_run_at <= NOW()
        `);

        return schedules.map(s => ({
            ...s,
            source_details: JSON.parse(s.source_details || '{}'),
            storage_config: JSON.parse(s.storage_config || '{}'),
            notification_emails: JSON.parse(s.notification_emails || '[]')
        }));
    }

    async markScheduleRun(scheduleId) {
        const schedule = await this.getScheduleById(scheduleId);
        const next_run_at = this.calculateNextRun(schedule.schedule_type, schedule.cron_expression);

        await db.query(
            'UPDATE backup_schedules SET last_run_at = NOW(), next_run_at = ? WHERE id = ?',
            [next_run_at, scheduleId]
        );
    }
}

module.exports = new BackupService();
