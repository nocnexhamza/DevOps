const db = require('../config/database');
const crypto = require('crypto');
const UAParser = require('ua-parser-js');
const geolocationService = require('./geolocationService');

/**
 * Session Management Service
 * Handles tracking, management, and security of user sessions
 */

class SessionManagementService {
    constructor() {
        this.parser = new UAParser();
    }

    /**
     * Parse user agent string to get device info
     */
    parseUserAgent(userAgent) {
        if (!userAgent) {
            return {
                device_type: 'unknown',
                browser: null,
                browser_version: null,
                os_name: null,
                os_version: null
            };
        }

        this.parser.setUA(userAgent);
        const result = this.parser.getResult();

        // Determine device type
        let deviceType = 'desktop';
        if (result.device.type === 'mobile') {
            deviceType = 'mobile';
        } else if (result.device.type === 'tablet') {
            deviceType = 'tablet';
        }

        return {
            device_type: deviceType,
            browser: result.browser.name || null,
            browser_version: result.browser.version || null,
            os_name: result.os.name || null,
            os_version: result.os.version || null
        };
    }

    /**
     * Generate a unique session token
     */
    generateSessionToken() {
        return crypto.randomBytes(32).toString('hex');
    }

    /**
     * Create a new session for a user
     */
    async createSession(userId, req, options = {}) {
        const sessionToken = options.sessionToken || this.generateSessionToken();
        const userAgent = req.get('user-agent') || '';
        const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';

        const deviceInfo = this.parseUserAgent(userAgent);

        // Get geolocation data (async, won't block session creation)
        let geoData = { country: null, city: null, timezone: null };
        try {
            const location = await geolocationService.getLocation(ipAddress);
            if (location.success) {
                geoData = {
                    country: location.country,
                    city: location.city,
                    timezone: location.timezone
                };
            }
        } catch (e) {
            console.error('Geolocation lookup failed:', e.message);
        }

        // Calculate expiry (default 7 days)
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + (options.expiryDays || 7));

        // Check max sessions
        if (!options.skipMaxCheck) {
            await this.enforceMaxSessions(userId);
        }

