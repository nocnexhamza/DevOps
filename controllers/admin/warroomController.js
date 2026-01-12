/**
 * War Room Command Center Controller
 * Handles real-time dashboard, migration timeline, notifications, and approval workflows
 */

const db = require('../../config/database');
const NotificationService = require('../../services/notificationService');

const notificationService = new NotificationService(db);

/**
 * War Room Dashboard - Multi-cluster overview
 */
exports.dashboard = async (req, res) => {
    try {
        // Get active sessions
        const [activeSessions] = await db.query(
            `SELECT s.*, u.full_name as creator_name,
                (SELECT COUNT(*) FROM k8s_warroom_timeline WHERE session_id = s.id) as event_count
            FROM k8s_warroom_sessions s
            LEFT JOIN users u ON s.created_by = u.id
            WHERE s.status IN ('active', 'scheduled')
            ORDER BY FIELD(s.status, 'active', 'scheduled'), s.scheduled_start ASC
            LIMIT 10`
        );

        // Get cluster health stats
        const [clusterHealth] = await db.query(
            `SELECT ch.*, ce.name as environment_name
            FROM k8s_cluster_health ch
            LEFT JOIN client_environments ce ON ch.environment_id = ce.id
            WHERE ch.id IN (
                SELECT MAX(id) FROM k8s_cluster_health GROUP BY cluster_id
            )
            ORDER BY ch.health_status DESC`
        );

        // Get pending approvals
        const [pendingApprovals] = await db.query(
            `SELECT ar.*, aw.name as workflow_name, u2.full_name as requester_name
            FROM k8s_approval_requests ar
            JOIN k8s_approval_workflows aw ON ar.workflow_id = aw.id
            LEFT JOIN users u2 ON ar.requested_by = u2.id
            WHERE ar.status = 'pending'
            ORDER BY ar.urgency DESC, ar.created_at ASC
            LIMIT 10`
        );

        // Get recent events
        const [recentEvents] = await db.query(
            `SELECT * FROM k8s_event_stream
            ORDER BY created_at DESC
            LIMIT 20`
        );

        // Get active migrations
        const [activeMigrations] = await db.query(
            `SELECT m.*,
                (SELECT COUNT(*) FROM k8s_migration_checklists WHERE migration_id = m.id AND status = 'completed') as completed_tasks,
                (SELECT COUNT(*) FROM k8s_migration_checklists WHERE migration_id = m.id) as total_tasks
            FROM k8s_migrations m
            WHERE m.status IN ('pre_migration', 'cutover', 'hypercare')
            ORDER BY m.started_at DESC
            LIMIT 5`
        );

        // Calculate summary stats
        const stats = {
            activeSessions: activeSessions.filter(s => s.status === 'active').length,
            scheduledSessions: activeSessions.filter(s => s.status === 'scheduled').length,
            healthyClusters: clusterHealth.filter(c => c.health_status === 'healthy').length,
            degradedClusters: clusterHealth.filter(c => c.health_status === 'degraded').length,
            criticalClusters: clusterHealth.filter(c => c.health_status === 'critical').length,
            pendingApprovals: pendingApprovals.length,
            criticalApprovals: pendingApprovals.filter(a => a.urgency === 'critical').length,
            activeMigrations: activeMigrations.length
        };

        res.render('admin/warroom/dashboard', {
            title: 'War Room Command Center',
            activeSessions,
            clusterHealth,
            pendingApprovals,
            recentEvents,
            activeMigrations,
            stats,
            csrfToken: req.csrfToken ? req.csrfToken() : ''
        });
    } catch (error) {
        console.error('War Room Dashboard error:', error);
        req.flash('error', 'Failed to load war room dashboard');
        res.redirect('/admin/dashboard');
    }
};

/**
 * List all war room sessions
 */
