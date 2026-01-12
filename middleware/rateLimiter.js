const rateLimit = require('express-rate-limit');
const rateLimitService = require('../services/rateLimitService');

// Store for tracking requests per IP (simple in-memory store)
const requestStore = new Map();

// Clean up old entries every 5 minutes
setInterval(() => {
    const now = Date.now();
    for (const [key, data] of requestStore.entries()) {
        if (now - data.resetTime > 0) {
            requestStore.delete(key);
        }
    }
}, 5 * 60 * 1000);

/**
 * Dynamic rate limiter that reads current settings on each request
 */
const createDynamicLimiter = (type = 'general') => {
    return async (req, res, next) => {
        try {
            // Get current settings from database/cache
            const settings = await rateLimitService.getRateLimitSettings();

            // Skip if rate limiting is disabled
            if (!settings.enabled) {
                return next();
            }

            const config = type === 'auth' ? settings.auth : settings.general;
            const windowMs = config.windowMs;
            const maxRequests = config.max;

            // Get client IP
            const ip = req.ip || req.connection.remoteAddress || 'unknown';
            const key = `${type}:${ip}`;

            const now = Date.now();
            let record = requestStore.get(key);

            // Initialize or reset if window expired
            if (!record || now > record.resetTime) {
                record = {
                    count: 0,
                    resetTime: now + windowMs
                };
            }

            record.count++;
            requestStore.set(key, record);

            // Calculate remaining
            const remaining = Math.max(0, maxRequests - record.count);
            const resetTime = new Date(record.resetTime);

            // Set standard headers
            res.setHeader('X-RateLimit-Limit', maxRequests);
            res.setHeader('X-RateLimit-Remaining', remaining);
            res.setHeader('X-RateLimit-Reset', Math.ceil(record.resetTime / 1000));

            // Check if limit exceeded
            if (record.count > maxRequests) {
                res.setHeader('Retry-After', Math.ceil((record.resetTime - now) / 1000));

                const message = type === 'auth'
                    ? 'Too many login attempts, please try again later.'
                    : (settings.message || 'Too many requests from this IP, please try again later.');

                return res.status(429).json({
                    error: message,
                    retryAfter: Math.ceil((record.resetTime - now) / 1000)
                });
            }

            next();
        } catch (error) {
            console.error('Rate limiter error:', error);
            // On error, allow the request through
            next();
        }
    };
};

// Create the limiters
const generalLimiter = createDynamicLimiter('general');
const authLimiter = createDynamicLimiter('auth');

// Function to get current rate limit status for an IP
const getRateLimitStatus = async (ip, type = 'general') => {
    const settings = await rateLimitService.getRateLimitSettings();
    const config = type === 'auth' ? settings.auth : settings.general;
    const key = `${type}:${ip}`;
    const record = requestStore.get(key);

    if (!record) {
        return {
            remaining: config.max,
            total: config.max,
            resetTime: null
        };
    }

    return {
        remaining: Math.max(0, config.max - record.count),
        total: config.max,
        resetTime: new Date(record.resetTime)
    };
};

// Function to reset rate limit for an IP
const resetRateLimit = (ip, type = null) => {
    if (type) {
        requestStore.delete(`${type}:${ip}`);
    } else {
        requestStore.delete(`general:${ip}`);
        requestStore.delete(`auth:${ip}`);
    }
};

module.exports = {
    generalLimiter,
    authLimiter,
    getRateLimitStatus,
    resetRateLimit
};
