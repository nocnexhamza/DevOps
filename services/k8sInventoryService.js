/**
 * Kubernetes Inventory Scanner Service
 * Scans clusters for all resources and provides inventory management
 */

const axios = require('axios');
const https = require('https');
const db = require('../config/database');

class K8sInventoryService {
    constructor() {
        this.resourceTypes = [
            { type: 'deployment', apiPath: 'apis/apps/v1', resource: 'deployments' },
            { type: 'statefulset', apiPath: 'apis/apps/v1', resource: 'statefulsets' },
            { type: 'daemonset', apiPath: 'apis/apps/v1', resource: 'daemonsets' },
            { type: 'service', apiPath: 'api/v1', resource: 'services' },
            { type: 'ingress', apiPath: 'apis/networking.k8s.io/v1', resource: 'ingresses' },
            { type: 'configmap', apiPath: 'api/v1', resource: 'configmaps' },
            { type: 'secret', apiPath: 'api/v1', resource: 'secrets' },
            { type: 'pvc', apiPath: 'api/v1', resource: 'persistentvolumeclaims' },
            { type: 'serviceaccount', apiPath: 'api/v1', resource: 'serviceaccounts' },
            { type: 'role', apiPath: 'apis/rbac.authorization.k8s.io/v1', resource: 'roles' },
            { type: 'rolebinding', apiPath: 'apis/rbac.authorization.k8s.io/v1', resource: 'rolebindings' },
            { type: 'networkpolicy', apiPath: 'apis/networking.k8s.io/v1', resource: 'networkpolicies' },
            { type: 'hpa', apiPath: 'apis/autoscaling/v2', resource: 'horizontalpodautoscalers' },
            { type: 'job', apiPath: 'apis/batch/v1', resource: 'jobs' },
            { type: 'cronjob', apiPath: 'apis/batch/v1', resource: 'cronjobs' }
        ];

        this.clusterScopedTypes = [
            { type: 'pv', apiPath: 'api/v1', resource: 'persistentvolumes' },
            { type: 'clusterrole', apiPath: 'apis/rbac.authorization.k8s.io/v1', resource: 'clusterroles' },
            { type: 'clusterrolebinding', apiPath: 'apis/rbac.authorization.k8s.io/v1', resource: 'clusterrolebindings' }
        ];
    }

    /**
     * Perform full cluster scan
     */
    async scanCluster(clusterId, migrationId = null, options = {}) {
        const results = {
            clusterId,
            migrationId,
            scanDate: new Date(),
            resources: [],
            summary: {},
            errors: []
        };

        try {
            // Get cluster config
            const [clusters] = await db.query('SELECT * FROM k8s_clusters WHERE id = ?', [clusterId]);
            if (clusters.length === 0) {
                throw new Error('Cluster not found');
            }

            const cluster = clusters[0];
            const namespaces = options.namespaces || await this.getNamespaces(cluster);

            // Scan namespaced resources
            for (const ns of namespaces) {
                if (this.shouldSkipNamespace(ns, options)) continue;

                for (const resourceDef of this.resourceTypes) {
                    try {
                        const items = await this.scanResourceType(cluster, resourceDef, ns);
                        for (const item of items) {
                            const processed = this.processResource(item, resourceDef.type, ns, cluster);
                            results.resources.push(processed);

                            // Save to database
                            await this.saveInventoryItem(processed, clusterId, migrationId);
                        }
                    } catch (err) {
                        results.errors.push({
                            namespace: ns,
                            resourceType: resourceDef.type,
                            error: err.message
                        });
                    }
                }
            }

            // Scan cluster-scoped resources
            if (options.includeClusterScoped !== false) {
                for (const resourceDef of this.clusterScopedTypes) {
                    try {
                        const items = await this.scanClusterResource(cluster, resourceDef);
                        for (const item of items) {
                            const processed = this.processResource(item, resourceDef.type, '', cluster);
                            results.resources.push(processed);
                            await this.saveInventoryItem(processed, clusterId, migrationId);
                        }
                    } catch (err) {
                        results.errors.push({
                            resourceType: resourceDef.type,
                            error: err.message
                        });
                    }
                }
            }

            // Generate summary
            results.summary = this.generateSummary(results.resources);

            return results;
        } catch (error) {
            console.error('Cluster scan error:', error);
            throw error;
        }
    }

