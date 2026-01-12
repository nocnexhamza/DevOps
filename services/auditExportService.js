const db = require('../config/database');
const { Parser } = require('json2csv');

/**
 * Audit Export Service
 * Handles exporting various activity logs to CSV format
 */

/**
 * Build date filter SQL
 * @param {string} dateFrom - Start date (YYYY-MM-DD)
 * @param {string} dateTo - End date (YYYY-MM-DD)
 * @param {string} column - Date column name
 * @returns {object} - { sql: string, params: array }
 */
function buildDateFilter(dateFrom, dateTo, column = 'created_at') {
    const conditions = [];
    const params = [];

    if (dateFrom) {
        conditions.push(`${column} >= ?`);
        params.push(`${dateFrom} 00:00:00`);
    }
    if (dateTo) {
        conditions.push(`${column} <= ?`);
        params.push(`${dateTo} 23:59:59`);
    }

    return {
        sql: conditions.length > 0 ? conditions.join(' AND ') : '1=1',
        params
    };
}

/**
 * Export Activity Logs
 * @param {object} filters - { dateFrom, dateTo, action, userId, limit }
 * @returns {Promise<string>} - CSV string
 */
async function exportActivityLogs(filters = {}) {
    const { dateFrom, dateTo, action, userId, limit = 10000 } = filters;
    const dateFilter = buildDateFilter(dateFrom, dateTo);

    let sql = `
        SELECT
            al.id,
            al.user_id,
            u.email as user_email,
            u.full_name as user_name,
            al.action,
            al.description,
            al.ip_address,
            al.user_agent,
            al.created_at
        FROM activity_logs al
        LEFT JOIN users u ON al.user_id = u.id
        WHERE ${dateFilter.sql}
    `;
    const params = [...dateFilter.params];

    if (action) {
        sql += ' AND al.action = ?';
        params.push(action);
    }
    if (userId) {
        sql += ' AND al.user_id = ?';
        params.push(userId);
    }

    sql += ` ORDER BY al.created_at DESC LIMIT ?`;
    params.push(parseInt(limit));

    const [rows] = await db.query(sql, params);

    if (rows.length === 0) {
        return 'No data found';
    }

    const fields = [
        { label: 'ID', value: 'id' },
        { label: 'User ID', value: 'user_id' },
        { label: 'User Email', value: 'user_email' },
        { label: 'User Name', value: 'user_name' },
        { label: 'Action', value: 'action' },
        { label: 'Description', value: 'description' },
        { label: 'IP Address', value: 'ip_address' },
        { label: 'User Agent', value: 'user_agent' },
        { label: 'Created At', value: 'created_at' }
    ];

    const parser = new Parser({ fields });
    return parser.parse(rows);
}

/**
 * Export SSH Session Logs
 * @param {object} filters - { dateFrom, dateTo, serverId, userId, status, limit }
 * @returns {Promise<string>} - CSV string
 */
async function exportSSHLogs(filters = {}) {
    const { dateFrom, dateTo, serverId, userId, status, limit = 10000 } = filters;
    const dateFilter = buildDateFilter(dateFrom, dateTo, 'ss.started_at');

    let sql = `
        SELECT
            ss.id as session_id,
            ss.session_uuid,
            cs.name as server_name,
            cs.hostname as server_hostname,
            u.email as user_email,
            u.full_name as user_name,
            ss.ip_address,
            ss.status,
            ss.started_at,
            ss.ended_at,
            ss.duration_seconds,
            ss.command_count,
            ss.bytes_sent,
            ss.bytes_received,
            ss.error_message
        FROM ssh_sessions ss
        LEFT JOIN client_servers cs ON ss.server_id = cs.id
        LEFT JOIN users u ON ss.user_id = u.id
        WHERE ${dateFilter.sql}
    `;
    const params = [...dateFilter.params];

    if (serverId) {
        sql += ' AND ss.server_id = ?';
        params.push(serverId);
    }
    if (userId) {
        sql += ' AND ss.user_id = ?';
        params.push(userId);
    }
    if (status) {
        sql += ' AND ss.status = ?';
        params.push(status);
    }

    sql += ` ORDER BY ss.started_at DESC LIMIT ?`;
    params.push(parseInt(limit));

    const [rows] = await db.query(sql, params);

    if (rows.length === 0) {
        return 'No data found';
    }

    const fields = [
        { label: 'Session ID', value: 'session_id' },
        { label: 'Session UUID', value: 'session_uuid' },
        { label: 'Server Name', value: 'server_name' },
        { label: 'Server Hostname', value: 'server_hostname' },
        { label: 'User Email', value: 'user_email' },
        { label: 'User Name', value: 'user_name' },
        { label: 'IP Address', value: 'ip_address' },
        { label: 'Status', value: 'status' },
        { label: 'Started At', value: 'started_at' },
        { label: 'Ended At', value: 'ended_at' },
        { label: 'Duration (seconds)', value: 'duration_seconds' },
        { label: 'Command Count', value: 'command_count' },
        { label: 'Bytes Sent', value: 'bytes_sent' },
        { label: 'Bytes Received', value: 'bytes_received' },
        { label: 'Error Message', value: 'error_message' }
    ];

    const parser = new Parser({ fields });
    return parser.parse(rows);
}

