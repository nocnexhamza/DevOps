const express = require('express');
const router = express.Router();
const kubeController = require('../controllers/kubeController');
const k8sManagerController = require('../controllers/k8sManagerController');
const helmController = require('../controllers/helmController');
const gitopsController = require('../controllers/gitopsController');
const clientK8sController = require('../controllers/client/clientK8sController');
const { hasK8sAssignment, hasK8sFeature } = require('../middleware/k8sAuth');
const K8sOAuthService = require('../services/k8sOAuthService');
const db = require('../config/database');

// Auth middleware - require admin authentication
const isAdminAuthenticated = (req, res, next) => {
    if (req.session && req.session.userId && ['admin', 'super_admin', 'technical'].includes(req.session.role)) {
        return next();
    }
    req.flash('error', 'Access denied. Admin privileges required.');
    res.redirect('/admin/login');
};

// Client authentication - require client login
const isClientAuthenticated = (req, res, next) => {
    if (req.session && req.session.userId) {
        return next();
    }
    req.flash('error', 'Please login to access Kubernetes');
    res.redirect('/client/login');
};

// Check if client has K8s assignment (without redirect - for landing page)
const checkK8sAssignment = async (req, res, next) => {
    try {
        if (!req.session || !req.session.userId) {
            req.hasK8sAssignment = false;
            return next();
        }

        const [assignments] = await db.query(`
            SELECT a.*, t.name as tier_name, t.tier_type
            FROM client_k8s_assignments a
            JOIN k8s_hosting_tiers t ON a.tier_id = t.id
            WHERE a.client_id = ? AND a.status = 'active'
            LIMIT 1
        `, [req.session.userId]);

        req.hasK8sAssignment = assignments.length > 0;
        if (assignments.length > 0) {
            req.k8sAssignment = assignments[0];
        }
        next();
    } catch (error) {
        req.hasK8sAssignment = false;
        next();
    }
};

// ==================== LANDING PAGE ====================
// Smart routing based on user type
router.get('/', checkK8sAssignment, (req, res) => {
    // If admin - go to admin dashboard
    if (req.session && req.session.userId && ['admin', 'super_admin', 'technical'].includes(req.session.role)) {
        return res.redirect('/kube/dashboard');
    }

    // If client with K8s assignment - go to client dashboard
    if (req.hasK8sAssignment) {
        return res.redirect('/kube/client/dashboard');
    }

    // If logged in client without assignment - show no-access page
    if (req.session && req.session.userId) {
        return res.render('kube/client/no-access', {
            pageTitle: 'Kubernetes Access',
            currentPage: 'kubernetes',
            user: req.session
        });
    }

    // Not logged in - show login options with OAuth providers
    K8sOAuthService.getEnabledProviders().then(result => {
        res.render('kube/landing', {
            pageTitle: 'Kubernetes Portal',
            currentPage: 'kubernetes',
            oauthProviders: result.success ? result.data : []
        });
    }).catch(() => {
        res.render('kube/landing', {
            pageTitle: 'Kubernetes Portal',
            currentPage: 'kubernetes',
            oauthProviders: []
        });
    });
});

// ==================== OAUTH SSO ROUTES ====================

// SSO Login page
router.get('/sso/login', async (req, res) => {
    try {
        const result = await K8sOAuthService.getEnabledProviders();
        res.render('kube/sso/login', {
            pageTitle: 'SSO Login - Kubernetes',
            currentPage: 'kubernetes',
            providers: result.success ? result.data : [],
            error: req.query.error
        });
    } catch (error) {
        res.render('kube/sso/login', {
            pageTitle: 'SSO Login - Kubernetes',
            currentPage: 'kubernetes',
            providers: [],
            error: 'Failed to load SSO providers'
        });
    }
});

