/**
 * Helm Controller
 * Handles Helm repositories, charts, and releases
 */

const HelmService = require('../services/helmService');

const helmController = {
    // ==================== REPOSITORIES ====================

    /**
     * List all repositories
     */
    repositories: async (req, res) => {
        try {
            const repos = await HelmService.getRepositories();
            const defaultRepos = HelmService.getDefaultRepositories();

            res.render('kube/helm/repositories', {
                pageTitle: 'Helm Repositories',
                currentPage: 'helm-repos',
                user: req.session.user || { name: req.session.userName },
                clusterCount: 0,
                alertCount: 0,
                repositories: repos.data || [],
                defaultRepositories: defaultRepos
            });
        } catch (error) {
            console.error('Helm repositories error:', error);
            req.flash('error', 'Error loading repositories');
            res.redirect('/kube/dashboard');
        }
    },

    /**
     * Add repository
     */
    addRepository: async (req, res) => {
        try {
            const { name, url, description, username, password } = req.body;

            if (!name || !url) {
                return res.json({ success: false, error: 'Name and URL are required' });
            }

            const result = await HelmService.addRepository(name, url, description, username, password);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Update repository (sync charts)
     */
    updateRepository: async (req, res) => {
        try {
            const { id } = req.params;
            const result = await HelmService.updateRepository(id);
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
            const { id } = req.params;
            const result = await HelmService.deleteRepository(id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Validate repository URL
     */
    validateRepository: async (req, res) => {
        try {
            const { url } = req.body;
            const result = await HelmService.validateRepository(url);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== CHARTS ====================

    /**
     * List all charts
     */
    charts: async (req, res) => {
        try {
            const { repository_id, search, category } = req.query;

            const charts = await HelmService.getCharts({ repository_id, search, category });
            const repos = await HelmService.getRepositories();
            const categories = HelmService.getCategories();

            res.render('kube/helm/charts', {
                pageTitle: 'Helm Charts',
                currentPage: 'helm-charts',
                user: req.session.user || { name: req.session.userName },
                clusterCount: 0,
                alertCount: 0,
                charts: charts.data || [],
                repositories: repos.data || [],
                categories,
                filters: { repository_id, search, category }
            });
        } catch (error) {
            console.error('Helm charts error:', error);
            req.flash('error', 'Error loading charts');
            res.redirect('/kube/dashboard');
        }
    },

    /**
     * Get charts API
     */
    getCharts: async (req, res) => {
        try {
            const { repository_id, search, category } = req.query;
            const result = await HelmService.getCharts({ repository_id, search, category });
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Get chart details
     */
    chartDetails: async (req, res) => {
        try {
            const { id } = req.params;
            const result = await HelmService.getChartDetails(id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Search charts
     */
    searchCharts: async (req, res) => {
        try {
            const { q } = req.query;
            if (!q || q.length < 2) {
                return res.json({ success: true, data: [] });
            }
            const result = await HelmService.searchCharts(q);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== RELEASES ====================

    /**
     * List all releases
     */
    releases: async (req, res) => {
        try {
            const { cluster_id } = req.query;
            const releases = await HelmService.getReleases(cluster_id);

            // Get clusters for filter dropdown
            const db = require('../config/database');
            const [clusters] = await db.query('SELECT id, name FROM selfhosted_k8s_clusters WHERE status = "active"');

            res.render('kube/helm/releases', {
                pageTitle: 'Helm Releases',
                currentPage: 'helm-releases',
                user: req.session.user || { name: req.session.userName },
                clusterCount: 0,
                alertCount: 0,
                releases: releases.data || [],
                clusters: clusters || [],
                selectedCluster: cluster_id
            });
        } catch (error) {
            console.error('Helm releases error:', error);
            req.flash('error', 'Error loading releases');
            res.redirect('/kube/dashboard');
        }
    },

    /**
     * Install chart (create release)
     */
    installChart: async (req, res) => {
        try {
            const { clusterId, releaseName, namespace, chartName, chartVersion, valuesYaml } = req.body;

            if (!clusterId || !releaseName || !chartName || !chartVersion) {
                return res.json({ success: false, error: 'Missing required fields' });
            }

            const result = await HelmService.createRelease({
                clusterId,
                releaseName,
                namespace,
                chartName,
                chartVersion,
                valuesYaml
            });

            // TODO: Actually install via kubectl/helm on the cluster
            // For now, just create the record
            if (result.success) {
                await HelmService.updateReleaseStatus(result.id, 'deployed', 1, 'Installation simulated');
            }

            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Uninstall release
     */
    uninstallRelease: async (req, res) => {
        try {
            const { id } = req.params;

            // Update status to uninstalling
            await HelmService.updateReleaseStatus(id, 'uninstalling');

            // TODO: Actually uninstall via kubectl/helm on the cluster

            // For now, just delete the record
            await HelmService.deleteRelease(id);

            res.json({ success: true });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Get release details
     */
    releaseDetails: async (req, res) => {
        try {
            const { id } = req.params;
            const db = require('../config/database');
            const [rows] = await db.query('SELECT * FROM helm_releases WHERE id = ?', [id]);

            if (rows.length === 0) {
                return res.json({ success: false, error: 'Release not found' });
            }

            res.json({ success: true, data: rows[0] });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    }
};

module.exports = helmController;
