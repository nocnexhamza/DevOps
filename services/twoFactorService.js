const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const crypto = require('crypto');
const db = require('../config/database');

const APP_NAME = 'Code0.space';

/**
 * Two-Factor Authentication Service
 * Handles TOTP generation, verification, and recovery codes
 */

/**
 * Generate a new 2FA secret for a user
 * @param {string} email - User's email address
 * @returns {Promise<{secret: string, otpauth_url: string, qr_code: string}>}
 */
async function generateSecret(email) {
    const secret = speakeasy.generateSecret({
        name: `${APP_NAME} (${email})`,
        issuer: APP_NAME,
        length: 20
    });

    // Generate QR code as data URL
    const qrCode = await QRCode.toDataURL(secret.otpauth_url);

    return {
        secret: secret.base32,
        otpauth_url: secret.otpauth_url,
        qr_code: qrCode
    };
}

/**
 * Verify a TOTP token against a secret
 * @param {string} secret - Base32 encoded secret
 * @param {string} token - 6-digit TOTP token
 * @returns {boolean}
 */
function verifyToken(secret, token) {
    return speakeasy.totp.verify({
        secret: secret,
        encoding: 'base32',
        token: token,
        window: 1 // Allow 1 step tolerance (30 seconds each way)
    });
}

/**
 * Generate recovery codes for a user
 * @param {number} count - Number of codes to generate (default: 10)
 * @returns {string[]} - Array of recovery codes
 */
function generateRecoveryCodes(count = 10) {
    const codes = [];
    for (let i = 0; i < count; i++) {
        // Generate 8-character alphanumeric codes in format: XXXX-XXXX
        const part1 = crypto.randomBytes(2).toString('hex').toUpperCase();
        const part2 = crypto.randomBytes(2).toString('hex').toUpperCase();
        codes.push(`${part1}-${part2}`);
    }
    return codes;
}

/**
 * Hash a recovery code for storage
 * @param {string} code - Plain text recovery code
 * @returns {string} - Hashed code
 */
function hashRecoveryCode(code) {
    return crypto.createHash('sha256').update(code.toUpperCase().replace('-', '')).digest('hex');
}

/**
 * Save recovery codes to database
 * @param {number} userId - User ID
 * @param {string[]} codes - Array of plain text recovery codes
 */
async function saveRecoveryCodes(userId, codes) {
    // Delete existing codes first
    await db.query('DELETE FROM user_recovery_codes WHERE user_id = ?', [userId]);

    // Insert new codes (hashed)
    const values = codes.map(code => [userId, hashRecoveryCode(code)]);

    if (values.length > 0) {
        const placeholders = values.map(() => '(?, ?)').join(', ');
        const flatValues = values.flat();
        await db.query(
            `INSERT INTO user_recovery_codes (user_id, code) VALUES ${placeholders}`,
            flatValues
        );
    }
}

/**
 * Verify a recovery code and mark it as used
 * @param {number} userId - User ID
 * @param {string} code - Recovery code to verify
 * @returns {Promise<boolean>} - True if code is valid and was marked as used
 */
async function verifyRecoveryCode(userId, code) {
    const hashedCode = hashRecoveryCode(code);

    // Find unused code
    const [rows] = await db.query(
        'SELECT id FROM user_recovery_codes WHERE user_id = ? AND code = ? AND used_at IS NULL',
        [userId, hashedCode]
    );

    if (rows.length === 0) {
        return false;
    }

    // Mark as used
    await db.query(
        'UPDATE user_recovery_codes SET used_at = NOW() WHERE id = ?',
        [rows[0].id]
    );

    return true;
}

/**
 * Get count of remaining recovery codes
 * @param {number} userId - User ID
 * @returns {Promise<number>}
 */
async function getRemainingRecoveryCodesCount(userId) {
    const [rows] = await db.query(
        'SELECT COUNT(*) as count FROM user_recovery_codes WHERE user_id = ? AND used_at IS NULL',
        [userId]
    );
    return rows[0].count;
}