// Initiate OAuth flow
router.get('/sso/auth/:provider', async (req, res) => {
    try {
        const { provider } = req.params;
        const redirectUri = `${req.protocol}://${req.get('host')}/kube/sso/callback/${provider}`;

        const result = await K8sOAuthService.getAuthorizationUrl(provider, redirectUri);

        if (!result.success) {
            return res.redirect(`/kube/sso/login?error=${encodeURIComponent(result.error)}`);
        }

        // Store state in session for verification
        req.session.oauthState = result.state;
        req.session.oauthProvider = provider;

        res.redirect(result.url);
    } catch (error) {
        res.redirect(`/kube/sso/login?error=${encodeURIComponent(error.message)}`);
    }
});

// OAuth callback
router.get('/sso/callback/:provider', async (req, res) => {
    try {
        const { provider } = req.params;
        const { code, state, error } = req.query;

        // Check for OAuth error
        if (error) {
            return res.redirect(`/kube/sso/login?error=${encodeURIComponent(error)}`);
        }

        // Verify state
        if (state !== req.session.oauthState) {
            return res.redirect('/kube/sso/login?error=Invalid+state+parameter');
        }

        const redirectUri = `${req.protocol}://${req.get('host')}/kube/sso/callback/${provider}`;

        // Exchange code for tokens
        const tokenResult = await K8sOAuthService.exchangeCodeForToken(provider, code, redirectUri);
        if (!tokenResult.success) {
            return res.redirect(`/kube/sso/login?error=${encodeURIComponent(tokenResult.error)}`);
        }

        // Get user info
        const userResult = await K8sOAuthService.getUserInfo(provider, tokenResult.data.access_token);
        if (!userResult.success) {
            return res.redirect(`/kube/sso/login?error=${encodeURIComponent(userResult.error)}`);
        }

        const userInfo = userResult.data;

        // Find client by email
        const clientResult = await K8sOAuthService.findClientByEmail(userInfo.email);
        if (!clientResult.success) {
            return res.redirect(`/kube/sso/login?error=${encodeURIComponent('No account found with email: ' + userInfo.email)}`);
        }

        const client = clientResult.data;

        // Check if client has K8s assignment
        if (!client.assignment_id) {
            return res.redirect(`/kube/sso/login?error=${encodeURIComponent('No Kubernetes access assigned to your account')}`);
        }

        // Link OAuth to client
        await K8sOAuthService.linkOAuthToClient(client.id, provider, {
            access_token: tokenResult.data.access_token,
            refresh_token: tokenResult.data.refresh_token,
            expires_in: tokenResult.data.expires_in,
            user_info: userInfo
        });

        // Create session
        req.session.userId = client.id;
        req.session.userName = client.full_name;
        req.session.userEmail = client.email;
        req.session.role = 'client';
        req.session.ssoProvider = provider;

        // Clear OAuth state
        delete req.session.oauthState;
        delete req.session.oauthProvider;

        // Redirect to K8s dashboard
        res.redirect('/kube/client/dashboard');
    } catch (error) {
        console.error('OAuth callback error:', error);
        res.redirect(`/kube/sso/login?error=${encodeURIComponent(error.message)}`);
    }
});

// Disconnect OAuth
router.post('/sso/disconnect', isClientAuthenticated, async (req, res) => {
    try {
        await K8sOAuthService.disconnectOAuth(req.session.userId);
        delete req.session.ssoProvider;
        res.json({ success: true });
    } catch (error) {
        res.json({ success: false, error: error.message });
    }
});

// Get OAuth status (API)
router.get('/sso/status', isClientAuthenticated, async (req, res) => {
    try {
        const result = await K8sOAuthService.getClientOAuthStatus(req.session.userId);
        res.json(result);
    } catch (error) {
        res.json({ success: false, error: error.message });
    }
});

// ==================== CLIENT ROUTES ====================
// Client K8s Dashboard
router.get('/client/dashboard', isClientAuthenticated, hasK8sAssignment, clientK8sController.dashboard);

// Client Pods
router.get('/client/pods', isClientAuthenticated, hasK8sAssignment, clientK8sController.pods);
router.get('/client/pods/:name', isClientAuthenticated, hasK8sAssignment, clientK8sController.podDetail);
router.get('/client/pods/:name/logs', isClientAuthenticated, hasK8sAssignment, hasK8sFeature('log_streaming'), clientK8sController.podLogs);
router.post('/client/pods/:name/delete', isClientAuthenticated, hasK8sAssignment, clientK8sController.podDelete);