        const [result] = await db.query(`
            INSERT INTO user_sessions
            (user_id, session_token, device_type, browser, browser_version,
             os_name, os_version, user_agent, ip_address, country, city, timezone, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            userId, sessionToken, deviceInfo.device_type,
            deviceInfo.browser, deviceInfo.browser_version,
            deviceInfo.os_name, deviceInfo.os_version,
            userAgent, ipAddress, geoData.country, geoData.city, geoData.timezone, expiresAt
        ]);

        return {
            sessionId: result.insertId,
            sessionToken,
            expiresAt,
            location: geoData
        };
    }

    /**
     * Enforce maximum sessions per user
     */
    async enforceMaxSessions(userId) {
        // Get user's max sessions setting
        const [users] = await db.query(
            'SELECT max_sessions FROM users WHERE id = ?',
            [userId]
        );

        const maxSessions = users[0]?.max_sessions || 5;

        // Get count of active sessions
        const [countResult] = await db.query(
            'SELECT COUNT(*) as count FROM user_sessions WHERE user_id = ? AND is_active = 1',
            [userId]
        );

        if (countResult[0].count >= maxSessions) {
            // Terminate oldest session
            await db.query(`
                UPDATE user_sessions
                SET is_active = 0, terminated_at = NOW(), termination_reason = 'max_sessions_exceeded'
                WHERE user_id = ? AND is_active = 1
                ORDER BY last_activity_at ASC
                LIMIT 1
            `, [userId]);
        }
    }

    /**
     * Update session activity
     */
    async updateActivity(sessionToken) {
        await db.query(`
            UPDATE user_sessions
            SET last_activity_at = NOW()
            WHERE session_token = ? AND is_active = 1
        `, [sessionToken]);
    }

    /**
     * Validate and get session
     */
    async validateSession(sessionToken) {
        const [sessions] = await db.query(`
            SELECT us.*, u.email, u.full_name, u.role
            FROM user_sessions us
            JOIN users u ON us.user_id = u.id
            WHERE us.session_token = ?
            AND us.is_active = 1
            AND (us.expires_at IS NULL OR us.expires_at > NOW())
        `, [sessionToken]);

        if (sessions.length === 0) {
            return null;
        }

        // Update last activity
        await this.updateActivity(sessionToken);

        return sessions[0];
    }

    /**
     * Get all active sessions for a user
     */
    async getUserSessions(userId, includeInactive = false) {
        let sql = `
            SELECT id, device_type, browser, browser_version, os_name, os_version,
                   ip_address, country, city, is_active, is_current,
                   created_at, last_activity_at, expires_at, terminated_at, termination_reason
            FROM user_sessions
            WHERE user_id = ?
        `;

        if (!includeInactive) {
            sql += ' AND is_active = 1';
        }

        sql += ' ORDER BY last_activity_at DESC';

        const [sessions] = await db.query(sql, [userId]);
        return sessions;
    }

    /**
     * Get session by ID
     */
    async getSession(sessionId, userId = null) {
        let sql = 'SELECT * FROM user_sessions WHERE id = ?';
        const params = [sessionId];

        if (userId) {
            sql += ' AND user_id = ?';
            params.push(userId);
        }

        const [sessions] = await db.query(sql, params);
        return sessions[0] || null;
    }

    /**
     * Mark a session as current
     */
    async markAsCurrent(sessionId, userId) {
        // First, unmark all current sessions
        await db.query(
            'UPDATE user_sessions SET is_current = 0 WHERE user_id = ?',
            [userId]
        );

        // Mark the specified session as current
        await db.query(
            'UPDATE user_sessions SET is_current = 1 WHERE id = ? AND user_id = ?',
            [sessionId, userId]
        );
    }

    /**
     * Terminate a specific session
     */
    async terminateSession(sessionId, userId, reason = 'user_terminated') {
        const [result] = await db.query(`
            UPDATE user_sessions
            SET is_active = 0, terminated_at = NOW(), termination_reason = ?, terminated_by = ?
            WHERE id = ? AND user_id = ?
        `, [reason, userId, sessionId, userId]);

        return result.affectedRows > 0;
    }

    /**
     * Terminate all sessions except current
     */
    async terminateAllExceptCurrent(userId, currentSessionId) {
        const [result] = await db.query(`
            UPDATE user_sessions
            SET is_active = 0, terminated_at = NOW(), termination_reason = 'user_terminated_all'
            WHERE user_id = ? AND id != ? AND is_active = 1
        `, [userId, currentSessionId]);

        return result.affectedRows;
    }

    /**
     * Terminate all user sessions (for logout all or password change)
     */
    async terminateAllSessions(userId, reason = 'logout_all') {
        const [result] = await db.query(`
            UPDATE user_sessions
            SET is_active = 0, terminated_at = NOW(), termination_reason = ?
            WHERE user_id = ? AND is_active = 1
        `, [reason, userId]);

        return result.affectedRows;
    }

    /**
     * Admin: Get all active sessions
     */
    async getAllActiveSessions(filters = {}) {
        let sql = `
            SELECT us.*, u.email, u.full_name, u.role
            FROM user_sessions us
            JOIN users u ON us.user_id = u.id
            WHERE us.is_active = 1
        `;
        const params = [];

        if (filters.user_id) {
            sql += ' AND us.user_id = ?';
            params.push(filters.user_id);
        }

        if (filters.ip_address) {
            sql += ' AND us.ip_address LIKE ?';
            params.push(`%${filters.ip_address}%`);
        }

        if (filters.role) {
            sql += ' AND u.role = ?';
            params.push(filters.role);
        }

        sql += ' ORDER BY us.last_activity_at DESC';

        if (filters.limit) {
            sql += ' LIMIT ?';
            params.push(parseInt(filters.limit));
        }

        const [sessions] = await db.query(sql, params);
        return sessions;
    }

    /**
     * Admin: Get session statistics
     */
    async getSessionStats() {
        const [stats] = await db.query(`
            SELECT
                COUNT(*) as total_active_sessions,
                COUNT(DISTINCT user_id) as unique_users,
                SUM(CASE WHEN device_type = 'mobile' THEN 1 ELSE 0 END) as mobile_sessions,
                SUM(CASE WHEN device_type = 'desktop' THEN 1 ELSE 0 END) as desktop_sessions,
                SUM(CASE WHEN device_type = 'tablet' THEN 1 ELSE 0 END) as tablet_sessions
            FROM user_sessions
            WHERE is_active = 1
        `);

        // Get recent logins (last 24 hours)
        const [recentLogins] = await db.query(`
            SELECT COUNT(*) as count
            FROM user_sessions
            WHERE created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
        `);

        // Get sessions by role
        const [byRole] = await db.query(`
            SELECT u.role, COUNT(*) as count
            FROM user_sessions us
            JOIN users u ON us.user_id = u.id
            WHERE us.is_active = 1
            GROUP BY u.role
        `);

        return {
            ...stats[0],
            recent_logins_24h: recentLogins[0].count,
            by_role: byRole
        };
    }

    /**
     * Admin: Terminate session by ID
     */
    async adminTerminateSession(sessionId, adminUserId, reason = 'admin_terminated') {
        const session = await this.getSession(sessionId);
        if (!session) {
            throw new Error('Session not found');
        }

        const [result] = await db.query(`
            UPDATE user_sessions
            SET is_active = 0, terminated_at = NOW(), termination_reason = ?, terminated_by = ?
            WHERE id = ?
        `, [reason, adminUserId, sessionId]);

        return result.affectedRows > 0;
    }

    /**
     * Admin: Terminate all sessions for a user
     */
    async adminTerminateUserSessions(targetUserId, adminUserId, reason = 'admin_terminated_all') {
        const [result] = await db.query(`
            UPDATE user_sessions
            SET is_active = 0, terminated_at = NOW(), termination_reason = ?, terminated_by = ?
            WHERE user_id = ? AND is_active = 1
        `, [reason, adminUserId, targetUserId]);

        return result.affectedRows;
    }

    /**
     * Clean up expired sessions
     */
    async cleanupExpiredSessions() {
        const [result] = await db.query(`
            UPDATE user_sessions
            SET is_active = 0, terminated_at = NOW(), termination_reason = 'expired'
            WHERE is_active = 1 AND expires_at < NOW()
        `);

        return result.affectedRows;
    }

    /**
     * Log session activity
     */
    async logActivity(sessionId, action, path, method, ipAddress) {
        await db.query(`
            INSERT INTO session_activity_log
            (session_id, action, path, method, ip_address)
            VALUES (?, ?, ?, ?, ?)
        `, [sessionId, action, path, method, ipAddress]);
    }

    /**
     * Get session activity log
     */
    async getSessionActivity(sessionId, limit = 50) {
        const [activity] = await db.query(`
            SELECT * FROM session_activity_log
            WHERE session_id = ?
            ORDER BY created_at DESC
            LIMIT ?
        `, [sessionId, limit]);

        return activity;
    }

    /**
     * Check if session needs new login notification
     */
    async shouldNotifyNewLogin(userId, ipAddress) {
        // Check user preference
        const [users] = await db.query(
            'SELECT notify_new_login FROM users WHERE id = ?',
            [userId]
        );

        if (!users[0]?.notify_new_login) {
            return false;
        }

        // Check if this IP has been used before
        const [existingSessions] = await db.query(`
            SELECT COUNT(*) as count FROM user_sessions
            WHERE user_id = ? AND ip_address = ? AND created_at < DATE_SUB(NOW(), INTERVAL 1 DAY)
        `, [userId, ipAddress]);

        // Notify if new IP address
        return existingSessions[0].count === 0;
    }
}

// Export singleton instance
const sessionManagementService = new SessionManagementService();
module.exports = sessionManagementService;
