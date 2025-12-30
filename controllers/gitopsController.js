/**
 * GitOps Controller
 * Handles GitOps repositories, applications, and sync operations
 */

const GitOpsService = require('../services/gitopsService');
const db = require('../config/database');

const gitopsController = {
    // ==================== DASHBOARD ====================

    /**
     * GitOps dashboard
     */
    dashboard: async (req, res) => {
        try {
            const stats = await GitOpsService.getStats();
            const repos = await GitOpsService.getRepositories();
            const apps = await GitOpsService.getApplications();
            const providers = GitOpsService.getProviders();

            // Get clusters for dropdown
            const [clusters] = await db.query('SELECT id, name FROM selfhosted_k8s_clusters WHERE status = "active"');

            // Get recent sync history
            const [recentSyncs] = await db.query(`
                SELECT sh.*, a.name as app_name
                FROM gitops_sync_history sh
                JOIN gitops_applications a ON sh.application_id = a.id
                ORDER BY sh.started_at DESC
                LIMIT 10
            `);

            res.render('kube/integrations/gitops', {
                pageTitle: 'GitOps',
                currentPage: 'gitops',
                user: req.session.user || { name: req.session.userName },
                clusterCount: clusters.length,
                alertCount: 0,
                stats: stats.data || { repositories: {}, applications: {} },
                repositories: repos.data || [],
                applications: apps.data || [],
                clusters: clusters || [],
                providers,
                recentSyncs
            });
        } catch (error) {
            console.error('GitOps dashboard error:', error);
            req.flash('error', 'Error loading GitOps dashboard');
            res.redirect('/kube/dashboard');
        }
    },

    // ==================== REPOSITORIES ====================

    /**
     * Get repositories API
     */
    getRepositories: async (req, res) => {
        try {
            const result = await GitOpsService.getRepositories();
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Get repository by ID
     */
    getRepository: async (req, res) => {
        try {
            const result = await GitOpsService.getRepository(req.params.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Add repository
     */
    addRepository: async (req, res) => {
        try {
            const result = await GitOpsService.addRepository(req.body);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Update repository
     */
    updateRepository: async (req, res) => {
        try {
            const result = await GitOpsService.updateRepository(req.params.id, req.body);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Delete repository
     */
    deleteRepository: async (req, res) => {
        try {
            const result = await GitOpsService.deleteRepository(req.params.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Test repository connection
     */
    testConnection: async (req, res) => {
        try {
            const result = await GitOpsService.testConnection(req.body);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Sync repository
     */
    syncRepository: async (req, res) => {
        try {
            const result = await GitOpsService.syncRepository(req.params.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== APPLICATIONS ====================

    /**
     * Get applications
     */
    getApplications: async (req, res) => {
        try {
            const result = await GitOpsService.getApplications(req.query);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Get application by ID
     */
    getApplication: async (req, res) => {
        try {
            const result = await GitOpsService.getApplication(req.params.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Create application
     */
    createApplication: async (req, res) => {
        try {
            const result = await GitOpsService.createApplication(req.body);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Update application
     */
    updateApplication: async (req, res) => {
        try {
            const result = await GitOpsService.updateApplication(req.params.id, req.body);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Delete application
     */
    deleteApplication: async (req, res) => {
        try {
            const result = await GitOpsService.deleteApplication(req.params.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Sync application
     */
    syncApplication: async (req, res) => {
        try {
            const result = await GitOpsService.syncApplication(req.params.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Get sync history
     */
    getSyncHistory: async (req, res) => {
        try {
            const result = await GitOpsService.getSyncHistory(req.params.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== WEBHOOKS ====================

    /**
     * Webhook endpoint for GitHub
     */
    webhookGithub: async (req, res) => {
        try {
            const signature = req.headers['x-hub-signature-256'];
            const event = req.headers['x-github-event'];
            const repoId = req.params.id;

            const result = await GitOpsService.processWebhook(repoId, event, req.body, signature);

            if (result.success) {
                res.status(200).json({ message: 'Webhook processed' });
            } else {
                res.status(400).json({ error: result.error });
            }
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    /**
     * Webhook endpoint for GitLab
     */
    webhookGitlab: async (req, res) => {
        try {
            const token = req.headers['x-gitlab-token'];
            const event = req.headers['x-gitlab-event'];
            const repoId = req.params.id;

            const result = await GitOpsService.processWebhook(repoId, event, req.body, token);

            if (result.success) {
                res.status(200).json({ message: 'Webhook processed' });
            } else {
                res.status(400).json({ error: result.error });
            }
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }
};

module.exports = gitopsController;
