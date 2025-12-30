/**
 * Self-Hosted Kubernetes Service
 * Manages k3s, kubeadm, and existing Kubernetes clusters
 */

const { Client } = require('ssh2');
const crypto = require('crypto');
const db = require('../config/database');
const socketService = require('./monitoringSocketService');

// Encryption for storing sensitive data
const ENCRYPTION_KEY = process.env.SESSION_SECRET?.substring(0, 32).padEnd(32, '0') || 'default-key-change-in-production';
const IV_LENGTH = 16;

function encrypt(text) {
    if (!text) return null;
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return iv.toString('hex') + ':' + encrypted.toString('hex');
}

function decrypt(text) {
    if (!text) return null;
    try {
        const parts = text.split(':');
        const iv = Buffer.from(parts.shift(), 'hex');
        const encrypted = Buffer.from(parts.join(':'), 'hex');
        const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
        let decrypted = decipher.update(encrypted);
        decrypted = Buffer.concat([decrypted, decipher.final()]);
        return decrypted.toString();
    } catch (err) {
        return null;
    }
}

class SelfHostedK8sService {
    /**
     * Execute SSH command on a server
     */
    static executeSSH(config, command, timeout = 300000) {
        return new Promise((resolve, reject) => {
            const conn = new Client();
            let output = '';
            let errorOutput = '';

            const timeoutId = setTimeout(() => {
                conn.end();
                reject(new Error('SSH command timeout'));
            }, timeout);

            conn.on('ready', () => {
                conn.exec(command, (err, stream) => {
                    if (err) {
                        clearTimeout(timeoutId);
                        conn.end();
                        return reject(err);
                    }

                    stream.on('data', (data) => {
                        output += data.toString();
                    });

                    stream.stderr.on('data', (data) => {
                        errorOutput += data.toString();
                    });

                    stream.on('close', (code) => {
                        clearTimeout(timeoutId);
                        conn.end();
                        resolve({
                            code,
                            output: output.trim(),
                            error: errorOutput.trim()
                        });
                    });
                });
            });

            conn.on('error', (err) => {
                clearTimeout(timeoutId);
                reject(err);
            });

            const sshConfig = {
                host: config.host,
                port: config.port || 22,
                username: config.username || 'root',
                readyTimeout: 30000
            };

            if (config.privateKey) {
                sshConfig.privateKey = config.privateKey;
            } else if (config.password) {
                sshConfig.password = config.password;
            }

            conn.connect(sshConfig);
        });
    }

