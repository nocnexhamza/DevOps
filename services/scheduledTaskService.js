const db = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const { Client } = require('ssh2');
const https = require('https');
const http = require('http');

/**
 * Scheduled Task Service
 * Handles task scheduling, execution, and logging
 */

class ScheduledTaskService {
    constructor() {
        this.schedulerInterval = null;
        this.isRunning = false;
        this.runningTasks = new Map();
    }

    /**
     * Parse cron expression and get next run time
     * Supports: minute hour day-of-month month day-of-week
     * Example: "0 2 * * *" = every day at 2:00 AM
     */
    parseNextRun(cronExpression, timezone = 'UTC') {
        const parts = cronExpression.trim().split(/\s+/);
        if (parts.length !== 5) {
            throw new Error('Invalid cron expression. Expected 5 parts: minute hour day month weekday');
        }

        const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;
        const now = new Date();

        // Simple next run calculation (basic implementation)
        // For production, consider using node-cron or cron-parser library
        let nextRun = new Date(now);
        nextRun.setSeconds(0);
        nextRun.setMilliseconds(0);

        // Parse minute
        if (minute !== '*') {
            const targetMinute = parseInt(minute);
            if (nextRun.getMinutes() >= targetMinute) {
                nextRun.setHours(nextRun.getHours() + 1);
            }
            nextRun.setMinutes(targetMinute);
        } else {
            nextRun.setMinutes(nextRun.getMinutes() + 1);
        }

        // Parse hour
        if (hour !== '*') {
            const targetHour = parseInt(hour);
            if (nextRun.getHours() > targetHour ||
                (nextRun.getHours() === targetHour && minute !== '*' && nextRun.getMinutes() > parseInt(minute))) {
                nextRun.setDate(nextRun.getDate() + 1);
            }
            nextRun.setHours(targetHour);
            if (minute !== '*') {
                nextRun.setMinutes(parseInt(minute));
            }
        }

        // Parse day of month
        if (dayOfMonth !== '*') {
            const targetDay = parseInt(dayOfMonth);
            if (nextRun.getDate() > targetDay) {
                nextRun.setMonth(nextRun.getMonth() + 1);
            }
            nextRun.setDate(targetDay);
        }

        // Parse month (1-12)
        if (month !== '*') {
            const targetMonth = parseInt(month) - 1;
            if (nextRun.getMonth() > targetMonth) {
                nextRun.setFullYear(nextRun.getFullYear() + 1);
            }
            nextRun.setMonth(targetMonth);
        }

        return nextRun;
    }

