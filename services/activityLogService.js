const db = require('../config/database');

/**
 * Log user activity
 * @param {number} userId - User ID
 * @param {string} action - Action type (login, logout, update, create, delete, etc.)
 * @param {string} description - Action description
 * @param {string} ipAddress - User IP address
 * @param {string} userAgent - User agent string
 */
async function logActivity(userId, action, description, ipAddress = null, userAgent = null) {
    try {
        await db.query(
            `INSERT INTO activity_logs (user_id, action, description, ip_address, user_agent)
             VALUES (?, ?, ?, ?, ?)`,
            [userId, action, description, ipAddress, userAgent]
        );
    } catch (error) {
        console.error('Activity log error:', error);
        // Don't throw - logging failures shouldn't break the app
    }
}

module.exports = {
    logActivity
};

