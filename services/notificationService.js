/**
 * Notification Service
 * Handles sending notifications via Slack, Microsoft Teams, Email, Discord, and Webhooks
 */

const axios = require('axios');
const nodemailer = require('nodemailer');

class NotificationService {
    constructor(db) {
        this.db = db;
        this.retryDelays = [1000, 5000, 15000]; // Retry delays in ms
    }

    /**
     * Send notification through a specific channel
     */
    async sendNotification(channelId, eventType, title, message, metadata = {}) {
        try {
            // Get channel configuration
            const [channels] = await this.db.query(
                'SELECT * FROM k8s_notification_channels WHERE id = ? AND is_enabled = TRUE',
                [channelId]
            );

            if (channels.length === 0) {
                throw new Error('Notification channel not found or disabled');
            }

            const channel = channels[0];

            // Check if event type is in the channel's filter
            if (channel.events_filter) {
                const filter = typeof channel.events_filter === 'string'
                    ? JSON.parse(channel.events_filter)
                    : channel.events_filter;
                if (filter.length > 0 && !filter.includes(eventType) && !filter.includes('all')) {
                    return { skipped: true, reason: 'Event type filtered out' };
                }
            }

            // Create notification record
            const [result] = await this.db.query(
                `INSERT INTO k8s_notifications
                (channel_id, event_type, event_source, title, message, metadata, status)
                VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
                [channelId, eventType, metadata.source || null, title, message, JSON.stringify(metadata)]
            );

            const notificationId = result.insertId;

            // Send based on channel type
            let sendResult;
            switch (channel.channel_type) {
                case 'slack':
                    sendResult = await this.sendSlack(channel, title, message, metadata);
                    break;
                case 'teams':
                    sendResult = await this.sendTeams(channel, title, message, metadata);
                    break;
                case 'discord':
                    sendResult = await this.sendDiscord(channel, title, message, metadata);
                    break;
                case 'email':
                    sendResult = await this.sendEmail(channel, title, message, metadata);
                    break;
                case 'webhook':
                    sendResult = await this.sendWebhook(channel, eventType, title, message, metadata);
                    break;
                default:
                    throw new Error(`Unknown channel type: ${channel.channel_type}`);
            }

            // Update notification status
            await this.db.query(
                `UPDATE k8s_notifications SET status = 'sent', sent_at = NOW(), attempts = 1 WHERE id = ?`,
                [notificationId]
            );

            return { success: true, notificationId, result: sendResult };
        } catch (error) {
            console.error('Notification error:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Send notification to all enabled channels for an event
     */
    async broadcastNotification(clientId, eventType, title, message, metadata = {}) {
        try {
            const [channels] = await this.db.query(
                `SELECT * FROM k8s_notification_channels
                WHERE client_id = ? AND is_enabled = TRUE`,
                [clientId]
            );

            const results = [];
            for (const channel of channels) {
                // Check event filter
                if (channel.events_filter) {
                    const filter = typeof channel.events_filter === 'string'
                        ? JSON.parse(channel.events_filter)
                        : channel.events_filter;
                    if (filter.length > 0 && !filter.includes(eventType) && !filter.includes('all')) {
                        continue;
                    }
                }

                const result = await this.sendNotification(channel.id, eventType, title, message, metadata);
                results.push({ channelId: channel.id, channelName: channel.name, ...result });
            }

            return results;
        } catch (error) {
            console.error('Broadcast error:', error);
            return [{ success: false, error: error.message }];
        }
    }

    /**
     * Send Slack notification
     */
    async sendSlack(channel, title, message, metadata = {}) {
        const config = typeof channel.config === 'string' ? JSON.parse(channel.config) : (channel.config || {});
        const webhookUrl = channel.webhook_url;

        if (!webhookUrl) {
            throw new Error('Slack webhook URL not configured');
        }

        const color = this.getSeverityColor(metadata.severity || 'info');

        const payload = {
            username: config.bot_name || 'K8s War Room',
            icon_emoji: config.icon_emoji || ':kubernetes:',
            attachments: [{
                color: color,
                title: title,
                text: message,
                fields: this.buildSlackFields(metadata),
                footer: 'K8s War Room Command Center',
                ts: Math.floor(Date.now() / 1000)
            }]
        };

        if (config.channel) {
            payload.channel = config.channel;
        }

        const response = await axios.post(webhookUrl, payload, {
            headers: { 'Content-Type': 'application/json' },
            timeout: 10000
        });

        return { status: 'sent', response: response.data };
    }

    /**
     * Send Microsoft Teams notification
     */
    async sendTeams(channel, title, message, metadata = {}) {
        const webhookUrl = channel.webhook_url;

        if (!webhookUrl) {
            throw new Error('Teams webhook URL not configured');
        }

        const color = this.getSeverityColor(metadata.severity || 'info');

        const payload = {
            '@type': 'MessageCard',
            '@context': 'http://schema.org/extensions',
            themeColor: color.replace('#', ''),
            summary: title,
            sections: [{
                activityTitle: title,
                activitySubtitle: `Event: ${metadata.eventType || 'notification'}`,
                activityImage: this.getTeamsIcon(metadata.severity),
                facts: this.buildTeamsFacts(metadata),
                text: message,
                markdown: true
            }],
            potentialAction: []
        };

        // Add action button if URL provided
        if (metadata.actionUrl) {
            payload.potentialAction.push({
                '@type': 'OpenUri',
                name: metadata.actionLabel || 'View Details',
                targets: [{ os: 'default', uri: metadata.actionUrl }]
            });
        }

        const response = await axios.post(webhookUrl, payload, {
            headers: { 'Content-Type': 'application/json' },
            timeout: 10000
        });

        return { status: 'sent', response: response.data };
    }

    /**
     * Send Discord notification
     */
    async sendDiscord(channel, title, message, metadata = {}) {
        const webhookUrl = channel.webhook_url;

        if (!webhookUrl) {
            throw new Error('Discord webhook URL not configured');
        }

        const color = this.getDiscordColor(metadata.severity || 'info');

        const payload = {
            username: 'K8s War Room',
            embeds: [{
                title: title,
                description: message,
                color: color,
                fields: this.buildDiscordFields(metadata),
                footer: {
                    text: 'K8s War Room Command Center'
                },
                timestamp: new Date().toISOString()
            }]
        };

        const response = await axios.post(webhookUrl, payload, {
            headers: { 'Content-Type': 'application/json' },
            timeout: 10000
        });

        return { status: 'sent', response: response.status };
    }

    /**
     * Send Email notification
     */
    async sendEmail(channel, title, message, metadata = {}) {
        const config = typeof channel.config === 'string' ? JSON.parse(channel.config) : (channel.config || {});
        const emailAddresses = typeof channel.email_addresses === 'string'
            ? JSON.parse(channel.email_addresses)
            : (channel.email_addresses || []);

        if (emailAddresses.length === 0) {
            throw new Error('No email addresses configured');
        }

        // Create transporter based on config
        const transportConfig = {
            host: config.smtp_host || process.env.SMTP_HOST || 'localhost',
            port: config.smtp_port || process.env.SMTP_PORT || 587,
            secure: config.smtp_secure || false,
            auth: config.smtp_user ? {
                user: config.smtp_user || process.env.SMTP_USER,
                pass: config.smtp_pass || process.env.SMTP_PASS
            } : undefined
        };

        const transporter = nodemailer.createTransport(transportConfig);

        const severityBadge = this.getEmailSeverityBadge(metadata.severity || 'info');

        const htmlContent = this.buildEmailHtml(title, message, metadata, severityBadge);

        const mailOptions = {
            from: config.from_email || process.env.SMTP_FROM || 'noreply@warroom.local',
            to: emailAddresses.join(', '),
            subject: `${severityBadge} ${title}`,
            html: htmlContent,
            text: `${title}\n\n${message}\n\nEvent: ${metadata.eventType || 'notification'}\nSource: ${metadata.source || 'War Room'}`
        };

        const info = await transporter.sendMail(mailOptions);
        return { status: 'sent', messageId: info.messageId };
    }

    /**
     * Send generic webhook notification
     */
    async sendWebhook(channel, eventType, title, message, metadata = {}) {
        const config = typeof channel.config === 'string' ? JSON.parse(channel.config) : (channel.config || {});
        const webhookUrl = channel.webhook_url;

        if (!webhookUrl) {
            throw new Error('Webhook URL not configured');
        }

        const payload = {
            event: eventType,
            title: title,
            message: message,
            severity: metadata.severity || 'info',
            source: metadata.source || 'warroom',
            timestamp: new Date().toISOString(),
            metadata: metadata
        };

        const headers = {
            'Content-Type': 'application/json'
        };

        // Add custom headers if configured
        if (config.headers) {
            Object.assign(headers, config.headers);
        }

        // Add authentication if configured
        if (config.auth_header && config.auth_value) {
            headers[config.auth_header] = config.auth_value;
        }

        const response = await axios.post(webhookUrl, payload, {
            headers,
            timeout: config.timeout || 10000
        });

        return { status: 'sent', statusCode: response.status };
    }

    /**
     * Get severity color for Slack/Teams
     */
    getSeverityColor(severity) {
        const colors = {
            info: '#2196F3',
            success: '#4CAF50',
            warning: '#FF9800',
            error: '#f44336',
            critical: '#9C27B0'
        };
        return colors[severity] || colors.info;
    }

    /**
     * Get Discord color (decimal)
     */
    getDiscordColor(severity) {
        const colors = {
            info: 2201331,      // Blue
            success: 5025616,   // Green
            warning: 16750592,  // Orange
            error: 16007990,    // Red
            critical: 10231551  // Purple
        };
        return colors[severity] || colors.info;
    }

    /**
     * Get Teams icon URL based on severity
     */
    getTeamsIcon(severity) {
        const icons = {
            info: 'https://img.icons8.com/color/48/000000/info.png',
            success: 'https://img.icons8.com/color/48/000000/ok.png',
            warning: 'https://img.icons8.com/color/48/000000/warning-shield.png',
            error: 'https://img.icons8.com/color/48/000000/error.png',
            critical: 'https://img.icons8.com/color/48/000000/high-priority.png'
        };
        return icons[severity] || icons.info;
    }

    /**
     * Get email severity badge
     */
    getEmailSeverityBadge(severity) {
        const badges = {
            info: '[INFO]',
            success: '[SUCCESS]',
            warning: '[WARNING]',
            error: '[ERROR]',
            critical: '[CRITICAL]'
        };
        return badges[severity] || badges.info;
    }

    /**
     * Build Slack fields from metadata
     */
    buildSlackFields(metadata) {
        const fields = [];

        if (metadata.cluster) {
            fields.push({ title: 'Cluster', value: metadata.cluster, short: true });
        }
        if (metadata.namespace) {
            fields.push({ title: 'Namespace', value: metadata.namespace, short: true });
        }
        if (metadata.resource) {
            fields.push({ title: 'Resource', value: metadata.resource, short: true });
        }
        if (metadata.session) {
            fields.push({ title: 'Session', value: metadata.session, short: true });
        }
        if (metadata.migration) {
            fields.push({ title: 'Migration', value: metadata.migration, short: true });
        }
        if (metadata.pipeline) {
            fields.push({ title: 'Pipeline', value: metadata.pipeline, short: true });
        }

        return fields;
    }

    /**
     * Build Teams facts from metadata
     */
    buildTeamsFacts(metadata) {
        const facts = [];

        if (metadata.cluster) facts.push({ name: 'Cluster', value: metadata.cluster });
        if (metadata.namespace) facts.push({ name: 'Namespace', value: metadata.namespace });
        if (metadata.resource) facts.push({ name: 'Resource', value: metadata.resource });
        if (metadata.session) facts.push({ name: 'Session', value: metadata.session });
        if (metadata.migration) facts.push({ name: 'Migration', value: metadata.migration });
        if (metadata.pipeline) facts.push({ name: 'Pipeline', value: metadata.pipeline });
        if (metadata.status) facts.push({ name: 'Status', value: metadata.status });

        return facts;
    }

    /**
     * Build Discord fields from metadata
     */
    buildDiscordFields(metadata) {
        const fields = [];

        if (metadata.cluster) fields.push({ name: 'Cluster', value: metadata.cluster, inline: true });
        if (metadata.namespace) fields.push({ name: 'Namespace', value: metadata.namespace, inline: true });
        if (metadata.resource) fields.push({ name: 'Resource', value: metadata.resource, inline: true });
        if (metadata.session) fields.push({ name: 'Session', value: metadata.session, inline: true });
        if (metadata.status) fields.push({ name: 'Status', value: metadata.status, inline: true });

        return fields;
    }

    /**
     * Build HTML email content
     */
    buildEmailHtml(title, message, metadata, severityBadge) {
        const severityColors = {
            info: '#2196F3',
            success: '#4CAF50',
            warning: '#FF9800',
            error: '#f44336',
            critical: '#9C27B0'
        };

        const color = severityColors[metadata.severity] || severityColors.info;

        let detailsHtml = '';
        if (metadata.cluster || metadata.namespace || metadata.resource) {
            detailsHtml = '<table style="margin-top: 15px; border-collapse: collapse;">';
            if (metadata.cluster) detailsHtml += `<tr><td style="padding: 5px 15px 5px 0; font-weight: bold;">Cluster:</td><td>${metadata.cluster}</td></tr>`;
            if (metadata.namespace) detailsHtml += `<tr><td style="padding: 5px 15px 5px 0; font-weight: bold;">Namespace:</td><td>${metadata.namespace}</td></tr>`;
            if (metadata.resource) detailsHtml += `<tr><td style="padding: 5px 15px 5px 0; font-weight: bold;">Resource:</td><td>${metadata.resource}</td></tr>`;
            if (metadata.session) detailsHtml += `<tr><td style="padding: 5px 15px 5px 0; font-weight: bold;">Session:</td><td>${metadata.session}</td></tr>`;
            detailsHtml += '</table>';
        }

        return `
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: ${color}; color: white; padding: 20px; border-radius: 5px 5px 0 0; }
                .content { background: #f9f9f9; padding: 20px; border: 1px solid #ddd; border-top: none; border-radius: 0 0 5px 5px; }
                .footer { margin-top: 20px; font-size: 12px; color: #666; text-align: center; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h2 style="margin: 0;">${title}</h2>
                    <small>${metadata.eventType || 'Notification'}</small>
                </div>
                <div class="content">
                    <p>${message}</p>
                    ${detailsHtml}
                </div>
                <div class="footer">
                    <p>K8s War Room Command Center</p>
                    <p>Sent at ${new Date().toISOString()}</p>
                </div>
            </div>
        </body>
        </html>
        `;
    }

    /**
     * Test channel connectivity
     */
    async testChannel(channelId) {
        try {
            const [channels] = await this.db.query(
                'SELECT * FROM k8s_notification_channels WHERE id = ?',
                [channelId]
            );

            if (channels.length === 0) {
                return { success: false, error: 'Channel not found' };
            }

            const channel = channels[0];
            const testMessage = 'This is a test notification from K8s War Room Command Center';
            const testTitle = 'Test Notification';

            let result;
            switch (channel.channel_type) {
                case 'slack':
                    result = await this.sendSlack(channel, testTitle, testMessage, { severity: 'info' });
                    break;
                case 'teams':
                    result = await this.sendTeams(channel, testTitle, testMessage, { severity: 'info' });
                    break;
                case 'discord':
                    result = await this.sendDiscord(channel, testTitle, testMessage, { severity: 'info' });
                    break;
                case 'email':
                    result = await this.sendEmail(channel, testTitle, testMessage, { severity: 'info' });
                    break;
                case 'webhook':
                    result = await this.sendWebhook(channel, 'test', testTitle, testMessage, { severity: 'info' });
                    break;
                default:
                    return { success: false, error: `Unknown channel type: ${channel.channel_type}` };
            }

            return { success: true, result };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get notification history for a channel
     */
    async getChannelHistory(channelId, limit = 50) {
        const [notifications] = await this.db.query(
            `SELECT * FROM k8s_notifications
            WHERE channel_id = ?
            ORDER BY created_at DESC
            LIMIT ?`,
            [channelId, limit]
        );
        return notifications;
    }

    /**
     * Retry failed notifications
     */
    async retryFailedNotifications() {
        const [failedNotifications] = await this.db.query(
            `SELECT n.*, c.* FROM k8s_notifications n
            JOIN k8s_notification_channels c ON n.channel_id = c.id
            WHERE n.status = 'failed' AND n.attempts < 3
            ORDER BY n.created_at ASC
            LIMIT 100`
        );

        const results = [];
        for (const notification of failedNotifications) {
            try {
                await this.db.query(
                    `UPDATE k8s_notifications SET status = 'retrying', last_attempt_at = NOW() WHERE id = ?`,
                    [notification.id]
                );

                const channel = {
                    channel_type: notification.channel_type,
                    webhook_url: notification.webhook_url,
                    email_addresses: notification.email_addresses,
                    config: notification.config
                };

                const metadata = typeof notification.metadata === 'string'
                    ? JSON.parse(notification.metadata)
                    : notification.metadata;

                let sendResult;
                switch (channel.channel_type) {
                    case 'slack':
                        sendResult = await this.sendSlack(channel, notification.title, notification.message, metadata);
                        break;
                    case 'teams':
                        sendResult = await this.sendTeams(channel, notification.title, notification.message, metadata);
                        break;
                    case 'discord':
                        sendResult = await this.sendDiscord(channel, notification.title, notification.message, metadata);
                        break;
                    case 'email':
                        sendResult = await this.sendEmail(channel, notification.title, notification.message, metadata);
                        break;
                    case 'webhook':
                        sendResult = await this.sendWebhook(channel, notification.event_type, notification.title, notification.message, metadata);
                        break;
                }

                await this.db.query(
                    `UPDATE k8s_notifications SET status = 'sent', sent_at = NOW(), attempts = attempts + 1 WHERE id = ?`,
                    [notification.id]
                );

                results.push({ id: notification.id, success: true });
            } catch (error) {
                await this.db.query(
                    `UPDATE k8s_notifications SET status = 'failed', error_message = ?, attempts = attempts + 1 WHERE id = ?`,
                    [error.message, notification.id]
                );
                results.push({ id: notification.id, success: false, error: error.message });
            }
        }

        return results;
    }
}

module.exports = NotificationService;
