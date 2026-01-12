/**
 * Password Reset Service
 * Handles secure token-based password reset functionality
 */

const db = require('../config/database');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const emailService = require('./emailService');

class PasswordResetService {
    constructor() {
        this.tokenExpiry = 60 * 60 * 1000; // 1 hour in milliseconds
        this.maxAttemptsPerHour = 5; // Max reset requests per email per hour
        this.maxAttemptsPerIP = 10; // Max reset requests per IP per hour
        this.passwordHistoryCount = 5; // Number of previous passwords to check
    }

    /**
     * Generate a secure reset token
     */
    generateToken() {
        return crypto.randomBytes(32).toString('hex');
    }

    /**
     * Hash token for storage (prevents database leaks from compromising tokens)
     */
    hashToken(token) {
        return crypto.createHash('sha256').update(token).digest('hex');
    }

    /**
     * Check rate limits for password reset requests
     */
    async checkRateLimits(email, ipAddress) {
        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

        // Check email rate limit
        const [emailAttempts] = await db.query(`
            SELECT COUNT(*) as count FROM password_reset_attempts
            WHERE email = ? AND created_at > ?
        `, [email, oneHourAgo]);

        if (emailAttempts[0].count >= this.maxAttemptsPerHour) {
            return {
                allowed: false,
                reason: 'Too many reset requests for this email. Please try again later.'
            };
        }

        // Check IP rate limit
        const [ipAttempts] = await db.query(`
            SELECT COUNT(*) as count FROM password_reset_attempts
            WHERE ip_address = ? AND created_at > ?
        `, [ipAddress, oneHourAgo]);

        if (ipAttempts[0].count >= this.maxAttemptsPerIP) {
            return {
                allowed: false,
                reason: 'Too many reset requests from this IP. Please try again later.'
            };
        }

        return { allowed: true };
    }

    /**
     * Log a password reset attempt
     */
    async logAttempt(email, ipAddress, success = false) {
        await db.query(`
            INSERT INTO password_reset_attempts (email, ip_address, success)
            VALUES (?, ?, ?)
        `, [email, ipAddress, success ? 1 : 0]);
    }

