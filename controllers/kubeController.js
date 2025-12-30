const db = require('../config/database');
const rancherService = require('../services/rancherService');
const argoCDService = require('../services/argoCDService');
const registryService = require('../services/registryService');

const kubeController = {
    // Dashboard
    dashboard: async (req, res) => {
        try {
            // Get clusters
            let clusters = [];
            try {
                const [clusterRows] = await db.query(`
                    SELECT * FROM kube_clusters WHERE is_active = TRUE ORDER BY created_at DESC
                `);
                clusters = clusterRows;
            } catch (e) {
                clusters = [];
            }

            // Get stats
            const stats = {
                clusters: clusters.length,
                pods: 0,
                deployments: 0,
                alerts: 0
            };

            // Get deployments
            let deployments = [];
            try {
                const [depRows] = await db.query(`
                    SELECT * FROM kube_deployments ORDER BY updated_at DESC LIMIT 10
                `);
                deployments = depRows;
                stats.deployments = depRows.length;
            } catch (e) {
                deployments = [];
            }

            // Get resource usage (placeholder)
            const resources = {
                cpu: 45,
                memory: 62,
                storage: 38
            };

            res.render('kube/dashboard', {
                pageTitle: 'Dashboard',
                currentPage: 'dashboard',
                user: req.session.user || { name: req.session.userName },
                clusters,
                stats,
                deployments,
                resources,
                clusterCount: clusters.length,
                alertCount: stats.alerts
            });
        } catch (error) {
            console.error('Kube dashboard error:', error);
            req.flash('error', 'Error loading dashboard');
            res.redirect('/admin/dashboard');
        }
    },

    // Clusters List
    clusters: async (req, res) => {
        try {
            let clusters = [];
            try {
                const [rows] = await db.query(`
                    SELECT * FROM kube_clusters ORDER BY created_at DESC
                `);
                clusters = rows;
            } catch (e) {
                clusters = [];
            }

            res.render('kube/clusters/index', {
                pageTitle: 'Clusters',
                currentPage: 'clusters',
                user: req.session.user || { name: req.session.userName },
                clusters,
                clusterCount: clusters.length,
                alertCount: 0
            });
        } catch (error) {
            console.error('Kube clusters error:', error);
            req.flash('error', 'Error loading clusters');
            res.redirect('/kube/dashboard');
        }
    },

    // Add Cluster Form
    addCluster: async (req, res) => {
        try {
            res.render('kube/clusters/add', {
                pageTitle: 'Add Cluster',
                currentPage: 'clusters-add',
                user: req.session.user || { name: req.session.userName },
                clusterCount: 0,
                alertCount: 0
            });
        } catch (error) {
            console.error('Kube add cluster error:', error);
            req.flash('error', 'Error loading form');
            res.redirect('/kube/clusters');
        }
    },

    // Save Cluster
    saveCluster: async (req, res) => {
        try {
            const { name, description, api_server, kubeconfig, auth_type } = req.body;

            await db.query(`
                INSERT INTO kube_clusters (name, description, api_server, kubeconfig, auth_type, status)
                VALUES (?, ?, ?, ?, ?, 'connecting')
            `, [name, description, api_server, kubeconfig, auth_type || 'kubeconfig']);

            req.flash('success', 'Cluster added successfully. Connecting...');
            res.redirect('/kube/clusters');
        } catch (error) {
            console.error('Kube save cluster error:', error);
            req.flash('error', 'Error saving cluster');
            res.redirect('/kube/clusters/add');
        }
    },

    // Deployments List
    deployments: async (req, res) => {
        try {
            let deployments = [];
            try {
                const [rows] = await db.query(`
                    SELECT d.*, c.name as cluster_name
                    FROM kube_deployments d
                    LEFT JOIN kube_clusters c ON d.cluster_id = c.id
                    ORDER BY d.updated_at DESC
                `);
                deployments = rows;
            } catch (e) {
                deployments = [];
            }

            res.render('kube/workloads/deployments', {
                pageTitle: 'Deployments',
                currentPage: 'deployments',
                user: req.session.user || { name: req.session.userName },
                deployments,
                clusterCount: 0,
                alertCount: 0
            });
        } catch (error) {
            console.error('Kube deployments error:', error);
            req.flash('error', 'Error loading deployments');
            res.redirect('/kube/dashboard');
        }
    },

    // Pods List
    pods: async (req, res) => {
        try {
            let pods = [];
            res.render('kube/workloads/pods', {
                pageTitle: 'Pods',
                currentPage: 'pods',
                user: req.session.user || { name: req.session.userName },
                pods,
                clusterCount: 0,
                alertCount: 0
            });
        } catch (error) {
            console.error('Kube pods error:', error);
            req.flash('error', 'Error loading pods');
            res.redirect('/kube/dashboard');
        }
    },

    // Services List
    services: async (req, res) => {
        try {
            let services = [];
            res.render('kube/networking/services', {
                pageTitle: 'Services',
                currentPage: 'services',
                user: req.session.user || { name: req.session.userName },
                services,
                clusterCount: 0,
                alertCount: 0
            });
        } catch (error) {
            console.error('Kube services error:', error);
            req.flash('error', 'Error loading services');
            res.redirect('/kube/dashboard');
        }
    },

    // Namespaces List
    namespaces: async (req, res) => {
        try {
            let namespaces = [];
            res.render('kube/config/namespaces', {
                pageTitle: 'Namespaces',
                currentPage: 'namespaces',
                user: req.session.user || { name: req.session.userName },
                namespaces,
                clusterCount: 0,
                alertCount: 0
            });
        } catch (error) {
            console.error('Kube namespaces error:', error);
            req.flash('error', 'Error loading namespaces');
            res.redirect('/kube/dashboard');
        }
    },

    // Helm Charts
    helmCharts: async (req, res) => {
        try {
            let charts = [];
            res.render('kube/helm/charts', {
                pageTitle: 'Helm Charts',
                currentPage: 'helm-charts',
                user: req.session.user || { name: req.session.userName },
                charts,
                clusterCount: 0,
                alertCount: 0
            });
        } catch (error) {
            console.error('Kube helm charts error:', error);
            req.flash('error', 'Error loading charts');
            res.redirect('/kube/dashboard');
        }
    },

    // Helm Releases
    helmReleases: async (req, res) => {
        try {
            let releases = [];
            res.render('kube/helm/releases', {
                pageTitle: 'Helm Releases',
                currentPage: 'helm-releases',
                user: req.session.user || { name: req.session.userName },
                releases,
                clusterCount: 0,
                alertCount: 0
            });
        } catch (error) {
            console.error('Kube helm releases error:', error);
            req.flash('error', 'Error loading releases');
            res.redirect('/kube/dashboard');
        }
    },

    // Monitoring Metrics
    metrics: async (req, res) => {
        try {
            res.render('kube/monitoring/metrics', {
                pageTitle: 'Metrics',
                currentPage: 'metrics',
                user: req.session.user || { name: req.session.userName },
                clusterCount: 0,
                alertCount: 0
            });
        } catch (error) {
            console.error('Kube metrics error:', error);
            req.flash('error', 'Error loading metrics');
            res.redirect('/kube/dashboard');
        }
    },

    // Monitoring Logs
    logs: async (req, res) => {
        try {
            res.render('kube/monitoring/logs', {
                pageTitle: 'Logs',
                currentPage: 'logs',
                user: req.session.user || { name: req.session.userName },
                clusterCount: 0,
                alertCount: 0
            });
        } catch (error) {
            console.error('Kube logs error:', error);
            req.flash('error', 'Error loading logs');
            res.redirect('/kube/dashboard');
        }
    },

    // Monitoring Alerts
    alerts: async (req, res) => {
        try {
            let alerts = [];
            res.render('kube/monitoring/alerts', {
                pageTitle: 'Alerts',
                currentPage: 'alerts',
                user: req.session.user || { name: req.session.userName },
                alerts,
                clusterCount: 0,
                alertCount: 0
            });
        } catch (error) {
            console.error('Kube alerts error:', error);
            req.flash('error', 'Error loading alerts');
            res.redirect('/kube/dashboard');
        }
    },

    // Integrations - Rancher
    rancher: async (req, res) => {
        try {
            // Load integration settings
            const integration = await rancherService.loadIntegration();
            let clusters = [];

            // If connected, try to get clusters
            if (integration) {
                try {
                    const rancherClusters = await rancherService.getClusters();

                    // Check which clusters are already imported
                    const [importedRows] = await db.query(
                        'SELECT rancher_cluster_id FROM kube_clusters WHERE rancher_cluster_id IS NOT NULL'
                    );
                    const importedIds = importedRows.map(r => r.rancher_cluster_id);

                    clusters = rancherClusters.map(c => ({
                        ...c,
                        imported: importedIds.includes(c.id)
                    }));
                } catch (e) {
                    console.log('Could not fetch clusters:', e.message);
                }
            }

            res.render('kube/integrations/rancher', {
                pageTitle: 'Rancher Integration',
                currentPage: 'rancher',
                user: req.session.user || { name: req.session.userName },
                clusterCount: 0,
                alertCount: 0,
                integration,
                clusters
            });
        } catch (error) {
            console.error('Kube rancher error:', error);
            req.flash('error', 'Error loading Rancher');
            res.redirect('/kube/dashboard');
        }
    },

    // Rancher - Test Connection
    rancherTest: async (req, res) => {
        try {
            const { apiUrl, apiToken } = req.body;

            if (!apiUrl || !apiToken) {
                return res.json({ success: false, message: 'API URL and Token are required' });
            }

            const result = await rancherService.testConnection(apiUrl, apiToken);
            res.json(result);
        } catch (error) {
            console.error('Rancher test error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Rancher - Save Connection
    rancherConnect: async (req, res) => {
        try {
            const { apiUrl, apiToken } = req.body;

            if (!apiUrl || !apiToken) {
                return res.json({ success: false, message: 'API URL and Token are required' });
            }

            // Test connection first
            const testResult = await rancherService.testConnection(apiUrl, apiToken);
            if (!testResult.success) {
                return res.json({ success: false, message: 'Connection test failed: ' + testResult.message });
            }

            // Save integration
            await rancherService.saveIntegration(apiUrl, apiToken);

            res.json({ success: true, message: 'Rancher connection saved successfully' });
        } catch (error) {
            console.error('Rancher connect error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Rancher - Get Clusters
    rancherClusters: async (req, res) => {
        try {
            // Load integration
            const integration = await rancherService.loadIntegration();
            if (!integration) {
                return res.json({ success: false, message: 'Rancher not configured' });
            }

            // Get clusters from Rancher
            const clusters = await rancherService.getClusters();

            // Check which are imported
            const [importedRows] = await db.query(
                'SELECT rancher_cluster_id FROM kube_clusters WHERE rancher_cluster_id IS NOT NULL'
            );
            const importedIds = importedRows.map(r => r.rancher_cluster_id);

            const clustersWithStatus = clusters.map(c => ({
                ...c,
                imported: importedIds.includes(c.id)
            }));

            res.json({ success: true, clusters: clustersWithStatus });
        } catch (error) {
            console.error('Rancher clusters error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Rancher - Import Cluster
    rancherImport: async (req, res) => {
        try {
            const { clusterId } = req.params;

            // Load integration
            const integration = await rancherService.loadIntegration();
            if (!integration) {
                return res.json({ success: false, message: 'Rancher not configured' });
            }

            // Import the cluster
            const result = await rancherService.importCluster(clusterId);
            res.json(result);
        } catch (error) {
            console.error('Rancher import error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Rancher - Sync All Clusters
    rancherSync: async (req, res) => {
        try {
            // Load integration
            const integration = await rancherService.loadIntegration();
            if (!integration) {
                return res.json({ success: false, message: 'Rancher not configured' });
            }

            // Sync all clusters
            const results = await rancherService.syncAllClusters();
            res.json({ success: true, results });
        } catch (error) {
            console.error('Rancher sync error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Integrations - ArgoCD
    argocd: async (req, res) => {
        try {
            // Load integration settings
            const integration = await argoCDService.loadIntegration();
            let applications = [];

            // If connected, try to get applications
            if (integration) {
                try {
                    applications = await argoCDService.getApplications();
                } catch (e) {
                    console.log('Could not fetch applications:', e.message);
                }
            }

            res.render('kube/integrations/argocd', {
                pageTitle: 'ArgoCD Integration',
                currentPage: 'argocd',
                user: req.session.user || { name: req.session.userName },
                clusterCount: 0,
                alertCount: 0,
                integration,
                applications
            });
        } catch (error) {
            console.error('Kube argocd error:', error);
            req.flash('error', 'Error loading ArgoCD');
            res.redirect('/kube/dashboard');
        }
    },

    // ArgoCD - Test Connection
    argocdTest: async (req, res) => {
        try {
            const { apiUrl, apiToken } = req.body;

            if (!apiUrl || !apiToken) {
                return res.json({ success: false, message: 'API URL and Token are required' });
            }

            const result = await argoCDService.testConnection(apiUrl, apiToken);
            res.json(result);
        } catch (error) {
            console.error('ArgoCD test error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // ArgoCD - Save Connection
    argocdConnect: async (req, res) => {
        try {
            const { apiUrl, apiToken } = req.body;

            if (!apiUrl || !apiToken) {
                return res.json({ success: false, message: 'API URL and Token are required' });
            }

            // Test connection first
            const testResult = await argoCDService.testConnection(apiUrl, apiToken);
            if (!testResult.success) {
                return res.json({ success: false, message: 'Connection test failed: ' + testResult.message });
            }

            // Save integration
            await argoCDService.saveIntegration(apiUrl, apiToken);

            res.json({ success: true, message: 'ArgoCD connection saved successfully' });
        } catch (error) {
            console.error('ArgoCD connect error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // ArgoCD - Get Applications
    argocdApplications: async (req, res) => {
        try {
            const integration = await argoCDService.loadIntegration();
            if (!integration) {
                return res.json({ success: false, message: 'ArgoCD not configured' });
            }

            const applications = await argoCDService.getApplications();
            res.json({ success: true, applications });
        } catch (error) {
            console.error('ArgoCD applications error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // ArgoCD - Get Single Application
    argocdApplication: async (req, res) => {
        try {
            const { name } = req.params;

            const integration = await argoCDService.loadIntegration();
            if (!integration) {
                return res.json({ success: false, message: 'ArgoCD not configured' });
            }

            const application = await argoCDService.getApplication(name);
            res.json({ success: true, application });
        } catch (error) {
            console.error('ArgoCD application error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // ArgoCD - Sync Application
    argocdSync: async (req, res) => {
        try {
            const { name } = req.params;

            const integration = await argoCDService.loadIntegration();
            if (!integration) {
                return res.json({ success: false, message: 'ArgoCD not configured' });
            }

            const result = await argoCDService.syncApplication(name);
            res.json({ success: true, result });
        } catch (error) {
            console.error('ArgoCD sync error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // ArgoCD - Refresh Application
    argocdRefresh: async (req, res) => {
        try {
            const { name } = req.params;

            const integration = await argoCDService.loadIntegration();
            if (!integration) {
                return res.json({ success: false, message: 'ArgoCD not configured' });
            }

            const result = await argoCDService.refreshApplication(name);
            res.json({ success: true, result });
        } catch (error) {
            console.error('ArgoCD refresh error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    // Settings
    settings: async (req, res) => {
        try {
            res.render('kube/settings/index', {
                pageTitle: 'Settings',
                currentPage: 'settings',
                user: req.session.user || { name: req.session.userName },
                clusterCount: 0,
                alertCount: 0
            });
        } catch (error) {
            console.error('Kube settings error:', error);
            req.flash('error', 'Error loading settings');
            res.redirect('/kube/dashboard');
        }
    },

    // Kubeconfig Export
    kubeconfig: async (req, res) => {
        try {
            let clusters = [];
            try {
                const [rows] = await db.query(`SELECT id, name FROM kube_clusters WHERE is_active = TRUE`);
                clusters = rows;
            } catch (e) {
                clusters = [];
            }

            res.render('kube/settings/kubeconfig', {
                pageTitle: 'Kubeconfig Export',
                currentPage: 'kubeconfig',
                user: req.session.user || { name: req.session.userName },
                clusters,
                clusterCount: clusters.length,
                alertCount: 0
            });
        } catch (error) {
            console.error('Kube kubeconfig error:', error);
            req.flash('error', 'Error loading kubeconfig');
            res.redirect('/kube/dashboard');
        }
    },

    // ==================== Container Registry ====================

    // Registry Page
    registry: async (req, res) => {
        try {
            const result = await registryService.getRegistries();
            const registries = result.success ? result.data : [];

            res.render('kube/integrations/registry', {
                pageTitle: 'Container Registry',
                currentPage: 'registry',
                user: req.session.user || { name: req.session.userName },
                clusterCount: 0,
                alertCount: 0,
                registries
            });
        } catch (error) {
            console.error('Registry page error:', error);
            req.flash('error', 'Error loading registries');
            res.redirect('/kube/dashboard');
        }
    },

    // Registry - Get All (API)
    registryList: async (req, res) => {
        try {
            const result = await registryService.getRegistries();
            res.json(result);
        } catch (error) {
            console.error('Registry list error:', error);
            res.json({ success: false, error: error.message });
        }
    },

    // Registry - Test Connection
    registryTest: async (req, res) => {
        try {
            const { type, url, username, password, access_token } = req.body;

            if (!type) {
                return res.json({ success: false, error: 'Registry type is required' });
            }

            const registry = { type, url, username, password, access_token };
            const result = await registryService.testConnection(registry);
            res.json(result);
        } catch (error) {
            console.error('Registry test error:', error);
            res.json({ success: false, error: error.message });
        }
    },

    // Registry - Add/Save
    registryAdd: async (req, res) => {
        try {
            const registryData = {
                name: req.body.name,
                type: req.body.type,
                url: req.body.url,
                username: req.body.username,
                password: req.body.password,
                access_token: req.body.access_token,
                dockerhub_namespace: req.body.dockerhub_namespace,
                harbor_project: req.body.harbor_project,
                aws_region: req.body.aws_region,
                aws_account_id: req.body.aws_account_id,
                is_active: req.body.is_active !== false,
                created_by: req.session.userId
            };

            // Test connection first
            const testResult = await registryService.testConnection(registryData);
            if (!testResult.success) {
                return res.json({ success: false, error: 'Connection test failed: ' + testResult.error });
            }

            // Save registry
            const saveResult = await registryService.saveRegistry(registryData);
            if (!saveResult.success) {
                return res.json({ success: false, error: saveResult.error });
            }

            // Update status to connected
            await registryService.updateRegistryStatus(saveResult.id, 'connected');

            res.json({ success: true, message: 'Registry added successfully', id: saveResult.id });
        } catch (error) {
            console.error('Registry add error:', error);
            res.json({ success: false, error: error.message });
        }
    },

    // Registry - Delete
    registryDelete: async (req, res) => {
        try {
            const { id } = req.params;
            const result = await registryService.deleteRegistry(id);
            res.json(result);
        } catch (error) {
            console.error('Registry delete error:', error);
            res.json({ success: false, error: error.message });
        }
    },

    // Registry - Set Default
    registrySetDefault: async (req, res) => {
        try {
            const { id } = req.params;
            const result = await registryService.setDefaultRegistry(id);
            res.json(result);
        } catch (error) {
            console.error('Registry set default error:', error);
            res.json({ success: false, error: error.message });
        }
    },

    // Registry - Refresh/Check Connection
    registryRefresh: async (req, res) => {
        try {
            const { id } = req.params;

            const registryResult = await registryService.getRegistryById(id);
            if (!registryResult.success) {
                return res.json({ success: false, error: 'Registry not found' });
            }

            const testResult = await registryService.testConnection(registryResult.data);

            if (testResult.success) {
                await registryService.updateRegistryStatus(id, 'connected');
            } else {
                await registryService.updateRegistryStatus(id, 'error', testResult.error);
            }

            res.json(testResult);
        } catch (error) {
            console.error('Registry refresh error:', error);
            res.json({ success: false, error: error.message });
        }
    },

    // Registry - Get Repositories
    registryRepositories: async (req, res) => {
        try {
            const { id } = req.params;
            const { page = 1, pageSize = 25 } = req.query;

            const registryResult = await registryService.getRegistryById(id);
            if (!registryResult.success) {
                return res.json({ success: false, error: 'Registry not found' });
            }

            const registry = registryResult.data;
            let result;

            switch (registry.type) {
                case 'dockerhub':
                    result = await registryService.getDockerHubRepositories(registry, page, pageSize);
                    break;
                case 'harbor':
                    result = await registryService.getHarborProjects(registry, page, pageSize);
                    break;
                default:
                    result = { success: false, error: 'Repository listing not supported for this registry type' };
            }

            res.json(result);
        } catch (error) {
            console.error('Registry repositories error:', error);
            res.json({ success: false, error: error.message });
        }
    },

    // Registry - Get Tags
    registryTags: async (req, res) => {
        try {
            const { id, repository } = req.params;
            const { page = 1, pageSize = 25 } = req.query;

            const registryResult = await registryService.getRegistryById(id);
            if (!registryResult.success) {
                return res.json({ success: false, error: 'Registry not found' });
            }

            const registry = registryResult.data;
            let result;

            switch (registry.type) {
                case 'dockerhub':
                    result = await registryService.getDockerHubTags(registry, repository, page, pageSize);
                    break;
                case 'harbor':
                    result = await registryService.getHarborRepositories(registry, repository, page, pageSize);
                    break;
                default:
                    result = { success: false, error: 'Tag listing not supported for this registry type' };
            }

            res.json(result);
        } catch (error) {
            console.error('Registry tags error:', error);
            res.json({ success: false, error: error.message });
        }
    }
};

module.exports = kubeController;