// Client Deployments
router.get('/client/deployments', isClientAuthenticated, hasK8sAssignment, clientK8sController.deployments);
router.post('/client/deployments/:name/scale', isClientAuthenticated, hasK8sAssignment, clientK8sController.scaleDeployment);
router.post('/client/deployments/:name/delete', isClientAuthenticated, hasK8sAssignment, clientK8sController.deploymentDelete);

// Client Services
router.get('/client/services', isClientAuthenticated, hasK8sAssignment, clientK8sController.services);
router.post('/client/services/:name/delete', isClientAuthenticated, hasK8sAssignment, clientK8sController.serviceDelete);

// Client Deploy
router.get('/client/deploy', isClientAuthenticated, hasK8sAssignment, clientK8sController.deploy);
router.post('/client/deploy/template', isClientAuthenticated, hasK8sAssignment, clientK8sController.deployFromTemplate);
router.post('/client/deploy/yaml', isClientAuthenticated, hasK8sAssignment, clientK8sController.deployFromYaml);

// Client Events & Metrics
router.get('/client/events', isClientAuthenticated, hasK8sAssignment, clientK8sController.events);
router.get('/client/metrics', isClientAuthenticated, hasK8sAssignment, hasK8sFeature('metrics_access'), clientK8sController.metrics);

// Client Access
router.get('/client/access', isClientAuthenticated, hasK8sAssignment, clientK8sController.access);
router.get('/client/access/kubeconfig', isClientAuthenticated, hasK8sAssignment, hasK8sFeature('kubectl_access'), clientK8sController.downloadKubeconfig);

// Client API endpoints
router.get('/client/api/pods', isClientAuthenticated, hasK8sAssignment, clientK8sController.apiPods);
router.get('/client/api/deployments', isClientAuthenticated, hasK8sAssignment, clientK8sController.apiDeployments);
router.get('/client/api/services', isClientAuthenticated, hasK8sAssignment, clientK8sController.apiServices);
router.get('/client/api/events', isClientAuthenticated, hasK8sAssignment, clientK8sController.apiEvents);
router.get('/client/api/usage', isClientAuthenticated, hasK8sAssignment, clientK8sController.apiUsage);

// Client Backups
router.get('/client/backups', isClientAuthenticated, hasK8sAssignment, clientK8sController.backups);
router.post('/client/backups/create', isClientAuthenticated, hasK8sAssignment, clientK8sController.createBackup);
router.get('/client/backups/:id', isClientAuthenticated, hasK8sAssignment, clientK8sController.backupDetail);
router.post('/client/backups/:id/restore', isClientAuthenticated, hasK8sAssignment, clientK8sController.restoreBackup);
router.get('/client/backups/:id/download', isClientAuthenticated, hasK8sAssignment, clientK8sController.downloadBackup);
router.delete('/client/backups/:id', isClientAuthenticated, hasK8sAssignment, clientK8sController.deleteBackup);
router.post('/client/backups/schedule', isClientAuthenticated, hasK8sAssignment, clientK8sController.configureBackupSchedule);

// Client App Templates
router.get('/client/templates', isClientAuthenticated, hasK8sAssignment, clientK8sController.templates);
router.get('/client/templates/history', isClientAuthenticated, hasK8sAssignment, clientK8sController.deploymentHistory);
router.get('/client/templates/:slug', isClientAuthenticated, hasK8sAssignment, clientK8sController.templateDetail);
router.post('/client/templates/:slug/deploy', isClientAuthenticated, hasK8sAssignment, clientK8sController.deployTemplate);

// ==================== ADMIN ROUTES ====================
// Apply admin auth to all non-client routes
router.use((req, res, next) => {
    // Skip auth for client routes (already handled above)
    if (req.path.startsWith('/client')) {
        return next();
    }
    // Apply admin auth
    isAdminAuthenticated(req, res, next);
});

// Admin Dashboard
router.get('/dashboard', kubeController.dashboard);

