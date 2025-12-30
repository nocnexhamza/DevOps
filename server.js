// Load environment variables FIRST
require('dotenv').config();

const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const session = require('express-session');
const flash = require('connect-flash');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const csrf = require('csurf');
const http = require('http');

// Import routes
const publicRoutes = require('./routes/public');
const cartRoutes = require('./routes/cart');
const blogRoutes = require('./routes/blog');
const knowledgebaseRoutes = require('./routes/knowledgebase');
const clientRoutes = require('./routes/client');
const adminRoutes = require('./routes/admin');
const apiRoutes = require('./routes/api');
const monitoringRoutes = require('./routes/monitoring');
const kubeRoutes = require('./routes/kube');

// Import services
const { initWebSocketServer } = require('./services/websocketService');
const monitoringSocketService = require('./services/monitoringSocketService');
const { initK8sExecServer } = require('./services/k8sExecService');
const rateLimitService = require('./services/rateLimitService');
const healthCheckService = require('./services/healthCheckService');

const app = express();
const PORT = process.env.PORT || 3000;

// Trust proxy for AWS/nginx (required for rate limiting & secure cookies behind load balancer)
app.set('trust proxy', 1);

// ==================== RATE LIMIT SETTINGS ====================

// Load rate limit settings synchronously from cached/default values
const rateLimitConfig = rateLimitService.getSettingsSync();

// ==================== SECURITY MIDDLEWARE ====================

// Helmet - Security headers (configured for EJS with inline scripts)
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", "cdn.jsdelivr.net", "cdnjs.cloudflare.com"],
            styleSrc: ["'self'", "'unsafe-inline'", "cdn.jsdelivr.net", "cdnjs.cloudflare.com", "fonts.googleapis.com"],
            fontSrc: ["'self'", "cdnjs.cloudflare.com", "fonts.gstatic.com"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'", "ws:", "wss:"]
        }
    },
    crossOriginEmbedderPolicy: false
}));

// Rate limiting - General requests
const generalLimiter = rateLimit({
    windowMs: rateLimitConfig.general.windowMs,
    max: rateLimitConfig.general.max,
    message: rateLimitConfig.message,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => !rateLimitConfig.enabled
});

// Rate limiting - Auth routes (stricter)
const authLimiter = rateLimit({
    windowMs: rateLimitConfig.auth.windowMs,
    max: rateLimitConfig.auth.max,
    message: 'Too many login attempts, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => !rateLimitConfig.enabled
});

// Apply general rate limiter to all requests
app.use(generalLimiter);

// Log rate limit settings after DB is ready
setTimeout(async () => {
    try {
        const settings = await rateLimitService.getRateLimitSettings();
        console.log('Rate limit settings loaded from database:', {
            enabled: settings.enabled,
            generalMax: settings.general.max,
            generalWindow: settings.general.windowMs / 60000 + ' min',
            authMax: settings.auth.max,
            authWindow: settings.auth.windowMs / 60000 + ' min'
        });
    } catch (error) {
        console.log('Using default rate limit settings');
    }
}, 2000);

// ==================== BODY PARSERS & STATIC FILES ====================

app.use(cookieParser());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static('public'));

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('view cache', false); // Disable EJS caching

// ==================== SESSION CONFIGURATION ====================

// Session timeout settings (in milliseconds)
const CLIENT_SESSION_TIMEOUT = 30 * 60 * 1000;  // 30 minutes for clients
const ADMIN_SESSION_TIMEOUT = 15 * 60 * 1000;   // 15 minutes for admins

app.use(session({
    secret: process.env.SESSION_SECRET || 'fallback-secret-change-in-production',
    resave: false,
    saveUninitialized: false,
    rolling: true,  // Reset session expiry on each request (activity extends session)
    cookie: {
        maxAge: CLIENT_SESSION_TIMEOUT,
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax'
    }
}));

// Flash messages
app.use(flash());

// ==================== SESSION ACTIVITY TRACKING ====================

// Track last activity and enforce session timeout
app.use((req, res, next) => {
    const now = Date.now();

    // Check client session timeout
    if (req.session && req.session.userId) {
        const lastActivity = req.session.lastActivity || now;
        const timeout = CLIENT_SESSION_TIMEOUT;

        if (now - lastActivity > timeout) {
            // Session expired due to inactivity
            req.session.destroy((err) => {
                return res.redirect('/client/login?expired=1');
            });
            return;
        }
        req.session.lastActivity = now;
    }

    // Check admin session timeout (shorter for security)
    if (req.session && req.session.adminId) {
        const lastAdminActivity = req.session.lastAdminActivity || now;
        const adminTimeout = ADMIN_SESSION_TIMEOUT;

        if (now - lastAdminActivity > adminTimeout) {
            // Admin session expired
            req.session.destroy((err) => {
                return res.redirect('/admin/login?expired=1');
            });
            return;
        }
        req.session.lastAdminActivity = now;
    }

    next();
});