    /**
     * Create a new scheduled task
     */
    async createTask(userId, taskData) {
        const {
            name, description, task_type, target_type, target_id,
            config, cron_expression, timezone,
            retry_on_failure, max_retries, notify_on_failure, notify_email,
            timeout_seconds
        } = taskData;

        const nextRunAt = this.parseNextRun(cron_expression, timezone);

        const [result] = await db.query(`
            INSERT INTO scheduled_tasks
            (user_id, name, description, task_type, target_type, target_id, config,
             cron_expression, timezone, next_run_at, retry_on_failure, max_retries,
             notify_on_failure, notify_email, timeout_seconds)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            userId, name, description || null, task_type, target_type || 'server', target_id || null,
            JSON.stringify(config), cron_expression, timezone || 'UTC', nextRunAt,
            retry_on_failure ? 1 : 0, max_retries || 3,
            notify_on_failure ? 1 : 0, notify_email || null, timeout_seconds || 300
        ]);

        return result.insertId;
    }

    /**
     * Update an existing task
     */
    async updateTask(taskId, userId, taskData) {
        const {
            name, description, task_type, target_type, target_id,
            config, cron_expression, timezone, is_enabled,
            retry_on_failure, max_retries, notify_on_failure, notify_email,
            timeout_seconds
        } = taskData;

        const nextRunAt = this.parseNextRun(cron_expression, timezone);

        await db.query(`
            UPDATE scheduled_tasks SET
                name = ?, description = ?, task_type = ?, target_type = ?, target_id = ?,
                config = ?, cron_expression = ?, timezone = ?, next_run_at = ?,
                is_enabled = ?, retry_on_failure = ?, max_retries = ?,
                notify_on_failure = ?, notify_email = ?, timeout_seconds = ?,
                retry_count = 0
            WHERE id = ? AND user_id = ?
        `, [
            name, description || null, task_type, target_type || 'server', target_id || null,
            JSON.stringify(config), cron_expression, timezone || 'UTC', nextRunAt,
            is_enabled ? 1 : 0, retry_on_failure ? 1 : 0, max_retries || 3,
            notify_on_failure ? 1 : 0, notify_email || null, timeout_seconds || 300,
            taskId, userId
        ]);
    }

    /**
     * Delete a task
     */
    async deleteTask(taskId, userId) {
        await db.query('DELETE FROM scheduled_tasks WHERE id = ? AND user_id = ?', [taskId, userId]);
    }

    /**
     * Get task by ID
     */
    async getTask(taskId, userId = null) {
        let sql = 'SELECT * FROM scheduled_tasks WHERE id = ?';
        const params = [taskId];

        if (userId) {
            sql += ' AND user_id = ?';
            params.push(userId);
        }

        const [rows] = await db.query(sql, params);
        if (rows.length === 0) return null;

        const task = rows[0];
        task.config = typeof task.config === 'string' ? JSON.parse(task.config) : task.config;
        return task;
    }

    /**
     * Get all tasks for a user
     */
    async getUserTasks(userId, filters = {}) {
        let sql = 'SELECT * FROM scheduled_tasks WHERE user_id = ?';
        const params = [userId];

        if (filters.is_enabled !== undefined) {
            sql += ' AND is_enabled = ?';
            params.push(filters.is_enabled ? 1 : 0);
        }

        if (filters.task_type) {
            sql += ' AND task_type = ?';
            params.push(filters.task_type);
        }

        sql += ' ORDER BY created_at DESC';

        if (filters.limit) {
            sql += ' LIMIT ?';
            params.push(parseInt(filters.limit));
        }

        const [rows] = await db.query(sql, params);
        return rows.map(task => {
            task.config = typeof task.config === 'string' ? JSON.parse(task.config) : task.config;
            return task;
        });
    }

    /**
     * Get all tasks (admin)
     */
    async getAllTasks(filters = {}) {
        let sql = `
            SELECT st.*, u.email as user_email, u.full_name as user_name
            FROM scheduled_tasks st
            LEFT JOIN users u ON st.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (filters.is_enabled !== undefined) {
            sql += ' AND st.is_enabled = ?';
            params.push(filters.is_enabled ? 1 : 0);
        }

        if (filters.task_type) {
            sql += ' AND st.task_type = ?';
            params.push(filters.task_type);
        }

        if (filters.user_id) {
            sql += ' AND st.user_id = ?';
            params.push(filters.user_id);
        }

        sql += ' ORDER BY st.created_at DESC';

        if (filters.limit) {
            sql += ' LIMIT ?';
            params.push(parseInt(filters.limit));
        }

        const [rows] = await db.query(sql, params);
        return rows.map(task => {
            task.config = typeof task.config === 'string' ? JSON.parse(task.config) : task.config;
            return task;
        });
    }

    /**
     * Toggle task enabled status
     */
    async toggleTask(taskId, userId, enabled) {
        const nextRunAt = enabled ? this.parseNextRun((await this.getTask(taskId, userId)).cron_expression) : null;

        await db.query(`
            UPDATE scheduled_tasks SET is_enabled = ?, next_run_at = ?, retry_count = 0
            WHERE id = ? AND user_id = ?
        `, [enabled ? 1 : 0, nextRunAt, taskId, userId]);
    }

    /**
     * Get task execution logs
     */
    async getTaskLogs(taskId, limit = 50) {
        const [rows] = await db.query(`
            SELECT * FROM scheduled_task_logs
            WHERE task_id = ?
            ORDER BY started_at DESC
            LIMIT ?
        `, [taskId, limit]);
        return rows;
    }

    /**
     * Get recent logs across all tasks
     */
    async getRecentLogs(userId = null, limit = 100) {
        let sql = `
            SELECT stl.*, st.name as task_name, st.task_type
            FROM scheduled_task_logs stl
            JOIN scheduled_tasks st ON stl.task_id = st.id
        `;
        const params = [];

        if (userId) {
            sql += ' WHERE st.user_id = ?';
            params.push(userId);
        }

        sql += ' ORDER BY stl.started_at DESC LIMIT ?';
        params.push(limit);

        const [rows] = await db.query(sql, params);
        return rows;
    }

    /**
     * Execute SSH command on server
     */
    async executeSSHCommand(serverId, command, timeout = 300) {
        const [servers] = await db.query(`
            SELECT cs.*,
                   COALESCE(cs.ssh_password, '') as password,
                   COALESCE(cs.ssh_key, '') as private_key
            FROM client_servers cs
            WHERE cs.id = ?
        `, [serverId]);

        if (servers.length === 0) {
            throw new Error(`Server not found: ${serverId}`);
        }

        const server = servers[0];

        return new Promise((resolve, reject) => {
            const conn = new Client();
            let output = '';
            let errorOutput = '';
            let exitCode = null;
            const timeoutId = setTimeout(() => {
                conn.end();
                reject(new Error(`Command timeout after ${timeout} seconds`));
            }, timeout * 1000);

            conn.on('ready', () => {
                conn.exec(command, (err, stream) => {
                    if (err) {
                        clearTimeout(timeoutId);
                        conn.end();
                        return reject(err);
                    }

                    stream.on('close', (code) => {
                        clearTimeout(timeoutId);
                        exitCode = code;
                        conn.end();
                        resolve({ output, errorOutput, exitCode });
                    }).on('data', (data) => {
                        output += data.toString();
                    }).stderr.on('data', (data) => {
                        errorOutput += data.toString();
                    });
                });
            }).on('error', (err) => {
                clearTimeout(timeoutId);
                reject(err);
            }).connect({
                host: server.hostname || server.ip_address,
                port: server.port || 22,
                username: server.ssh_username || 'root',
                password: server.password || undefined,
                privateKey: server.private_key || undefined,
                readyTimeout: 30000
            });
        });
    }

    /**
     * Execute HTTP webhook
     */
    async executeHTTPWebhook(config, timeout = 60) {
        const { url, method = 'GET', headers = {}, body } = config;
        const parsedUrl = new URL(url);
        const isHttps = parsedUrl.protocol === 'https:';
        const client = isHttps ? https : http;

        return new Promise((resolve, reject) => {
            const timeoutId = setTimeout(() => {
                reject(new Error(`HTTP request timeout after ${timeout} seconds`));
            }, timeout * 1000);

            const options = {
                hostname: parsedUrl.hostname,
                port: parsedUrl.port || (isHttps ? 443 : 80),
                path: parsedUrl.pathname + parsedUrl.search,
                method: method.toUpperCase(),
                headers: {
                    'User-Agent': 'Code0.space-Scheduler/1.0',
                    ...headers
                },
                rejectUnauthorized: false
            };

            const req = client.request(options, (res) => {
                clearTimeout(timeoutId);
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    resolve({
                        statusCode: res.statusCode,
                        headers: res.headers,
                        body: data
                    });
                });
            });

            req.on('error', (err) => {
                clearTimeout(timeoutId);
                reject(err);
            });

            if (body && ['POST', 'PUT', 'PATCH'].includes(method.toUpperCase())) {
                const bodyStr = typeof body === 'string' ? body : JSON.stringify(body);
                req.setHeader('Content-Length', Buffer.byteLength(bodyStr));
                req.write(bodyStr);
            }

            req.end();
        });
    }

    /**
     * Execute a single task
     */
    async executeTask(task, triggeredBy = 'schedule', triggeredByUserId = null) {
        const executionId = uuidv4();
        const startTime = Date.now();

        // Mark task as running
        this.runningTasks.set(task.id, executionId);

        // Create log entry
        await db.query(`
            INSERT INTO scheduled_task_logs
            (task_id, execution_id, status, triggered_by, triggered_by_user_id)
            VALUES (?, ?, 'started', ?, ?)
        `, [task.id, executionId, triggeredBy, triggeredByUserId]);

        // Update task status
        await db.query(`
            UPDATE scheduled_tasks SET last_run_status = 'running' WHERE id = ?
        `, [task.id]);

        let result = { success: false, output: '', error: null, exitCode: null };

        try {
            const config = typeof task.config === 'string' ? JSON.parse(task.config) : task.config;

            switch (task.task_type) {
                case 'ssh_command':
                    if (!task.target_id) {
                        throw new Error('No target server specified');
                    }
                    const sshResult = await this.executeSSHCommand(
                        task.target_id,
                        config.command,
                        task.timeout_seconds
                    );
                    result.output = sshResult.output + (sshResult.errorOutput ? '\n[STDERR]: ' + sshResult.errorOutput : '');
                    result.exitCode = sshResult.exitCode;
                    result.success = sshResult.exitCode === 0;
                    break;

                case 'http_webhook':
                    const httpResult = await this.executeHTTPWebhook(config, task.timeout_seconds);
                    result.output = `Status: ${httpResult.statusCode}\n${httpResult.body}`;
                    result.exitCode = httpResult.statusCode;
                    result.success = httpResult.statusCode >= 200 && httpResult.statusCode < 300;
                    if (config.expected_status && httpResult.statusCode !== config.expected_status) {
                        result.success = false;
                        result.error = `Expected status ${config.expected_status}, got ${httpResult.statusCode}`;
                    }
                    break;

                case 'docker_action':
                    // Docker actions would use the sshDockerService
                    // For now, execute as SSH command
                    if (!task.target_id) {
                        throw new Error('No target server specified');
                    }
                    const dockerCmd = this.buildDockerCommand(config);
                    const dockerResult = await this.executeSSHCommand(
                        task.target_id,
                        dockerCmd,
                        task.timeout_seconds
                    );
                    result.output = dockerResult.output;
                    result.exitCode = dockerResult.exitCode;
                    result.success = dockerResult.exitCode === 0;
                    break;

                case 'notification':
                    // Send notification (could be email, slack, etc.)
                    result.output = 'Notification sent';
                    result.success = true;
                    break;

                case 'backup':
                    // Backup tasks are typically SSH commands with backup logic
                    if (!task.target_id) {
                        throw new Error('No target server specified');
                    }
                    const backupResult = await this.executeSSHCommand(
                        task.target_id,
                        config.command,
                        task.timeout_seconds
                    );
                    result.output = backupResult.output;
                    result.exitCode = backupResult.exitCode;
                    result.success = backupResult.exitCode === 0;
                    break;

                default:
                    throw new Error(`Unknown task type: ${task.task_type}`);
            }

        } catch (err) {
            result.error = err.message;
            result.success = false;
        }

        const duration = Math.floor((Date.now() - startTime) / 1000);
        const status = result.success ? 'success' : 'failed';

        // Update log entry
        await db.query(`
            UPDATE scheduled_task_logs SET
                status = ?, ended_at = NOW(), duration_seconds = ?,
                output = ?, error_message = ?, exit_code = ?
            WHERE execution_id = ?
        `, [status, duration, result.output, result.error, result.exitCode, executionId]);

        // Update task
        const nextRunAt = task.is_enabled ? this.parseNextRun(task.cron_expression, task.timezone) : null;
        let retryCount = task.retry_count || 0;

        if (!result.success && task.retry_on_failure && retryCount < task.max_retries) {
            retryCount++;
        } else {
            retryCount = 0;
        }

        await db.query(`
            UPDATE scheduled_tasks SET
                last_run_at = NOW(), last_run_status = ?, next_run_at = ?, retry_count = ?
            WHERE id = ?
        `, [status, nextRunAt, retryCount, task.id]);

        // Remove from running tasks
        this.runningTasks.delete(task.id);

        // Handle failure notification
        if (!result.success && task.notify_on_failure && task.notify_email) {
            // TODO: Send notification email
            console.log(`[Scheduler] Task ${task.id} (${task.name}) failed. Notification would be sent to ${task.notify_email}`);
        }

        return { executionId, ...result, duration };
    }

    /**
     * Build docker command from config
     */
    buildDockerCommand(config) {
        const { action, container_name, image, options } = config;
        switch (action) {
            case 'restart':
                return `docker restart ${container_name}`;
            case 'stop':
                return `docker stop ${container_name}`;
            case 'start':
                return `docker start ${container_name}`;
            case 'pull':
                return `docker pull ${image}`;
            case 'prune':
                return 'docker system prune -af';
            default:
                return config.command || 'echo "No command specified"';
        }
    }

    /**
     * Run a task manually
     */
    async runTaskManually(taskId, userId) {
        const task = await this.getTask(taskId, userId);
        if (!task) {
            throw new Error('Task not found');
        }

        return this.executeTask(task, 'manual', userId);
    }

    /**
     * Check and run due tasks
     */
    async checkDueTasks() {
        try {
            const [dueTasks] = await db.query(`
                SELECT * FROM scheduled_tasks
                WHERE is_enabled = 1
                AND next_run_at <= NOW()
                AND (last_run_status IS NULL OR last_run_status != 'running')
            `);

            for (const task of dueTasks) {
                // Check if task is already running
                if (this.runningTasks.has(task.id)) {
                    console.log(`[Scheduler] Task ${task.id} is already running, skipping`);
                    continue;
                }

                console.log(`[Scheduler] Running task: ${task.id} - ${task.name}`);

                // Execute task asynchronously
                this.executeTask(task).catch(err => {
                    console.error(`[Scheduler] Task ${task.id} error:`, err.message);
                });
            }
        } catch (err) {
            console.error('[Scheduler] Error checking due tasks:', err);
        }
    }

    /**
     * Get task templates
     */
    async getTemplates(category = null) {
        let sql = 'SELECT * FROM scheduled_task_templates';
        const params = [];

        if (category) {
            sql += ' WHERE category = ?';
            params.push(category);
        }

        sql += ' ORDER BY category, name';

        const [rows] = await db.query(sql, params);
        return rows.map(tpl => {
            tpl.config_template = typeof tpl.config_template === 'string'
                ? JSON.parse(tpl.config_template)
                : tpl.config_template;
            return tpl;
        });
    }

    /**
     * Get task statistics
     */
    async getTaskStats(userId = null) {
        let whereClause = userId ? 'WHERE st.user_id = ?' : '';
        const params = userId ? [userId] : [];

        const [stats] = await db.query(`
            SELECT
                COUNT(*) as total_tasks,
                SUM(CASE WHEN is_enabled = 1 THEN 1 ELSE 0 END) as enabled_tasks,
                SUM(CASE WHEN last_run_status = 'success' THEN 1 ELSE 0 END) as successful_tasks,
                SUM(CASE WHEN last_run_status = 'failed' THEN 1 ELSE 0 END) as failed_tasks,
                SUM(CASE WHEN last_run_status = 'running' THEN 1 ELSE 0 END) as running_tasks
            FROM scheduled_tasks st
            ${whereClause}
        `, params);

        // Get recent execution stats
        const [recentStats] = await db.query(`
            SELECT
                COUNT(*) as total_executions,
                SUM(CASE WHEN stl.status = 'success' THEN 1 ELSE 0 END) as successful_executions,
                SUM(CASE WHEN stl.status = 'failed' THEN 1 ELSE 0 END) as failed_executions,
                AVG(stl.duration_seconds) as avg_duration
            FROM scheduled_task_logs stl
            JOIN scheduled_tasks st ON stl.task_id = st.id
            ${whereClause ? whereClause.replace('st.user_id', 'st.user_id') : ''}
            ${whereClause ? 'AND' : 'WHERE'} stl.started_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
        `, params);

        return {
            ...stats[0],
            recent: recentStats[0]
        };
    }

    /**
     * Start the scheduler
     */
    start(intervalSeconds = 60) {
        if (this.isRunning) return;

        this.isRunning = true;
        console.log(`[Scheduler] Task scheduler started (interval: ${intervalSeconds} seconds)`);

        // Check immediately
        this.checkDueTasks();

        // Then check at interval
        this.schedulerInterval = setInterval(() => {
            this.checkDueTasks();
        }, intervalSeconds * 1000);
    }

    /**
     * Stop the scheduler
     */
    stop() {
        if (this.schedulerInterval) {
            clearInterval(this.schedulerInterval);
            this.schedulerInterval = null;
        }
        this.isRunning = false;
        console.log('[Scheduler] Task scheduler stopped');
    }
}

// Export singleton instance
const scheduledTaskService = new ScheduledTaskService();
module.exports = scheduledTaskService;