// Clusters
router.get('/clusters', kubeController.clusters);
router.get('/clusters/add', kubeController.addCluster);
router.post('/clusters/add', kubeController.saveCluster);

// Workloads
router.get('/deployments', kubeController.deployments);
router.get('/pods', kubeController.pods);
router.get('/statefulsets', (req, res) => res.render('kube/workloads/statefulsets', {
    pageTitle: 'StatefulSets', currentPage: 'statefulsets',
    user: req.session.user || { name: req.session.userName },
    clusterCount: 0, alertCount: 0, statefulsets: []
}));
router.get('/daemonsets', (req, res) => res.render('kube/workloads/daemonsets', {
    pageTitle: 'DaemonSets', currentPage: 'daemonsets',
    user: req.session.user || { name: req.session.userName },
    clusterCount: 0, alertCount: 0, daemonsets: []
}));
router.get('/jobs', (req, res) => res.render('kube/workloads/jobs', {
    pageTitle: 'Jobs & CronJobs', currentPage: 'jobs',
    user: req.session.user || { name: req.session.userName },
    clusterCount: 0, alertCount: 0, jobs: []
}));

// Networking
router.get('/services', kubeController.services);
router.get('/ingress', (req, res) => res.render('kube/networking/ingress', {
    pageTitle: 'Ingress', currentPage: 'ingress',
    user: req.session.user || { name: req.session.userName },
    clusterCount: 0, alertCount: 0, ingresses: []
}));
router.get('/network-policies', (req, res) => res.render('kube/networking/policies', {
    pageTitle: 'Network Policies', currentPage: 'network-policies',
    user: req.session.user || { name: req.session.userName },
    clusterCount: 0, alertCount: 0, policies: []
}));

// Storage
router.get('/volumes', (req, res) => res.render('kube/storage/volumes', {
    pageTitle: 'Persistent Volumes', currentPage: 'volumes',
    user: req.session.user || { name: req.session.userName },
    clusterCount: 0, alertCount: 0, volumes: []
}));
router.get('/storage-classes', (req, res) => res.render('kube/storage/classes', {
    pageTitle: 'Storage Classes', currentPage: 'storage-classes',
    user: req.session.user || { name: req.session.userName },
    clusterCount: 0, alertCount: 0, storageClasses: []
}));

// Config
router.get('/configmaps', (req, res) => res.render('kube/config/configmaps', {
    pageTitle: 'ConfigMaps', currentPage: 'configmaps',
    user: req.session.user || { name: req.session.userName },
    clusterCount: 0, alertCount: 0, configmaps: []
}));
router.get('/secrets', (req, res) => res.render('kube/config/secrets', {
    pageTitle: 'Secrets', currentPage: 'secrets',
    user: req.session.user || { name: req.session.userName },
    clusterCount: 0, alertCount: 0, secrets: []
}));
router.get('/namespaces', kubeController.namespaces);

// RBAC
router.get('/rbac/roles', (req, res) => res.render('kube/rbac/roles', {
    pageTitle: 'Roles & Bindings', currentPage: 'roles',
    user: req.session.user || { name: req.session.userName },
    clusterCount: 0, alertCount: 0, roles: []
}));
router.get('/rbac/service-accounts', (req, res) => res.render('kube/rbac/service-accounts', {
    pageTitle: 'Service Accounts', currentPage: 'service-accounts',
    user: req.session.user || { name: req.session.userName },
    clusterCount: 0, alertCount: 0, serviceAccounts: []
}));

// Monitoring
router.get('/monitoring/metrics', kubeController.metrics);
router.get('/monitoring/logs', kubeController.logs);
router.get('/monitoring/alerts', kubeController.alerts);
router.get('/monitoring/events', (req, res) => res.render('kube/monitoring/events', {
    pageTitle: 'Events', currentPage: 'events',
    user: req.session.user || { name: req.session.userName },
    clusterCount: 0, alertCount: 0, events: []
}));

// Helm - Repositories
router.get('/helm/repositories', helmController.repositories);
router.post('/helm/repositories/add', helmController.addRepository);
router.post('/helm/repositories/validate', helmController.validateRepository);
router.post('/helm/repositories/:id/update', helmController.updateRepository);
router.delete('/helm/repositories/:id', helmController.deleteRepository);