// ==================== CSRF PROTECTION ====================

// Setup CSRF protection using csurf
const csrfProtection = csrf({
    cookie: false, // Use session-based CSRF
    value: (req) => {
        // Check header first, then body, then query
        return req.headers['x-csrf-token'] || req.body._csrf || req.query._csrf;
    }
});

// ==================== GLOBAL VARIABLES FOR VIEWS ====================

app.use(async (req, res, next) => {
    res.locals.success = req.flash('success');
    res.locals.error = req.flash('error');
    res.locals.info = req.flash('info');
    res.locals.user = req.session.userId ? {
        id: req.session.userId,
        email: req.session.userEmail,
        name: req.session.userName,
        role: req.session.role
    } : null;
    // Pass impersonation status to views
    res.locals.impersonatedBy = req.session.impersonatedBy || null;
    
    // Add openTickets count for admin views (if admin is logged in)
    if (req.session && req.session.userId && ['admin', 'super_admin', 'support', 'billing', 'sales', 'technical'].includes(req.session.role)) {
        try {
            const db = require('./config/database');
            const [openTickets] = await db.query("SELECT COUNT(*) as count FROM tickets WHERE status IN ('open', 'in_progress')");
            res.locals.openTickets = openTickets[0]?.count || 0;
        } catch (e) {
            res.locals.openTickets = 0;
        }
    }
    
    next();
});

// Apply CSRF protection to all routes and make token available
// Skip CSRF for WebSocket and certain API endpoints
app.use((req, res, next) => {
    // Skip CSRF for WebSocket upgrade requests and keep-alive endpoint
    if (req.path.startsWith('/ws/') || req.path === '/api/keep-alive') {
        return next();
    }
    // Apply CSRF protection
    csrfProtection(req, res, next);
});

// Make CSRF token available to views
app.use((req, res, next) => {
    try {
        // Only generate CSRF token if req.csrfToken is available (set by csrfProtection middleware)
        if (req.csrfToken && typeof req.csrfToken === 'function') {
            res.locals.csrfToken = req.csrfToken();
        } else {
            // If CSRF wasn't applied (e.g., WebSocket), set token to null
            res.locals.csrfToken = null;
        }
    } catch (error) {
        // If CSRF token generation fails, log but don't break the request
        console.error('CSRF token generation error:', error.message);
        res.locals.csrfToken = null;
    }
    next();
});

// ==================== ROUTES ====================

// Public routes
app.use('/', publicRoutes);
app.use('/blog', blogRoutes);
app.use('/knowledgebase', knowledgebaseRoutes);

// Cart routes
app.use('/cart', cartRoutes);

// Client routes
app.use('/client', clientRoutes);

// Admin routes
app.use('/admin', adminRoutes);

// Monitoring routes (under admin)
app.use('/admin/monitoring', monitoringRoutes);

// API routes
app.use('/api', apiRoutes);

// Kubernetes Management Portal
app.use('/kube', kubeRoutes);

// ==================== ERROR HANDLING ====================

// CSRF Error Handler
app.use((err, req, res, next) => {
    if (err.code === 'EBADCSRFTOKEN') {
        req.flash('error', 'Form has expired. Please try again.');
        const redirectUrl = req.get('Referrer') || '/';
        return res.redirect(redirectUrl);
    }
    next(err);
});

// General Error Handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).send('Something went wrong!');
});

// ==================== START SERVER ====================

const server = http.createServer(app);

// Initialize WebSocket server for SSH terminal
initWebSocketServer(server);

// Initialize WebSocket server for K8s exec (kubectl exec)
initK8sExecServer(server);

// Initialize Socket.io for monitoring real-time updates
const monitoringIO = monitoringSocketService.init(server);

server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`WebSocket server for SSH terminal enabled`);
    console.log(`WebSocket server for K8s exec enabled`);
    console.log(`Socket.io monitoring server enabled`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);

    // Start server health monitoring after a short delay to ensure DB is ready
    setTimeout(() => {
        healthCheckService.start();
        console.log('Server health monitoring started');
    }, 3000);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully...');
    healthCheckService.stop();
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

process.on('SIGINT', () => {
    console.log('SIGINT received, shutting down gracefully...');
    healthCheckService.stop();
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