exports.sessions = async (req, res) => {
    try {
        const status = req.query.status || 'all';
        const page = parseInt(req.query.page) || 1;
        const limit = 20;
        const offset = (page - 1) * limit;

        let whereClause = '';
        const params = [];

        if (status !== 'all') {
            whereClause = 'WHERE s.status = ?';
            params.push(status);
        }

        const [sessions] = await db.query(
            `SELECT s.*, u.full_name as creator_name, m.name as migration_name,
                (SELECT COUNT(*) FROM k8s_warroom_timeline WHERE session_id = s.id) as event_count,
                (SELECT COUNT(*) FROM k8s_approval_requests WHERE session_id = s.id AND status = 'pending') as pending_approvals
            FROM k8s_warroom_sessions s
            LEFT JOIN users u ON s.created_by = u.id
            LEFT JOIN k8s_migrations m ON s.related_migration_id = m.id
            ${whereClause}
            ORDER BY s.created_at DESC
            LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        const [[{ total }]] = await db.query(
            `SELECT COUNT(*) as total FROM k8s_warroom_sessions s ${whereClause}`,
            params
        );

        res.render('admin/warroom/sessions', {
            title: 'War Room Sessions',
            sessions,
            currentStatus: status,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            },
            csrfToken: req.csrfToken ? req.csrfToken() : ''
        });
    } catch (error) {
        console.error('Sessions list error:', error);
        req.flash('error', 'Failed to load sessions');
        res.redirect('/admin/warroom');
    }
};

/**
 * Create session form
 */
exports.createSession = async (req, res) => {
    try {
        const [migrations] = await db.query(
            `SELECT id, name, status FROM k8s_migrations
            WHERE status NOT IN ('completed', 'failed')
            ORDER BY name`
        );

        const [notificationChannels] = await db.query(
            `SELECT id, name, channel_type FROM k8s_notification_channels
            WHERE is_enabled = TRUE
            ORDER BY name`
        );

        res.render('admin/warroom/session-form', {
            title: 'Create War Room Session',
            session: null,
            migrations,
            notificationChannels,
            csrfToken: req.csrfToken ? req.csrfToken() : ''
        });
    } catch (error) {
        console.error('Create session form error:', error);
        req.flash('error', 'Failed to load form');
        res.redirect('/admin/warroom/sessions');
    }
};

/**
 * Store new session
 */
exports.storeSession = async (req, res) => {
    try {
        const {
            name, description, session_type, severity,
            related_migration_id, scheduled_start, scheduled_end,
            notification_channels, participants
        } = req.body;

        const [result] = await db.query(
            `INSERT INTO k8s_warroom_sessions
            (name, description, session_type, severity, related_migration_id,
             scheduled_start, scheduled_end, notification_channels, participants, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                name, description, session_type, severity,
                related_migration_id || null,
                scheduled_start || null, scheduled_end || null,
                JSON.stringify(notification_channels || []),
                JSON.stringify(participants || []),
                req.session.admin.id
            ]
        );

        // Add initial timeline event
        await db.query(
            `INSERT INTO k8s_warroom_timeline
            (session_id, event_type, title, description, user_id)
            VALUES (?, 'session_start', 'Session Created', ?, ?)`,
            [result.insertId, `War room session "${name}" created`, req.session.admin.id]
        );

        req.flash('success', 'War room session created successfully');
        res.redirect(`/admin/warroom/sessions/${result.insertId}`);
    } catch (error) {
        console.error('Store session error:', error);
        req.flash('error', 'Failed to create session: ' + error.message);
        res.redirect('/admin/warroom/sessions/create');
    }
};

/**
 * View session details
 */
exports.showSession = async (req, res) => {
    try {
        const sessionId = req.params.id;

        const [sessions] = await db.query(
            `SELECT s.*, u.full_name as creator_name, m.name as migration_name
            FROM k8s_warroom_sessions s
            LEFT JOIN users u ON s.created_by = u.id
            LEFT JOIN k8s_migrations m ON s.related_migration_id = m.id
            WHERE s.id = ?`,
            [sessionId]
        );

        if (sessions.length === 0) {
            req.flash('error', 'Session not found');
            return res.redirect('/admin/warroom/sessions');
        }

        const session = sessions[0];

        // Get timeline events
        const [timeline] = await db.query(
            `SELECT t.*, u.full_name as user_name
            FROM k8s_warroom_timeline t
            LEFT JOIN users u ON t.user_id = u.id
            WHERE t.session_id = ?
            ORDER BY t.created_at DESC`,
            [sessionId]
        );

        // Get session approvals
        const [approvals] = await db.query(
            `SELECT ar.*, aw.name as workflow_name, u2.full_name as requester_name
            FROM k8s_approval_requests ar
            JOIN k8s_approval_workflows aw ON ar.workflow_id = aw.id
            LEFT JOIN users u2 ON ar.requested_by = u2.id
            WHERE ar.session_id = ?
            ORDER BY ar.created_at DESC`,
            [sessionId]
        );

        // Get communications
        const [communications] = await db.query(
            `SELECT c.*, u.full_name as user_name
            FROM k8s_warroom_communications c
            LEFT JOIN users u ON c.user_id = u.id
            WHERE c.session_id = ?
            ORDER BY c.created_at DESC
            LIMIT 50`,
            [sessionId]
        );

        res.render('admin/warroom/session-detail', {
            title: `Session: ${session.name}`,
            session,
            timeline,
            approvals,
            communications,
            csrfToken: req.csrfToken ? req.csrfToken() : ''
        });
    } catch (error) {
        console.error('Show session error:', error);
        req.flash('error', 'Failed to load session');
        res.redirect('/admin/warroom/sessions');
    }
};

