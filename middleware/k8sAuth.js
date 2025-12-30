/**
 * Kubernetes Authentication Middleware
 * Validates client K8s access and assignment status
 */

const db = require('../config/database');

/**
 * Check if client has an active K8s assignment
 */
const hasK8sAssignment = async (req, res, next) => {
    try {
        const userId = req.session.userId;

        if (!userId) {
            req.flash('error', 'Please login to access Kubernetes resources');
            return res.redirect('/client/login');
        }

        const [assignments] = await db.query(`
            SELECT a.*,
                   t.name as tier_name, t.tier_type, t.slug as tier_slug,
                   t.cpu_limit, t.memory_limit, t.storage_limit, t.pod_limit,
                   t.kubectl_access, t.web_terminal, t.log_streaming, t.metrics_access,
                   c.name as cluster_name, c.api_server_url, c.status as cluster_status
            FROM client_k8s_assignments a
            JOIN k8s_hosting_tiers t ON a.tier_id = t.id
            LEFT JOIN selfhosted_k8s_clusters c ON a.cluster_id = c.id OR a.dedicated_cluster_id = c.id
            WHERE a.client_id = ? AND a.status = 'active'
            LIMIT 1
        `, [userId]);

        if (assignments.length === 0) {
            req.flash('error', 'No Kubernetes environment assigned. Please contact support or upgrade your plan.');
            return res.redirect('/client/dashboard');
        }

        const assignment = assignments[0];

        // Check if cluster is healthy
        if (assignment.cluster_status && assignment.cluster_status !== 'active') {
            req.flash('warning', 'Your Kubernetes cluster is currently unavailable. Please try again later.');
            return res.redirect('/client/dashboard');
        }

        // Attach assignment to request
        req.k8sAssignment = assignment;

        // Update last activity
        db.query('UPDATE client_k8s_assignments SET last_activity_at = NOW() WHERE id = ?', [assignment.id])
            .catch(err => console.error('Failed to update last activity:', err));

        next();
    } catch (error) {
        console.error('K8s auth middleware error:', error);
        req.flash('error', 'Error verifying Kubernetes access');
        res.redirect('/client/dashboard');
    }
};

/**
 * Check if client has dedicated cluster (for kubeconfig download)
 */
const hasDedicatedCluster = async (req, res, next) => {
    if (!req.k8sAssignment) {
        req.flash('error', 'No Kubernetes assignment found');
        return res.redirect('/client/kubernetes');
    }

    if (req.k8sAssignment.tier_type !== 'dedicated') {
        req.flash('error', 'Kubeconfig download is only available for dedicated cluster plans');
        return res.redirect('/client/kubernetes');
    }

    if (!req.k8sAssignment.kubectl_access) {
        req.flash('error', 'Kubectl access is not enabled for your plan');
        return res.redirect('/client/kubernetes');
    }

    next();
};

/**
 * Check if feature is enabled for client's tier
 */
const hasK8sFeature = (feature) => {
    return (req, res, next) => {
        if (!req.k8sAssignment) {
            req.flash('error', 'No Kubernetes assignment found');
            return res.redirect('/client/kubernetes');
        }

        const featureMap = {
            'terminal': 'web_terminal',
            'logs': 'log_streaming',
            'metrics': 'metrics_access',
            'kubectl': 'kubectl_access'
        };

        const featureKey = featureMap[feature] || feature;

        if (!req.k8sAssignment[featureKey]) {
            req.flash('error', `This feature is not available in your current plan. Please upgrade to access ${feature}.`);
            return res.redirect('/client/kubernetes');
        }

        next();
    };
};

/**
 * Admin middleware - verify admin has K8s management access
 */
const isK8sAdmin = async (req, res, next) => {
    if (!req.session || !req.session.userId) {
        req.flash('error', 'Please login to access this resource');
        return res.redirect('/admin/login');
    }

    // Check for admin or technical role
    if (!['admin', 'super_admin', 'technical'].includes(req.session.role)) {
        req.flash('error', 'You do not have permission to manage Kubernetes hosting');
        return res.redirect('/admin/dashboard');
    }

    next();
};

/**
 * Rate limiting for K8s operations
 */
const k8sRateLimit = (maxRequests = 30, windowMs = 60000) => {
    const requests = new Map();

    return (req, res, next) => {
        const userId = req.session.userId;
        if (!userId) return next();

        const now = Date.now();
        const windowStart = now - windowMs;

        // Get user's request history
        let userRequests = requests.get(userId) || [];

        // Filter to only requests within window
        userRequests = userRequests.filter(time => time > windowStart);

        if (userRequests.length >= maxRequests) {
            return res.status(429).json({
                success: false,
                error: 'Too many requests. Please wait before trying again.'
            });
        }

        // Add current request
        userRequests.push(now);
        requests.set(userId, userRequests);

        // Cleanup old entries periodically
        if (Math.random() < 0.01) {
            for (const [key, times] of requests.entries()) {
                const validTimes = times.filter(t => t > windowStart);
                if (validTimes.length === 0) {
                    requests.delete(key);
                } else {
                    requests.set(key, validTimes);
                }
            }
        }

        next();
    };
};

/**
 * Validate namespace access - ensure client can only access their namespace
 */
const validateNamespaceAccess = async (req, res, next) => {
    if (!req.k8sAssignment) {
        return res.status(403).json({ success: false, error: 'No K8s assignment' });
    }

    // For API requests that might include namespace in body or params
    const requestedNamespace = req.body?.namespace || req.params?.namespace || req.query?.namespace;

    if (requestedNamespace && requestedNamespace !== req.k8sAssignment.namespace_name) {
        return res.status(403).json({
            success: false,
            error: 'Access denied: You can only access your assigned namespace'
        });
    }

    next();
};

module.exports = {
    hasK8sAssignment,
    hasDedicatedCluster,
    hasK8sFeature,
    isK8sAdmin,
    k8sRateLimit,
    validateNamespaceAccess
};
