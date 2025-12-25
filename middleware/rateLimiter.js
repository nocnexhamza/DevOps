const rateLimit = require('express-rate-limit');
const rateLimitService = require('../services/rateLimitService');

// Load rate limit settings synchronously from cached/default values
const rateLimitConfig = rateLimitService.getSettingsSync();

// Rate limiting - Auth routes (stricter)
const authLimiter = rateLimit({
    windowMs: rateLimitConfig.auth.windowMs,
    max: rateLimitConfig.auth.max,
    message: 'Too many login attempts, please try again after 15 minutes.',
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => !rateLimitConfig.enabled
});

module.exports = {
    authLimiter
};

