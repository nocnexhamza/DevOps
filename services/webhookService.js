/**
 * Webhook Service
 * Handles webhook management, delivery, and retry logic
 */
const crypto = require('crypto');
const https = require('https');
const http = require('http');
const { URL } = require('url');
const db = require('./dbService');

class WebhookService {
    constructor() {
        this.DEFAULT_RETRY_COUNT = 3;
        this.DEFAULT_RETRY_DELAY = 60; // seconds
        this.DEFAULT_TIMEOUT = 30; // seconds
    }

    // ==================== WEBHOOK MANAGEMENT ====================

    /**
     * Create a new webhook
     */
    async createWebhook(userId, data) {
        const {
            name,
            url,
            secret,
            events,
            headers,
            retryCount = this.DEFAULT_RETRY_COUNT,
            retryDelay = this.DEFAULT_RETRY_DELAY,
            timeoutSeconds = this.DEFAULT_TIMEOUT
        } = data;

        // Validate URL
        try {
            new URL(url);
        } catch (e) {
            throw new Error('Invalid webhook URL');
        }

        // Generate secret if not provided
        const webhookSecret = secret || crypto.randomBytes(32).toString('hex');

        const [result] = await db.query(
            `INSERT INTO webhooks (user_id, name, url, secret, events, headers, retry_count, retry_delay, timeout_seconds)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                userId,
                name,
                url,
                webhookSecret,
                JSON.stringify(events),
                headers ? JSON.stringify(headers) : null,
                retryCount,
                retryDelay,
                timeoutSeconds
            ]
        );

        return {
            id: result.insertId,
            secret: webhookSecret
        };
    }

    /**
     * Update a webhook
     */
    async updateWebhook(webhookId, userId, data) {
        const {
            name,
            url,
            events,
            headers,
            isActive,
            retryCount,
            retryDelay,
            timeoutSeconds
        } = data;

        // Validate URL if provided
        if (url) {
            try {
                new URL(url);
            } catch (e) {
                throw new Error('Invalid webhook URL');
            }
        }

        const updates = [];
        const params = [];

        if (name !== undefined) {
            updates.push('name = ?');
            params.push(name);
        }
        if (url !== undefined) {
            updates.push('url = ?');
            params.push(url);
        }
        if (events !== undefined) {
            updates.push('events = ?');
            params.push(JSON.stringify(events));
        }
        if (headers !== undefined) {
            updates.push('headers = ?');
            params.push(headers ? JSON.stringify(headers) : null);
        }
        if (isActive !== undefined) {
            updates.push('is_active = ?');
            params.push(isActive ? 1 : 0);
        }
        if (retryCount !== undefined) {
            updates.push('retry_count = ?');
            params.push(retryCount);
        }
        if (retryDelay !== undefined) {
            updates.push('retry_delay = ?');
            params.push(retryDelay);
        }
        if (timeoutSeconds !== undefined) {
            updates.push('timeout_seconds = ?');
            params.push(timeoutSeconds);
        }

        if (updates.length === 0) return false;

        params.push(webhookId, userId);

        const [result] = await db.query(
            `UPDATE webhooks SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`,
            params
        );

        return result.affectedRows > 0;
    }

    /**
     * Get webhook by ID
     */
    async getWebhook(webhookId, userId) {
        const [webhooks] = await db.query(
            `SELECT * FROM webhooks WHERE id = ? AND user_id = ?`,
            [webhookId, userId]
        );

        if (webhooks.length === 0) return null;

        const webhook = webhooks[0];
        webhook.events = JSON.parse(webhook.events || '[]');
        webhook.headers = webhook.headers ? JSON.parse(webhook.headers) : null;

        return webhook;
    }

    /**
     * Get all webhooks for a user
     */
    async getUserWebhooks(userId) {
        const [webhooks] = await db.query(
            `SELECT * FROM webhooks WHERE user_id = ? ORDER BY created_at DESC`,
            [userId]
        );

        return webhooks.map(w => ({
            ...w,
            events: JSON.parse(w.events || '[]'),
            headers: w.headers ? JSON.parse(w.headers) : null
        }));
    }

    /**
     * Delete a webhook
     */
    async deleteWebhook(webhookId, userId) {
        const [result] = await db.query(
            `DELETE FROM webhooks WHERE id = ? AND user_id = ?`,
            [webhookId, userId]
        );
        return result.affectedRows > 0;
    }

    /**
     * Toggle webhook active status
     */
    async toggleWebhook(webhookId, userId, isActive) {
        const [result] = await db.query(
            `UPDATE webhooks SET is_active = ? WHERE id = ? AND user_id = ?`,
            [isActive ? 1 : 0, webhookId, userId]
        );
        return result.affectedRows > 0;
    }

    /**
     * Regenerate webhook secret
     */
    async regenerateSecret(webhookId, userId) {
        const newSecret = crypto.randomBytes(32).toString('hex');

        const [result] = await db.query(
            `UPDATE webhooks SET secret = ? WHERE id = ? AND user_id = ?`,
            [newSecret, webhookId, userId]
        );

        if (result.affectedRows === 0) return null;
        return newSecret;
    }

    // ==================== WEBHOOK DELIVERY ====================

    /**
     * Trigger a webhook event for a user
     */
    async triggerEvent(userId, eventType, payload, eventId = null) {
        // Find all active webhooks subscribed to this event
        const [webhooks] = await db.query(
            `SELECT * FROM webhooks
             WHERE user_id = ? AND is_active = 1
             AND JSON_CONTAINS(events, ?)`,
            [userId, JSON.stringify(eventType)]
        );

        const deliveryPromises = webhooks.map(webhook =>
            this.createDelivery(webhook, eventType, payload, eventId)
        );

        return Promise.all(deliveryPromises);
    }

    /**
     * Trigger event for all users subscribed
     */
    async triggerEventForAll(eventType, payload, eventId = null) {
        const [webhooks] = await db.query(
            `SELECT * FROM webhooks
             WHERE is_active = 1
             AND JSON_CONTAINS(events, ?)`,
            [JSON.stringify(eventType)]
        );

        const deliveryPromises = webhooks.map(webhook =>
            this.createDelivery(webhook, eventType, payload, eventId)
        );

        return Promise.all(deliveryPromises);
    }

    /**
     * Create a webhook delivery and attempt to send it
     */
    async createDelivery(webhook, eventType, payload, eventId = null) {
        const fullPayload = {
            event: eventType,
            event_id: eventId || crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            data: payload
        };

        // Create delivery record
        const [result] = await db.query(
            `INSERT INTO webhook_deliveries (webhook_id, event_type, event_id, payload, status)
             VALUES (?, ?, ?, ?, 'pending')`,
            [webhook.id, eventType, fullPayload.event_id, JSON.stringify(fullPayload)]
        );

        const deliveryId = result.insertId;

        // Attempt delivery
        this.deliverWebhook(deliveryId, webhook, fullPayload).catch(err => {
            console.error(`Webhook delivery ${deliveryId} failed:`, err);
        });

        return deliveryId;
    }

    /**
     * Deliver a webhook
     */
    async deliverWebhook(deliveryId, webhook, payload) {
        const startTime = Date.now();

        try {
            // Generate signature
            const signature = this.generateSignature(payload, webhook.secret);

            // Parse headers
            const customHeaders = webhook.headers ? JSON.parse(webhook.headers) : {};

            const response = await this.sendRequest(webhook.url, payload, {
                ...customHeaders,
                'Content-Type': 'application/json',
                'X-Webhook-Signature': signature,
                'X-Webhook-Event': payload.event,
                'X-Webhook-Delivery': deliveryId.toString()
            }, webhook.timeout_seconds * 1000);

            const responseTime = Date.now() - startTime;

            // Update delivery as success
            await db.query(
                `UPDATE webhook_deliveries
                 SET status = 'success', response_status = ?, response_body = ?,
                     response_time_ms = ?, delivered_at = NOW()
                 WHERE id = ?`,
                [response.status, response.body?.substring(0, 5000), responseTime, deliveryId]
            );

            // Update webhook stats
            await db.query(
                `UPDATE webhooks
                 SET last_triggered_at = NOW(), last_success_at = NOW(),
                     success_count = success_count + 1, failure_count = 0
                 WHERE id = ?`,
                [webhook.id]
            );

            return { success: true, status: response.status };

        } catch (error) {
            const responseTime = Date.now() - startTime;

            // Get current attempt count
            const [[delivery]] = await db.query(
                `SELECT attempt_number FROM webhook_deliveries WHERE id = ?`,
                [deliveryId]
            );

            const attemptNumber = delivery?.attempt_number || 1;
            const maxRetries = webhook.retry_count || this.DEFAULT_RETRY_COUNT;

            if (attemptNumber < maxRetries) {
                // Schedule retry
                const retryDelay = webhook.retry_delay || this.DEFAULT_RETRY_DELAY;
                const nextRetry = new Date(Date.now() + retryDelay * 1000 * attemptNumber);

                await db.query(
                    `UPDATE webhook_deliveries
                     SET status = 'retrying', error_message = ?, response_time_ms = ?,
                         attempt_number = ?, next_retry_at = ?
                     WHERE id = ?`,
                    [error.message, responseTime, attemptNumber + 1, nextRetry, deliveryId]
                );
            } else {
                // Mark as failed
                await db.query(
                    `UPDATE webhook_deliveries
                     SET status = 'failed', error_message = ?, response_time_ms = ?
                     WHERE id = ?`,
                    [error.message, responseTime, deliveryId]
                );

                // Update webhook failure stats
                await db.query(
                    `UPDATE webhooks
                     SET last_triggered_at = NOW(), last_failure_at = NOW(),
                         failure_count = failure_count + 1
                     WHERE id = ?`,
                    [webhook.id]
                );
            }

            return { success: false, error: error.message };
        }
    }

    /**
     * Generate HMAC signature for payload
     */
    generateSignature(payload, secret) {
        const hmac = crypto.createHmac('sha256', secret);
        hmac.update(JSON.stringify(payload));
        return 'sha256=' + hmac.digest('hex');
    }

    /**
     * Send HTTP request
     */
    sendRequest(url, payload, headers, timeout) {
        return new Promise((resolve, reject) => {
            const parsedUrl = new URL(url);
            const isHttps = parsedUrl.protocol === 'https:';
            const lib = isHttps ? https : http;

            const options = {
                hostname: parsedUrl.hostname,
                port: parsedUrl.port || (isHttps ? 443 : 80),
                path: parsedUrl.pathname + parsedUrl.search,
                method: 'POST',
                headers: headers,
                timeout: timeout
            };

            const req = lib.request(options, (res) => {
                let body = '';
                res.on('data', chunk => body += chunk);
                res.on('end', () => {
                    if (res.statusCode >= 200 && res.statusCode < 300) {
                        resolve({ status: res.statusCode, body });
                    } else {
                        reject(new Error(`HTTP ${res.statusCode}: ${body.substring(0, 200)}`));
                    }
                });
            });

            req.on('error', reject);
            req.on('timeout', () => {
                req.destroy();
                reject(new Error('Request timeout'));
            });

            req.write(JSON.stringify(payload));
            req.end();
        });
    }

    /**
     * Process pending retries (called by cron job)
     */
    async processRetries() {
        const [deliveries] = await db.query(
            `SELECT wd.*, w.url, w.secret, w.headers, w.timeout_seconds, w.retry_count
             FROM webhook_deliveries wd
             JOIN webhooks w ON wd.webhook_id = w.id
             WHERE wd.status = 'retrying' AND wd.next_retry_at <= NOW()
             LIMIT 100`
        );

        for (const delivery of deliveries) {
            const webhook = {
                id: delivery.webhook_id,
                url: delivery.url,
                secret: delivery.secret,
                headers: delivery.headers,
                timeout_seconds: delivery.timeout_seconds,
                retry_count: delivery.retry_count
            };

            const payload = JSON.parse(delivery.payload);
            await this.deliverWebhook(delivery.id, webhook, payload);
        }

        return deliveries.length;
    }

    // ==================== DELIVERY LOGS ====================

    /**
     * Get delivery logs for a webhook
     */
    async getDeliveryLogs(webhookId, userId, limit = 50) {
        // Verify ownership
        const webhook = await this.getWebhook(webhookId, userId);
        if (!webhook) return [];

        const [logs] = await db.query(
            `SELECT * FROM webhook_deliveries
             WHERE webhook_id = ?
             ORDER BY created_at DESC
             LIMIT ?`,
            [webhookId, limit]
        );

        return logs.map(log => ({
            ...log,
            payload: JSON.parse(log.payload || '{}')
        }));
    }

    /**
     * Get recent deliveries for user
     */
    async getUserRecentDeliveries(userId, limit = 50) {
        const [logs] = await db.query(
            `SELECT wd.*, w.name as webhook_name, w.url as webhook_url
             FROM webhook_deliveries wd
             JOIN webhooks w ON wd.webhook_id = w.id
             WHERE w.user_id = ?
             ORDER BY wd.created_at DESC
             LIMIT ?`,
            [userId, limit]
        );

        return logs.map(log => ({
            ...log,
            payload: JSON.parse(log.payload || '{}')
        }));
    }

    /**
     * Retry a failed delivery
     */
    async retryDelivery(deliveryId, userId) {
        // Get delivery and verify ownership
        const [[delivery]] = await db.query(
            `SELECT wd.*, w.url, w.secret, w.headers, w.timeout_seconds, w.retry_count, w.user_id
             FROM webhook_deliveries wd
             JOIN webhooks w ON wd.webhook_id = w.id
             WHERE wd.id = ?`,
            [deliveryId]
        );

        if (!delivery || delivery.user_id !== userId) {
            throw new Error('Delivery not found');
        }

        // Reset for retry
        await db.query(
            `UPDATE webhook_deliveries SET status = 'pending', attempt_number = 1, error_message = NULL WHERE id = ?`,
            [deliveryId]
        );

        const webhook = {
            id: delivery.webhook_id,
            url: delivery.url,
            secret: delivery.secret,
            headers: delivery.headers,
            timeout_seconds: delivery.timeout_seconds,
            retry_count: delivery.retry_count
        };

        const payload = JSON.parse(delivery.payload);
        return this.deliverWebhook(deliveryId, webhook, payload);
    }

    // ==================== EVENT TYPES ====================

    /**
     * Get all available event types
     */
    async getEventTypes() {
        const [events] = await db.query(
            `SELECT * FROM webhook_event_types ORDER BY category, name`
        );

        // Group by category
        const grouped = {};
        events.forEach(event => {
            if (!grouped[event.category]) {
                grouped[event.category] = [];
            }
            if (event.payload_example && typeof event.payload_example === 'string') {
                try {
                    event.payload_example = JSON.parse(event.payload_example);
                } catch (e) {
                    event.payload_example = null;
                }
            }
            grouped[event.category].push(event);
        });

        return grouped;
    }

    // ==================== ADMIN METHODS ====================

    /**
     * Get all webhooks (admin)
     */
    async getAllWebhooks(filters = {}) {
        let query = `
            SELECT w.*, u.email as user_email, u.full_name as user_name,
                   (SELECT COUNT(*) FROM webhook_deliveries WHERE webhook_id = w.id) as total_deliveries,
                   (SELECT COUNT(*) FROM webhook_deliveries WHERE webhook_id = w.id AND status = 'failed') as failed_deliveries
            FROM webhooks w
            JOIN users u ON w.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (filters.userId) {
            query += ` AND w.user_id = ?`;
            params.push(filters.userId);
        }
        if (filters.isActive !== undefined) {
            query += ` AND w.is_active = ?`;
            params.push(filters.isActive ? 1 : 0);
        }

        query += ` ORDER BY w.created_at DESC`;

        if (filters.limit) {
            query += ` LIMIT ?`;
            params.push(parseInt(filters.limit));
        }

        const [webhooks] = await db.query(query, params);

        return webhooks.map(w => ({
            ...w,
            events: JSON.parse(w.events || '[]')
        }));
    }

    /**
     * Get webhook stats (admin)
     */
    async getWebhookStats() {
        const [[stats]] = await db.query(`
            SELECT
                (SELECT COUNT(*) FROM webhooks) as total_webhooks,
                (SELECT COUNT(*) FROM webhooks WHERE is_active = 1) as active_webhooks,
                (SELECT COUNT(*) FROM webhook_deliveries WHERE created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)) as deliveries_today,
                (SELECT COUNT(*) FROM webhook_deliveries WHERE status = 'success' AND created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)) as successful_today,
                (SELECT COUNT(*) FROM webhook_deliveries WHERE status = 'failed' AND created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)) as failed_today,
                (SELECT COUNT(*) FROM webhook_deliveries WHERE status = 'retrying') as pending_retries
        `);

        return stats;
    }

    /**
     * Get recent deliveries (admin)
     */
    async getRecentDeliveries(limit = 50) {
        const [logs] = await db.query(`
            SELECT wd.*, w.name as webhook_name, w.url as webhook_url,
                   u.email as user_email
            FROM webhook_deliveries wd
            JOIN webhooks w ON wd.webhook_id = w.id
            JOIN users u ON w.user_id = u.id
            ORDER BY wd.created_at DESC
            LIMIT ?
        `, [limit]);

        return logs;
    }

    /**
     * Admin delete webhook
     */
    async adminDeleteWebhook(webhookId) {
        const [result] = await db.query(`DELETE FROM webhooks WHERE id = ?`, [webhookId]);
        return result.affectedRows > 0;
    }
}

module.exports = new WebhookService();