    /**
     * Make a request to the Kubernetes API
     */
    async makeRequest(cluster, path, method = 'GET', data = null) {
        try {
            // Build URL from cluster config
            const apiServer = cluster.api_server || cluster.api_url;
            if (!apiServer) {
                throw new Error('Cluster API server not configured');
            }

            const url = `${apiServer}/${path}`;

            // Setup headers
            const headers = {
                'Content-Type': 'application/json'
            };

            // Add authentication
            if (cluster.service_account_token) {
                headers['Authorization'] = `Bearer ${cluster.service_account_token}`;
            } else if (cluster.token) {
                headers['Authorization'] = `Bearer ${cluster.token}`;
            }

            // Create axios instance with SSL handling
            const httpsAgent = new https.Agent({
                rejectUnauthorized: cluster.skip_tls_verify !== true
            });

            const config = {
                method,
                url,
                headers,
                httpsAgent,
                timeout: 30000
            };

            if (data) {
                config.data = data;
            }

            const response = await axios(config);
            return response.data;
        } catch (error) {
            console.error(`K8s API request failed: ${path}`, error.message);
            throw error;
        }
    }

    /**
     * Get all namespaces in cluster
     */
    async getNamespaces(cluster) {
        try {
            const response = await this.makeRequest(cluster, 'api/v1/namespaces');
            return response.items.map(ns => ns.metadata.name);
        } catch (error) {
            console.error('Failed to get namespaces:', error);
            return ['default'];
        }
    }

    /**
     * Check if namespace should be skipped
     */
    shouldSkipNamespace(namespace, options) {
        const systemNamespaces = ['kube-system', 'kube-public', 'kube-node-lease'];
        if (options.skipSystemNamespaces !== false && systemNamespaces.includes(namespace)) {
            return true;
        }
        if (options.excludeNamespaces && options.excludeNamespaces.includes(namespace)) {
            return true;
        }
        return false;
    }

    /**
     * Scan a specific resource type in a namespace
     */
    async scanResourceType(cluster, resourceDef, namespace) {
        try {
            const path = `${resourceDef.apiPath}/namespaces/${namespace}/${resourceDef.resource}`;
            const response = await this.makeRequest(cluster, path);
            return response.items || [];
        } catch (error) {
            if (error.response?.status === 404) {
                return []; // Resource type doesn't exist in this namespace
            }
            throw error;
        }
    }

    /**
     * Scan cluster-scoped resources
     */
    async scanClusterResource(cluster, resourceDef) {
        try {
            const path = `${resourceDef.apiPath}/${resourceDef.resource}`;
            const response = await this.makeRequest(cluster, path);
            return response.items || [];
        } catch (error) {
            if (error.response?.status === 404) {
                return [];
            }
            throw error;
        }
    }

    /**
     * Process a resource and extract metadata
     */
    processResource(item, type, namespace, cluster) {
        const metadata = {
            apiVersion: item.apiVersion,
            kind: item.kind
        };

        // Extract type-specific metadata
        switch (type) {
            case 'deployment':
            case 'statefulset':
            case 'daemonset':
                metadata.replicas = item.spec?.replicas;
                metadata.images = this.extractImages(item.spec?.template?.spec?.containers);
                metadata.selector = item.spec?.selector;
                metadata.strategy = item.spec?.strategy || item.spec?.updateStrategy;
                break;

            case 'service':
                metadata.type = item.spec?.type;
                metadata.ports = item.spec?.ports;
                metadata.selector = item.spec?.selector;
                metadata.clusterIP = item.spec?.clusterIP;
                break;

            case 'ingress':
                metadata.rules = item.spec?.rules;
                metadata.tls = item.spec?.tls;
                metadata.ingressClassName = item.spec?.ingressClassName;
                break;

            case 'pvc':
                metadata.storageClass = item.spec?.storageClassName;
                metadata.accessModes = item.spec?.accessModes;
                metadata.storage = item.spec?.resources?.requests?.storage;
                metadata.volumeName = item.spec?.volumeName;
                break;

            case 'secret':
                metadata.type = item.type;
                metadata.keys = Object.keys(item.data || {});
                // Don't store actual secret data
                break;

            case 'configmap':
                metadata.keys = Object.keys(item.data || {});
                break;

            case 'hpa':
                metadata.minReplicas = item.spec?.minReplicas;
                metadata.maxReplicas = item.spec?.maxReplicas;
                metadata.targetRef = item.spec?.scaleTargetRef;
                metadata.metrics = item.spec?.metrics;
                break;

            case 'networkpolicy':
                metadata.podSelector = item.spec?.podSelector;
                metadata.policyTypes = item.spec?.policyTypes;
                metadata.ingress = item.spec?.ingress;
                metadata.egress = item.spec?.egress;
                break;
        }

        // Detect potential issues
        const issues = this.detectIssues(item, type, metadata);

        // Detect dependencies
        const dependencies = this.detectDependencies(item, type);

        return {
            resourceType: type,
            resourceName: item.metadata?.name,
            namespace: namespace || item.metadata?.namespace || '',
            labels: item.metadata?.labels || {},
            annotations: item.metadata?.annotations || {},
            yamlContent: this.toYaml(item),
            metadata,
            dependencies,
            issues,
            status: 'discovered'
        };
    }