/**
 * Export SSH Commands
 * @param {object} filters - { sessionId, dateFrom, dateTo, limit }
 * @returns {Promise<string>} - CSV string
 */
async function exportSSHCommands(filters = {}) {
    const { sessionId, dateFrom, dateTo, limit = 10000 } = filters;
    const dateFilter = buildDateFilter(dateFrom, dateTo, 'scl.executed_at');

    let sql = `
        SELECT
            scl.id,
            scl.session_id,
            ss.session_uuid,
            cs.name as server_name,
            u.email as user_email,
            scl.command,
            scl.executed_at
        FROM ssh_command_logs scl
        LEFT JOIN ssh_sessions ss ON scl.session_id = ss.id
        LEFT JOIN client_servers cs ON scl.server_id = cs.id
        LEFT JOIN users u ON scl.user_id = u.id
        WHERE ${dateFilter.sql}
    `;
    const params = [...dateFilter.params];

    if (sessionId) {
        sql += ' AND scl.session_id = ?';
        params.push(sessionId);
    }

    sql += ` ORDER BY scl.executed_at DESC LIMIT ?`;
    params.push(parseInt(limit));

    const [rows] = await db.query(sql, params);

    if (rows.length === 0) {
        return 'No data found';
    }

    const fields = [
        { label: 'ID', value: 'id' },
        { label: 'Session ID', value: 'session_id' },
        { label: 'Session UUID', value: 'session_uuid' },
        { label: 'Server Name', value: 'server_name' },
        { label: 'User Email', value: 'user_email' },
        { label: 'Command', value: 'command' },
        { label: 'Executed At', value: 'executed_at' }
    ];

    const parser = new Parser({ fields });
    return parser.parse(rows);
}

/**
 * Export Docker Activity Logs
 * @param {object} filters - { dateFrom, dateTo, userId, action, limit }
 * @returns {Promise<string>} - CSV string
 */
async function exportDockerLogs(filters = {}) {
    const { dateFrom, dateTo, userId, action, limit = 10000 } = filters;
    const dateFilter = buildDateFilter(dateFrom, dateTo);

    let sql = `
        SELECT
            dal.id,
            dal.assignment_id,
            u.email as user_email,
            u.full_name as user_name,
            dal.action,
            dal.resource_type,
            dal.resource_name,
            dal.response_status,
            dal.error_message,
            dal.ip_address,
            dal.created_at
        FROM docker_activity_logs dal
        LEFT JOIN users u ON dal.user_id = u.id
        WHERE ${dateFilter.sql}
    `;
    const params = [...dateFilter.params];

    if (userId) {
        sql += ' AND dal.user_id = ?';
        params.push(userId);
    }
    if (action) {
        sql += ' AND dal.action = ?';
        params.push(action);
    }

    sql += ` ORDER BY dal.created_at DESC LIMIT ?`;
    params.push(parseInt(limit));

    const [rows] = await db.query(sql, params);

    if (rows.length === 0) {
        return 'No data found';
    }

    const fields = [
        { label: 'ID', value: 'id' },
        { label: 'Assignment ID', value: 'assignment_id' },
        { label: 'User Email', value: 'user_email' },
        { label: 'User Name', value: 'user_name' },
        { label: 'Action', value: 'action' },
        { label: 'Resource Type', value: 'resource_type' },
        { label: 'Resource Name', value: 'resource_name' },
        { label: 'Status', value: 'response_status' },
        { label: 'Error Message', value: 'error_message' },
        { label: 'IP Address', value: 'ip_address' },
        { label: 'Created At', value: 'created_at' }
    ];

    const parser = new Parser({ fields });
    return parser.parse(rows);
}

