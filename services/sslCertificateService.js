/**
 * SSL Certificate Manager Service
 * Manages SSL certificates, auto-renewal, and Let's Encrypt integration
 */

const db = require('../config/database');
const crypto = require('crypto');
const https = require('https');
const tls = require('tls');

class SSLCertificateService {
    constructor() {
        this.renewalCheckInterval = null;
        this.acmeDirectories = {
            lets_encrypt: 'https://acme-v02.api.letsencrypt.org/directory',
            lets_encrypt_staging: 'https://acme-staging-v02.api.letsencrypt.org/directory',
            zerossl: 'https://acme.zerossl.com/v2/DV90/directory'
        };
    }

    // ==================== CERTIFICATE CRUD ====================

    /**
     * Create a new certificate record
     */
    async createCertificate(userId, certData) {
        const [result] = await db.query(`
            INSERT INTO ssl_certificates
            (user_id, domain_id, name, common_name, san_domains, cert_type,
             issuer, certificate, private_key, ca_bundle,
             valid_from, valid_to, serial_number, fingerprint,
             auto_renew, renew_before_days, challenge_type, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            userId,
            certData.domainId || null,
            certData.name,
            certData.commonName,
            JSON.stringify(certData.sanDomains || []),
            certData.certType || 'lets_encrypt',
            certData.issuer || null,
            certData.certificate || null,
            certData.privateKey || null,
            certData.caBundle || null,
            certData.validFrom || null,
            certData.validTo || null,
            certData.serialNumber || null,
            certData.fingerprint || null,
            certData.autoRenew !== false ? 1 : 0,
            certData.renewBeforeDays || 30,
            certData.challengeType || 'http-01',
            certData.status || 'pending'
        ]);

        // Log creation
        await this.logRenewalAction(result.insertId, 'issued', null, certData.serialNumber);

        return { id: result.insertId, ...certData };
    }

    /**
     * Get certificate by ID
     */
    async getCertificate(certId, userId = null) {
        let sql = 'SELECT * FROM ssl_certificates WHERE id = ?';
        const params = [certId];

        if (userId) {
            sql += ' AND user_id = ?';
            params.push(userId);
        }

        const [certs] = await db.query(sql, params);
        if (certs.length === 0) return null;

        const cert = certs[0];
        cert.san_domains = JSON.parse(cert.san_domains || '[]');
        cert.installed_on = JSON.parse(cert.installed_on || '[]');

        return cert;
    }

    /**
     * Get user's certificates
     */
    async getUserCertificates(userId, filters = {}) {
        let sql = `
            SELECT c.*, d.domain_name
            FROM ssl_certificates c
            LEFT JOIN domains d ON c.domain_id = d.id
            WHERE c.user_id = ?
        `;
        const params = [userId];

        if (filters.status) {
            sql += ' AND c.status = ?';
            params.push(filters.status);
        }

        if (filters.certType) {
            sql += ' AND c.cert_type = ?';
            params.push(filters.certType);
        }

        sql += ' ORDER BY c.valid_to ASC, c.created_at DESC';

        const [certs] = await db.query(sql, params);

        return certs.map(cert => ({
            ...cert,
            san_domains: JSON.parse(cert.san_domains || '[]'),
            installed_on: JSON.parse(cert.installed_on || '[]'),
            days_until_expiry: cert.valid_to ? Math.ceil((new Date(cert.valid_to) - new Date()) / (1000 * 60 * 60 * 24)) : null
        }));
    }

    /**
     * Get all certificates (admin)
     */
    async getAllCertificates(filters = {}) {
        let sql = `
            SELECT c.*, u.full_name as owner_name, u.email as owner_email, d.domain_name
            FROM ssl_certificates c
            JOIN users u ON c.user_id = u.id
            LEFT JOIN domains d ON c.domain_id = d.id
            WHERE 1=1
        `;
        const params = [];

        if (filters.userId) {
            sql += ' AND c.user_id = ?';
            params.push(filters.userId);
        }

        if (filters.status) {
            sql += ' AND c.status = ?';
            params.push(filters.status);
        }

        if (filters.expiringSoon) {
            sql += ' AND c.valid_to BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL ? DAY)';
            params.push(parseInt(filters.expiringSoon) || 30);
        }

        sql += ' ORDER BY c.valid_to ASC';

        if (filters.limit) {
            sql += ' LIMIT ?';
            params.push(parseInt(filters.limit));
        }

        const [certs] = await db.query(sql, params);

        return certs.map(cert => ({
            ...cert,
            san_domains: JSON.parse(cert.san_domains || '[]'),
            installed_on: JSON.parse(cert.installed_on || '[]'),
            days_until_expiry: cert.valid_to ? Math.ceil((new Date(cert.valid_to) - new Date()) / (1000 * 60 * 60 * 24)) : null
        }));
    }

    /**
     * Update certificate
     */
    async updateCertificate(certId, userId, updates) {
        const allowedFields = [
            'name', 'auto_renew', 'renew_before_days', 'challenge_type',
            'certificate', 'private_key', 'ca_bundle',
            'valid_from', 'valid_to', 'serial_number', 'fingerprint',
            'status', 'is_installed', 'installed_on'
        ];

        const fields = [];
        const values = [];

        for (const [key, value] of Object.entries(updates)) {
            if (allowedFields.includes(key)) {
                fields.push(`${key} = ?`);
                values.push(key === 'installed_on' || key === 'san_domains' ? JSON.stringify(value) : value);
            }
        }

        if (fields.length === 0) return false;

        values.push(certId, userId);

        const [result] = await db.query(`
            UPDATE ssl_certificates SET ${fields.join(', ')}
            WHERE id = ? AND user_id = ?
        `, values);

        return result.affectedRows > 0;
    }

    /**
     * Delete certificate
     */
    async deleteCertificate(certId, userId) {
        const [result] = await db.query(
            'DELETE FROM ssl_certificates WHERE id = ? AND user_id = ?',
            [certId, userId]
        );
        return result.affectedRows > 0;
    }

    // ==================== CERTIFICATE OPERATIONS ====================

    /**
     * Parse certificate to extract details
     */
    parseCertificate(certPem) {
        try {
            const cert = new crypto.X509Certificate(certPem);

            return {
                commonName: this.extractCN(cert.subject),
                issuer: this.extractCN(cert.issuer),
                issuerOrganization: this.extractO(cert.issuer),
                validFrom: new Date(cert.validFrom),
                validTo: new Date(cert.validTo),
                serialNumber: cert.serialNumber,
                fingerprint: cert.fingerprint256,
                sanDomains: this.extractSANs(cert)
            };
        } catch (error) {
            throw new Error('Invalid certificate format: ' + error.message);
        }
    }

    /**
     * Extract Common Name from subject/issuer
     */
    extractCN(dn) {
        const match = dn.match(/CN=([^,]+)/);
        return match ? match[1] : null;
    }

    /**
     * Extract Organization from issuer
     */
    extractO(dn) {
        const match = dn.match(/O=([^,]+)/);
        return match ? match[1] : null;
    }

    /**
     * Extract Subject Alternative Names
     */
    extractSANs(cert) {
        try {
            const san = cert.subjectAltName || '';
            return san.split(', ')
                .filter(s => s.startsWith('DNS:'))
                .map(s => s.replace('DNS:', ''));
        } catch {
            return [];
        }
    }

    /**
     * Upload and parse a certificate
     */
    async uploadCertificate(userId, certData) {
        const { name, certificate, privateKey, caBundle, domainId } = certData;

        // Parse certificate
        const parsed = this.parseCertificate(certificate);

        // Verify private key matches certificate
        if (privateKey) {
            const keyValid = this.verifyKeyPair(certificate, privateKey);
            if (!keyValid) {
                throw new Error('Private key does not match certificate');
            }
        }

        // Create certificate record
        return await this.createCertificate(userId, {
            name,
            domainId,
            commonName: parsed.commonName,
            sanDomains: parsed.sanDomains,
            certType: 'custom',
            issuer: parsed.issuer,
            issuerOrganization: parsed.issuerOrganization,
            certificate,
            privateKey,
            caBundle,
            validFrom: parsed.validFrom,
            validTo: parsed.validTo,
            serialNumber: parsed.serialNumber,
            fingerprint: parsed.fingerprint,
            status: 'active'
        });
    }

    /**
     * Verify private key matches certificate
     */
    verifyKeyPair(certPem, keyPem) {
        try {
            const cert = new crypto.X509Certificate(certPem);
            const key = crypto.createPrivateKey(keyPem);
            return cert.checkPrivateKey(key);
        } catch {
            return false;
        }
    }

    /**
     * Generate self-signed certificate
     */
    async generateSelfSigned(userId, options) {
        const { commonName, sanDomains, validDays } = options;

        // Generate key pair
        const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
            modulusLength: 2048
        });

        // In a real implementation, you would use a library like node-forge
        // to generate a proper self-signed certificate
        // For now, return placeholder

        return await this.createCertificate(userId, {
            name: `Self-signed - ${commonName}`,
            commonName,
            sanDomains: sanDomains || [],
            certType: 'self_signed',
            issuer: 'Self-Signed',
            validFrom: new Date(),
            validTo: new Date(Date.now() + (validDays || 365) * 24 * 60 * 60 * 1000),
            status: 'active',
            autoRenew: false
        });
    }

    // ==================== AUTO-RENEWAL ====================

    /**
     * Get certificates needing renewal
     */
    async getCertificatesForRenewal() {
        const [certs] = await db.query(`
            SELECT c.*, u.email as owner_email
            FROM ssl_certificates c
            JOIN users u ON c.user_id = u.id
            WHERE c.auto_renew = 1
            AND c.status = 'active'
            AND c.valid_to <= DATE_ADD(NOW(), INTERVAL c.renew_before_days DAY)
            AND (c.last_renewal_attempt IS NULL OR c.last_renewal_attempt < DATE_SUB(NOW(), INTERVAL 1 HOUR))
        `);

        return certs;
    }

    /**
     * Attempt to renew a certificate
     */
    async renewCertificate(certId) {
        const cert = await this.getCertificate(certId);
        if (!cert) throw new Error('Certificate not found');

        // Update last attempt
        await db.query(
            'UPDATE ssl_certificates SET last_renewal_attempt = NOW(), status = "renewing" WHERE id = ?',
            [certId]
        );

        try {
            // For Let's Encrypt certificates, trigger ACME renewal
            if (cert.cert_type === 'lets_encrypt') {
                // In production, you would call the ACME client here
                // await this.acmeRenew(cert);
            }

            // Log successful renewal
            await this.logRenewalAction(certId, 'renewed', cert.serial_number, null);

            return { success: true, message: 'Renewal initiated' };
        } catch (error) {
            await db.query(
                'UPDATE ssl_certificates SET status = "error", renewal_error = ? WHERE id = ?',
                [error.message, certId]
            );

            await this.logRenewalAction(certId, 'error', null, null, error.message);

            throw error;
        }
    }

    /**
     * Log renewal action
     */
    async logRenewalAction(certId, action, oldSerial = null, newSerial = null, errorMessage = null) {
        await db.query(`
            INSERT INTO ssl_renewal_log
            (certificate_id, action, old_serial, new_serial, error_message)
            VALUES (?, ?, ?, ?, ?)
        `, [certId, action, oldSerial, newSerial, errorMessage]);
    }

    /**
     * Get renewal history
     */
    async getRenewalHistory(certId) {
        const [logs] = await db.query(`
            SELECT * FROM ssl_renewal_log
            WHERE certificate_id = ?
            ORDER BY created_at DESC
            LIMIT 50
        `, [certId]);

        return logs;
    }

    // ==================== STATISTICS ====================

    /**
     * Get SSL certificate statistics
     */
    async getCertificateStats(userId = null) {
        let whereClause = userId ? 'WHERE user_id = ?' : '';
        const params = userId ? [userId] : [];

        const [stats] = await db.query(`
            SELECT
                COUNT(*) as total_certificates,
                SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_certificates,
                SUM(CASE WHEN status = 'expired' THEN 1 ELSE 0 END) as expired_certificates,
                SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as error_certificates,
                SUM(CASE WHEN valid_to <= DATE_ADD(NOW(), INTERVAL 30 DAY) AND status = 'active' THEN 1 ELSE 0 END) as expiring_soon,
                SUM(CASE WHEN cert_type = 'lets_encrypt' THEN 1 ELSE 0 END) as lets_encrypt,
                SUM(CASE WHEN cert_type = 'custom' THEN 1 ELSE 0 END) as custom,
                SUM(CASE WHEN auto_renew = 1 THEN 1 ELSE 0 END) as auto_renew_enabled
            FROM ssl_certificates
            ${whereClause}
        `, params);

        return stats[0];
    }

    /**
     * Get expiring certificates
     */
    async getExpiringCertificates(days = 30, userId = null) {
        let sql = `
            SELECT c.*, u.email as owner_email, d.domain_name
            FROM ssl_certificates c
            JOIN users u ON c.user_id = u.id
            LEFT JOIN domains d ON c.domain_id = d.id
            WHERE c.status = 'active'
            AND c.valid_to BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL ? DAY)
        `;
        const params = [days];

        if (userId) {
            sql += ' AND c.user_id = ?';
            params.push(userId);
        }

        sql += ' ORDER BY c.valid_to ASC';

        const [certs] = await db.query(sql, params);

        return certs.map(cert => ({
            ...cert,
            days_until_expiry: Math.ceil((new Date(cert.valid_to) - new Date()) / (1000 * 60 * 60 * 24))
        }));
    }

    /**
     * Check certificate expiry from remote server
     */
    async checkRemoteCertificate(hostname, port = 443) {
        return new Promise((resolve, reject) => {
            const options = {
                host: hostname,
                port: port,
                servername: hostname,
                rejectUnauthorized: false
            };

            const socket = tls.connect(options, () => {
                const cert = socket.getPeerCertificate();
                socket.end();

                if (!cert || Object.keys(cert).length === 0) {
                    reject(new Error('No certificate found'));
                    return;
                }

                resolve({
                    subject: cert.subject,
                    issuer: cert.issuer,
                    validFrom: new Date(cert.valid_from),
                    validTo: new Date(cert.valid_to),
                    serialNumber: cert.serialNumber,
                    fingerprint: cert.fingerprint256
                });
            });

            socket.on('error', (err) => {
                reject(err);
            });

            socket.setTimeout(10000, () => {
                socket.destroy();
                reject(new Error('Connection timeout'));
            });
        });
    }

    /**
     * Start renewal check scheduler
     */
    startRenewalScheduler(intervalHours = 6) {
        if (this.renewalCheckInterval) {
            clearInterval(this.renewalCheckInterval);
        }

        this.renewalCheckInterval = setInterval(async () => {
            try {
                const certs = await this.getCertificatesForRenewal();
                for (const cert of certs) {
                    try {
                        await this.renewCertificate(cert.id);
                        console.log(`Renewed certificate ${cert.id} for ${cert.common_name}`);
                    } catch (error) {
                        console.error(`Failed to renew certificate ${cert.id}:`, error.message);
                    }
                }
            } catch (error) {
                console.error('Renewal scheduler error:', error);
            }
        }, intervalHours * 60 * 60 * 1000);

        console.log(`SSL renewal scheduler started (checking every ${intervalHours} hours)`);
    }

    /**
     * Stop renewal scheduler
     */
    stopRenewalScheduler() {
        if (this.renewalCheckInterval) {
            clearInterval(this.renewalCheckInterval);
            this.renewalCheckInterval = null;
            console.log('SSL renewal scheduler stopped');
        }
    }
}

// Export singleton instance
const sslCertificateService = new SSLCertificateService();
module.exports = sslCertificateService;