    /**
     * Extract container images
     */
    extractImages(containers) {
        if (!containers) return [];
        return containers.map(c => ({
            name: c.name,
            image: c.image,
            ports: c.ports,
            resources: c.resources
        }));
    }

    /**
     * Detect potential issues with a resource
     */
    detectIssues(item, type, metadata) {
        const issues = [];

        // Check for missing resource limits
        if (['deployment', 'statefulset', 'daemonset'].includes(type)) {
            const containers = item.spec?.template?.spec?.containers || [];
            for (const container of containers) {
                if (!container.resources?.limits) {
                    issues.push({
                        severity: 'warning',
                        message: `Container ${container.name} has no resource limits defined`
                    });
                }
                if (!container.resources?.requests) {
                    issues.push({
                        severity: 'info',
                        message: `Container ${container.name} has no resource requests defined`
                    });
                }
                // Check for latest tag
                if (container.image?.endsWith(':latest') || !container.image?.includes(':')) {
                    issues.push({
                        severity: 'warning',
                        message: `Container ${container.name} uses 'latest' or no tag - consider pinning version`
                    });
                }
            }
        }

        // Check for NodePort services (might need adjustment)
        if (type === 'service' && metadata.type === 'NodePort') {
            issues.push({
                severity: 'info',
                message: 'NodePort service may need port adjustment in target cluster'
            });
        }

        // Check for hostPath volumes
        if (['deployment', 'statefulset', 'daemonset'].includes(type)) {
            const volumes = item.spec?.template?.spec?.volumes || [];
            for (const vol of volumes) {
                if (vol.hostPath) {
                    issues.push({
                        severity: 'error',
                        message: `Volume ${vol.name} uses hostPath - may not work in target cluster`
                    });
                }
            }
        }

        return issues;
    }

    /**
     * Detect dependencies between resources
     */
    detectDependencies(item, type) {
        const dependencies = [];

        // Service selector dependencies
        if (type === 'service' && item.spec?.selector) {
            dependencies.push({
                type: 'selector',
                resource: 'deployment/statefulset',
                selector: item.spec.selector
            });
        }

        // ConfigMap and Secret references
        if (['deployment', 'statefulset', 'daemonset'].includes(type)) {
            const containers = item.spec?.template?.spec?.containers || [];
            for (const container of containers) {
                // Env from ConfigMap/Secret
                for (const envFrom of (container.envFrom || [])) {
                    if (envFrom.configMapRef) {
                        dependencies.push({
                            type: 'configmap',
                            name: envFrom.configMapRef.name,
                            namespace: item.metadata?.namespace
                        });
                    }
                    if (envFrom.secretRef) {
                        dependencies.push({
                            type: 'secret',
                            name: envFrom.secretRef.name,
                            namespace: item.metadata?.namespace
                        });
                    }
                }
            }

            // Volume references
            const volumes = item.spec?.template?.spec?.volumes || [];
            for (const vol of volumes) {
                if (vol.configMap) {
                    dependencies.push({
                        type: 'configmap',
                        name: vol.configMap.name,
                        namespace: item.metadata?.namespace
                    });
                }
                if (vol.secret) {
                    dependencies.push({
                        type: 'secret',
                        name: vol.secret.secretName,
                        namespace: item.metadata?.namespace
                    });
                }
                if (vol.persistentVolumeClaim) {
                    dependencies.push({
                        type: 'pvc',
                        name: vol.persistentVolumeClaim.claimName,
                        namespace: item.metadata?.namespace
                    });
                }
            }
        }

        // Ingress service references
        if (type === 'ingress') {
            const rules = item.spec?.rules || [];
            for (const rule of rules) {
                for (const path of (rule.http?.paths || [])) {
                    if (path.backend?.service) {
                        dependencies.push({
                            type: 'service',
                            name: path.backend.service.name,
                            namespace: item.metadata?.namespace
                        });
                    }
                }
            }
        }

        return dependencies;
    }

