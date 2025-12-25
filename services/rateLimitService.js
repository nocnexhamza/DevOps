const db = require('../config/database');

// Cache for rate limit settings
let rateLimitSettings = null;
let lastFetch = 0;
const CACHE_DURATION = 60000; // 1 minute cache

/**
 * Get rate limit settings from database with caching
 */
async function getRateLimitSettings() {
    const now = Date.now();

    // Return cached settings if still valid
    if (rateLimitSettings && (now - lastFetch) < CACHE_DURATION) {
        return rateLimitSettings;
    }

    try {
        const [rows] = await db.query(
            "SELECT setting_key, setting_value FROM site_settings WHERE setting_key LIKE 'rate_limit_%'"
        );

        const settings = {
            enabled: true,
            general: {
                max: 100,
                windowMs: 15 * 60 * 1000 // 15 minutes
            },
            auth: {
                max: 10,
                windowMs: 15 * 60 * 1000 // 15 minutes
            },
            message: 'Too many requests from this IP, please try again later.'
        };

        rows.forEach(row => {
            switch (row.setting_key) {
                case 'rate_limit_enabled':
                    settings.enabled = row.setting_value !== 'false';
                    break;
                case 'rate_limit_general_max':
                    settings.general.max = parseInt(row.setting_value) || 100;
                    break;
                case 'rate_limit_general_window':
                    settings.general.windowMs = (parseInt(row.setting_value) || 15) * 60 * 1000;
                    break;
                case 'rate_limit_auth_max':
                    settings.auth.max = parseInt(row.setting_value) || 10;
                    break;
                case 'rate_limit_auth_window':
                    settings.auth.windowMs = (parseInt(row.setting_value) || 15) * 60 * 1000;
                    break;
                case 'rate_limit_message':
                    settings.message = row.setting_value || settings.message;
                    break;
            }
        });

        rateLimitSettings = settings;
        lastFetch = now;

        return settings;
    } catch (error) {
        console.error('Error fetching rate limit settings:', error);
        // Return defaults if database error
        return {
            enabled: true,
            general: { max: 100, windowMs: 15 * 60 * 1000 },
            auth: { max: 10, windowMs: 15 * 60 * 1000 },
            message: 'Too many requests from this IP, please try again later.'
        };
    }
}

/**
 * Clear the cache (call after settings update)
 */
function clearCache() {
    rateLimitSettings = null;
    lastFetch = 0;
}

/**
 * Get settings synchronously (for initial setup, uses defaults if not cached)
 */
function getSettingsSync() {
    if (rateLimitSettings) {
        return rateLimitSettings;
    }
    // Return defaults for initial setup
    return {
        enabled: true,
        general: { max: 100, windowMs: 15 * 60 * 1000 },
        auth: { max: 10, windowMs: 15 * 60 * 1000 },
        message: 'Too many requests from this IP, please try again later.'
    };
}

module.exports = {
    getRateLimitSettings,
    getSettingsSync,
    clearCache
};
