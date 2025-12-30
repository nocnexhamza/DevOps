/**
 * Kubernetes OAuth Service
 * Handles OAuth authentication for K8s portal access
 * Supports Google, GitHub, and Azure AD
 */

const db = require('../config/database');
const crypto = require('crypto');
const axios = require('axios');

// Encryption config
const ENCRYPTION_KEY = process.env.SESSION_SECRET?.substring(0, 32).padEnd(32, '0') || 'default-key-change-in-production';
const IV_LENGTH = 16;

class K8sOAuthService {
    // ==================== ENCRYPTION ====================

    static encrypt(text) {
        if (!text) return null;
        const iv = crypto.randomBytes(IV_LENGTH);
        const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
        let encrypted = cipher.update(text);
        encrypted = Buffer.concat([encrypted, cipher.final()]);
        return iv.toString('hex') + ':' + encrypted.toString('hex');
    }

    static decrypt(text) {
        if (!text) return null;
        try {
            const parts = text.split(':');
            const iv = Buffer.from(parts.shift(), 'hex');
            const encryptedText = Buffer.from(parts.join(':'), 'hex');
            const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
            let decrypted = decipher.update(encryptedText);
            decrypted = Buffer.concat([decrypted, decipher.final()]);
            return decrypted.toString();
        } catch {
            return null;
        }
    }

    // ==================== PROVIDER MANAGEMENT ====================