    /**
     * Convert resource to YAML string
     */
    toYaml(item) {
        // Simple YAML-like output (use js-yaml for proper YAML)
        try {
            // Remove managed fields and other runtime data
            const cleaned = { ...item };
            if (cleaned.metadata) {
                delete cleaned.metadata.managedFields;
                delete cleaned.metadata.resourceVersion;
                delete cleaned.metadata.uid;
                delete cleaned.metadata.creationTimestamp;
                delete cleaned.metadata.generation;
            }
            delete cleaned.status;

            return JSON.stringify(cleaned, null, 2);
        } catch (e) {
            return JSON.stringify(item);
        }
    }

    /**
     * Save inventory item to database
     */
    async saveInventoryItem(item, clusterId, migrationId) {
        try {
            await db.query(`
                INSERT INTO k8s_migration_inventories
                (migration_id, cluster_id, resource_type, resource_name, namespace, labels, annotations, yaml_content, metadata_json, dependencies, issues, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    labels = VALUES(labels),
                    annotations = VALUES(annotations),
                    yaml_content = VALUES(yaml_content),
                    metadata_json = VALUES(metadata_json),
                    dependencies = VALUES(dependencies),
                    issues = VALUES(issues),
                    scan_date = NOW()
            `, [
                migrationId,
                clusterId,
                item.resourceType,
                item.resourceName,
                item.namespace,
                JSON.stringify(item.labels),
                JSON.stringify(item.annotations),
                item.yamlContent,
                JSON.stringify(item.metadata),
                JSON.stringify(item.dependencies),
                JSON.stringify(item.issues),
                item.status
            ]);
        } catch (error) {
            console.error('Failed to save inventory item:', error);
        }
    }

    /**
     * Generate summary of scanned resources
     */
    generateSummary(resources) {
        const summary = {
            total: resources.length,
            byType: {},
            byNamespace: {},
            issueCount: { error: 0, warning: 0, info: 0 }
        };

        for (const res of resources) {
            // Count by type
            summary.byType[res.resourceType] = (summary.byType[res.resourceType] || 0) + 1;

            // Count by namespace
            const ns = res.namespace || 'cluster-scoped';
            summary.byNamespace[ns] = (summary.byNamespace[ns] || 0) + 1;

            // Count issues
            for (const issue of (res.issues || [])) {
                summary.issueCount[issue.severity] = (summary.issueCount[issue.severity] || 0) + 1;
            }
        }

        return summary;
    }

