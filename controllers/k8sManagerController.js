/**
 * Kubernetes Manager Controller
 * Handles both AWS EKS and Self-hosted K8s (k3s/kubeadm)
 */

const awsService = require('../services/awsService');
const eksService = require('../services/eksService');
const selfhostedK8sService = require('../services/selfhostedK8sService');
const db = require('../config/database');

const k8sManagerController = {
    // ==================== MAIN DASHBOARD ====================

    dashboard: async (req, res) => {
        try {
            // Get AWS credentials
            const awsCreds = await awsService.getCredentials();

            // Get EKS clusters
            const eksClusters = await eksService.getClustersFromDb();

            // Get self-hosted clusters
            const selfhostedClusters = await selfhostedK8sService.getClusters();

            // Get regions
            const regions = await awsService.getRegions();

            res.render('kube/k8s-manager/dashboard', {
                pageTitle: 'Kubernetes Manager',
                currentPage: 'k8s-manager',
                user: req.session.user || { name: req.session.userName },
                clusterCount: (eksClusters.data?.length || 0) + (selfhostedClusters.data?.length || 0),
                alertCount: 0,
                awsCredentials: awsCreds.data || [],
                eksClusters: eksClusters.data || [],
                selfhostedClusters: selfhostedClusters.data || [],
                regions: regions.data || []
            });
        } catch (error) {
            console.error('K8s Manager dashboard error:', error);
            req.flash('error', 'Error loading dashboard');
            res.redirect('/kube/dashboard');
        }
    },

    // ==================== AWS CREDENTIALS ====================

    awsCredentials: async (req, res) => {
        try {
            const credentials = await awsService.getCredentials();
            const regions = await awsService.getRegions();

            res.render('kube/k8s-manager/aws-credentials', {
                pageTitle: 'AWS Credentials',
                currentPage: 'aws-credentials',
                user: req.session.user || { name: req.session.userName },
                clusterCount: 0,
                alertCount: 0,
                credentials: credentials.data || [],
                regions: regions.data || []
            });
        } catch (error) {
            console.error('AWS credentials error:', error);
            req.flash('error', 'Error loading credentials');
            res.redirect('/kube/k8s-manager');
        }
    },

    awsCredentialsTest: async (req, res) => {
        try {
            const { accessKeyId, secretAccessKey, region } = req.body;
            const result = await awsService.testCredentials(accessKeyId, secretAccessKey, region);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    awsCredentialsSave: async (req, res) => {
        try {
            const result = await awsService.saveCredentials({
                name: req.body.name,
                description: req.body.description,
                accessKeyId: req.body.accessKeyId,
                secretAccessKey: req.body.secretAccessKey,
                defaultRegion: req.body.defaultRegion,
                createdBy: req.session.userId
            });
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    awsCredentialsDelete: async (req, res) => {
        try {
            const result = await awsService.deleteCredential(req.params.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    awsCredentialsValidate: async (req, res) => {
        try {
            const result = await awsService.validateCredential(req.params.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== EKS CLUSTERS ====================

    eksClusters: async (req, res) => {
        try {
            const credentials = await awsService.getCredentials();
            const clusters = await eksService.getClustersFromDb();
            const regions = await awsService.getRegions();
            const versions = await eksService.getKubernetesVersions();
            const instanceTypes = await eksService.getInstanceTypes();

            res.render('kube/k8s-manager/eks-clusters', {
                pageTitle: 'EKS Clusters',
                currentPage: 'eks-clusters',
                user: req.session.user || { name: req.session.userName },
                clusterCount: clusters.data?.length || 0,
                alertCount: 0,
                credentials: credentials.data || [],
                clusters: clusters.data || [],
                regions: regions.data || [],
                versions: versions.data || [],
                instanceTypes: instanceTypes.data || []
            });
        } catch (error) {
            console.error('EKS clusters error:', error);
            req.flash('error', 'Error loading EKS clusters');
            res.redirect('/kube/k8s-manager');
        }
    },

    eksSync: async (req, res) => {
        try {
            const { credentialId, region } = req.body;
            const result = await eksService.syncClusters(credentialId, region);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    eksGetVPCs: async (req, res) => {
        try {
            const { credentialId, region } = req.query;
            const result = await eksService.getVPCs(credentialId, region);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    eksGetSubnets: async (req, res) => {
        try {
            const { credentialId, region, vpcId } = req.query;
            const result = await eksService.getSubnets(credentialId, region, vpcId);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    eksGetSecurityGroups: async (req, res) => {
        try {
            const { credentialId, region, vpcId } = req.query;
            const result = await eksService.getSecurityGroups(credentialId, region, vpcId);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    eksCreateCluster: async (req, res) => {
        try {
            const { credentialId, region, ...clusterConfig } = req.body;
            const result = await eksService.createCluster(credentialId, region, clusterConfig);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    eksDeleteCluster: async (req, res) => {
        try {
            const { credentialId, region, clusterName } = req.body;
            const result = await eksService.deleteCluster(credentialId, region, clusterName);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    eksDescribeCluster: async (req, res) => {
        try {
            const { credentialId, region, clusterName } = req.query;
            const result = await eksService.describeCluster(credentialId, region, clusterName);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== EKS NODE GROUPS ====================

    eksNodeGroups: async (req, res) => {
        try {
            const { clusterId } = req.params;
            // Get cluster details and node groups
            res.render('kube/k8s-manager/eks-nodegroups', {
                pageTitle: 'Node Groups',
                currentPage: 'eks-nodegroups',
                user: req.session.user || { name: req.session.userName },
                clusterCount: 0,
                alertCount: 0,
                clusterId
            });
        } catch (error) {
            console.error('EKS node groups error:', error);
            res.redirect('/kube/k8s-manager/eks');
        }
    },

    eksCreateNodeGroup: async (req, res) => {
        try {
            const { credentialId, region, clusterName, ...nodeGroupConfig } = req.body;
            const result = await eksService.createNodeGroup(credentialId, region, clusterName, nodeGroupConfig);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    eksScaleNodeGroup: async (req, res) => {
        try {
            const { credentialId, region, clusterName, nodegroupName, desiredSize, minSize, maxSize } = req.body;
            const result = await eksService.scaleNodeGroup(credentialId, region, clusterName, nodegroupName, {
                desiredSize, minSize, maxSize
            });
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    eksDeleteNodeGroup: async (req, res) => {
        try {
            const { credentialId, region, clusterName, nodegroupName } = req.body;
            const result = await eksService.deleteNodeGroup(credentialId, region, clusterName, nodegroupName);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== SELF-HOSTED CLUSTERS ====================

    selfhostedClusters: async (req, res) => {
        try {
            const clusters = await selfhostedK8sService.getClusters();
            const templates = await selfhostedK8sService.getTemplates();

            res.render('kube/k8s-manager/selfhosted-clusters', {
                pageTitle: 'Self-Hosted Clusters',
                currentPage: 'selfhosted-clusters',
                user: req.session.user || { name: req.session.userName },
                clusterCount: clusters.data?.length || 0,
                alertCount: 0,
                clusters: clusters.data || [],
                templates: templates.data || []
            });
        } catch (error) {
            console.error('Self-hosted clusters error:', error);
            req.flash('error', 'Error loading clusters');
            res.redirect('/kube/k8s-manager');
        }
    },

    /**
     * Self-hosted cluster detail view
     */
    selfhostedClusterDetail: async (req, res) => {
        try {
            const clusterId = req.params.id;

            // Get cluster details
            const clusterResult = await selfhostedK8sService.getClusterById(clusterId, true);
            if (!clusterResult.success) {
                req.flash('error', 'Cluster not found');
                return res.redirect('/kube/k8s-manager/selfhosted');
            }

            // Get nodes for this cluster
            const nodesResult = await selfhostedK8sService.getNodes(clusterId);

            // Get installation jobs for this cluster
            const jobsResult = await selfhostedK8sService.getClusterJobs(clusterId);

            // Get kubeadm options for reference
            const k8sVersions = selfhostedK8sService.getKubernetesVersions();
            const cniPlugins = selfhostedK8sService.getCNIPlugins();

            res.render('kube/k8s-manager/cluster-detail', {
                pageTitle: `Cluster: ${clusterResult.data.name}`,
                currentPage: 'selfhosted-clusters',
                user: req.session.user || { name: req.session.userName },
                clusterCount: 0,
                alertCount: 0,
                cluster: clusterResult.data,
                nodes: nodesResult.data || [],
                jobs: jobsResult.data || [],
                k8sVersions,
                cniPlugins
            });
        } catch (error) {
            console.error('Cluster detail error:', error);
            req.flash('error', 'Error loading cluster details');
            res.redirect('/kube/k8s-manager/selfhosted');
        }
    },

    selfhostedCreate: async (req, res) => {
        try {
            const clusterData = {
                name: req.body.name,
                description: req.body.description,
                clusterType: req.body.clusterType || 'k3s',
                kubernetesVersion: req.body.kubernetesVersion,
                masterIp: req.body.masterIp,
                masterHostname: req.body.masterHostname,
                podCidr: req.body.podCidr,
                serviceCidr: req.body.serviceCidr,
                traefikEnabled: req.body.traefikEnabled !== false,
                servicelbEnabled: req.body.servicelbEnabled !== false,
                createdBy: req.session.userId
            };

            const result = await selfhostedK8sService.createCluster(clusterData);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    selfhostedInstallMaster: async (req, res) => {
        try {
            const { clusterId, host, port, username, password, privateKey, options } = req.body;

            const serverConfig = {
                host,
                port: port || 22,
                username: username || 'root',
                password,
                privateKey
            };

            // Test connection first
            const testResult = await selfhostedK8sService.testConnection(serverConfig);
            if (!testResult.success) {
                return res.json({ success: false, error: 'SSH connection failed: ' + testResult.error });
            }

            // Start installation (runs in background)
            selfhostedK8sService.installK3sMaster(clusterId, serverConfig, options || {})
                .then(result => {
                    console.log('K3s master installation completed:', result.success);
                })
                .catch(err => {
                    console.error('K3s master installation error:', err);
                });

            res.json({
                success: true,
                message: 'Installation started. This may take a few minutes.'
            });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    selfhostedAddNode: async (req, res) => {
        try {
            const nodeData = {
                nodeName: req.body.nodeName,
                role: req.body.role || 'worker',
                serverId: req.body.serverId,
                ipAddress: req.body.ipAddress,
                hostname: req.body.hostname,
                sshPort: req.body.sshPort || 22,
                sshUser: req.body.sshUser || 'root',
                sshKeyId: req.body.sshKeyId
            };

            const result = await selfhostedK8sService.addNode(req.params.clusterId, nodeData);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    selfhostedJoinNode: async (req, res) => {
        try {
            const { clusterId, nodeId, host, port, username, password, privateKey } = req.body;

            // Get cluster details
            const clusterResult = await selfhostedK8sService.getClusterById(clusterId, true);
            if (!clusterResult.success) {
                return res.json({ success: false, error: 'Cluster not found' });
            }

            const cluster = clusterResult.data;
            const serverConfig = {
                host,
                port: port || 22,
                username: username || 'root',
                password,
                privateKey
            };

            // Start worker installation
            selfhostedK8sService.installK3sWorker(
                clusterId,
                nodeId,
                serverConfig,
                cluster.api_server_url,
                cluster.clusterToken
            ).then(result => {
                console.log('K3s worker installation completed:', result.success);
            }).catch(err => {
                console.error('K3s worker installation error:', err);
            });

            res.json({
                success: true,
                message: 'Node join initiated. This may take a few minutes.'
            });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    selfhostedGetNodes: async (req, res) => {
        try {
            const result = await selfhostedK8sService.getNodes(req.params.clusterId);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    selfhostedRemoveNode: async (req, res) => {
        try {
            const result = await selfhostedK8sService.removeNode(req.params.nodeId);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    selfhostedDelete: async (req, res) => {
        try {
            const result = await selfhostedK8sService.deleteCluster(req.params.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    selfhostedGetKubeconfig: async (req, res) => {
        try {
            const result = await selfhostedK8sService.getClusterById(req.params.id, true);
            if (!result.success) {
                return res.json(result);
            }
            res.json({ success: true, kubeconfig: result.data.kubeconfig });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    selfhostedImport: async (req, res) => {
        try {
            const result = await selfhostedK8sService.importCluster({
                name: req.body.name,
                description: req.body.description,
                kubeconfig: req.body.kubeconfig,
                createdBy: req.session.userId
            });
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== INSTALLATION JOBS ====================

    getJobStatus: async (req, res) => {
        try {
            const result = await selfhostedK8sService.getJobStatus(req.params.jobId);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    getClusterJobs: async (req, res) => {
        try {
            const result = await selfhostedK8sService.getClusterJobs(req.params.clusterId);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== TEMPLATES ====================

    getTemplates: async (req, res) => {
        try {
            const result = await selfhostedK8sService.getTemplates(req.query.category);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    getTemplate: async (req, res) => {
        try {
            const result = await selfhostedK8sService.getTemplateById(req.params.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== KUBEADM SPECIFIC ====================

    /**
     * Get kubeadm configuration options (versions, CNI plugins, runtimes)
     */
    getKubeadmOptions: async (req, res) => {
        try {
            const versions = selfhostedK8sService.getKubernetesVersions();
            const cniPlugins = selfhostedK8sService.getCNIPlugins();
            const containerRuntimes = selfhostedK8sService.getContainerRuntimes();

            res.json({
                success: true,
                data: {
                    versions,
                    cniPlugins,
                    containerRuntimes
                }
            });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Test SSH connection to a server
     */
    selfhostedTestSSH: async (req, res) => {
        try {
            const { host, port, username, password, privateKey } = req.body;

            const serverConfig = {
                host,
                port: port || 22,
                username: username || 'root',
                password,
                privateKey
            };

            const result = await selfhostedK8sService.testConnection(serverConfig);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Check if server meets minimum requirements for Kubernetes
     */
    selfhostedCheckRequirements: async (req, res) => {
        try {
            const { host, port, username, password, privateKey } = req.body;

            const serverConfig = {
                host,
                port: port || 22,
                username: username || 'root',
                password,
                privateKey
            };

            const result = await selfhostedK8sService.checkServerRequirements(serverConfig);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Install kubeadm master node with full configuration options
     */
    selfhostedInstallKubeadmMaster: async (req, res) => {
        try {
            const {
                clusterId,
                host,
                port,
                username,
                password,
                privateKey,
                kubernetesVersion,
                containerRuntime,
                cniPlugin,
                podCidr,
                serviceCidr
            } = req.body;

            const serverConfig = {
                host,
                port: port || 22,
                username: username || 'root',
                password,
                privateKey
            };

            // Test connection first
            const testResult = await selfhostedK8sService.testConnection(serverConfig);
            if (!testResult.success) {
                return res.json({ success: false, error: 'SSH connection failed: ' + testResult.error });
            }

            // Check requirements
            const reqCheck = await selfhostedK8sService.checkServerRequirements(serverConfig);
            if (reqCheck.success && !reqCheck.data.meetsRequirements) {
                return res.json({
                    success: false,
                    error: 'Server does not meet requirements: ' + reqCheck.data.issues.join(', ')
                });
            }

            const options = {
                kubernetesVersion: kubernetesVersion || '1.30.0',
                containerRuntime: containerRuntime || 'containerd',
                cniPlugin: cniPlugin || 'calico',
                podCidr: podCidr || '192.168.0.0/16',
                serviceCidr: serviceCidr || '10.96.0.0/12'
            };

            // Start installation (runs in background)
            selfhostedK8sService.installKubeadmMaster(clusterId, serverConfig, options)
                .then(result => {
                    console.log('Kubeadm master installation completed:', result.success);
                })
                .catch(err => {
                    console.error('Kubeadm master installation error:', err);
                });

            res.json({
                success: true,
                message: 'Kubeadm installation started. This may take 10-15 minutes.'
            });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Install kubeadm worker node
     */
    selfhostedInstallKubeadmWorker: async (req, res) => {
        try {
            const {
                clusterId,
                nodeId,
                host,
                port,
                username,
                password,
                privateKey,
                kubernetesVersion,
                containerRuntime
            } = req.body;

            // Get cluster details to get join command
            const clusterResult = await selfhostedK8sService.getClusterById(clusterId, true);
            if (!clusterResult.success) {
                return res.json({ success: false, error: 'Cluster not found' });
            }

            const cluster = clusterResult.data;
            if (!cluster.clusterToken) {
                return res.json({ success: false, error: 'Cluster join command not available. Master may not be ready.' });
            }

            const serverConfig = {
                host,
                port: port || 22,
                username: username || 'root',
                password,
                privateKey
            };

            // Test connection first
            const testResult = await selfhostedK8sService.testConnection(serverConfig);
            if (!testResult.success) {
                return res.json({ success: false, error: 'SSH connection failed: ' + testResult.error });
            }

            const options = {
                kubernetesVersion: kubernetesVersion || cluster.kubernetes_version || '1.30.0',
                containerRuntime: containerRuntime || 'containerd'
            };

            // Start worker installation (runs in background)
            selfhostedK8sService.installKubeadmWorker(clusterId, nodeId, serverConfig, cluster.clusterToken, options)
                .then(result => {
                    console.log('Kubeadm worker installation completed:', result.success);
                })
                .catch(err => {
                    console.error('Kubeadm worker installation error:', err);
                });

            res.json({
                success: true,
                message: 'Worker node installation started. This may take 10-15 minutes.'
            });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Get server system info
     */
    selfhostedGetServerInfo: async (req, res) => {
        try {
            const { host, port, username, password, privateKey } = req.body;

            const serverConfig = {
                host,
                port: port || 22,
                username: username || 'root',
                password,
                privateKey
            };

            const result = await selfhostedK8sService.getServerInfo(serverConfig);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    }
};

module.exports = k8sManagerController;
