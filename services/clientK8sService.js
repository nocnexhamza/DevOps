/**
 * Client Kubernetes Service
 * Handles all client-facing Kubernetes operations
 * Namespace provisioning, RBAC, resource management
 */

const db = require('../config/database');
const selfhostedK8sService = require('./selfhostedK8sService');
const crypto = require('crypto');

// Encryption config (same as selfhostedK8sService)
const ENCRYPTION_KEY = process.env.SESSION_SECRET?.substring(0, 32).padEnd(32, '0') || 'default-key-change-in-production';
const IV_LENGTH = 16;

class ClientK8sService {
    // ==================== ENCRYPTION ====================

    static encrypt(text) {
        if (!text) return null;
        const iv = crypto.randomBytes(IV_LENGTH);
        const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
        let encrypted = cipher.update(text);
        encrypted = Buffer.concat([encrypted, cipher.final()]);
        return iv.toString('hex') + ':' + encrypted.toString('hex');
    }

    static decrypt(text) {
        if (!text) return null;
        try {
            const parts = text.split(':');
            const iv = Buffer.from(parts.shift(), 'hex');
            const encryptedText = Buffer.from(parts.join(':'), 'hex');
            const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
            let decrypted = decipher.update(encryptedText);
            decrypted = Buffer.concat([decrypted, decipher.final()]);
            return decrypted.toString();
        } catch {
            return null;
        }
    }

    // ==================== TIERS ====================