/**
 * Enable 2FA for a user
 * @param {number} userId - User ID
 * @param {string} secret - Base32 encoded secret
 */
async function enable2FA(userId, secret) {
    await db.query(
        'UPDATE users SET two_factor_enabled = 1, two_factor_secret = ?, two_factor_verified_at = NOW() WHERE id = ?',
        [secret, userId]
    );
}

/**
 * Disable 2FA for a user
 * @param {number} userId - User ID
 */
async function disable2FA(userId) {
    await db.query(
        'UPDATE users SET two_factor_enabled = 0, two_factor_secret = NULL, two_factor_verified_at = NULL WHERE id = ?',
        [userId]
    );

    // Delete recovery codes
    await db.query('DELETE FROM user_recovery_codes WHERE user_id = ?', [userId]);
}

/**
 * Check if user has 2FA enabled
 * @param {number} userId - User ID
 * @returns {Promise<{enabled: boolean, secret: string|null}>}
 */
async function get2FAStatus(userId) {
    const [rows] = await db.query(
        'SELECT two_factor_enabled, two_factor_secret FROM users WHERE id = ?',
        [userId]
    );

    if (rows.length === 0) {
        return { enabled: false, secret: null };
    }

    return {
        enabled: rows[0].two_factor_enabled === 1,
        secret: rows[0].two_factor_secret
    };
}

/**
 * Log a 2FA verification attempt
 * @param {number} userId - User ID
 * @param {string} ipAddress - IP address
 * @param {boolean} success - Whether the attempt was successful
 */
async function logAttempt(userId, ipAddress, success) {
    await db.query(
        'INSERT INTO two_factor_attempts (user_id, ip_address, success) VALUES (?, ?, ?)',
        [userId, ipAddress, success ? 1 : 0]
    );
}

/**
 * Check if user is rate limited (too many failed attempts)
 * @param {number} userId - User ID
 * @param {string} ipAddress - IP address
 * @returns {Promise<{limited: boolean, remainingAttempts: number, resetTime: Date|null}>}
 */
async function checkRateLimit(userId, ipAddress) {
    const MAX_ATTEMPTS = 5;
    const WINDOW_MINUTES = 15;

    // Count failed attempts in the last window
    const [rows] = await db.query(
        `SELECT COUNT(*) as count, MAX(created_at) as last_attempt
         FROM two_factor_attempts
         WHERE (user_id = ? OR ip_address = ?)
         AND success = 0
         AND created_at > DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
        [userId, ipAddress, WINDOW_MINUTES]
    );

    const failedAttempts = rows[0].count;
    const remainingAttempts = Math.max(0, MAX_ATTEMPTS - failedAttempts);

    if (failedAttempts >= MAX_ATTEMPTS) {
        // Calculate reset time
        const lastAttempt = new Date(rows[0].last_attempt);
        const resetTime = new Date(lastAttempt.getTime() + WINDOW_MINUTES * 60 * 1000);

        return {
            limited: true,
            remainingAttempts: 0,
            resetTime: resetTime
        };
    }

    return {
        limited: false,
        remainingAttempts: remainingAttempts,
        resetTime: null
    };
}

/**
 * Clean up old 2FA attempts (call periodically)
 */
async function cleanupOldAttempts() {
    await db.query(
        'DELETE FROM two_factor_attempts WHERE created_at < DATE_SUB(NOW(), INTERVAL 24 HOUR)'
    );
}

module.exports = {
    generateSecret,
    verifyToken,
    generateRecoveryCodes,
    saveRecoveryCodes,
    verifyRecoveryCode,
    getRemainingRecoveryCodesCount,
    enable2FA,
    disable2FA,
    get2FAStatus,
    logAttempt,
    checkRateLimit,
    cleanupOldAttempts
};