    /**
     * Test SSH connection to a server
     */
    static async testConnection(serverConfig) {
        try {
            const result = await this.executeSSH(serverConfig, 'echo "Connection successful" && hostname', 10000);
            if (result.code === 0) {
                return {
                    success: true,
                    hostname: result.output.split('\n')[1] || result.output
                };
            }
            return { success: false, error: result.error || 'Connection failed' };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Check if k3s is installed on a server
     */
    static async checkK3sInstalled(serverConfig) {
        try {
            const result = await this.executeSSH(serverConfig, 'which k3s && k3s --version', 10000);
            if (result.code === 0) {
                const versionMatch = result.output.match(/v[\d.]+/);
                return {
                    installed: true,
                    version: versionMatch ? versionMatch[0] : 'unknown'
                };
            }
            return { installed: false };
        } catch (error) {
            return { installed: false, error: error.message };
        }
    }

    /**
     * Install k3s master node
     */
    static async installK3sMaster(clusterId, serverConfig, options = {}) {
        const jobId = await this.createInstallJob(clusterId, null, 'install_master');

        try {
            await this.updateJobStatus(jobId, 'running', 0, 'Starting k3s installation...');

            // Prepare install command
            let installCmd = 'curl -sfL https://get.k3s.io | ';

            // Add environment variables
            const envVars = [];
            if (options.version) {
                envVars.push(`INSTALL_K3S_VERSION="${options.version}"`);
            }
            if (options.disableTraefik) {
                envVars.push('INSTALL_K3S_EXEC="--disable traefik"');
            }
            if (options.disableServiceLB) {
                envVars.push('INSTALL_K3S_EXEC="--disable servicelb"');
            }
            if (options.clusterCIDR) {
                envVars.push(`INSTALL_K3S_EXEC="--cluster-cidr=${options.clusterCIDR}"`);
            }

            if (envVars.length > 0) {
                installCmd += envVars.join(' ') + ' ';
            }
            installCmd += 'sh -';

            await this.updateJobStatus(jobId, 'running', 20, 'Downloading and installing k3s...');

            // Execute installation
            const installResult = await this.executeSSH(serverConfig, installCmd, 600000);

            if (installResult.code !== 0) {
                throw new Error('k3s installation failed: ' + installResult.error);
            }

            await this.updateJobStatus(jobId, 'running', 60, 'Waiting for k3s to start...');

            // Wait for k3s to be ready
            await this.executeSSH(serverConfig, 'sleep 15', 30000);

            // Get node token
            await this.updateJobStatus(jobId, 'running', 70, 'Retrieving cluster token...');
            const tokenResult = await this.executeSSH(serverConfig, 'cat /var/lib/rancher/k3s/server/node-token', 10000);

            if (tokenResult.code !== 0) {
                throw new Error('Failed to get node token');
            }

            // Get kubeconfig
            await this.updateJobStatus(jobId, 'running', 80, 'Retrieving kubeconfig...');
            const kubeconfigResult = await this.executeSSH(serverConfig, 'cat /etc/rancher/k3s/k3s.yaml', 10000);

            if (kubeconfigResult.code !== 0) {
                throw new Error('Failed to get kubeconfig');
            }

            // Get server IP for kubeconfig
            const ipResult = await this.executeSSH(serverConfig, "hostname -I | awk '{print $1}'", 10000);
            const serverIp = ipResult.output.trim() || serverConfig.host;

            // Replace localhost with server IP in kubeconfig
            let kubeconfig = kubeconfigResult.output.replace(/127\.0\.0\.1|localhost/g, serverIp);

            // Update cluster in database
            await db.query(`
                UPDATE selfhosted_k8s_clusters
                SET status = 'active',
                    api_server_url = ?,
                    kubeconfig_encrypted = ?,
                    cluster_token_encrypted = ?,
                    master_ip = ?,
                    kubernetes_version = (SELECT SUBSTRING_INDEX(?, 'k3s', 1))
                WHERE id = ?
            `, [
                `https://${serverIp}:6443`,
                encrypt(kubeconfig),
                encrypt(tokenResult.output.trim()),
                serverIp,
                options.version || 'latest',
                clusterId
            ]);

            await this.updateJobStatus(jobId, 'completed', 100, 'k3s master installed successfully');

            return {
                success: true,
                kubeconfig,
                token: tokenResult.output.trim(),
                apiServer: `https://${serverIp}:6443`
            };

        } catch (error) {
            await this.updateJobStatus(jobId, 'failed', 0, error.message);
            await db.query(
                'UPDATE selfhosted_k8s_clusters SET status = ?, status_message = ? WHERE id = ?',
                ['error', error.message, clusterId]
            );
            return { success: false, error: error.message };
        }
    }

    /**
     * Install k3s agent (worker node)
     */
    static async installK3sWorker(clusterId, nodeId, serverConfig, masterUrl, token, options = {}) {
        const jobId = await this.createInstallJob(clusterId, nodeId, 'install_worker');

        try {
            await this.updateJobStatus(jobId, 'running', 0, 'Starting k3s agent installation...');

            // Prepare install command
            let installCmd = 'curl -sfL https://get.k3s.io | ';
            installCmd += `K3S_URL="${masterUrl}" K3S_TOKEN="${token}" `;

            if (options.version) {
                installCmd += `INSTALL_K3S_VERSION="${options.version}" `;
            }

            installCmd += 'sh -';

            await this.updateJobStatus(jobId, 'running', 30, 'Downloading and installing k3s agent...');

            const result = await this.executeSSH(serverConfig, installCmd, 600000);

            if (result.code !== 0) {
                throw new Error('k3s agent installation failed: ' + result.error);
            }

            await this.updateJobStatus(jobId, 'running', 80, 'Verifying installation...');

            // Wait for agent to connect
            await this.executeSSH(serverConfig, 'sleep 10', 20000);

            // Update node status
            await db.query(`
                UPDATE selfhosted_k8s_nodes
                SET status = 'ready', joined_at = NOW()
                WHERE id = ?
            `, [nodeId]);

            // Update cluster node count
            await db.query(`
                UPDATE selfhosted_k8s_clusters
                SET node_count = (
                    SELECT COUNT(*) FROM selfhosted_k8s_nodes
                    WHERE cluster_id = ? AND status = 'ready'
                )
                WHERE id = ?
            `, [clusterId, clusterId]);

            await this.updateJobStatus(jobId, 'completed', 100, 'k3s agent installed successfully');

            return { success: true };

        } catch (error) {
            await this.updateJobStatus(jobId, 'failed', 0, error.message);
            await db.query(
                'UPDATE selfhosted_k8s_nodes SET status = ?, status_message = ? WHERE id = ?',
                ['error', error.message, nodeId]
            );
            return { success: false, error: error.message };
        }
    }

    /**
     * Uninstall k3s from a node
     */
    static async uninstallK3s(serverConfig, isServer = true) {
        try {
            const script = isServer ? '/usr/local/bin/k3s-uninstall.sh' : '/usr/local/bin/k3s-agent-uninstall.sh';
            const result = await this.executeSSH(serverConfig, `if [ -f ${script} ]; then ${script}; fi`, 120000);
            return { success: result.code === 0 };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== CLUSTER MANAGEMENT ====================

    /**
     * Create a new self-hosted cluster
     */
    static async createCluster(clusterData) {
        try {
            const [result] = await db.query(`
                INSERT INTO selfhosted_k8s_clusters
                (name, description, cluster_type, kubernetes_version, status,
                 master_ip, master_hostname, pod_cidr, service_cidr,
                 traefik_enabled, servicelb_enabled, local_storage_enabled,
                 metrics_server_enabled, created_by)
                VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                clusterData.name,
                clusterData.description,
                clusterData.clusterType || 'k3s',
                clusterData.kubernetesVersion,
                clusterData.masterIp,
                clusterData.masterHostname,
                clusterData.podCidr || '10.42.0.0/16',
                clusterData.serviceCidr || '10.43.0.0/16',
                clusterData.traefikEnabled !== false,
                clusterData.servicelbEnabled !== false,
                clusterData.localStorageEnabled !== false,
                clusterData.metricsServerEnabled !== false,
                clusterData.createdBy
            ]);

            return { success: true, id: result.insertId };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get all self-hosted clusters
     */
    static async getClusters() {
        try {
            const [rows] = await db.query(`
                SELECT * FROM selfhosted_k8s_clusters
                ORDER BY created_at DESC
            `);
            return { success: true, data: rows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get cluster by ID
     */
    static async getClusterById(id, includeSecrets = false) {
        try {
            const [rows] = await db.query(`
                SELECT * FROM selfhosted_k8s_clusters WHERE id = ?
            `, [id]);

            if (rows.length === 0) {
                return { success: false, error: 'Cluster not found' };
            }

            const cluster = rows[0];

            if (includeSecrets) {
                cluster.kubeconfig = decrypt(cluster.kubeconfig_encrypted);
                cluster.clusterToken = decrypt(cluster.cluster_token_encrypted);
            }

            delete cluster.kubeconfig_encrypted;
            delete cluster.cluster_token_encrypted;

            return { success: true, data: cluster };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Delete cluster
     */
    static async deleteCluster(id) {
        try {
            await db.query('DELETE FROM selfhosted_k8s_clusters WHERE id = ?', [id]);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Add a node to cluster
     */
    static async addNode(clusterId, nodeData) {
        try {
            const [result] = await db.query(`
                INSERT INTO selfhosted_k8s_nodes
                (cluster_id, node_name, role, server_id, ip_address, hostname,
                 ssh_port, ssh_user, ssh_key_id, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
            `, [
                clusterId,
                nodeData.nodeName,
                nodeData.role || 'worker',
                nodeData.serverId,
                nodeData.ipAddress,
                nodeData.hostname,
                nodeData.sshPort || 22,
                nodeData.sshUser || 'root',
                nodeData.sshKeyId
            ]);

            return { success: true, id: result.insertId };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get nodes for a cluster
     */
    static async getNodes(clusterId) {
        try {
            const [rows] = await db.query(`
                SELECT * FROM selfhosted_k8s_nodes
                WHERE cluster_id = ?
                ORDER BY role DESC, created_at
            `, [clusterId]);
            return { success: true, data: rows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Remove a node from cluster
     */
    static async removeNode(nodeId) {
        try {
            await db.query('DELETE FROM selfhosted_k8s_nodes WHERE id = ?', [nodeId]);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== IMPORT EXISTING CLUSTER ====================

    /**
     * Import an existing cluster via kubeconfig
     */
    static async importCluster(clusterData) {
        try {
            const kubeconfig = clusterData.kubeconfig;

            // Basic validation
            if (!kubeconfig || !kubeconfig.includes('clusters:')) {
                return { success: false, error: 'Invalid kubeconfig format' };
            }

            // Extract API server URL from kubeconfig (basic parsing)
            const serverMatch = kubeconfig.match(/server:\s*(https?:\/\/[^\s]+)/);
            const apiServerUrl = serverMatch ? serverMatch[1] : null;

            const [result] = await db.query(`
                INSERT INTO selfhosted_k8s_clusters
                (name, description, cluster_type, status, api_server_url,
                 kubeconfig_encrypted, created_by)
                VALUES (?, ?, 'existing', 'active', ?, ?, ?)
            `, [
                clusterData.name,
                clusterData.description,
                apiServerUrl,
                encrypt(kubeconfig),
                clusterData.createdBy
            ]);

            return { success: true, id: result.insertId };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== JOB MANAGEMENT ====================

    /**
     * Create installation job
     */
    static async createInstallJob(clusterId, nodeId, jobType) {
        const [result] = await db.query(`
            INSERT INTO k8s_installation_jobs (cluster_id, node_id, job_type, status)
            VALUES (?, ?, ?, 'pending')
        `, [clusterId, nodeId, jobType]);
        return result.insertId;
    }

    /**
     * Update job status and emit real-time progress via WebSocket
     */
    static async updateJobStatus(jobId, status, progress, currentStep) {
        const updateFields = ['status = ?', 'progress = ?', 'current_step = ?'];
        const params = [status, progress, currentStep];

        if (status === 'running' && progress === 0) {
            updateFields.push('started_at = NOW()');
        }
        if (status === 'completed' || status === 'failed') {
            updateFields.push('completed_at = NOW()');
        }

        params.push(jobId);

        await db.query(`
            UPDATE k8s_installation_jobs
            SET ${updateFields.join(', ')}
            WHERE id = ?
        `, params);

        // Get job details to emit socket event
        try {
            const [jobs] = await db.query('SELECT cluster_id, node_id, job_type FROM k8s_installation_jobs WHERE id = ?', [jobId]);
            if (jobs.length > 0) {
                const job = jobs[0];

                // Emit progress update via WebSocket
                if (job.node_id) {
                    socketService.emitK8sNodeProgress(job.cluster_id, job.node_id, {
                        jobId,
                        jobType: job.job_type,
                        status,
                        progress,
                        currentStep
                    });
                } else {
                    socketService.emitK8sInstallProgress(job.cluster_id, {
                        jobId,
                        jobType: job.job_type,
                        status,
                        progress,
                        currentStep
                    });
                }

                // Emit completion event
                if (status === 'completed' || status === 'failed') {
                    socketService.emitK8sInstallComplete(
                        job.cluster_id,
                        status === 'completed',
                        currentStep
                    );
                }
            }
        } catch (err) {
            console.error('Failed to emit socket event:', err.message);
        }
    }

    /**
     * Get job status
     */
    static async getJobStatus(jobId) {
        try {
            const [rows] = await db.query(`
                SELECT * FROM k8s_installation_jobs WHERE id = ?
            `, [jobId]);

            if (rows.length === 0) {
                return { success: false, error: 'Job not found' };
            }

            return { success: true, data: rows[0] };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get jobs for a cluster
     */
    static async getClusterJobs(clusterId) {
        try {
            const [rows] = await db.query(`
                SELECT * FROM k8s_installation_jobs
                WHERE cluster_id = ?
                ORDER BY created_at DESC
                LIMIT 20
            `, [clusterId]);
            return { success: true, data: rows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== TEMPLATES ====================

    /**
     * Get deployment templates
     */
    static async getTemplates(category = null) {
        try {
            let query = 'SELECT * FROM k8s_templates WHERE is_active = TRUE';
            const params = [];

            if (category) {
                query += ' AND category = ?';
                params.push(category);
            }

            query += ' ORDER BY category, name';

            const [rows] = await db.query(query, params);
            return { success: true, data: rows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get template by ID
     */
    static async getTemplateById(id) {
        try {
            const [rows] = await db.query('SELECT * FROM k8s_templates WHERE id = ?', [id]);
            if (rows.length === 0) {
                return { success: false, error: 'Template not found' };
            }
            return { success: true, data: rows[0] };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== KUBEADM INSTALLATION ====================

    /**
     * Get available Kubernetes versions for kubeadm
     */
    static getKubernetesVersions() {
        return [
            { version: '1.31.0', label: '1.31.0 (Latest)', isLatest: true },
            { version: '1.30.0', label: '1.30.0 (Stable)', isStable: true },
            { version: '1.29.0', label: '1.29.0' },
            { version: '1.28.0', label: '1.28.0' },
            { version: '1.27.0', label: '1.27.0' }
        ];
    }

    /**
     * Get available CNI plugins
     */
    static getCNIPlugins() {
        return [
            {
                id: 'calico',
                name: 'Calico',
                description: 'Full networking and network policy support. Production-ready.',
                defaultPodCidr: '192.168.0.0/16',
                manifestUrl: 'https://raw.githubusercontent.com/projectcalico/calico/v3.27.0/manifests/calico.yaml'
            },
            {
                id: 'flannel',
                name: 'Flannel',
                description: 'Simple overlay network. Easy to set up.',
                defaultPodCidr: '10.244.0.0/16',
                manifestUrl: 'https://github.com/flannel-io/flannel/releases/latest/download/kube-flannel.yml'
            },
            {
                id: 'weave',
                name: 'Weave Net',
                description: 'No configuration required. Automatic encryption.',
                defaultPodCidr: '10.32.0.0/12',
                manifestUrl: 'https://github.com/weaveworks/weave/releases/download/v2.8.1/weave-daemonset-k8s.yaml'
            },
            {
                id: 'cilium',
                name: 'Cilium',
                description: 'eBPF-based networking. Advanced security features.',
                defaultPodCidr: '10.0.0.0/8',
                manifestUrl: 'cilium' // Uses Cilium CLI
            }
        ];
    }

    /**
     * Get container runtime options
     */
    static getContainerRuntimes() {
        return [
            { id: 'containerd', name: 'containerd', description: 'Industry standard (Recommended)', isDefault: true },
            { id: 'crio', name: 'CRI-O', description: 'Lightweight, OCI-compliant' }
        ];
    }

    /**
     * Generate kubeadm prerequisites installation script
     */
    static generatePrerequisitesScript(options = {}) {
        const runtime = options.containerRuntime || 'containerd';
        const k8sVersion = options.kubernetesVersion || '1.30.0';
        const k8sMinorVersion = k8sVersion.split('.').slice(0, 2).join('.');

        return `#!/bin/bash
set -e

echo "=== Kubernetes Prerequisites Installation ==="
echo "Container Runtime: ${runtime}"
echo "Kubernetes Version: ${k8sVersion}"

# Disable swap
echo "[1/8] Disabling swap..."
swapoff -a
sed -i '/swap/d' /etc/fstab

# Load kernel modules
echo "[2/8] Loading kernel modules..."
cat <<EOF | tee /etc/modules-load.d/k8s.conf
overlay
br_netfilter
EOF

modprobe overlay
modprobe br_netfilter

# Set sysctl params
echo "[3/8] Configuring sysctl..."
cat <<EOF | tee /etc/sysctl.d/k8s.conf
net.bridge.bridge-nf-call-iptables  = 1
net.bridge.bridge-nf-call-ip6tables = 1
net.ipv4.ip_forward                 = 1
EOF

sysctl --system

# Install prerequisites
echo "[4/8] Installing prerequisites..."
apt-get update
apt-get install -y apt-transport-https ca-certificates curl gpg

${runtime === 'containerd' ? `
# Install containerd
echo "[5/8] Installing containerd..."
apt-get install -y containerd

mkdir -p /etc/containerd
containerd config default | tee /etc/containerd/config.toml

# Enable SystemdCgroup
sed -i 's/SystemdCgroup = false/SystemdCgroup = true/g' /etc/containerd/config.toml

systemctl restart containerd
systemctl enable containerd
` : `
# Install CRI-O
echo "[5/8] Installing CRI-O..."
OS="xUbuntu_22.04"
VERSION="${k8sMinorVersion}"

echo "deb https://download.opensuse.org/repositories/devel:/kubic:/libcontainers:/stable/$OS/ /" | tee /etc/apt/sources.list.d/devel:kubic:libcontainers:stable.list
echo "deb http://download.opensuse.org/repositories/devel:/kubic:/libcontainers:/stable:/cri-o:/$VERSION/$OS/ /" | tee /etc/apt/sources.list.d/devel:kubic:libcontainers:stable:cri-o:$VERSION.list

curl -L https://download.opensuse.org/repositories/devel:kubic:libcontainers:stable:cri-o:$VERSION/$OS/Release.key | apt-key add -
curl -L https://download.opensuse.org/repositories/devel:/kubic:/libcontainers:/stable/$OS/Release.key | apt-key add -

apt-get update
apt-get install -y cri-o cri-o-runc

systemctl daemon-reload
systemctl enable crio
systemctl start crio
`}

# Add Kubernetes apt repository
echo "[6/8] Adding Kubernetes repository..."
mkdir -p /etc/apt/keyrings
curl -fsSL https://pkgs.k8s.io/core:/stable:/v${k8sMinorVersion}/deb/Release.key | gpg --dearmor -o /etc/apt/keyrings/kubernetes-apt-keyring.gpg

echo "deb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/v${k8sMinorVersion}/deb/ /" | tee /etc/apt/sources.list.d/kubernetes.list

# Install kubeadm, kubelet, kubectl
echo "[7/8] Installing kubeadm, kubelet, kubectl..."
apt-get update
apt-get install -y kubelet kubeadm kubectl
apt-mark hold kubelet kubeadm kubectl

# Enable kubelet
echo "[8/8] Enabling kubelet..."
systemctl enable kubelet

echo "=== Prerequisites installation complete ==="
`;
    }

    /**
     * Generate kubeadm init script for master node
     */
    static generateMasterInitScript(options = {}) {
        const podCidr = options.podCidr || '192.168.0.0/16';
        const serviceCidr = options.serviceCidr || '10.96.0.0/12';
        const apiServerAddress = options.apiServerAddress || '';
        const cni = options.cniPlugin || 'calico';

        const cniPlugins = this.getCNIPlugins();
        const selectedCni = cniPlugins.find(p => p.id === cni) || cniPlugins[0];

        return `#!/bin/bash
set -e

echo "=== Initializing Kubernetes Master Node ==="
echo "Pod CIDR: ${podCidr}"
echo "Service CIDR: ${serviceCidr}"
echo "CNI Plugin: ${cni}"

# Initialize kubeadm
echo "[1/4] Running kubeadm init..."
kubeadm init \\
    --pod-network-cidr=${podCidr} \\
    --service-cidr=${serviceCidr} \\
    ${apiServerAddress ? `--apiserver-advertise-address=${apiServerAddress} \\` : ''}
    --upload-certs

# Setup kubeconfig for root user
echo "[2/4] Setting up kubeconfig..."
mkdir -p $HOME/.kube
cp -i /etc/kubernetes/admin.conf $HOME/.kube/config
chown $(id -u):$(id -g) $HOME/.kube/config

# Install CNI plugin
echo "[3/4] Installing ${cni} CNI plugin..."
${cni === 'calico' ? `
kubectl apply -f https://raw.githubusercontent.com/projectcalico/calico/v3.27.0/manifests/calico.yaml
` : cni === 'flannel' ? `
kubectl apply -f https://github.com/flannel-io/flannel/releases/latest/download/kube-flannel.yml
` : cni === 'weave' ? `
kubectl apply -f https://github.com/weaveworks/weave/releases/download/v2.8.1/weave-daemonset-k8s.yaml
` : cni === 'cilium' ? `
# Install Cilium CLI
CILIUM_CLI_VERSION=$(curl -s https://raw.githubusercontent.com/cilium/cilium-cli/main/stable.txt)
CLI_ARCH=amd64
curl -L --fail --remote-name-all https://github.com/cilium/cilium-cli/releases/download/\${CILIUM_CLI_VERSION}/cilium-linux-\${CLI_ARCH}.tar.gz
tar xzvf cilium-linux-\${CLI_ARCH}.tar.gz -C /usr/local/bin
rm cilium-linux-\${CLI_ARCH}.tar.gz
cilium install
` : `
echo "Unknown CNI plugin, skipping..."
`}

# Wait for node to be ready
echo "[4/4] Waiting for node to be ready..."
kubectl wait --for=condition=Ready node --all --timeout=300s || true

echo "=== Master node initialization complete ==="
echo ""
echo "To get the join command for worker nodes, run:"
echo "kubeadm token create --print-join-command"
`;
    }

    /**
     * Generate kubeadm join script for worker nodes
     */
    static generateWorkerJoinScript(joinCommand) {
        return `#!/bin/bash
set -e

echo "=== Joining Kubernetes Cluster as Worker Node ==="

# Run the join command
${joinCommand}

echo "=== Worker node joined successfully ==="
`;
    }

    /**
     * Install kubeadm master node
     */
    static async installKubeadmMaster(clusterId, serverConfig, options = {}) {
        const jobId = await this.createInstallJob(clusterId, null, 'install_master');

        try {
            await this.updateJobStatus(jobId, 'running', 0, 'Starting kubeadm installation...');

            // Step 1: Install prerequisites
            await this.updateJobStatus(jobId, 'running', 5, 'Installing prerequisites (this may take several minutes)...');

            const prereqScript = this.generatePrerequisitesScript({
                containerRuntime: options.containerRuntime || 'containerd',
                kubernetesVersion: options.kubernetesVersion || '1.30.0'
            });

            const prereqResult = await this.executeSSH(serverConfig, prereqScript, 900000); // 15 min timeout

            if (prereqResult.code !== 0) {
                throw new Error('Prerequisites installation failed: ' + prereqResult.error);
            }

            await this.updateJobStatus(jobId, 'running', 40, 'Prerequisites installed. Initializing cluster...');

            // Get server IP
            const ipResult = await this.executeSSH(serverConfig, "hostname -I | awk '{print $1}'", 10000);
            const serverIp = ipResult.output.trim() || serverConfig.host;

            // Step 2: Initialize master
            const initScript = this.generateMasterInitScript({
                podCidr: options.podCidr || '192.168.0.0/16',
                serviceCidr: options.serviceCidr || '10.96.0.0/12',
                apiServerAddress: serverIp,
                cniPlugin: options.cniPlugin || 'calico'
            });

            const initResult = await this.executeSSH(serverConfig, initScript, 600000); // 10 min timeout

            if (initResult.code !== 0) {
                throw new Error('Cluster initialization failed: ' + initResult.error);
            }

            await this.updateJobStatus(jobId, 'running', 70, 'Cluster initialized. Retrieving configuration...');

            // Step 3: Get kubeconfig
            const kubeconfigResult = await this.executeSSH(serverConfig, 'cat /etc/kubernetes/admin.conf', 10000);

            if (kubeconfigResult.code !== 0) {
                throw new Error('Failed to get kubeconfig');
            }

            // Replace localhost with server IP
            let kubeconfig = kubeconfigResult.output.replace(/127\.0\.0\.1|localhost/g, serverIp);

            // Step 4: Get join command
            await this.updateJobStatus(jobId, 'running', 80, 'Getting join token...');

            const joinResult = await this.executeSSH(serverConfig, 'kubeadm token create --print-join-command', 30000);

            if (joinResult.code !== 0) {
                throw new Error('Failed to get join command');
            }

            const joinCommand = joinResult.output.trim();

            // Step 5: Update database
            await this.updateJobStatus(jobId, 'running', 90, 'Saving cluster configuration...');

            await db.query(`
                UPDATE selfhosted_k8s_clusters
                SET status = 'active',
                    api_server_url = ?,
                    kubeconfig_encrypted = ?,
                    cluster_token_encrypted = ?,
                    master_ip = ?,
                    kubernetes_version = ?
                WHERE id = ?
            `, [
                `https://${serverIp}:6443`,
                encrypt(kubeconfig),
                encrypt(joinCommand),
                serverIp,
                options.kubernetesVersion || '1.30.0',
                clusterId
            ]);

            await this.updateJobStatus(jobId, 'completed', 100, 'Kubeadm master installed successfully');

            return {
                success: true,
                kubeconfig,
                joinCommand,
                apiServer: `https://${serverIp}:6443`
            };

        } catch (error) {
            await this.updateJobStatus(jobId, 'failed', 0, error.message);
            await db.query(
                'UPDATE selfhosted_k8s_clusters SET status = ?, status_message = ? WHERE id = ?',
                ['error', error.message, clusterId]
            );
            return { success: false, error: error.message };
        }
    }

    /**
     * Install kubeadm worker node
     */
    static async installKubeadmWorker(clusterId, nodeId, serverConfig, joinCommand, options = {}) {
        const jobId = await this.createInstallJob(clusterId, nodeId, 'install_worker');

        try {
            await this.updateJobStatus(jobId, 'running', 0, 'Starting worker node installation...');

            // Step 1: Install prerequisites
            await this.updateJobStatus(jobId, 'running', 5, 'Installing prerequisites...');

            const prereqScript = this.generatePrerequisitesScript({
                containerRuntime: options.containerRuntime || 'containerd',
                kubernetesVersion: options.kubernetesVersion || '1.30.0'
            });

            const prereqResult = await this.executeSSH(serverConfig, prereqScript, 900000);

            if (prereqResult.code !== 0) {
                throw new Error('Prerequisites installation failed: ' + prereqResult.error);
            }

            await this.updateJobStatus(jobId, 'running', 50, 'Prerequisites installed. Joining cluster...');

            // Step 2: Join cluster
            const joinScript = this.generateWorkerJoinScript(joinCommand);
            const joinResult = await this.executeSSH(serverConfig, joinScript, 300000);

            if (joinResult.code !== 0) {
                throw new Error('Failed to join cluster: ' + joinResult.error);
            }

            await this.updateJobStatus(jobId, 'running', 90, 'Joined cluster. Updating status...');

            // Update node status
            await db.query(`
                UPDATE selfhosted_k8s_nodes
                SET status = 'ready', joined_at = NOW()
                WHERE id = ?
            `, [nodeId]);

            // Update cluster node count
            await db.query(`
                UPDATE selfhosted_k8s_clusters
                SET node_count = (
                    SELECT COUNT(*) FROM selfhosted_k8s_nodes
                    WHERE cluster_id = ? AND status = 'ready'
                )
                WHERE id = ?
            `, [clusterId, clusterId]);

            await this.updateJobStatus(jobId, 'completed', 100, 'Worker node joined successfully');

            return { success: true };

        } catch (error) {
            await this.updateJobStatus(jobId, 'failed', 0, error.message);
            await db.query(
                'UPDATE selfhosted_k8s_nodes SET status = ?, status_message = ? WHERE id = ?',
                ['error', error.message, nodeId]
            );
            return { success: false, error: error.message };
        }
    }

    /**
     * Get server system info
     */
    static async getServerInfo(serverConfig) {
        try {
            const commands = [
                "cat /etc/os-release | grep PRETTY_NAME | cut -d'\"' -f2",
                "uname -r",
                "nproc",
                "free -h | awk '/^Mem:/ {print $2}'",
                "df -h / | awk 'NR==2 {print $4}'",
                "hostname -I | awk '{print $1}'"
            ];

            const result = await this.executeSSH(serverConfig, commands.join(' && echo "---" && '), 30000);

            if (result.code !== 0) {
                return { success: false, error: result.error };
            }

            const parts = result.output.split('---').map(p => p.trim());

            return {
                success: true,
                data: {
                    os: parts[0] || 'Unknown',
                    kernel: parts[1] || 'Unknown',
                    cpuCores: parts[2] || 'Unknown',
                    totalMemory: parts[3] || 'Unknown',
                    availableDisk: parts[4] || 'Unknown',
                    ipAddress: parts[5] || serverConfig.host
                }
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Check if server meets minimum requirements
     */
    static async checkServerRequirements(serverConfig) {
        try {
            const info = await this.getServerInfo(serverConfig);

            if (!info.success) {
                return info;
            }

            const issues = [];

            // Check CPU (minimum 2 cores)
            const cores = parseInt(info.data.cpuCores) || 0;
            if (cores < 2) {
                issues.push(`CPU cores: ${cores} (minimum 2 required)`);
            }

            // Check memory (minimum 2GB)
            const memMatch = info.data.totalMemory.match(/(\d+\.?\d*)/);
            const memValue = memMatch ? parseFloat(memMatch[1]) : 0;
            const memUnit = info.data.totalMemory.includes('G') ? 'GB' : 'MB';
            const memGB = memUnit === 'GB' ? memValue : memValue / 1024;

            if (memGB < 2) {
                issues.push(`Memory: ${info.data.totalMemory} (minimum 2GB required)`);
            }

            return {
                success: true,
                data: {
                    ...info.data,
                    meetsRequirements: issues.length === 0,
                    issues
                }
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
}

module.exports = SelfHostedK8sService;