    /**
     * Get all active hosting tiers
     */
    static async getTiers(tierType = null) {
        try {
            let query = 'SELECT * FROM k8s_hosting_tiers WHERE is_active = TRUE';
            const params = [];

            if (tierType) {
                query += ' AND tier_type = ?';
                params.push(tierType);
            }

            query += ' ORDER BY display_order, price_monthly';

            const [tiers] = await db.query(query, params);
            return { success: true, data: tiers };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get tier by ID
     */
    static async getTier(tierId) {
        try {
            const [tiers] = await db.query('SELECT * FROM k8s_hosting_tiers WHERE id = ?', [tierId]);
            if (tiers.length === 0) {
                return { success: false, error: 'Tier not found' };
            }
            return { success: true, data: tiers[0] };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== ASSIGNMENTS ====================

    /**
     * Get client's K8s assignment
     */
    static async getClientAssignment(clientId) {
        try {
            const [assignments] = await db.query(`
                SELECT a.*,
                       t.name as tier_name, t.tier_type, t.cpu_limit, t.memory_limit,
                       t.storage_limit, t.pod_limit, t.service_limit, t.kubectl_access,
                       c.name as cluster_name, c.api_server_url
                FROM client_k8s_assignments a
                JOIN k8s_hosting_tiers t ON a.tier_id = t.id
                LEFT JOIN selfhosted_k8s_clusters c ON a.cluster_id = c.id OR a.dedicated_cluster_id = c.id
                WHERE a.client_id = ? AND a.status = 'active'
                LIMIT 1
            `, [clientId]);

            if (assignments.length === 0) {
                return { success: false, error: 'No active K8s assignment found' };
            }

            return { success: true, data: assignments[0] };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get all assignments (admin)
     */
    static async getAllAssignments(filters = {}) {
        try {
            let query = `
                SELECT a.*,
                       u.full_name as client_name, u.email as client_email,
                       t.name as tier_name, t.tier_type,
                       c.name as cluster_name
                FROM client_k8s_assignments a
                JOIN users u ON a.client_id = u.id
                JOIN k8s_hosting_tiers t ON a.tier_id = t.id
                LEFT JOIN selfhosted_k8s_clusters c ON a.cluster_id = c.id OR a.dedicated_cluster_id = c.id
                WHERE 1=1
            `;
            const params = [];

            if (filters.status) {
                query += ' AND a.status = ?';
                params.push(filters.status);
            }
            if (filters.tier_type) {
                query += ' AND t.tier_type = ?';
                params.push(filters.tier_type);
            }
            if (filters.cluster_id) {
                query += ' AND a.cluster_id = ?';
                params.push(filters.cluster_id);
            }

            query += ' ORDER BY a.created_at DESC';

            const [assignments] = await db.query(query, params);
            return { success: true, data: assignments };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Create assignment record
     */
    static async createAssignment(data) {
        try {
            const { clientId, tierId, assignmentType, clusterId, customQuotas, createdBy } = data;

            // Generate namespace name for shared hosting
            const namespaceName = assignmentType === 'shared_namespace'
                ? `client-${clientId}-${crypto.randomBytes(4).toString('hex')}`
                : null;

            const [result] = await db.query(`
                INSERT INTO client_k8s_assignments
                (client_id, tier_id, assignment_type, cluster_id, namespace_name, custom_quotas, status, created_by)
                VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
            `, [
                clientId,
                tierId,
                assignmentType,
                clusterId,
                namespaceName,
                customQuotas ? JSON.stringify(customQuotas) : null,
                createdBy
            ]);

            return { success: true, id: result.insertId, namespaceName };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== NAMESPACE PROVISIONING ====================

    /**
     * Provision namespace for client
     */
    static async provisionNamespace(assignmentId) {
        try {
            // Get assignment details
            const [assignments] = await db.query(`
                SELECT a.*, t.*, c.id as cluster_db_id
                FROM client_k8s_assignments a
                JOIN k8s_hosting_tiers t ON a.tier_id = t.id
                JOIN selfhosted_k8s_clusters c ON a.cluster_id = c.id
                WHERE a.id = ?
            `, [assignmentId]);

            if (assignments.length === 0) {
                return { success: false, error: 'Assignment not found' };
            }

            const assignment = assignments[0];
            const namespace = assignment.namespace_name;
            const clusterId = assignment.cluster_db_id;

            // Update status to provisioning
            await db.query('UPDATE client_k8s_assignments SET status = ? WHERE id = ?', ['provisioning', assignmentId]);

            // Step 1: Create namespace
            const nsResult = await this.createNamespace(clusterId, namespace);
            if (!nsResult.success) {
                await this.updateAssignmentStatus(assignmentId, 'failed', nsResult.error);
                return nsResult;
            }

            // Step 2: Apply ResourceQuota
            const quotas = assignment.custom_quotas ? JSON.parse(assignment.custom_quotas) : {
                cpu: assignment.cpu_limit,
                memory: assignment.memory_limit,
                storage: assignment.storage_limit,
                pods: assignment.pod_limit,
                services: assignment.service_limit
            };

            const quotaResult = await this.applyResourceQuota(clusterId, namespace, quotas);
            if (!quotaResult.success) {
                console.error('ResourceQuota apply failed:', quotaResult.error);
            }

            // Step 3: Create ServiceAccount
            const saName = `client-${assignment.client_id}-sa`;
            const saResult = await this.createServiceAccount(clusterId, namespace, saName);
            if (!saResult.success) {
                await this.updateAssignmentStatus(assignmentId, 'failed', saResult.error);
                return saResult;
            }

            // Step 4: Apply RBAC Role
            const rbacResult = await this.applyRBAC(clusterId, namespace, saName, 'namespace_admin');
            if (!rbacResult.success) {
                console.error('RBAC apply failed:', rbacResult.error);
            }

            // Step 5: Generate ServiceAccount Token
            const tokenResult = await this.generateServiceAccountToken(clusterId, namespace, saName);
            if (!tokenResult.success) {
                await this.updateAssignmentStatus(assignmentId, 'failed', tokenResult.error);
                return tokenResult;
            }

            // Step 6: Generate scoped kubeconfig
            const kubeconfigResult = await this.generateScopedKubeconfig(clusterId, namespace, saName, tokenResult.token);

            // Update assignment with credentials
            await db.query(`
                UPDATE client_k8s_assignments
                SET service_account_name = ?,
                    service_account_token_encrypted = ?,
                    kubeconfig_encrypted = ?,
                    status = 'active',
                    provisioned_at = NOW()
                WHERE id = ?
            `, [
                saName,
                this.encrypt(tokenResult.token),
                kubeconfigResult.success ? this.encrypt(kubeconfigResult.kubeconfig) : null,
                assignmentId
            ]);

            return { success: true, namespace, serviceAccount: saName };
        } catch (error) {
            await this.updateAssignmentStatus(assignmentId, 'failed', error.message);
            return { success: false, error: error.message };
        }
    }

    /**
     * Create namespace in cluster
     */
    static async createNamespace(clusterId, namespace) {
        try {
            const yaml = `
apiVersion: v1
kind: Namespace
metadata:
  name: ${namespace}
  labels:
    managed-by: code0space
    type: client-namespace
`;
            return await this.applyYamlToCluster(clusterId, yaml);
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Apply ResourceQuota to namespace
     */
    static async applyResourceQuota(clusterId, namespace, quotas) {
        try {
            const yaml = `
apiVersion: v1
kind: ResourceQuota
metadata:
  name: client-quota
  namespace: ${namespace}
spec:
  hard:
    requests.cpu: "${quotas.cpu}"
    requests.memory: "${quotas.memory}"
    limits.cpu: "${quotas.cpu}"
    limits.memory: "${quotas.memory}"
    requests.storage: "${quotas.storage}"
    pods: "${quotas.pods}"
    services: "${quotas.services || 10}"
    configmaps: "${quotas.configmaps || 10}"
    secrets: "${quotas.secrets || 10}"
    persistentvolumeclaims: "${quotas.pvcs || 5}"
---
apiVersion: v1
kind: LimitRange
metadata:
  name: client-limits
  namespace: ${namespace}
spec:
  limits:
  - default:
      cpu: "500m"
      memory: "512Mi"
    defaultRequest:
      cpu: "100m"
      memory: "128Mi"
    type: Container
`;
            return await this.applyYamlToCluster(clusterId, yaml);
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Create ServiceAccount in namespace
     */
    static async createServiceAccount(clusterId, namespace, saName) {
        try {
            const yaml = `
apiVersion: v1
kind: ServiceAccount
metadata:
  name: ${saName}
  namespace: ${namespace}
---
apiVersion: v1
kind: Secret
metadata:
  name: ${saName}-token
  namespace: ${namespace}
  annotations:
    kubernetes.io/service-account.name: ${saName}
type: kubernetes.io/service-account-token
`;
            return await this.applyYamlToCluster(clusterId, yaml);
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Apply RBAC role to ServiceAccount
     */
    static async applyRBAC(clusterId, namespace, saName, roleType) {
        try {
            // Get RBAC template
            const [templates] = await db.query(
                'SELECT * FROM k8s_rbac_templates WHERE role_type = ? AND is_active = TRUE',
                [roleType]
            );

            if (templates.length === 0) {
                return { success: false, error: 'RBAC template not found' };
            }

            const template = templates[0];
            let roleYaml = template.role_yaml
                .replace(/\{\{NAMESPACE\}\}/g, namespace)
                .replace(/\{\{SERVICE_ACCOUNT\}\}/g, saName);

            let bindingYaml = template.rolebinding_yaml
                .replace(/\{\{NAMESPACE\}\}/g, namespace)
                .replace(/\{\{SERVICE_ACCOUNT\}\}/g, saName);

            const fullYaml = roleYaml + '\n---\n' + bindingYaml;
            return await this.applyYamlToCluster(clusterId, fullYaml);
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Generate ServiceAccount token
     */
    static async generateServiceAccountToken(clusterId, namespace, saName) {
        try {
            // Wait for secret to be created
            await new Promise(resolve => setTimeout(resolve, 2000));

            const command = `kubectl get secret ${saName}-token -n ${namespace} -o jsonpath='{.data.token}' | base64 -d`;
            const result = await this.executeKubectl(clusterId, command);

            if (!result.success || !result.output) {
                return { success: false, error: 'Failed to get ServiceAccount token' };
            }

            return { success: true, token: result.output.trim() };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Generate scoped kubeconfig for client
     */
    static async generateScopedKubeconfig(clusterId, namespace, saName, token) {
        try {
            // Get cluster info
            const [clusters] = await db.query(
                'SELECT api_server_url, name FROM selfhosted_k8s_clusters WHERE id = ?',
                [clusterId]
            );

            if (clusters.length === 0) {
                return { success: false, error: 'Cluster not found' };
            }

            const cluster = clusters[0];
            const serverUrl = cluster.api_server_url;

            const kubeconfig = `apiVersion: v1
kind: Config
clusters:
- cluster:
    server: ${serverUrl}
    insecure-skip-tls-verify: true
  name: ${cluster.name}
contexts:
- context:
    cluster: ${cluster.name}
    namespace: ${namespace}
    user: ${saName}
  name: ${namespace}-context
current-context: ${namespace}-context
users:
- name: ${saName}
  user:
    token: ${token}
`;

            return { success: true, kubeconfig };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== CLIENT OPERATIONS ====================

    /**
     * Get pods in client namespace
     */
    static async getClientPods(assignmentId) {
        try {
            const assignment = await this.getAssignmentWithCluster(assignmentId);
            if (!assignment) {
                return { success: false, error: 'Assignment not found' };
            }

            const command = `kubectl get pods -n ${assignment.namespace_name} -o json`;
            const result = await this.executeKubectl(assignment.cluster_id, command);

            if (!result.success) {
                return result;
            }

            const podsData = JSON.parse(result.output);
            const pods = podsData.items.map(pod => ({
                name: pod.metadata.name,
                namespace: pod.metadata.namespace,
                status: pod.status.phase,
                ready: this.getPodReadyCount(pod),
                restarts: this.getPodRestarts(pod),
                age: pod.metadata.creationTimestamp,
                containers: pod.spec.containers.map(c => c.name),
                nodeName: pod.spec.nodeName
            }));

            return { success: true, data: pods };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get single pod detail
     */
    static async getPodDetail(assignmentId, podName) {
        try {
            const assignment = await this.getAssignmentWithCluster(assignmentId);
            if (!assignment) {
                return { success: false, error: 'Assignment not found' };
            }

            const command = `kubectl get pod ${podName} -n ${assignment.namespace_name} -o json`;
            const result = await this.executeKubectl(assignment.cluster_id, command);

            if (!result.success) {
                return result;
            }

            const pod = JSON.parse(result.output);
            return {
                success: true,
                data: {
                    name: pod.metadata.name,
                    namespace: pod.metadata.namespace,
                    status: pod.status.phase,
                    ready: this.getPodReadyCount(pod),
                    restarts: this.getPodRestarts(pod),
                    age: pod.metadata.creationTimestamp,
                    containers: pod.spec.containers.map(c => ({
                        name: c.name,
                        image: c.image,
                        ready: pod.status.containerStatuses?.find(cs => cs.name === c.name)?.ready || false,
                        restartCount: pod.status.containerStatuses?.find(cs => cs.name === c.name)?.restartCount || 0
                    })),
                    nodeName: pod.spec.nodeName,
                    podIP: pod.status.podIP,
                    hostIP: pod.status.hostIP,
                    startTime: pod.status.startTime,
                    conditions: pod.status.conditions,
                    labels: pod.metadata.labels,
                    annotations: pod.metadata.annotations
                }
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get deployments in client namespace
     */
    static async getClientDeployments(assignmentId) {
        try {
            const assignment = await this.getAssignmentWithCluster(assignmentId);
            if (!assignment) {
                return { success: false, error: 'Assignment not found' };
            }

            const command = `kubectl get deployments -n ${assignment.namespace_name} -o json`;
            const result = await this.executeKubectl(assignment.cluster_id, command);

            if (!result.success) {
                return result;
            }

            const data = JSON.parse(result.output);
            const deployments = data.items.map(dep => ({
                name: dep.metadata.name,
                namespace: dep.metadata.namespace,
                ready: `${dep.status.readyReplicas || 0}/${dep.spec.replicas}`,
                upToDate: dep.status.updatedReplicas || 0,
                available: dep.status.availableReplicas || 0,
                age: dep.metadata.creationTimestamp,
                image: dep.spec.template.spec.containers[0]?.image
            }));

            return { success: true, data: deployments };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get services in client namespace
     */
    static async getClientServices(assignmentId) {
        try {
            const assignment = await this.getAssignmentWithCluster(assignmentId);
            if (!assignment) {
                return { success: false, error: 'Assignment not found' };
            }

            const command = `kubectl get services -n ${assignment.namespace_name} -o json`;
            const result = await this.executeKubectl(assignment.cluster_id, command);

            if (!result.success) {
                return result;
            }

            const data = JSON.parse(result.output);
            const services = data.items.map(svc => ({
                name: svc.metadata.name,
                namespace: svc.metadata.namespace,
                type: svc.spec.type,
                clusterIP: svc.spec.clusterIP,
                externalIP: svc.status?.loadBalancer?.ingress?.[0]?.ip || '-',
                ports: svc.spec.ports.map(p => `${p.port}/${p.protocol}`).join(', '),
                age: svc.metadata.creationTimestamp
            }));

            return { success: true, data: services };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get events in client namespace
     */
    static async getClientEvents(assignmentId, limit = 50) {
        try {
            const assignment = await this.getAssignmentWithCluster(assignmentId);
            if (!assignment) {
                return { success: false, error: 'Assignment not found' };
            }

            const command = `kubectl get events -n ${assignment.namespace_name} --sort-by='.lastTimestamp' -o json`;
            const result = await this.executeKubectl(assignment.cluster_id, command);

            if (!result.success) {
                return result;
            }

            const data = JSON.parse(result.output);
            const events = data.items.slice(0, limit).map(event => ({
                type: event.type,
                reason: event.reason,
                message: event.message,
                object: `${event.involvedObject.kind}/${event.involvedObject.name}`,
                count: event.count,
                firstSeen: event.firstTimestamp,
                lastSeen: event.lastTimestamp
            }));

            return { success: true, data: events };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get ConfigMaps in client namespace
     */
    static async getClientConfigMaps(assignmentId) {
        try {
            const assignment = await this.getAssignmentWithCluster(assignmentId);
            if (!assignment) {
                return { success: false, error: 'Assignment not found' };
            }

            const command = `kubectl get configmaps -n ${assignment.namespace_name} -o json`;
            const result = await this.executeKubectl(assignment.cluster_id, command);

            if (!result.success) {
                return result;
            }

            const data = JSON.parse(result.output);
            const configmaps = data.items.map(cm => ({
                name: cm.metadata.name,
                dataKeys: Object.keys(cm.data || {}),
                createdAt: cm.metadata.creationTimestamp
            }));

            return { success: true, data: configmaps };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get Secrets in client namespace
     */
    static async getClientSecrets(assignmentId) {
        try {
            const assignment = await this.getAssignmentWithCluster(assignmentId);
            if (!assignment) {
                return { success: false, error: 'Assignment not found' };
            }

            const command = `kubectl get secrets -n ${assignment.namespace_name} -o json`;
            const result = await this.executeKubectl(assignment.cluster_id, command);

            if (!result.success) {
                return result;
            }

            const data = JSON.parse(result.output);
            const secrets = data.items.map(secret => ({
                name: secret.metadata.name,
                type: secret.type,
                dataKeys: Object.keys(secret.data || {}),
                createdAt: secret.metadata.creationTimestamp
            }));

            return { success: true, data: secrets };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get PersistentVolumeClaims in client namespace
     */
    static async getClientPVCs(assignmentId) {
        try {
            const assignment = await this.getAssignmentWithCluster(assignmentId);
            if (!assignment) {
                return { success: false, error: 'Assignment not found' };
            }

            const command = `kubectl get pvc -n ${assignment.namespace_name} -o json`;
            const result = await this.executeKubectl(assignment.cluster_id, command);

            if (!result.success) {
                return result;
            }

            const data = JSON.parse(result.output);
            const pvcs = data.items.map(pvc => ({
                name: pvc.metadata.name,
                status: pvc.status.phase,
                capacity: pvc.status.capacity?.storage || pvc.spec.resources.requests.storage,
                accessModes: pvc.spec.accessModes,
                storageClass: pvc.spec.storageClassName,
                createdAt: pvc.metadata.creationTimestamp
            }));

            return { success: true, data: pvcs };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get Ingresses in client namespace
     */
    static async getClientIngresses(assignmentId) {
        try {
            const assignment = await this.getAssignmentWithCluster(assignmentId);
            if (!assignment) {
                return { success: false, error: 'Assignment not found' };
            }

            const command = `kubectl get ingress -n ${assignment.namespace_name} -o json`;
            const result = await this.executeKubectl(assignment.cluster_id, command);

            if (!result.success) {
                return result;
            }

            const data = JSON.parse(result.output);
            const ingresses = data.items.map(ing => ({
                name: ing.metadata.name,
                hosts: ing.spec.rules?.map(r => r.host) || [],
                paths: ing.spec.rules?.flatMap(r => r.http?.paths?.map(p => p.path) || []) || [],
                tls: ing.spec.tls ? true : false,
                createdAt: ing.metadata.creationTimestamp
            }));

            return { success: true, data: ingresses };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Scale deployment
     */
    static async scaleDeployment(assignmentId, deploymentName, replicas) {
        try {
            const assignment = await this.getAssignmentWithCluster(assignmentId);
            if (!assignment) {
                return { success: false, error: 'Assignment not found' };
            }

            const command = `kubectl scale deployment ${deploymentName} -n ${assignment.namespace_name} --replicas=${replicas}`;
            const result = await this.executeKubectl(assignment.cluster_id, command);

            if (result.success) {
                await this.logActivity(assignmentId, 'scale_deployment', 'Deployment', deploymentName, { replicas });
            }

            return result;
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Apply YAML to client namespace
     */
    static async applyYaml(assignmentId, yamlContent) {
        try {
            const assignment = await this.getAssignmentWithCluster(assignmentId);
            if (!assignment) {
                return { success: false, error: 'Assignment not found' };
            }

            // Ensure all resources are in client's namespace
            const modifiedYaml = this.enforceNamespace(yamlContent, assignment.namespace_name);

            const result = await this.applyYamlToCluster(assignment.cluster_id, modifiedYaml);

            if (result.success) {
                await this.logActivity(assignmentId, 'apply_yaml', 'YAML', 'custom', { preview: yamlContent.substring(0, 200) });
            }

            return result;
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get pod logs
     */
    static async getPodLogs(assignmentId, podName, containerName = null, options = {}) {
        try {
            const assignment = await this.getAssignmentWithCluster(assignmentId);
            if (!assignment) {
                return { success: false, error: 'Assignment not found' };
            }

            let command = `kubectl logs ${podName} -n ${assignment.namespace_name}`;
            if (containerName) {
                command += ` -c ${containerName}`;
            }
            if (options.tail) {
                command += ` --tail=${options.tail}`;
            }
            if (options.since) {
                command += ` --since=${options.since}`;
            }

            return await this.executeKubectl(assignment.cluster_id, command);
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Delete resource
     */
    static async deleteResource(assignmentId, kind, name) {
        try {
            const assignment = await this.getAssignmentWithCluster(assignmentId);
            if (!assignment) {
                return { success: false, error: 'Assignment not found' };
            }

            const command = `kubectl delete ${kind} ${name} -n ${assignment.namespace_name}`;
            const result = await this.executeKubectl(assignment.cluster_id, command);

            if (result.success) {
                await this.logActivity(assignmentId, 'delete_resource', kind, name);
            }

            return result;
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get resource usage metrics
     */
    static async getResourceUsage(assignmentId) {
        try {
            const assignment = await this.getAssignmentWithCluster(assignmentId);
            if (!assignment) {
                return { success: false, error: 'Assignment not found' };
            }

            // Get quota usage
            const quotaCommand = `kubectl get resourcequota client-quota -n ${assignment.namespace_name} -o json`;
            const quotaResult = await this.executeKubectl(assignment.cluster_id, quotaCommand);

            let usage = {
                pods: { used: 0, limit: 0 },
                cpu: { used: '0', limit: '0' },
                memory: { used: '0', limit: '0' },
                storage: { used: '0', limit: '0' }
            };

            if (quotaResult.success) {
                const quota = JSON.parse(quotaResult.output);
                usage = {
                    pods: {
                        used: parseInt(quota.status?.used?.pods || 0),
                        limit: parseInt(quota.status?.hard?.pods || 0)
                    },
                    cpu: {
                        used: quota.status?.used?.['requests.cpu'] || '0',
                        limit: quota.status?.hard?.['requests.cpu'] || '0'
                    },
                    memory: {
                        used: quota.status?.used?.['requests.memory'] || '0',
                        limit: quota.status?.hard?.['requests.memory'] || '0'
                    },
                    storage: {
                        used: quota.status?.used?.['requests.storage'] || '0',
                        limit: quota.status?.hard?.['requests.storage'] || '0'
                    }
                };
            }

            return { success: true, data: usage };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get client's kubeconfig
     */
    static async getKubeconfig(assignmentId) {
        try {
            const [assignments] = await db.query(
                'SELECT kubeconfig_encrypted, kubectl_access FROM client_k8s_assignments a JOIN k8s_hosting_tiers t ON a.tier_id = t.id WHERE a.id = ?',
                [assignmentId]
            );

            if (assignments.length === 0) {
                return { success: false, error: 'Assignment not found' };
            }

            if (!assignments[0].kubectl_access) {
                return { success: false, error: 'Kubectl access not enabled for this tier' };
            }

            const kubeconfig = this.decrypt(assignments[0].kubeconfig_encrypted);
            return { success: true, kubeconfig };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== HELPER METHODS ====================

    static async getAssignmentWithCluster(assignmentId) {
        const [assignments] = await db.query(`
            SELECT a.*, c.id as cluster_id
            FROM client_k8s_assignments a
            LEFT JOIN selfhosted_k8s_clusters c ON a.cluster_id = c.id OR a.dedicated_cluster_id = c.id
            WHERE a.id = ?
        `, [assignmentId]);
        return assignments.length > 0 ? assignments[0] : null;
    }

    static async executeKubectl(clusterId, command) {
        try {
            // Get cluster SSH details
            const [clusters] = await db.query(`
                SELECT c.*, s.hostname, s.ip_address, s.username, s.password_encrypted, s.ssh_key
                FROM selfhosted_k8s_clusters c
                JOIN client_servers s ON c.master_server_id = s.id
                WHERE c.id = ?
            `, [clusterId]);

            if (clusters.length === 0) {
                return { success: false, error: 'Cluster not found' };
            }

            const cluster = clusters[0];
            const sshConfig = {
                host: cluster.ip_address || cluster.hostname,
                port: 22,
                username: cluster.username || 'root',
                privateKey: cluster.ssh_key,
                password: cluster.password_encrypted ? selfhostedK8sService.decrypt(cluster.password_encrypted) : null
            };

            return await selfhostedK8sService.executeSSH(sshConfig, command);
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    static async applyYamlToCluster(clusterId, yamlContent) {
        try {
            const command = `cat <<'EOFYAML' | kubectl apply -f -
${yamlContent}
EOFYAML`;
            return await this.executeKubectl(clusterId, command);
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    static enforceNamespace(yamlContent, namespace) {
        // Simple namespace injection - in production use proper YAML parsing
        const lines = yamlContent.split('\n');
        const result = [];
        let inMetadata = false;
        let hasNamespace = false;

        for (const line of lines) {
            result.push(line);
            if (line.trim() === 'metadata:') {
                inMetadata = true;
            } else if (inMetadata && line.trim().startsWith('namespace:')) {
                hasNamespace = true;
            } else if (inMetadata && !line.startsWith('  ') && line.trim() !== '') {
                if (!hasNamespace) {
                    result.splice(result.length - 1, 0, `  namespace: ${namespace}`);
                }
                inMetadata = false;
                hasNamespace = false;
            }
        }

        return result.join('\n');
    }

    static getPodReadyCount(pod) {
        const ready = pod.status.containerStatuses?.filter(c => c.ready).length || 0;
        const total = pod.spec.containers.length;
        return `${ready}/${total}`;
    }

    static getPodRestarts(pod) {
        return pod.status.containerStatuses?.reduce((sum, c) => sum + c.restartCount, 0) || 0;
    }

    static async updateAssignmentStatus(assignmentId, status, message = null) {
        await db.query(
            'UPDATE client_k8s_assignments SET status = ?, status_message = ? WHERE id = ?',
            [status, message, assignmentId]
        );
    }

    static async logActivity(assignmentId, action, resourceType, resourceName, data = null) {
        try {
            await db.query(`
                INSERT INTO k8s_activity_logs (assignment_id, action, resource_type, resource_name, request_data)
                VALUES (?, ?, ?, ?, ?)
            `, [assignmentId, action, resourceType, resourceName, data ? JSON.stringify(data) : null]);
        } catch (error) {
            console.error('Activity log error:', error);
        }
    }
}

module.exports = ClientK8sService;