// Helm - Charts
router.get('/helm/charts', helmController.charts);
router.get('/helm/charts/api', helmController.getCharts);
router.get('/helm/charts/search', helmController.searchCharts);
router.get('/helm/charts/:id', helmController.chartDetails);

// Helm - Releases
router.get('/helm/releases', helmController.releases);
router.post('/helm/releases/install', helmController.installChart);
router.get('/helm/releases/:id', helmController.releaseDetails);
router.delete('/helm/releases/:id', helmController.uninstallRelease);

// Integrations - Rancher
router.get('/integrations/rancher', kubeController.rancher);
router.post('/integrations/rancher/test', kubeController.rancherTest);
router.post('/integrations/rancher/connect', kubeController.rancherConnect);
router.get('/integrations/rancher/clusters', kubeController.rancherClusters);
router.post('/integrations/rancher/import/:clusterId', kubeController.rancherImport);
router.post('/integrations/rancher/sync', kubeController.rancherSync);

// Integrations - ArgoCD
router.get('/integrations/argocd', kubeController.argocd);
router.post('/integrations/argocd/test', kubeController.argocdTest);
router.post('/integrations/argocd/connect', kubeController.argocdConnect);
router.get('/integrations/argocd/applications', kubeController.argocdApplications);
router.get('/integrations/argocd/applications/:name', kubeController.argocdApplication);
router.post('/integrations/argocd/applications/:name/sync', kubeController.argocdSync);
router.post('/integrations/argocd/applications/:name/refresh', kubeController.argocdRefresh);

// Integrations - Registry
router.get('/integrations/registry', kubeController.registry);
router.get('/integrations/registry/list', kubeController.registryList);
router.post('/integrations/registry/test', kubeController.registryTest);
router.post('/integrations/registry/add', kubeController.registryAdd);
router.delete('/integrations/registry/:id', kubeController.registryDelete);
router.post('/integrations/registry/:id/default', kubeController.registrySetDefault);
router.post('/integrations/registry/:id/refresh', kubeController.registryRefresh);
router.get('/integrations/registry/:id/repositories', kubeController.registryRepositories);
router.get('/integrations/registry/:id/tags/:repository', kubeController.registryTags);

// Integrations - GitOps
router.get('/integrations/gitops', gitopsController.dashboard);

// GitOps Repositories
router.get('/gitops/repositories', gitopsController.getRepositories);
router.get('/gitops/repositories/:id', gitopsController.getRepository);
router.post('/gitops/repositories/add', gitopsController.addRepository);
router.post('/gitops/repositories/test', gitopsController.testConnection);
router.put('/gitops/repositories/:id', gitopsController.updateRepository);
router.delete('/gitops/repositories/:id', gitopsController.deleteRepository);
router.post('/gitops/repositories/:id/sync', gitopsController.syncRepository);

// GitOps Applications
router.get('/gitops/applications', gitopsController.getApplications);
router.get('/gitops/applications/:id', gitopsController.getApplication);
router.post('/gitops/applications/create', gitopsController.createApplication);
router.put('/gitops/applications/:id', gitopsController.updateApplication);
router.delete('/gitops/applications/:id', gitopsController.deleteApplication);
router.post('/gitops/applications/:id/sync', gitopsController.syncApplication);
router.get('/gitops/applications/:id/history', gitopsController.getSyncHistory);

// GitOps Webhooks
router.post('/gitops/webhooks/github/:id', gitopsController.webhookGithub);
router.post('/gitops/webhooks/gitlab/:id', gitopsController.webhookGitlab);

// ==================== K8s Manager (EKS + Self-Hosted) ====================

// K8s Manager Dashboard
router.get('/k8s-manager', k8sManagerController.dashboard);

