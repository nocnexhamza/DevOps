/**
 * API Key Management Service
 * Handles API key generation, validation, and usage tracking
 */
const crypto = require('crypto');
const db = require('./dbService');

class ApiKeyService {
    constructor() {
        this.KEY_PREFIX_LENGTH = 8;
        this.KEY_SECRET_LENGTH = 32;
    }

    /**
     * Generate a new API key
     * @param {number} userId - User ID
     * @param {string} name - Key name/description
     * @param {Array} scopes - Array of scope names
     * @param {Date|null} expiresAt - Optional expiration date
     * @returns {Object} - { key, keyData } where key is the full key (only shown once)
     */
    async createApiKey(userId, name, scopes = [], expiresAt = null) {
        // Generate key prefix (visible) and secret (hashed)
        const prefix = 'c0_' + crypto.randomBytes(4).toString('hex');
        const secret = crypto.randomBytes(this.KEY_SECRET_LENGTH).toString('hex');
        const fullKey = `${prefix}_${secret}`;

        // Hash the secret for storage
        const keyHash = crypto.createHash('sha256').update(fullKey).digest('hex');

        const [result] = await db.query(
            `INSERT INTO api_keys (user_id, name, key_prefix, key_hash, scopes, expires_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [userId, name, prefix, keyHash, JSON.stringify(scopes), expiresAt]
        );

        return {
            key: fullKey, // Only returned once at creation
            keyData: {
                id: result.insertId,
                name,
                prefix,
                scopes,
                expiresAt,
                createdAt: new Date()
            }
        };
    }

    /**
     * Validate an API key and return user info if valid
     * @param {string} apiKey - The full API key
     * @returns {Object|null} - User and key info if valid, null otherwise
     */
    async validateApiKey(apiKey) {
        if (!apiKey || !apiKey.startsWith('c0_')) {
            return null;
        }

        const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');

        const [keys] = await db.query(
            `SELECT ak.*, u.id as user_id, u.email, u.full_name, u.role
             FROM api_keys ak
             JOIN users u ON ak.user_id = u.id
             WHERE ak.key_hash = ? AND ak.status = 'active'
             AND (ak.expires_at IS NULL OR ak.expires_at > NOW())`,
            [keyHash]
        );

        if (keys.length === 0) {
            return null;
        }

        const key = keys[0];

        // Update last used
        await db.query(
            `UPDATE api_keys SET last_used_at = NOW() WHERE id = ?`,
            [key.id]
        );

        return {
            keyId: key.id,
            userId: key.user_id,
            email: key.email,
            fullName: key.full_name,
            role: key.role,
            scopes: key.scopes ? JSON.parse(key.scopes) : [],
            keyName: key.name
        };
    }

    /**
     * Log API key usage
     */
    async logUsage(apiKeyId, endpoint, method, ipAddress, userAgent, responseStatus, responseTimeMs) {
        await db.query(
            `INSERT INTO api_key_usage_logs
             (api_key_id, endpoint, method, ip_address, user_agent, response_status, response_time_ms)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [apiKeyId, endpoint, method, ipAddress, userAgent, responseStatus, responseTimeMs]
        );

        // Update last used IP on key
        await db.query(
            `UPDATE api_keys SET last_used_ip = ? WHERE id = ?`,
            [ipAddress, apiKeyId]
        );
    }

    /**
     * Get all API keys for a user
     */
    async getUserApiKeys(userId) {
        const [keys] = await db.query(
            `SELECT id, name, key_prefix, scopes, last_used_at, last_used_ip,
                    expires_at, status, created_at, updated_at
             FROM api_keys
             WHERE user_id = ?
             ORDER BY created_at DESC`,
            [userId]
        );

        return keys.map(key => ({
            ...key,
            scopes: key.scopes ? JSON.parse(key.scopes) : []
        }));
    }

    /**
     * Get a specific API key by ID (for owner)
     */
    async getApiKeyById(keyId, userId) {
        const [keys] = await db.query(
            `SELECT id, name, key_prefix, scopes, last_used_at, last_used_ip,
                    expires_at, status, created_at, updated_at
             FROM api_keys
             WHERE id = ? AND user_id = ?`,
            [keyId, userId]
        );

        if (keys.length === 0) return null;

        const key = keys[0];
        return {
            ...key,
            scopes: key.scopes ? JSON.parse(key.scopes) : []
        };
    }

    /**
     * Revoke an API key
     */
    async revokeApiKey(keyId, userId) {
        const [result] = await db.query(
            `UPDATE api_keys SET status = 'revoked' WHERE id = ? AND user_id = ?`,
            [keyId, userId]
        );
        return result.affectedRows > 0;
    }

    /**
     * Delete an API key
     */
    async deleteApiKey(keyId, userId) {
        const [result] = await db.query(
            `DELETE FROM api_keys WHERE id = ? AND user_id = ?`,
            [keyId, userId]
        );
        return result.affectedRows > 0;
    }

    /**
     * Get usage logs for an API key
     */
    async getKeyUsageLogs(keyId, userId, limit = 100) {
        // Verify ownership first
        const key = await this.getApiKeyById(keyId, userId);
        if (!key) return [];

        const [logs] = await db.query(
            `SELECT endpoint, method, ip_address, user_agent, response_status,
                    response_time_ms, created_at
             FROM api_key_usage_logs
             WHERE api_key_id = ?
             ORDER BY created_at DESC
             LIMIT ?`,
            [keyId, limit]
        );

        return logs;
    }