    /**
     * Compare two cluster inventories
     */
    async compareInventories(sourceClusterId, targetClusterId, migrationId) {
        try {
            // Get inventories
            const [sourceItems] = await db.query(
                'SELECT * FROM k8s_migration_inventories WHERE cluster_id = ? AND migration_id = ?',
                [sourceClusterId, migrationId]
            );
            const [targetItems] = await db.query(
                'SELECT * FROM k8s_migration_inventories WHERE cluster_id = ? AND migration_id = ?',
                [targetClusterId, migrationId]
            );

            // Build lookup maps
            const sourceMap = new Map();
            for (const item of sourceItems) {
                const key = `${item.namespace}/${item.resource_type}/${item.resource_name}`;
                sourceMap.set(key, item);
            }

            const targetMap = new Map();
            for (const item of targetItems) {
                const key = `${item.namespace}/${item.resource_type}/${item.resource_name}`;
                targetMap.set(key, item);
            }

            const comparison = {
                onlyInSource: [],
                onlyInTarget: [],
                inBoth: [],
                differences: []
            };

            // Find items only in source
            for (const [key, item] of sourceMap) {
                if (!targetMap.has(key)) {
                    comparison.onlyInSource.push({
                        type: item.resource_type,
                        name: item.resource_name,
                        namespace: item.namespace
                    });
                } else {
                    comparison.inBoth.push(key);
                    // Compare the items
                    const targetItem = targetMap.get(key);
                    const diffs = this.compareItems(item, targetItem);
                    if (diffs.length > 0) {
                        comparison.differences.push({
                            type: item.resource_type,
                            name: item.resource_name,
                            namespace: item.namespace,
                            diffs
                        });
                    }
                }
            }

            // Find items only in target
            for (const [key, item] of targetMap) {
                if (!sourceMap.has(key)) {
                    comparison.onlyInTarget.push({
                        type: item.resource_type,
                        name: item.resource_name,
                        namespace: item.namespace
                    });
                }
            }

            // Calculate compatibility score
            const totalResources = sourceMap.size;
            const matchingResources = comparison.inBoth.length - comparison.differences.length;
            comparison.compatibilityScore = totalResources > 0
                ? Math.round((matchingResources / totalResources) * 100)
                : 100;

            // Save comparison result
            await db.query(`
                INSERT INTO k8s_migration_comparisons
                (migration_id, comparison_type, source_data, target_data, differences, compatibility_score)
                VALUES (?, 'resources', ?, ?, ?, ?)
            `, [
                migrationId,
                JSON.stringify({ count: sourceItems.length }),
                JSON.stringify({ count: targetItems.length }),
                JSON.stringify(comparison),
                comparison.compatibilityScore
            ]);

            return comparison;
        } catch (error) {
            console.error('Comparison error:', error);
            throw error;
        }
    }

    /**
     * Compare two inventory items
     */
    compareItems(source, target) {
        const diffs = [];

        // Compare metadata
        const sourceMetadata = JSON.parse(source.metadata_json || '{}');
        const targetMetadata = JSON.parse(target.metadata_json || '{}');

        // Check replicas
        if (sourceMetadata.replicas !== targetMetadata.replicas) {
            diffs.push({
                field: 'replicas',
                source: sourceMetadata.replicas,
                target: targetMetadata.replicas
            });
        }

        // Check images
        if (JSON.stringify(sourceMetadata.images) !== JSON.stringify(targetMetadata.images)) {
            diffs.push({
                field: 'images',
                source: sourceMetadata.images,
                target: targetMetadata.images
            });
        }

        return diffs;
    }

    /**
     * Get inventory for a migration
     */
    async getInventory(migrationId, filters = {}) {
        let query = 'SELECT * FROM k8s_migration_inventories WHERE migration_id = ?';
        const params = [migrationId];

        if (filters.resourceType) {
            query += ' AND resource_type = ?';
            params.push(filters.resourceType);
        }
        if (filters.namespace) {
            query += ' AND namespace = ?';
            params.push(filters.namespace);
        }
        if (filters.status) {
            query += ' AND status = ?';
            params.push(filters.status);
        }

        query += ' ORDER BY namespace, resource_type, resource_name';

        const [items] = await db.query(query, params);
        return items;
    }

    /**
     * Export inventory to YAML
     */
    async exportInventory(migrationId, format = 'yaml') {
        const [items] = await db.query(
            'SELECT * FROM k8s_migration_inventories WHERE migration_id = ? ORDER BY namespace, resource_type',
            [migrationId]
        );

        if (format === 'json') {
            return JSON.stringify(items.map(i => ({
                ...i,
                metadata_json: JSON.parse(i.metadata_json || '{}'),
                labels: JSON.parse(i.labels || '{}'),
                annotations: JSON.parse(i.annotations || '{}')
            })), null, 2);
        }

        // Return YAML-like content for each resource
        return items.map(i => i.yaml_content).join('\n---\n');
    }
}

module.exports = new K8sInventoryService();