    /**
     * Request a password reset
     */
    async requestReset(email, ipAddress, userAgent) {
        // Check rate limits
        const rateCheck = await this.checkRateLimits(email, ipAddress);
        if (!rateCheck.allowed) {
            return { success: false, message: rateCheck.reason };
        }

        // Find user by email
        const [users] = await db.query(
            'SELECT id, email, full_name, status FROM users WHERE email = ?',
            [email.toLowerCase()]
        );

        // Log attempt regardless of whether user exists (prevents email enumeration)
        await this.logAttempt(email, ipAddress, users.length > 0);

        if (users.length === 0) {
            // Return success to prevent email enumeration
            return {
                success: true,
                message: 'If an account with that email exists, a reset link has been sent.'
            };
        }

        const user = users[0];

        // Check if user is active
        if (user.status !== 'active') {
            return {
                success: true,
                message: 'If an account with that email exists, a reset link has been sent.'
            };
        }

        // Invalidate any existing tokens for this user
        await db.query(`
            UPDATE password_reset_tokens
            SET is_used = 1
            WHERE user_id = ? AND is_used = 0
        `, [user.id]);

        // Generate new token
        const token = this.generateToken();
        const tokenHash = this.hashToken(token);
        const expiresAt = new Date(Date.now() + this.tokenExpiry);

        // Store token
        await db.query(`
            INSERT INTO password_reset_tokens
            (user_id, token, token_hash, ip_address, user_agent, expires_at)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [user.id, token, tokenHash, ipAddress, userAgent, expiresAt]);

        // Send reset email
        try {
            await this.sendResetEmail(user, token);
        } catch (error) {
            console.error('Failed to send reset email:', error);
            // Don't expose email sending failures
        }

        return {
            success: true,
            message: 'If an account with that email exists, a reset link has been sent.'
        };
    }

    /**
     * Send password reset email
     */
    async sendResetEmail(user, token) {
        const resetUrl = `${process.env.APP_URL || 'http://localhost:3000'}/reset-password/${token}`;

        const subject = 'Password Reset Request - Code0.space';
        const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center;">
                    <h1 style="color: white; margin: 0;">Code0.space</h1>
                </div>
                <div style="padding: 30px; background: #f9f9f9;">
                    <h2 style="color: #333;">Password Reset Request</h2>
                    <p style="color: #666;">Hi ${user.full_name || 'there'},</p>
                    <p style="color: #666;">We received a request to reset your password. Click the button below to create a new password:</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${resetUrl}" style="background: #667eea; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">Reset Password</a>
                    </div>
                    <p style="color: #666;">This link will expire in <strong>1 hour</strong>.</p>
                    <p style="color: #666;">If you didn't request this password reset, you can safely ignore this email. Your password will remain unchanged.</p>
                    <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
                    <p style="color: #999; font-size: 12px;">If the button doesn't work, copy and paste this link into your browser:</p>
                    <p style="color: #999; font-size: 12px; word-break: break-all;">${resetUrl}</p>
                </div>
                <div style="background: #333; padding: 20px; text-align: center;">
                    <p style="color: #999; margin: 0; font-size: 12px;">&copy; ${new Date().getFullYear()} Code0.space. All rights reserved.</p>
                </div>
            </div>
        `;

        const text = `
Password Reset Request - Code0.space

Hi ${user.full_name || 'there'},

We received a request to reset your password. Visit the link below to create a new password:

${resetUrl}

This link will expire in 1 hour.

If you didn't request this password reset, you can safely ignore this email.
        `;

        if (typeof emailService.sendEmail === 'function') {
            await emailService.sendEmail(user.email, subject, text, html);
        } else {
            console.log('Email service not available. Reset URL:', resetUrl);
        }
    }

    /**
     * Validate a reset token
     */
    async validateToken(token) {
        const tokenHash = this.hashToken(token);

        const [tokens] = await db.query(`
            SELECT prt.*, u.email, u.full_name, u.status
            FROM password_reset_tokens prt
            JOIN users u ON prt.user_id = u.id
            WHERE prt.token_hash = ?
            AND prt.is_used = 0
            AND prt.expires_at > NOW()
        `, [tokenHash]);

        if (tokens.length === 0) {
            return { valid: false, message: 'Invalid or expired reset link.' };
        }

        const tokenData = tokens[0];

        if (tokenData.status !== 'active') {
            return { valid: false, message: 'This account is not active.' };
        }

        return {
            valid: true,
            tokenId: tokenData.id,
            userId: tokenData.user_id,
            email: tokenData.email,
            fullName: tokenData.full_name
        };
    }

    /**
     * Reset the password
     */
    async resetPassword(token, newPassword, ipAddress) {
        // Validate token
        const validation = await this.validateToken(token);
        if (!validation.valid) {
            return { success: false, message: validation.message };
        }

        // Check password history
        const historyCheck = await this.checkPasswordHistory(validation.userId, newPassword);
        if (!historyCheck.allowed) {
            return { success: false, message: historyCheck.message };
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 12);

        // Update password
        await db.query(
            'UPDATE users SET password = ? WHERE id = ?',
            [hashedPassword, validation.userId]
        );

        // Save to password history
        await this.savePasswordHistory(validation.userId, hashedPassword);

        // Mark token as used
        const tokenHash = this.hashToken(token);
        await db.query(`
            UPDATE password_reset_tokens
            SET is_used = 1, used_at = NOW(), used_ip = ?
            WHERE token_hash = ?
        `, [ipAddress, tokenHash]);

        // Invalidate all active sessions (security measure)
        await db.query(`
            UPDATE user_sessions
            SET is_active = 0, terminated_at = NOW(), termination_reason = 'password_reset'
            WHERE user_id = ? AND is_active = 1
        `, [validation.userId]);

        // Send confirmation email
        try {
            await this.sendPasswordChangedEmail(validation.email, validation.fullName);
        } catch (error) {
            console.error('Failed to send password changed email:', error);
        }

        return {
            success: true,
            message: 'Your password has been reset successfully. You can now log in with your new password.'
        };
    }

    /**
     * Check if password was used recently
     */
    async checkPasswordHistory(userId, newPassword) {
        const [history] = await db.query(`
            SELECT password_hash FROM password_history
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT ?
        `, [userId, this.passwordHistoryCount]);

        for (const record of history) {
            const isMatch = await bcrypt.compare(newPassword, record.password_hash);
            if (isMatch) {
                return {
                    allowed: false,
                    message: `You cannot reuse any of your last ${this.passwordHistoryCount} passwords.`
                };
            }
        }

        // Also check current password
        const [users] = await db.query(
            'SELECT password FROM users WHERE id = ?',
            [userId]
        );

        if (users.length > 0) {
            const isMatch = await bcrypt.compare(newPassword, users[0].password);
            if (isMatch) {
                return {
                    allowed: false,
                    message: 'New password cannot be the same as your current password.'
                };
            }
        }

        return { allowed: true };
    }

    /**
     * Save password to history
     */
    async savePasswordHistory(userId, passwordHash) {
        await db.query(`
            INSERT INTO password_history (user_id, password_hash)
            VALUES (?, ?)
        `, [userId, passwordHash]);

        // Clean up old history entries
        await db.query(`
            DELETE FROM password_history
            WHERE user_id = ?
            AND id NOT IN (
                SELECT id FROM (
                    SELECT id FROM password_history
                    WHERE user_id = ?
                    ORDER BY created_at DESC
                    LIMIT ?
                ) as recent
            )
        `, [userId, userId, this.passwordHistoryCount + 1]);
    }

    /**
     * Send password changed confirmation email
     */
    async sendPasswordChangedEmail(email, fullName) {
        const subject = 'Password Changed - Code0.space';
        const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center;">
                    <h1 style="color: white; margin: 0;">Code0.space</h1>
                </div>
                <div style="padding: 30px; background: #f9f9f9;">
                    <h2 style="color: #333;">Password Changed Successfully</h2>
                    <p style="color: #666;">Hi ${fullName || 'there'},</p>
                    <p style="color: #666;">Your password has been changed successfully. All active sessions have been terminated for security.</p>
                    <p style="color: #666;">If you did not make this change, please contact our support team immediately.</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${process.env.APP_URL || 'http://localhost:3000'}/client/login" style="background: #667eea; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">Log In Now</a>
                    </div>
                </div>
                <div style="background: #333; padding: 20px; text-align: center;">
                    <p style="color: #999; margin: 0; font-size: 12px;">&copy; ${new Date().getFullYear()} Code0.space. All rights reserved.</p>
                </div>
            </div>
        `;

        if (typeof emailService.sendEmail === 'function') {
            await emailService.sendEmail(email, subject, '', html);
        }
    }

    /**
     * Clean up expired tokens
     */
    async cleanupExpiredTokens() {
        const [result] = await db.query(`
            DELETE FROM password_reset_tokens
            WHERE expires_at < NOW() OR is_used = 1
        `);

        return result.affectedRows;
    }

    /**
     * Get reset statistics (admin use)
     */
    async getResetStats() {
        const [stats] = await db.query(`
            SELECT
                COUNT(*) as total_requests,
                SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) as successful_requests,
                SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END) as failed_requests,
                COUNT(DISTINCT email) as unique_emails,
                COUNT(DISTINCT ip_address) as unique_ips
            FROM password_reset_attempts
            WHERE created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)
        `);

        return stats[0];
    }
}

// Export singleton instance
const passwordResetService = new PasswordResetService();
module.exports = passwordResetService;
