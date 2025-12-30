/**
 * AWS Service
 * Manages AWS credentials and provides AWS SDK clients
 */

const { STSClient, GetCallerIdentityCommand } = require('@aws-sdk/client-sts');
const { IAMClient, GetUserCommand } = require('@aws-sdk/client-iam');
const crypto = require('crypto');
const db = require('../config/database');

// Encryption for storing credentials
const ENCRYPTION_KEY = process.env.SESSION_SECRET?.substring(0, 32).padEnd(32, '0') || 'default-key-change-in-production';
const IV_LENGTH = 16;

function encrypt(text) {
    if (!text) return null;
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return iv.toString('hex') + ':' + encrypted.toString('hex');
}

function decrypt(text) {
    if (!text) return null;
    try {
        const parts = text.split(':');
        const iv = Buffer.from(parts.shift(), 'hex');
        const encrypted = Buffer.from(parts.join(':'), 'hex');
        const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
        let decrypted = decipher.update(encrypted);
        decrypted = Buffer.concat([decrypted, decipher.final()]);
        return decrypted.toString();
    } catch (err) {
        return null;
    }
}

class AWSService {
    /**
     * Test AWS credentials
     */
    static async testCredentials(accessKeyId, secretAccessKey, region = 'us-east-1') {
        try {
            const stsClient = new STSClient({
                region,
                credentials: {
                    accessKeyId,
                    secretAccessKey
                }
            });

            const command = new GetCallerIdentityCommand({});
            const response = await stsClient.send(command);

            return {
                success: true,
                data: {
                    accountId: response.Account,
                    userArn: response.Arn,
                    userId: response.UserId
                }
            };
        } catch (error) {
            return {
                success: false,
                error: error.message || 'Invalid credentials'
            };
        }
    }