    /**
     * Get all OAuth providers
     */
    static async getProviders() {
        try {
            const [providers] = await db.query(`
                SELECT id, provider, auth_url, token_url, userinfo_url, scopes,
                       is_enabled, created_at, updated_at,
                       CASE WHEN client_id_encrypted IS NOT NULL AND client_id_encrypted != '' THEN TRUE ELSE FALSE END as is_configured
                FROM k8s_oauth_providers
                ORDER BY provider
            `);
            return { success: true, data: providers };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get a specific provider with decrypted credentials
     */
    static async getProvider(provider) {
        try {
            const [providers] = await db.query(
                'SELECT * FROM k8s_oauth_providers WHERE provider = ?',
                [provider]
            );

            if (providers.length === 0) {
                return { success: false, error: 'Provider not found' };
            }

            const p = providers[0];
            return {
                success: true,
                data: {
                    ...p,
                    client_id: this.decrypt(p.client_id_encrypted),
                    client_secret: this.decrypt(p.client_secret_encrypted),
                    tenant_id: p.tenant_id ? this.decrypt(p.tenant_id) : null
                }
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get enabled providers (for login page)
     */
    static async getEnabledProviders() {
        try {
            const [providers] = await db.query(`
                SELECT provider, auth_url, scopes
                FROM k8s_oauth_providers
                WHERE is_enabled = TRUE
                AND client_id_encrypted IS NOT NULL
                AND client_id_encrypted != ''
            `);
            return { success: true, data: providers };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Configure OAuth provider
     */
    static async configureProvider(provider, config) {
        try {
            const { client_id, client_secret, tenant_id, is_enabled } = config;

            await db.query(`
                UPDATE k8s_oauth_providers SET
                    client_id_encrypted = ?,
                    client_secret_encrypted = ?,
                    tenant_id = ?,
                    is_enabled = ?,
                    updated_at = NOW()
                WHERE provider = ?
            `, [
                client_id ? this.encrypt(client_id) : null,
                client_secret ? this.encrypt(client_secret) : null,
                tenant_id ? this.encrypt(tenant_id) : null,
                is_enabled || false,
                provider
            ]);

            // Update auth_url for Azure AD if tenant_id provided
            if (provider === 'azure_ad' && tenant_id) {
                await db.query(`
                    UPDATE k8s_oauth_providers SET
                        auth_url = ?,
                        token_url = ?
                    WHERE provider = 'azure_ad'
                `, [
                    `https://login.microsoftonline.com/${tenant_id}/oauth2/v2.0/authorize`,
                    `https://login.microsoftonline.com/${tenant_id}/oauth2/v2.0/token`
                ]);
            }

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== OAUTH FLOW ====================

    /**
     * Generate OAuth authorization URL
     */
    static async getAuthorizationUrl(provider, redirectUri, state = null) {
        try {
            const providerResult = await this.getProvider(provider);
            if (!providerResult.success) {
                return providerResult;
            }

            const p = providerResult.data;
            if (!p.is_enabled || !p.client_id) {
                return { success: false, error: 'Provider not configured or disabled' };
            }

            // Generate state if not provided
            const oauthState = state || crypto.randomBytes(32).toString('hex');

            // Build authorization URL
            const params = new URLSearchParams({
                client_id: p.client_id,
                redirect_uri: redirectUri,
                response_type: 'code',
                scope: p.scopes,
                state: oauthState
            });

            // Add provider-specific parameters
            if (provider === 'google') {
                params.append('access_type', 'offline');
                params.append('prompt', 'consent');
            } else if (provider === 'azure_ad') {
                params.append('response_mode', 'query');
            }

            const authUrl = `${p.auth_url}?${params.toString()}`;

            return { success: true, url: authUrl, state: oauthState };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Exchange authorization code for tokens
     */
    static async exchangeCodeForToken(provider, code, redirectUri) {
        try {
            const providerResult = await this.getProvider(provider);
            if (!providerResult.success) {
                return providerResult;
            }

            const p = providerResult.data;

            const tokenParams = {
                client_id: p.client_id,
                client_secret: p.client_secret,
                code: code,
                redirect_uri: redirectUri,
                grant_type: 'authorization_code'
            };

            // GitHub requires different header
            const headers = provider === 'github'
                ? { 'Accept': 'application/json' }
                : { 'Content-Type': 'application/x-www-form-urlencoded' };

            const response = await axios.post(
                p.token_url,
                new URLSearchParams(tokenParams).toString(),
                { headers }
            );

            const tokens = response.data;

            if (tokens.error) {
                return { success: false, error: tokens.error_description || tokens.error };
            }

            return {
                success: true,
                data: {
                    access_token: tokens.access_token,
                    refresh_token: tokens.refresh_token,
                    expires_in: tokens.expires_in,
                    token_type: tokens.token_type,
                    id_token: tokens.id_token
                }
            };
        } catch (error) {
            console.error('Token exchange error:', error.response?.data || error.message);
            return { success: false, error: error.response?.data?.error_description || error.message };
        }
    }

    /**
     * Get user info from OAuth provider
     */
    static async getUserInfo(provider, accessToken) {
        try {
            const providerResult = await this.getProvider(provider);
            if (!providerResult.success) {
                return providerResult;
            }

            const p = providerResult.data;

            const response = await axios.get(p.userinfo_url, {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Accept': 'application/json'
                }
            });

            const userData = response.data;

            // Normalize user info across providers
            let normalizedUser;
            switch (provider) {
                case 'google':
                    normalizedUser = {
                        id: userData.sub,
                        email: userData.email,
                        name: userData.name,
                        picture: userData.picture,
                        email_verified: userData.email_verified
                    };
                    break;
                case 'github':
                    normalizedUser = {
                        id: userData.id.toString(),
                        email: userData.email,
                        name: userData.name || userData.login,
                        picture: userData.avatar_url,
                        login: userData.login
                    };
                    // GitHub may require separate call for email
                    if (!normalizedUser.email) {
                        const emailResponse = await axios.get('https://api.github.com/user/emails', {
                            headers: { 'Authorization': `Bearer ${accessToken}` }
                        });
                        const primaryEmail = emailResponse.data.find(e => e.primary);
                        normalizedUser.email = primaryEmail?.email;
                    }
                    break;
                case 'azure_ad':
                    normalizedUser = {
                        id: userData.id,
                        email: userData.mail || userData.userPrincipalName,
                        name: userData.displayName,
                        picture: null
                    };
                    break;
                default:
                    normalizedUser = userData;
            }

            return { success: true, data: normalizedUser };
        } catch (error) {
            console.error('User info error:', error.response?.data || error.message);
            return { success: false, error: error.message };
        }
    }

    /**
     * Refresh OAuth token
     */
    static async refreshToken(provider, refreshToken) {
        try {
            const providerResult = await this.getProvider(provider);
            if (!providerResult.success) {
                return providerResult;
            }

            const p = providerResult.data;

            // GitHub doesn't support refresh tokens
            if (provider === 'github') {
                return { success: false, error: 'GitHub does not support token refresh' };
            }

            const response = await axios.post(
                p.token_url,
                new URLSearchParams({
                    client_id: p.client_id,
                    client_secret: p.client_secret,
                    refresh_token: refreshToken,
                    grant_type: 'refresh_token'
                }).toString(),
                { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
            );

            return {
                success: true,
                data: {
                    access_token: response.data.access_token,
                    refresh_token: response.data.refresh_token || refreshToken,
                    expires_in: response.data.expires_in
                }
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== CLIENT LINKING ====================

    /**
     * Link OAuth account to client
     */
    static async linkOAuthToClient(clientId, provider, oauthData) {
        try {
            const { access_token, refresh_token, expires_in, user_info } = oauthData;

            // Calculate token expiry
            const expiresAt = expires_in
                ? new Date(Date.now() + expires_in * 1000)
                : null;

            // Update client's K8s assignment with OAuth info
            await db.query(`
                UPDATE client_k8s_assignments SET
                    oauth_enabled = TRUE,
                    oauth_provider = ?,
                    oauth_token_encrypted = ?,
                    oauth_refresh_token_encrypted = ?,
                    oauth_token_expires_at = ?
                WHERE client_id = ? AND status = 'active'
            `, [
                provider,
                this.encrypt(access_token),
                refresh_token ? this.encrypt(refresh_token) : null,
                expiresAt,
                clientId
            ]);

            // Log the OAuth linking
            await db.query(`
                INSERT INTO client_k8s_usage_logs (assignment_id, action, details, created_at)
                SELECT id, 'oauth_linked', ?, NOW()
                FROM client_k8s_assignments
                WHERE client_id = ? AND status = 'active'
            `, [
                JSON.stringify({ provider, email: user_info?.email }),
                clientId
            ]);

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Find client by OAuth email
     */
    static async findClientByEmail(email) {
        try {
            const [users] = await db.query(`
                SELECT u.id, u.full_name, u.email, u.status,
                       a.id as assignment_id, a.status as assignment_status
                FROM users u
                LEFT JOIN client_k8s_assignments a ON u.id = a.client_id AND a.status = 'active'
                WHERE u.email = ? AND u.role = 'client'
            `, [email]);

            if (users.length === 0) {
                return { success: false, error: 'No client found with this email' };
            }

            return { success: true, data: users[0] };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get client's OAuth status
     */
    static async getClientOAuthStatus(clientId) {
        try {
            const [assignments] = await db.query(`
                SELECT oauth_enabled, oauth_provider, oauth_token_expires_at
                FROM client_k8s_assignments
                WHERE client_id = ? AND status = 'active'
            `, [clientId]);

            if (assignments.length === 0) {
                return { success: false, error: 'No active assignment found' };
            }

            const a = assignments[0];
            return {
                success: true,
                data: {
                    oauth_enabled: a.oauth_enabled,
                    provider: a.oauth_provider,
                    token_expires_at: a.oauth_token_expires_at,
                    is_expired: a.oauth_token_expires_at && new Date(a.oauth_token_expires_at) < new Date()
                }
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Disconnect OAuth from client
     */
    static async disconnectOAuth(clientId) {
        try {
            await db.query(`
                UPDATE client_k8s_assignments SET
                    oauth_enabled = FALSE,
                    oauth_provider = NULL,
                    oauth_token_encrypted = NULL,
                    oauth_refresh_token_encrypted = NULL,
                    oauth_token_expires_at = NULL
                WHERE client_id = ? AND status = 'active'
            `, [clientId]);

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== SSO SESSION ====================

    /**
     * Create SSO session for K8s dashboard
     */
    static async createSSOSession(clientId, provider) {
        try {
            // Get client's assignment and OAuth token
            const [assignments] = await db.query(`
                SELECT a.*, t.name as tier_name
                FROM client_k8s_assignments a
                JOIN k8s_hosting_tiers t ON a.tier_id = t.id
                WHERE a.client_id = ? AND a.status = 'active' AND a.oauth_enabled = TRUE
            `, [clientId]);

            if (assignments.length === 0) {
                return { success: false, error: 'No active OAuth-enabled assignment found' };
            }

            const assignment = assignments[0];

            // Check if token needs refresh
            if (assignment.oauth_token_expires_at && new Date(assignment.oauth_token_expires_at) < new Date()) {
                const refreshToken = this.decrypt(assignment.oauth_refresh_token_encrypted);
                if (refreshToken) {
                    const refreshResult = await this.refreshToken(provider, refreshToken);
                    if (refreshResult.success) {
                        // Update with new tokens
                        await this.linkOAuthToClient(clientId, provider, {
                            access_token: refreshResult.data.access_token,
                            refresh_token: refreshResult.data.refresh_token,
                            expires_in: refreshResult.data.expires_in
                        });
                    }
                }
            }

            // Generate SSO session token
            const ssoToken = crypto.randomBytes(32).toString('hex');
            const ssoExpiry = new Date(Date.now() + 3600000); // 1 hour

            // Store SSO session (you might want a separate table for this)
            // For now, we'll return the token for the client to use

            return {
                success: true,
                data: {
                    sso_token: ssoToken,
                    expires_at: ssoExpiry,
                    namespace: assignment.namespace_name,
                    tier: assignment.tier_name
                }
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
}

module.exports = K8sOAuthService;