/**
 * Export Monitoring Activity Logs
 * @param {object} filters - { dateFrom, dateTo, userId, actionType, limit }
 * @returns {Promise<string>} - CSV string
 */
async function exportMonitoringLogs(filters = {}) {
    const { dateFrom, dateTo, userId, actionType, limit = 10000 } = filters;
    const dateFilter = buildDateFilter(dateFrom, dateTo);

    let sql = `
        SELECT
            mal.id,
            u.email as user_email,
            u.full_name as user_name,
            mal.environment_id,
            mal.action_type,
            mal.resource_type,
            mal.resource_id,
            mal.resource_name,
            mal.ip_address,
            mal.created_at
        FROM monitoring_activity_logs mal
        LEFT JOIN users u ON mal.user_id = u.id
        WHERE ${dateFilter.sql}
    `;
    const params = [...dateFilter.params];

    if (userId) {
        sql += ' AND mal.user_id = ?';
        params.push(userId);
    }
    if (actionType) {
        sql += ' AND mal.action_type = ?';
        params.push(actionType);
    }

    sql += ` ORDER BY mal.created_at DESC LIMIT ?`;
    params.push(parseInt(limit));

    const [rows] = await db.query(sql, params);

    if (rows.length === 0) {
        return 'No data found';
    }

    const fields = [
        { label: 'ID', value: 'id' },
        { label: 'User Email', value: 'user_email' },
        { label: 'User Name', value: 'user_name' },
        { label: 'Environment ID', value: 'environment_id' },
        { label: 'Action Type', value: 'action_type' },
        { label: 'Resource Type', value: 'resource_type' },
        { label: 'Resource ID', value: 'resource_id' },
        { label: 'Resource Name', value: 'resource_name' },
        { label: 'IP Address', value: 'ip_address' },
        { label: 'Created At', value: 'created_at' }
    ];

    const parser = new Parser({ fields });
    return parser.parse(rows);
}

/**
 * Export 2FA Attempt Logs
 * @param {object} filters - { dateFrom, dateTo, userId, success, limit }
 * @returns {Promise<string>} - CSV string
 */
async function export2FALogs(filters = {}) {
    const { dateFrom, dateTo, userId, success, limit = 10000 } = filters;
    const dateFilter = buildDateFilter(dateFrom, dateTo);

    let sql = `
        SELECT
            tfa.id,
            u.email as user_email,
            u.full_name as user_name,
            tfa.ip_address,
            CASE WHEN tfa.success = 1 THEN 'Success' ELSE 'Failed' END as result,
            tfa.created_at
        FROM two_factor_attempts tfa
        LEFT JOIN users u ON tfa.user_id = u.id
        WHERE ${dateFilter.sql}
    `;
    const params = [...dateFilter.params];

    if (userId) {
        sql += ' AND tfa.user_id = ?';
        params.push(userId);
    }
    if (success !== undefined && success !== '') {
        sql += ' AND tfa.success = ?';
        params.push(success === 'true' || success === '1' ? 1 : 0);
    }

    sql += ` ORDER BY tfa.created_at DESC LIMIT ?`;
    params.push(parseInt(limit));

    const [rows] = await db.query(sql, params);

    if (rows.length === 0) {
        return 'No data found';
    }

    const fields = [
        { label: 'ID', value: 'id' },
        { label: 'User Email', value: 'user_email' },
        { label: 'User Name', value: 'user_name' },
        { label: 'IP Address', value: 'ip_address' },
        { label: 'Result', value: 'result' },
        { label: 'Created At', value: 'created_at' }
    ];

    const parser = new Parser({ fields });
    return parser.parse(rows);
}

/**
 * Get list of distinct actions from activity_logs
 * @returns {Promise<string[]>}
 */
async function getActivityActions() {
    const [rows] = await db.query('SELECT DISTINCT action FROM activity_logs ORDER BY action');
    return rows.map(r => r.action);
}

/**
 * Get list of users for filter dropdown
 * @returns {Promise<{id: number, email: string, full_name: string}[]>}
 */
async function getUsers() {
    const [rows] = await db.query('SELECT id, email, full_name FROM users ORDER BY full_name');
    return rows;
}

module.exports = {
    exportActivityLogs,
    exportSSHLogs,
    exportSSHCommands,
    exportDockerLogs,
    exportMonitoringLogs,
    export2FALogs,
    getActivityActions,
    getUsers
};