    /**
     * Get available scopes
     */
    async getAvailableScopes() {
        const [scopes] = await db.query(
            `SELECT name, description, category FROM api_scopes ORDER BY category, name`
        );

        // Group by category
        const grouped = {};
        scopes.forEach(scope => {
            if (!grouped[scope.category]) {
                grouped[scope.category] = [];
            }
            grouped[scope.category].push(scope);
        });

        return grouped;
    }

    /**
     * Check if a key has a specific scope
     */
    hasScope(keyScopes, requiredScope) {
        if (!keyScopes || keyScopes.length === 0) return false;

        // Check exact match
        if (keyScopes.includes(requiredScope)) return true;

        // Check wildcard (e.g., 'servers:*' matches 'servers:read')
        const [resource] = requiredScope.split(':');
        if (keyScopes.includes(`${resource}:*`)) return true;

        // Check full wildcard
        if (keyScopes.includes('*')) return true;

        return false;
    }

    // ==================== ADMIN METHODS ====================

    /**
     * Get all API keys (admin)
     */
    async getAllApiKeys(filters = {}) {
        let query = `
            SELECT ak.*, u.email as user_email, u.full_name as user_name,
                   (SELECT COUNT(*) FROM api_key_usage_logs WHERE api_key_id = ak.id) as usage_count
            FROM api_keys ak
            JOIN users u ON ak.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (filters.status) {
            query += ` AND ak.status = ?`;
            params.push(filters.status);
        }

        if (filters.userId) {
            query += ` AND ak.user_id = ?`;
            params.push(filters.userId);
        }

        if (filters.search) {
            query += ` AND (ak.name LIKE ? OR ak.key_prefix LIKE ? OR u.email LIKE ?)`;
            const searchTerm = `%${filters.search}%`;
            params.push(searchTerm, searchTerm, searchTerm);
        }

        query += ` ORDER BY ak.created_at DESC`;

        if (filters.limit) {
            query += ` LIMIT ?`;
            params.push(parseInt(filters.limit));
        }

        const [keys] = await db.query(query, params);

        return keys.map(key => ({
            ...key,
            scopes: key.scopes ? JSON.parse(key.scopes) : []
        }));
    }

    /**
     * Get API key stats (admin)
     */
    async getApiKeyStats() {
        const [stats] = await db.query(`
            SELECT
                COUNT(*) as total_keys,
                SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_keys,
                SUM(CASE WHEN status = 'revoked' THEN 1 ELSE 0 END) as revoked_keys,
                SUM(CASE WHEN expires_at IS NOT NULL AND expires_at < NOW() THEN 1 ELSE 0 END) as expired_keys,
                SUM(CASE WHEN last_used_at > DATE_SUB(NOW(), INTERVAL 24 HOUR) THEN 1 ELSE 0 END) as used_today,
                SUM(CASE WHEN last_used_at > DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) as used_this_week
            FROM api_keys
        `);

        const [usageStats] = await db.query(`
            SELECT COUNT(*) as total_requests,
                   AVG(response_time_ms) as avg_response_time
            FROM api_key_usage_logs
            WHERE created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)
        `);

        return {
            ...stats[0],
            requests_today: usageStats[0].total_requests || 0,
            avg_response_time: Math.round(usageStats[0].avg_response_time || 0)
        };
    }

    /**
     * Get recent API usage across all keys (admin)
     */
    async getRecentUsage(limit = 50) {
        const [logs] = await db.query(`
            SELECT l.*, ak.name as key_name, ak.key_prefix, u.email as user_email
            FROM api_key_usage_logs l
            JOIN api_keys ak ON l.api_key_id = ak.id
            JOIN users u ON ak.user_id = u.id
            ORDER BY l.created_at DESC
            LIMIT ?
        `, [limit]);

        return logs;
    }

    /**
     * Admin revoke key
     */
    async adminRevokeKey(keyId) {
        const [result] = await db.query(
            `UPDATE api_keys SET status = 'revoked' WHERE id = ?`,
            [keyId]
        );
        return result.affectedRows > 0;
    }

    /**
     * Admin delete key
     */
    async adminDeleteKey(keyId) {
        const [result] = await db.query(
            `DELETE FROM api_keys WHERE id = ?`,
            [keyId]
        );
        return result.affectedRows > 0;
    }

    /**
     * Get key details (admin)
     */
    async adminGetKeyDetails(keyId) {
        const [keys] = await db.query(`
            SELECT ak.*, u.email as user_email, u.full_name as user_name
            FROM api_keys ak
            JOIN users u ON ak.user_id = u.id
            WHERE ak.id = ?
        `, [keyId]);

        if (keys.length === 0) return null;

        const key = keys[0];
        key.scopes = key.scopes ? JSON.parse(key.scopes) : [];

        // Get usage stats
        const [usageStats] = await db.query(`
            SELECT
                COUNT(*) as total_requests,
                AVG(response_time_ms) as avg_response_time,
                MIN(created_at) as first_used,
                MAX(created_at) as last_used
            FROM api_key_usage_logs
            WHERE api_key_id = ?
        `, [keyId]);

        key.usageStats = usageStats[0];

        // Get recent logs
        const [recentLogs] = await db.query(`
            SELECT endpoint, method, ip_address, response_status, response_time_ms, created_at
            FROM api_key_usage_logs
            WHERE api_key_id = ?
            ORDER BY created_at DESC
            LIMIT 20
        `, [keyId]);

        key.recentLogs = recentLogs;

        return key;
    }
}

module.exports = new ApiKeyService();