// AWS Credentials
router.get('/k8s-manager/aws-credentials', k8sManagerController.awsCredentials);
router.post('/k8s-manager/aws-credentials/test', k8sManagerController.awsCredentialsTest);
router.post('/k8s-manager/aws-credentials/save', k8sManagerController.awsCredentialsSave);
router.delete('/k8s-manager/aws-credentials/:id', k8sManagerController.awsCredentialsDelete);
router.post('/k8s-manager/aws-credentials/:id/validate', k8sManagerController.awsCredentialsValidate);

// EKS Clusters
router.get('/k8s-manager/eks', k8sManagerController.eksClusters);
router.post('/k8s-manager/eks/sync', k8sManagerController.eksSync);
router.get('/k8s-manager/eks/vpcs', k8sManagerController.eksGetVPCs);
router.get('/k8s-manager/eks/subnets', k8sManagerController.eksGetSubnets);
router.get('/k8s-manager/eks/security-groups', k8sManagerController.eksGetSecurityGroups);
router.post('/k8s-manager/eks/create', k8sManagerController.eksCreateCluster);
router.post('/k8s-manager/eks/delete', k8sManagerController.eksDeleteCluster);
router.get('/k8s-manager/eks/describe', k8sManagerController.eksDescribeCluster);

// EKS Node Groups
router.get('/k8s-manager/eks/:clusterId/nodegroups', k8sManagerController.eksNodeGroups);
router.post('/k8s-manager/eks/nodegroups/create', k8sManagerController.eksCreateNodeGroup);
router.post('/k8s-manager/eks/nodegroups/scale', k8sManagerController.eksScaleNodeGroup);
router.post('/k8s-manager/eks/nodegroups/delete', k8sManagerController.eksDeleteNodeGroup);

// Self-Hosted Clusters (k3s/kubeadm)
router.get('/k8s-manager/selfhosted', k8sManagerController.selfhostedClusters);
router.get('/k8s-manager/selfhosted/:id/view', k8sManagerController.selfhostedClusterDetail);
router.post('/k8s-manager/selfhosted/create', k8sManagerController.selfhostedCreate);
router.post('/k8s-manager/selfhosted/install-master', k8sManagerController.selfhostedInstallMaster);
router.post('/k8s-manager/selfhosted/:clusterId/add-node', k8sManagerController.selfhostedAddNode);
router.post('/k8s-manager/selfhosted/join-node', k8sManagerController.selfhostedJoinNode);
router.get('/k8s-manager/selfhosted/:clusterId/nodes', k8sManagerController.selfhostedGetNodes);
router.delete('/k8s-manager/selfhosted/nodes/:nodeId', k8sManagerController.selfhostedRemoveNode);
router.delete('/k8s-manager/selfhosted/:id', k8sManagerController.selfhostedDelete);
router.get('/k8s-manager/selfhosted/:id/kubeconfig', k8sManagerController.selfhostedGetKubeconfig);
router.post('/k8s-manager/selfhosted/import', k8sManagerController.selfhostedImport);

// Kubeadm specific routes
router.get('/k8s-manager/selfhosted/kubeadm-options', k8sManagerController.getKubeadmOptions);
router.post('/k8s-manager/selfhosted/test-ssh', k8sManagerController.selfhostedTestSSH);
router.post('/k8s-manager/selfhosted/check-requirements', k8sManagerController.selfhostedCheckRequirements);
router.post('/k8s-manager/selfhosted/server-info', k8sManagerController.selfhostedGetServerInfo);
router.post('/k8s-manager/selfhosted/install-kubeadm-master', k8sManagerController.selfhostedInstallKubeadmMaster);
router.post('/k8s-manager/selfhosted/install-kubeadm-worker', k8sManagerController.selfhostedInstallKubeadmWorker);

// Installation Jobs
router.get('/k8s-manager/jobs/:jobId', k8sManagerController.getJobStatus);
router.get('/k8s-manager/clusters/:clusterId/jobs', k8sManagerController.getClusterJobs);

// Templates
router.get('/k8s-manager/templates', k8sManagerController.getTemplates);
router.get('/k8s-manager/templates/:id', k8sManagerController.getTemplate);

// Settings
router.get('/settings', kubeController.settings);
router.get('/kubeconfig', kubeController.kubeconfig);

module.exports = router;
