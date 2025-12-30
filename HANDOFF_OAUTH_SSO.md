# Handoff: OAuth SSO for Kubernetes Portal

## Overview
OAuth SSO system has been implemented for the Kubernetes Portal, allowing clients to sign in using Google, GitHub, or Azure AD accounts.

## Implementation Status: COMPLETE

### Files Created

| File | Purpose |
|------|---------|
| `/services/k8sOAuthService.js` | Core OAuth service - encryption, provider management, OAuth flow |
| `/views/kube/sso/login.ejs` | SSO login page with provider buttons |
| `/views/admin/k8s-hosting/oauth/index.ejs` | Admin OAuth configuration page |

### Files Modified

| File | Changes |
|------|---------|
| `/routes/kube.js` | Added SSO routes (login, auth, callback, disconnect, status) |
| `/routes/admin.js` | Added OAuth settings routes |
| `/controllers/admin/adminK8sHostingController.js` | Added `oauthSettings` and `oauthConfigure` methods |
| `/views/kube/landing.ejs` | Added quick SSO buttons and updated client login link |
| `/views/admin/k8s-hosting/dashboard.ejs` | Added OAuth SSO quick link |
| `/views/admin/partials/admin-sidebar.ejs` | Added OAuth SSO menu item |

## Database

The OAuth system uses the `k8s_oauth_providers` table (created in `k8s_multitenancy.sql` migration):

```sql
k8s_oauth_providers:
- id, provider (google/github/azure_ad)
- client_id_encrypted, client_secret_encrypted
- auth_url, token_url, userinfo_url, scopes
- tenant_id (for Azure AD)
- is_enabled
```

Client OAuth data stored in `client_k8s_assignments`:
- oauth_enabled, oauth_provider
- oauth_token_encrypted, oauth_refresh_token_encrypted
- oauth_token_expires_at

## Routes

### Client SSO Routes (`/routes/kube.js`)
```
GET  /kube/sso/login              → SSO login page
GET  /kube/sso/auth/:provider     → Initiate OAuth flow
GET  /kube/sso/callback/:provider → OAuth callback handler
POST /kube/sso/disconnect         → Disconnect OAuth from account
GET  /kube/sso/status             → Get OAuth status (API)
```

### Admin Routes (`/routes/admin.js`)
```
GET  /admin/k8s-hosting/oauth            → OAuth settings page
POST /admin/k8s-hosting/oauth/:provider  → Configure provider
```

## OAuth Flow

1. Client clicks SSO button on `/kube/sso/login`
2. Redirected to `/kube/sso/auth/{provider}` which generates OAuth URL
3. User authenticates with provider (Google/GitHub/Azure)
4. Provider redirects to `/kube/sso/callback/{provider}` with code
5. Service exchanges code for tokens
6. Service fetches user info and matches email to client account
7. Client session created and redirected to K8s dashboard

## Configuration

### Admin Setup
1. Navigate to: Admin Panel → K8s Hosting → OAuth SSO
2. Click "Configure" on desired provider
3. Enter Client ID and Client Secret from OAuth app
4. For Azure AD: Also enter Tenant ID
5. Check "Enable this provider"
6. Save configuration

### Provider Setup URLs
- **Google**: https://console.cloud.google.com/apis/credentials
- **GitHub**: https://github.com/settings/developers
- **Azure AD**: https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps

### Callback URLs (add to OAuth apps)
```
{your-domain}/kube/sso/callback/google
{your-domain}/kube/sso/callback/github
{your-domain}/kube/sso/callback/azure_ad
```

## K8sOAuthService Methods

```javascript
// Provider Management
getProviders()                    // Get all providers
getProvider(provider)             // Get provider with decrypted creds
getEnabledProviders()             // Get enabled providers (for login page)
configureProvider(provider, config) // Save provider configuration

// OAuth Flow
getAuthorizationUrl(provider, redirectUri, state)  // Generate OAuth URL
exchangeCodeForToken(provider, code, redirectUri)  // Exchange code for tokens
getUserInfo(provider, accessToken)                  // Get user info from provider
refreshToken(provider, refreshToken)               // Refresh expired token

// Client Linking
linkOAuthToClient(clientId, provider, oauthData)   // Link OAuth to client
findClientByEmail(email)                           // Find client by OAuth email
getClientOAuthStatus(clientId)                     // Check client's OAuth status
disconnectOAuth(clientId)                          // Remove OAuth from client

// SSO Session
createSSOSession(clientId, provider)               // Create K8s dashboard SSO session
```

## Security Features

- Credentials encrypted with AES-256-CBC using SESSION_SECRET
- OAuth state parameter prevents CSRF attacks
- Tokens stored encrypted in database
- Session-based authentication after OAuth
- Email matching to existing client accounts only

## Testing

1. Start server: `npm start`
2. Test pages:
   - SSO Login: http://localhost:3000/kube/sso/login
   - Kube Portal: http://localhost:3000/kube
   - Admin OAuth Settings: http://localhost:3000/admin/k8s-hosting/oauth (requires admin login)

## Pending/Future Enhancements

- [ ] Add more OAuth providers (GitLab, Bitbucket, etc.)
- [ ] Implement SSO for K8s Dashboard direct access (kubectl proxy)
- [ ] Add OAuth audit logging
- [ ] Support for organization/team restrictions
- [ ] JWT-based API authentication with OAuth tokens

## Notes

- Clients must have existing account with matching email to use SSO
- GitHub may require additional API call to fetch email if not public
- Azure AD tenant_id can be "common" for multi-tenant apps
- Token refresh happens automatically when creating SSO sessions