    /**
     * Get IAM user info
     */
    static async getIAMUserInfo(accessKeyId, secretAccessKey, region = 'us-east-1') {
        try {
            const iamClient = new IAMClient({
                region,
                credentials: {
                    accessKeyId,
                    secretAccessKey
                }
            });

            const command = new GetUserCommand({});
            const response = await iamClient.send(command);

            return {
                success: true,
                data: {
                    userName: response.User.UserName,
                    userArn: response.User.Arn,
                    userId: response.User.UserId,
                    createDate: response.User.CreateDate
                }
            };
        } catch (error) {
            // User might not have IAM permissions, that's ok
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Save AWS credentials
     */
    static async saveCredentials(credentialData) {
        try {
            const encryptedAccessKey = encrypt(credentialData.accessKeyId);
            const encryptedSecretKey = encrypt(credentialData.secretAccessKey);

            // Test credentials first
            const testResult = await this.testCredentials(
                credentialData.accessKeyId,
                credentialData.secretAccessKey,
                credentialData.defaultRegion || 'us-east-1'
            );

            const status = testResult.success ? 'valid' : 'invalid';
            const accountId = testResult.success ? testResult.data.accountId : null;
            const userArn = testResult.success ? testResult.data.userArn : null;

            // Get IAM user name if possible
            let userName = null;
            if (testResult.success) {
                const iamInfo = await this.getIAMUserInfo(
                    credentialData.accessKeyId,
                    credentialData.secretAccessKey,
                    credentialData.defaultRegion || 'us-east-1'
                );
                if (iamInfo.success) {
                    userName = iamInfo.data.userName;
                }
            }

            const [result] = await db.query(`
                INSERT INTO aws_credentials
                (name, description, access_key_id_encrypted, secret_access_key_encrypted,
                 default_region, status, account_id, iam_user_arn, iam_user_name,
                 last_validated, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?)
                ON DUPLICATE KEY UPDATE
                    description = VALUES(description),
                    access_key_id_encrypted = VALUES(access_key_id_encrypted),
                    secret_access_key_encrypted = VALUES(secret_access_key_encrypted),
                    default_region = VALUES(default_region),
                    status = VALUES(status),
                    account_id = VALUES(account_id),
                    iam_user_arn = VALUES(iam_user_arn),
                    iam_user_name = VALUES(iam_user_name),
                    last_validated = NOW(),
                    updated_at = NOW()
            `, [
                credentialData.name,
                credentialData.description,
                encryptedAccessKey,
                encryptedSecretKey,
                credentialData.defaultRegion || 'us-east-1',
                status,
                accountId,
                userArn,
                userName,
                credentialData.createdBy
            ]);

            if (!testResult.success) {
                return { success: false, error: 'Credentials saved but validation failed: ' + testResult.error };
            }

            return { success: true, id: result.insertId || result.affectedRows, accountId };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get all credentials
     */
    static async getCredentials() {
        try {
            const [rows] = await db.query(`
                SELECT id, name, description, default_region, is_active, is_default,
                       status, last_validated, error_message, account_id,
                       iam_user_name, created_at
                FROM aws_credentials
                ORDER BY is_default DESC, name ASC
            `);
            return { success: true, data: rows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get credential by ID (with decrypted keys)
     */
    static async getCredentialById(id, includeKeys = false) {
        try {
            const [rows] = await db.query(`
                SELECT * FROM aws_credentials WHERE id = ?
            `, [id]);

            if (rows.length === 0) {
                return { success: false, error: 'Credential not found' };
            }

            const credential = rows[0];

            if (includeKeys) {
                credential.accessKeyId = decrypt(credential.access_key_id_encrypted);
                credential.secretAccessKey = decrypt(credential.secret_access_key_encrypted);
            }

            // Remove encrypted fields from response
            delete credential.access_key_id_encrypted;
            delete credential.secret_access_key_encrypted;

            return { success: true, data: credential };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Delete credential
     */
    static async deleteCredential(id) {
        try {
            await db.query('DELETE FROM aws_credentials WHERE id = ?', [id]);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Set default credential
     */
    static async setDefaultCredential(id) {
        try {
            await db.query('UPDATE aws_credentials SET is_default = FALSE');
            await db.query('UPDATE aws_credentials SET is_default = TRUE WHERE id = ?', [id]);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Validate credential (refresh status)
     */
    static async validateCredential(id) {
        try {
            const credResult = await this.getCredentialById(id, true);
            if (!credResult.success) {
                return credResult;
            }

            const cred = credResult.data;
            const testResult = await this.testCredentials(
                cred.accessKeyId,
                cred.secretAccessKey,
                cred.default_region
            );

            const status = testResult.success ? 'valid' : 'invalid';
            const errorMessage = testResult.success ? null : testResult.error;

            await db.query(`
                UPDATE aws_credentials
                SET status = ?, error_message = ?, last_validated = NOW()
                WHERE id = ?
            `, [status, errorMessage, id]);

            return testResult;
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get AWS regions
     */
    static async getRegions() {
        try {
            const [rows] = await db.query(`
                SELECT code, name FROM aws_regions WHERE is_enabled = TRUE ORDER BY name
            `);
            return { success: true, data: rows };
        } catch (error) {
            // Return hardcoded regions as fallback
            return {
                success: true,
                data: [
                    { code: 'us-east-1', name: 'US East (N. Virginia)' },
                    { code: 'us-east-2', name: 'US East (Ohio)' },
                    { code: 'us-west-1', name: 'US West (N. California)' },
                    { code: 'us-west-2', name: 'US West (Oregon)' },
                    { code: 'eu-west-1', name: 'EU (Ireland)' },
                    { code: 'eu-central-1', name: 'EU (Frankfurt)' },
                    { code: 'ap-northeast-1', name: 'Asia Pacific (Tokyo)' },
                    { code: 'ap-southeast-1', name: 'Asia Pacific (Singapore)' }
                ]
            };
        }
    }

    /**
     * Get AWS client config for a credential
     */
    static async getClientConfig(credentialId, region = null) {
        const credResult = await this.getCredentialById(credentialId, true);
        if (!credResult.success) {
            throw new Error(credResult.error);
        }

        const cred = credResult.data;
        return {
            region: region || cred.default_region,
            credentials: {
                accessKeyId: cred.accessKeyId,
                secretAccessKey: cred.secretAccessKey
            }
        };
    }
}

module.exports = AWSService;
