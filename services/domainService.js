/**
 * Domain Management Service
 * Handles domain registration, DNS records, verification, and SSL
 */

const db = require('../config/database');
const crypto = require('crypto');
const dns = require('dns').promises;

class DomainService {
    constructor() {
        this.supportedRecordTypes = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV', 'CAA'];
    }

    /**
     * Generate verification token
     */
    generateVerificationToken() {
        return 'code0-verify-' + crypto.randomBytes(16).toString('hex');
    }

    /**
     * Add a new domain
     */
    async addDomain(userId, domainName, options = {}) {
        // Normalize domain name
        domainName = domainName.toLowerCase().trim();

        // Remove protocol if present
        domainName = domainName.replace(/^https?:\/\//, '').replace(/\/$/, '');

        // Validate domain format
        if (!this.isValidDomain(domainName)) {
            throw new Error('Invalid domain name format');
        }

        // Check if domain already exists
        const [existing] = await db.query(
            'SELECT id FROM domains WHERE domain_name = ?',
            [domainName]
        );

        if (existing.length > 0) {
            throw new Error('Domain already registered in the system');
        }

        // Generate verification token
        const verificationToken = this.generateVerificationToken();

        const [result] = await db.query(`
            INSERT INTO domains
            (user_id, domain_name, verification_token, verification_method,
             dns_provider, registrar, registration_date, expiry_date)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            userId,
            domainName,
            verificationToken,
            options.verificationMethod || 'dns_txt',
            options.dnsProvider || 'manual',
            options.registrar || null,
            options.registrationDate || null,
            options.expiryDate || null
        ]);

        return {
            id: result.insertId,
            domainName,
            verificationToken,
            verificationMethod: options.verificationMethod || 'dns_txt'
        };
    }

    /**
     * Validate domain format
     */
    isValidDomain(domain) {
        const domainRegex = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
        return domainRegex.test(domain);
    }

    /**
     * Get domain by ID
     */
    async getDomain(domainId, userId = null) {
        let sql = 'SELECT * FROM domains WHERE id = ?';
        const params = [domainId];

        if (userId) {
            sql += ' AND user_id = ?';
            params.push(userId);
        }

        const [domains] = await db.query(sql, params);
        return domains[0] || null;
    }

    /**
     * Get user's domains
     */
    async getUserDomains(userId, filters = {}) {
        let sql = 'SELECT * FROM domains WHERE user_id = ?';
        const params = [userId];

        if (filters.status) {
            sql += ' AND status = ?';
            params.push(filters.status);
        }

        sql += ' ORDER BY created_at DESC';

        const [domains] = await db.query(sql, params);
        return domains;
    }

    /**
     * Get all domains (admin)
     */
    async getAllDomains(filters = {}) {
        let sql = `
            SELECT d.*, u.full_name as owner_name, u.email as owner_email
            FROM domains d
            JOIN users u ON d.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (filters.status) {
            sql += ' AND d.status = ?';
            params.push(filters.status);
        }

        if (filters.userId) {
            sql += ' AND d.user_id = ?';
            params.push(filters.userId);
        }

        if (filters.search) {
            sql += ' AND (d.domain_name LIKE ? OR u.email LIKE ?)';
            params.push(`%${filters.search}%`, `%${filters.search}%`);
        }

        sql += ' ORDER BY d.created_at DESC';

        if (filters.limit) {
            sql += ' LIMIT ?';
            params.push(parseInt(filters.limit));
        }

        const [domains] = await db.query(sql, params);
        return domains;
    }

    /**
     * Update domain
     */
    async updateDomain(domainId, userId, updates) {
        const allowedFields = [
            'dns_provider', 'dns_api_key', 'dns_zone_id',
            'registrar', 'registration_date', 'expiry_date',
            'auto_renew_domain', 'linked_to_type', 'linked_to_id'
        ];

        const fields = [];
        const values = [];

        for (const [key, value] of Object.entries(updates)) {
            if (allowedFields.includes(key)) {
                fields.push(`${key} = ?`);
                values.push(value);
            }
        }

        if (fields.length === 0) {
            throw new Error('No valid fields to update');
        }

        values.push(domainId, userId);

        const [result] = await db.query(`
            UPDATE domains SET ${fields.join(', ')}
            WHERE id = ? AND user_id = ?
        `, values);

        return result.affectedRows > 0;
    }

    /**
     * Delete domain
     */
    async deleteDomain(domainId, userId) {
        const [result] = await db.query(
            'DELETE FROM domains WHERE id = ? AND user_id = ?',
            [domainId, userId]
        );
        return result.affectedRows > 0;
    }

    /**
     * Verify domain ownership
     */
    async verifyDomain(domainId, userId) {
        const domain = await this.getDomain(domainId, userId);
        if (!domain) {
            throw new Error('Domain not found');
        }

        if (domain.status === 'verified') {
            return { success: true, message: 'Domain already verified' };
        }

        let verified = false;
        let details = '';

        try {
            switch (domain.verification_method) {
                case 'dns_txt':
                    verified = await this.verifyDnsTxt(domain.domain_name, domain.verification_token);
                    details = verified ? 'TXT record found' : 'TXT record not found';
                    break;
                case 'dns_cname':
                    verified = await this.verifyDnsCname(domain.domain_name, domain.verification_token);
                    details = verified ? 'CNAME record found' : 'CNAME record not found';
                    break;
                default:
                    details = 'Unsupported verification method';
            }
        } catch (error) {
            details = `Verification error: ${error.message}`;
        }

        // Log verification attempt
        await db.query(`
            INSERT INTO domain_verification_log
            (domain_id, verification_type, status, details)
            VALUES (?, ?, ?, ?)
        `, [domainId, domain.verification_method, verified ? 'success' : 'failed', details]);

        if (verified) {
            await db.query(`
                UPDATE domains
                SET status = 'verified', verified_at = NOW()
                WHERE id = ?
            `, [domainId]);
        }

        return {
            success: verified,
            message: verified ? 'Domain verified successfully' : 'Verification failed',
            details
        };
    }

    /**
     * Verify DNS TXT record
     */
    async verifyDnsTxt(domain, token) {
        try {
            const records = await dns.resolveTxt(`_code0-verify.${domain}`);
            for (const record of records) {
                if (record.join('').includes(token)) {
                    return true;
                }
            }
            return false;
        } catch (error) {
            if (error.code === 'ENODATA' || error.code === 'ENOTFOUND') {
                return false;
            }
            throw error;
        }
    }

    /**
     * Verify DNS CNAME record
     */
    async verifyDnsCname(domain, token) {
        try {
            const records = await dns.resolveCname(`_code0-verify.${domain}`);
            return records.some(r => r.includes(token));
        } catch (error) {
            if (error.code === 'ENODATA' || error.code === 'ENOTFOUND') {
                return false;
            }
            throw error;
        }
    }

    // ==================== DNS RECORDS ====================

    /**
     * Add DNS record
     */
    async addDnsRecord(domainId, userId, recordData) {
        // Verify domain ownership
        const domain = await this.getDomain(domainId, userId);
        if (!domain) {
            throw new Error('Domain not found');
        }

        // Validate record type
        if (!this.supportedRecordTypes.includes(recordData.type)) {
            throw new Error('Unsupported record type');
        }

        const [result] = await db.query(`
            INSERT INTO dns_records
            (domain_id, record_type, name, content, ttl, priority, is_managed)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
            domainId,
            recordData.type,
            recordData.name || '@',
            recordData.content,
            recordData.ttl || 3600,
            recordData.priority || null,
            recordData.isManaged ? 1 : 0
        ]);

        return {
            id: result.insertId,
            ...recordData
        };
    }

    /**
     * Get DNS records for domain
     */
    async getDnsRecords(domainId, userId = null) {
        if (userId) {
            const domain = await this.getDomain(domainId, userId);
            if (!domain) {
                throw new Error('Domain not found');
            }
        }

        const [records] = await db.query(`
            SELECT * FROM dns_records
            WHERE domain_id = ?
            ORDER BY record_type, name
        `, [domainId]);

        return records;
    }

    /**
     * Update DNS record
     */
    async updateDnsRecord(recordId, domainId, userId, updates) {
        // Verify domain ownership
        const domain = await this.getDomain(domainId, userId);
        if (!domain) {
            throw new Error('Domain not found');
        }

        const allowedFields = ['name', 'content', 'ttl', 'priority', 'is_active'];
        const fields = [];
        const values = [];

        for (const [key, value] of Object.entries(updates)) {
            if (allowedFields.includes(key)) {
                fields.push(`${key} = ?`);
                values.push(value);
            }
        }

        if (fields.length === 0) {
            throw new Error('No valid fields to update');
        }

        values.push(recordId, domainId);

        const [result] = await db.query(`
            UPDATE dns_records SET ${fields.join(', ')}
            WHERE id = ? AND domain_id = ?
        `, values);

        return result.affectedRows > 0;
    }

    /**
     * Delete DNS record
     */
    async deleteDnsRecord(recordId, domainId, userId) {
        // Verify domain ownership
        const domain = await this.getDomain(domainId, userId);
        if (!domain) {
            throw new Error('Domain not found');
        }

        const [result] = await db.query(
            'DELETE FROM dns_records WHERE id = ? AND domain_id = ? AND is_managed = 0',
            [recordId, domainId]
        );

        return result.affectedRows > 0;
    }

    // ==================== DOMAIN STATS ====================

    /**
     * Get domain statistics
     */
    async getDomainStats(userId = null) {
        let whereClause = '';
        const params = [];

        if (userId) {
            whereClause = 'WHERE user_id = ?';
            params.push(userId);
        }

        const [stats] = await db.query(`
            SELECT
                COUNT(*) as total_domains,
                SUM(CASE WHEN status = 'verified' THEN 1 ELSE 0 END) as verified_domains,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_domains,
                SUM(CASE WHEN ssl_enabled = 1 THEN 1 ELSE 0 END) as ssl_enabled,
                SUM(CASE WHEN expiry_date < DATE_ADD(NOW(), INTERVAL 30 DAY) AND expiry_date > NOW() THEN 1 ELSE 0 END) as expiring_soon,
                SUM(CASE WHEN expiry_date < NOW() THEN 1 ELSE 0 END) as expired
            FROM domains
            ${whereClause}
        `, params);

        return stats[0];
    }

    /**
     * Get domains expiring soon
     */
    async getExpiringDomains(days = 30, userId = null) {
        let sql = `
            SELECT d.*, u.email as owner_email
            FROM domains d
            JOIN users u ON d.user_id = u.id
            WHERE d.expiry_date BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL ? DAY)
        `;
        const params = [days];

        if (userId) {
            sql += ' AND d.user_id = ?';
            params.push(userId);
        }

        sql += ' ORDER BY d.expiry_date ASC';

        const [domains] = await db.query(sql, params);
        return domains;
    }

    /**
     * Link domain to resource
     */
    async linkDomain(domainId, userId, linkedToType, linkedToId) {
        const validTypes = ['project', 'server', 'container', 'environment'];
        if (!validTypes.includes(linkedToType)) {
            throw new Error('Invalid link type');
        }

        const domain = await this.getDomain(domainId, userId);
        if (!domain) {
            throw new Error('Domain not found');
        }

        if (domain.status !== 'verified') {
            throw new Error('Domain must be verified before linking');
        }

        await db.query(`
            UPDATE domains
            SET linked_to_type = ?, linked_to_id = ?
            WHERE id = ? AND user_id = ?
        `, [linkedToType, linkedToId, domainId, userId]);

        return true;
    }

    /**
     * Unlink domain
     */
    async unlinkDomain(domainId, userId) {
        await db.query(`
            UPDATE domains
            SET linked_to_type = NULL, linked_to_id = NULL
            WHERE id = ? AND user_id = ?
        `, [domainId, userId]);

        return true;
    }

    /**
     * Get verification instructions
     */
    getVerificationInstructions(domain) {
        const instructions = {
            dns_txt: {
                title: 'DNS TXT Verification',
                steps: [
                    `Log in to your DNS provider (${domain.dns_provider || 'your registrar'})`,
                    `Add a new TXT record with the following details:`,
                    `Name/Host: _code0-verify.${domain.domain_name}`,
                    `Value: ${domain.verification_token}`,
                    `TTL: 300 (or lowest available)`,
                    'Wait 5-10 minutes for DNS propagation',
                    'Click "Verify" to check'
                ]
            },
            dns_cname: {
                title: 'DNS CNAME Verification',
                steps: [
                    `Log in to your DNS provider (${domain.dns_provider || 'your registrar'})`,
                    `Add a new CNAME record with the following details:`,
                    `Name/Host: _code0-verify`,
                    `Target: ${domain.verification_token}.verify.code0.space`,
                    `TTL: 300 (or lowest available)`,
                    'Wait 5-10 minutes for DNS propagation',
                    'Click "Verify" to check'
                ]
            }
        };

        return instructions[domain.verification_method] || instructions.dns_txt;
    }
}

// Export singleton instance
const domainService = new DomainService();
module.exports = domainService;