/**
 * Update session status
 */
exports.updateSessionStatus = async (req, res) => {
    try {
        const sessionId = req.params.id;
        const { status } = req.body;

        const validStatuses = ['scheduled', 'active', 'paused', 'completed', 'cancelled'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ success: false, error: 'Invalid status' });
        }

        const updates = { status };
        if (status === 'active' && !req.body.actual_start) {
            updates.actual_start = new Date();
        }
        if (['completed', 'cancelled'].includes(status)) {
            updates.actual_end = new Date();
        }

        await db.query(
            `UPDATE k8s_warroom_sessions SET status = ?,
             actual_start = COALESCE(?, actual_start),
             actual_end = COALESCE(?, actual_end)
            WHERE id = ?`,
            [status, updates.actual_start || null, updates.actual_end || null, sessionId]
        );

        // Add timeline event
        const eventTypes = {
            active: 'session_start',
            paused: 'session_pause',
            completed: 'session_end',
            cancelled: 'session_end'
        };

        if (eventTypes[status]) {
            await db.query(
                `INSERT INTO k8s_warroom_timeline
                (session_id, event_type, title, user_id)
                VALUES (?, ?, ?, ?)`,
                [sessionId, eventTypes[status], `Session ${status}`, req.session.admin.id]
            );
        }

        res.json({ success: true });
    } catch (error) {
        console.error('Update session status error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

/**
 * Add timeline event
 */
exports.addTimelineEvent = async (req, res) => {
    try {
        const sessionId = req.params.id;
        const { event_type, title, description, metadata } = req.body;

        await db.query(
            `INSERT INTO k8s_warroom_timeline
            (session_id, event_type, title, description, metadata, user_id)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [sessionId, event_type, title, description, JSON.stringify(metadata || {}), req.session.admin.id]
        );

        res.json({ success: true });
    } catch (error) {
        console.error('Add timeline event error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

/**
 * Post communication message
 */
exports.postCommunication = async (req, res) => {
    try {
        const sessionId = req.params.id;
        const { message, message_type } = req.body;

        const [result] = await db.query(
            `INSERT INTO k8s_warroom_communications
            (session_id, user_id, message_type, message)
            VALUES (?, ?, ?, ?)`,
            [sessionId, req.session.admin.id, message_type || 'chat', message]
        );

        // Get the inserted message with user info
        const [messages] = await db.query(
            `SELECT c.*, u.full_name as user_name
            FROM k8s_warroom_communications c
            LEFT JOIN users u ON c.user_id = u.id
            WHERE c.id = ?`,
            [result.insertId]
        );

        res.json({ success: true, message: messages[0] });
    } catch (error) {
        console.error('Post communication error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

// ========================
// NOTIFICATION CHANNELS
// ========================

/**
 * List notification channels
 */
exports.notificationChannels = async (req, res) => {
    try {
        const [channels] = await db.query(
            `SELECT nc.*,
                (SELECT COUNT(*) FROM k8s_notifications WHERE channel_id = nc.id) as total_notifications,
                (SELECT COUNT(*) FROM k8s_notifications WHERE channel_id = nc.id AND status = 'sent') as sent_count,
                (SELECT MAX(sent_at) FROM k8s_notifications WHERE channel_id = nc.id) as last_sent
            FROM k8s_notification_channels nc
            ORDER BY nc.name`
        );

        res.render('admin/warroom/notifications/channels', {
            title: 'Notification Channels',
            channels,
            csrfToken: req.csrfToken ? req.csrfToken() : ''
        });
    } catch (error) {
        console.error('Notification channels error:', error);
        req.flash('error', 'Failed to load channels');
        res.redirect('/admin/warroom');
    }
};

/**
 * Create notification channel form
 */
exports.createChannel = async (req, res) => {
    try {
        const [clients] = await db.query(
            `SELECT id, company_name FROM clients ORDER BY company_name`
        );

        res.render('admin/warroom/notifications/channel-form', {
            title: 'Create Notification Channel',
            channel: null,
            clients,
            csrfToken: req.csrfToken ? req.csrfToken() : ''
        });
    } catch (error) {
        console.error('Create channel form error:', error);
        req.flash('error', 'Failed to load form');
        res.redirect('/admin/warroom/notifications');
    }
};

/**
 * Store notification channel
 */
exports.storeChannel = async (req, res) => {
    try {
        const {
            client_id, name, channel_type, webhook_url,
            email_addresses, events_filter, config
        } = req.body;

        await db.query(
            `INSERT INTO k8s_notification_channels
            (client_id, name, channel_type, webhook_url, email_addresses, events_filter, config)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                client_id, name, channel_type,
                webhook_url || null,
                JSON.stringify(email_addresses || []),
                JSON.stringify(events_filter || []),
                JSON.stringify(config || {})
            ]
        );

        req.flash('success', 'Notification channel created successfully');
        res.redirect('/admin/warroom/notifications');
    } catch (error) {
        console.error('Store channel error:', error);
        req.flash('error', 'Failed to create channel: ' + error.message);
        res.redirect('/admin/warroom/notifications/create');
    }
};

/**
 * Test notification channel
 */
exports.testChannel = async (req, res) => {
    try {
        const channelId = req.params.id;
        const result = await notificationService.testChannel(channelId);

        res.json(result);
    } catch (error) {
        console.error('Test channel error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

/**
 * Toggle channel status
 */
exports.toggleChannel = async (req, res) => {
    try {
        const channelId = req.params.id;

        await db.query(
            `UPDATE k8s_notification_channels SET is_enabled = NOT is_enabled WHERE id = ?`,
            [channelId]
        );

        res.json({ success: true });
    } catch (error) {
        console.error('Toggle channel error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

/**
 * Delete notification channel
 */
exports.deleteChannel = async (req, res) => {
    try {
        const channelId = req.params.id;

        await db.query('DELETE FROM k8s_notification_channels WHERE id = ?', [channelId]);

        req.flash('success', 'Channel deleted successfully');
        res.redirect('/admin/warroom/notifications');
    } catch (error) {
        console.error('Delete channel error:', error);
        req.flash('error', 'Failed to delete channel');
        res.redirect('/admin/warroom/notifications');
    }
};

// ========================
// APPROVAL WORKFLOWS
// ========================

/**
 * List approval requests
 */
exports.approvals = async (req, res) => {
    try {
        const status = req.query.status || 'pending';

        const [approvals] = await db.query(
            `SELECT ar.*, aw.name as workflow_name, u2.full_name as requester_name,
                s.name as session_name,
                TIMESTAMPDIFF(HOUR, ar.created_at, NOW()) as hours_pending,
                (SELECT COUNT(*) FROM k8s_approval_responses WHERE request_id = ar.id) as response_count
            FROM k8s_approval_requests ar
            JOIN k8s_approval_workflows aw ON ar.workflow_id = aw.id
            LEFT JOIN users u2 ON ar.requested_by = u2.id
            LEFT JOIN k8s_warroom_sessions s ON ar.session_id = s.id
            WHERE ar.status = ?
            ORDER BY ar.urgency DESC, ar.created_at ASC`,
            [status]
        );

        res.render('admin/warroom/approvals/index', {
            title: 'Approval Requests',
            approvals,
            currentStatus: status,
            csrfToken: req.csrfToken ? req.csrfToken() : ''
        });
    } catch (error) {
        console.error('Approvals list error:', error);
        req.flash('error', 'Failed to load approvals');
        res.redirect('/admin/warroom');
    }
};

/**
 * Create approval request form
 */
exports.createApproval = async (req, res) => {
    try {
        const [workflows] = await db.query(
            `SELECT * FROM k8s_approval_workflows WHERE is_active = TRUE ORDER BY name`
        );

        const [sessions] = await db.query(
            `SELECT id, name FROM k8s_warroom_sessions
            WHERE status IN ('active', 'scheduled')
            ORDER BY name`
        );

        res.render('admin/warroom/approvals/form', {
            title: 'Request Approval',
            approval: null,
            workflows,
            sessions,
            csrfToken: req.csrfToken ? req.csrfToken() : ''
        });
    } catch (error) {
        console.error('Create approval form error:', error);
        req.flash('error', 'Failed to load form');
        res.redirect('/admin/warroom/approvals');
    }
};

/**
 * Store approval request
 */
exports.storeApproval = async (req, res) => {
    try {
        const {
            workflow_id, session_id, title, description,
            urgency, operation_details
        } = req.body;

        // Get workflow for timeout
        const [[workflow]] = await db.query(
            `SELECT * FROM k8s_approval_workflows WHERE id = ?`,
            [workflow_id]
        );

        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + (workflow.timeout_hours || 24));

        const [result] = await db.query(
            `INSERT INTO k8s_approval_requests
            (workflow_id, session_id, operation_type, title, description, urgency,
             operation_details, requested_by, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                workflow_id,
                session_id || null,
                workflow.operation_type,
                title, description,
                urgency || 'normal',
                JSON.stringify(operation_details || {}),
                req.session.admin.id,
                expiresAt
            ]
        );

        // Add to session timeline if applicable
        if (session_id) {
            await db.query(
                `INSERT INTO k8s_warroom_timeline
                (session_id, event_type, title, description, user_id)
                VALUES (?, 'approval_requested', ?, ?, ?)`,
                [session_id, `Approval requested: ${title}`, description, req.session.admin.id]
            );
        }

        req.flash('success', 'Approval request created');
        res.redirect('/admin/warroom/approvals');
    } catch (error) {
        console.error('Store approval error:', error);
        req.flash('error', 'Failed to create request: ' + error.message);
        res.redirect('/admin/warroom/approvals/create');
    }
};

/**
 * View approval request detail
 */
exports.showApproval = async (req, res) => {
    try {
        const approvalId = req.params.id;

        const [[approval]] = await db.query(
            `SELECT ar.*, aw.name as workflow_name, aw.min_approvals, aw.require_all,
                u2.full_name as requester_name, s.name as session_name
            FROM k8s_approval_requests ar
            JOIN k8s_approval_workflows aw ON ar.workflow_id = aw.id
            LEFT JOIN users u2 ON ar.requested_by = u2.id
            LEFT JOIN k8s_warroom_sessions s ON ar.session_id = s.id
            WHERE ar.id = ?`,
            [approvalId]
        );

        if (!approval) {
            req.flash('error', 'Approval request not found');
            return res.redirect('/admin/warroom/approvals');
        }

        // Get responses
        const [responses] = await db.query(
            `SELECT r.*, u.full_name as approver_name
            FROM k8s_approval_responses r
            LEFT JOIN users u ON r.approver_id = u.id
            WHERE r.request_id = ?
            ORDER BY r.created_at ASC`,
            [approvalId]
        );

        res.render('admin/warroom/approvals/detail', {
            title: `Approval: ${approval.title}`,
            approval,
            responses,
            csrfToken: req.csrfToken ? req.csrfToken() : ''
        });
    } catch (error) {
        console.error('Show approval error:', error);
        req.flash('error', 'Failed to load approval');
        res.redirect('/admin/warroom/approvals');
    }
};

/**
 * Submit approval response
 */
exports.respondToApproval = async (req, res) => {
    try {
        const approvalId = req.params.id;
        const { decision, comments } = req.body;

        // Check if already responded
        const [[existing]] = await db.query(
            `SELECT * FROM k8s_approval_responses
            WHERE request_id = ? AND approver_id = ?`,
            [approvalId, req.session.admin.id]
        );

        if (existing) {
            return res.status(400).json({ success: false, error: 'You have already responded' });
        }

        // Insert response
        await db.query(
            `INSERT INTO k8s_approval_responses (request_id, approver_id, decision, comments)
            VALUES (?, ?, ?, ?)`,
            [approvalId, req.session.admin.id, decision, comments]
        );

        // Check if approval criteria met
        const [[approval]] = await db.query(
            `SELECT ar.*, aw.min_approvals, aw.require_all
            FROM k8s_approval_requests ar
            JOIN k8s_approval_workflows aw ON ar.workflow_id = aw.id
            WHERE ar.id = ?`,
            [approvalId]
        );

        const [responses] = await db.query(
            `SELECT * FROM k8s_approval_responses WHERE request_id = ?`,
            [approvalId]
        );

        const approvedCount = responses.filter(r => r.decision === 'approved').length;
        const rejectedCount = responses.filter(r => r.decision === 'rejected').length;

        let newStatus = null;
        if (rejectedCount > 0) {
            newStatus = 'rejected';
        } else if (approvedCount >= approval.min_approvals) {
            newStatus = 'approved';
        }

        if (newStatus) {
            await db.query(
                `UPDATE k8s_approval_requests SET status = ?, resolved_at = NOW() WHERE id = ?`,
                [newStatus, approvalId]
            );

            // Update session timeline if applicable
            if (approval.session_id) {
                const eventType = newStatus === 'approved' ? 'approval_granted' : 'approval_denied';
                await db.query(
                    `INSERT INTO k8s_warroom_timeline
                    (session_id, event_type, title, user_id)
                    VALUES (?, ?, ?, ?)`,
                    [approval.session_id, eventType, `Approval ${newStatus}: ${approval.title}`, req.session.admin.id]
                );
            }
        }

        res.json({ success: true, newStatus });
    } catch (error) {
        console.error('Respond to approval error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

// ========================
// MIGRATION TIMELINE
// ========================

/**
 * Migration timeline view (Gantt-style)
 */
exports.migrationTimeline = async (req, res) => {
    try {
        const [migrations] = await db.query(
            `SELECT m.*,
                (SELECT COUNT(*) FROM k8s_migration_checklists WHERE migration_id = m.id) as total_tasks,
                (SELECT COUNT(*) FROM k8s_migration_checklists WHERE migration_id = m.id AND status = 'completed') as completed_tasks,
                (SELECT MIN(created_at) FROM k8s_migration_checklists WHERE migration_id = m.id) as first_task_date,
                (SELECT MAX(completed_at) FROM k8s_migration_checklists WHERE migration_id = m.id AND status = 'completed') as last_completed_date
            FROM k8s_migrations m
            WHERE m.status NOT IN ('completed', 'failed')
            ORDER BY m.started_at ASC`
        );

        // Get phase breakdown for each migration
        for (const migration of migrations) {
            const [phases] = await db.query(
                `SELECT phase,
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed
                FROM k8s_migration_checklists
                WHERE migration_id = ?
                GROUP BY phase
                ORDER BY FIELD(phase, 'pre_migration', 'cutover', 'hypercare', 'post_migration')`,
                [migration.id]
            );
            migration.phases = phases;
        }

        res.render('admin/warroom/timeline', {
            title: 'Migration Timeline',
            migrations,
            csrfToken: req.csrfToken ? req.csrfToken() : ''
        });
    } catch (error) {
        console.error('Migration timeline error:', error);
        req.flash('error', 'Failed to load timeline');
        res.redirect('/admin/warroom');
    }
};

// ========================
// EVENT STREAM API
// ========================

/**
 * Get latest events for real-time updates
 */
exports.getEvents = async (req, res) => {
    try {
        const since = req.query.since || 0;
        const clusterId = req.query.cluster_id;
        const sessionId = req.query.session_id;

        let query = `SELECT * FROM k8s_event_stream WHERE id > ?`;
        const params = [since];

        if (clusterId) {
            query += ' AND cluster_id = ?';
            params.push(clusterId);
        }

        if (sessionId) {
            query += ' AND session_id = ?';
            params.push(sessionId);
        }

        query += ' ORDER BY created_at DESC LIMIT 50';

        const [events] = await db.query(query, params);

        res.json({ success: true, events });
    } catch (error) {
        console.error('Get events error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

/**
 * Mark events as read
 */
exports.markEventsRead = async (req, res) => {
    try {
        const { event_ids } = req.body;

        if (event_ids && event_ids.length > 0) {
            await db.query(
                `UPDATE k8s_event_stream SET is_read = TRUE WHERE id IN (?)`,
                [event_ids]
            );
        }

        res.json({ success: true });
    } catch (error) {
        console.error('Mark events read error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

// ========================
// CLUSTER HEALTH API
// ========================

/**
 * Get cluster health data
 */
exports.getClusterHealth = async (req, res) => {
    try {
        const [health] = await db.query(
            `SELECT ch.*, ce.name as environment_name
            FROM k8s_cluster_health ch
            LEFT JOIN client_environments ce ON ch.environment_id = ce.id
            WHERE ch.id IN (
                SELECT MAX(id) FROM k8s_cluster_health GROUP BY cluster_id
            )
            ORDER BY ch.health_status DESC`
        );

        res.json({ success: true, clusters: health });
    } catch (error) {
        console.error('Get cluster health error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};

/**
 * Send test broadcast notification
 */
exports.sendTestBroadcast = async (req, res) => {
    try {
        const { client_id, title, message, severity } = req.body;

        const results = await notificationService.broadcastNotification(
            client_id,
            'test',
            title || 'Test Notification',
            message || 'This is a test broadcast notification',
            { severity: severity || 'info', source: 'warroom' }
        );

        res.json({ success: true, results });
    } catch (error) {
        console.error('Test broadcast error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
};
