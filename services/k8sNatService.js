/**
 * Kubernetes NAT Management Service
 * Manages NAT rules, port forwarding, ingress, and network policies
 */

const db = require('../config/database');
const { spawn } = require('child_process');

class K8sNatService {
    constructor() {
        this.activePortForwards = new Map(); // Track active port-forward processes
    }

    // ==================== NAT RULES ====================

    /**
     * Create a NAT rule
     */
    async createNatRule(userId, ruleData) {
        const [result] = await db.query(`
            INSERT INTO k8s_nat_rules
            (user_id, cluster_id, namespace, name, description, rule_type, protocol,
             source_type, source_name, source_port, source_ip, source_cidr,
             dest_type, dest_name, dest_port, dest_ip, dest_cidr,
             external_port, external_ip, node_port)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            userId,
            ruleData.clusterId || null,
            ruleData.namespace || 'default',
            ruleData.name,
            ruleData.description || null,
            ruleData.ruleType,
            ruleData.protocol || 'TCP',
            ruleData.sourceType,
            ruleData.sourceName || null,
            ruleData.sourcePort || null,
            ruleData.sourceIp || null,
            ruleData.sourceCidr || null,
            ruleData.destType,
            ruleData.destName || null,
            ruleData.destPort,
            ruleData.destIp || null,
            ruleData.destCidr || null,
            ruleData.externalPort || null,
            ruleData.externalIp || null,
            ruleData.nodePort || null
        ]);

        return { id: result.insertId, ...ruleData };
    }

    /**
     * Get NAT rule by ID
     */
    async getNatRule(ruleId, userId = null) {
        let sql = 'SELECT * FROM k8s_nat_rules WHERE id = ?';
        const params = [ruleId];

        if (userId) {
            sql += ' AND user_id = ?';
            params.push(userId);
        }

        const [rules] = await db.query(sql, params);
        return rules[0] || null;
    }

    /**
     * Get user's NAT rules
     */
    async getUserNatRules(userId, filters = {}) {
        let sql = 'SELECT * FROM k8s_nat_rules WHERE user_id = ?';
        const params = [userId];

        if (filters.ruleType) {
            sql += ' AND rule_type = ?';
            params.push(filters.ruleType);
        }

        if (filters.status) {
            sql += ' AND status = ?';
            params.push(filters.status);
        }

        if (filters.namespace) {
            sql += ' AND namespace = ?';
            params.push(filters.namespace);
        }

        sql += ' ORDER BY created_at DESC';

        const [rules] = await db.query(sql, params);
        return rules;
    }

    /**
     * Get all NAT rules (admin)
     */
    async getAllNatRules(filters = {}) {
        let sql = `
            SELECT nr.*, u.full_name as owner_name, u.email as owner_email
            FROM k8s_nat_rules nr
            JOIN users u ON nr.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (filters.userId) {
            sql += ' AND nr.user_id = ?';
            params.push(filters.userId);
        }

        if (filters.ruleType) {
            sql += ' AND nr.rule_type = ?';
            params.push(filters.ruleType);
        }

        if (filters.status) {
            sql += ' AND nr.status = ?';
            params.push(filters.status);
        }

        sql += ' ORDER BY nr.created_at DESC';

        if (filters.limit) {
            sql += ' LIMIT ?';
            params.push(parseInt(filters.limit));
        }

        const [rules] = await db.query(sql, params);
        return rules;
    }

    /**
     * Update NAT rule
     */
    async updateNatRule(ruleId, userId, updates) {
        const allowedFields = [
            'name', 'description', 'namespace', 'protocol',
            'source_name', 'source_port', 'source_ip', 'source_cidr',
            'dest_name', 'dest_port', 'dest_ip', 'dest_cidr',
            'external_port', 'external_ip', 'node_port', 'is_enabled'
        ];

        const fields = [];
        const values = [];

        for (const [key, value] of Object.entries(updates)) {
            if (allowedFields.includes(key)) {
                fields.push(`${key} = ?`);
                values.push(value);
            }
        }

        if (fields.length === 0) return false;

        values.push(ruleId, userId);

        const [result] = await db.query(`
            UPDATE k8s_nat_rules SET ${fields.join(', ')}
            WHERE id = ? AND user_id = ?
        `, values);

        return result.affectedRows > 0;
    }

    /**
     * Delete NAT rule
     */
    async deleteNatRule(ruleId, userId) {
        const [result] = await db.query(
            'DELETE FROM k8s_nat_rules WHERE id = ? AND user_id = ?',
            [ruleId, userId]
        );
        return result.affectedRows > 0;
    }

    /**
     * Toggle NAT rule
     */
    async toggleNatRule(ruleId, userId) {
        const rule = await this.getNatRule(ruleId, userId);
        if (!rule) throw new Error('Rule not found');

        await db.query(
            'UPDATE k8s_nat_rules SET is_enabled = ? WHERE id = ?',
            [!rule.is_enabled, ruleId]
        );

        return !rule.is_enabled;
    }

    /**
     * Apply NAT rule (generate kubectl command)
     */
    async applyNatRule(ruleId, userId) {
        const rule = await this.getNatRule(ruleId, userId);
        if (!rule) throw new Error('Rule not found');

        try {
            let command = '';

            switch (rule.rule_type) {
                case 'port_forward':
                    // Start port-forward
                    await this.startPortForward(userId, {
                        namespace: rule.namespace,
                        targetType: rule.source_type,
                        targetName: rule.source_name,
                        targetPort: rule.source_port,
                        localPort: rule.external_port || rule.source_port
                    });
                    break;

                case 'node_port':
                    command = this.generateNodePortService(rule);
                    break;

                case 'load_balancer':
                    command = this.generateLoadBalancerService(rule);
                    break;

                default:
                    throw new Error('Unsupported rule type for direct apply');
            }

            await db.query(`
                UPDATE k8s_nat_rules
                SET status = 'active', last_applied_at = NOW()
                WHERE id = ?
            `, [ruleId]);

            return { success: true, command };
        } catch (error) {
            await db.query(`
                UPDATE k8s_nat_rules
                SET status = 'error', error_message = ?
                WHERE id = ?
            `, [error.message, ruleId]);

            throw error;
        }
    }

    /**
     * Generate NodePort service YAML
     */
    generateNodePortService(rule) {
        return `apiVersion: v1
kind: Service
metadata:
  name: ${rule.name}-nodeport
  namespace: ${rule.namespace}
spec:
  type: NodePort
  selector:
    app: ${rule.dest_name}
  ports:
    - protocol: ${rule.protocol}
      port: ${rule.dest_port}
      targetPort: ${rule.dest_port}
      nodePort: ${rule.node_port || ''}`;
    }

    /**
     * Generate LoadBalancer service YAML
     */
    generateLoadBalancerService(rule) {
        return `apiVersion: v1
kind: Service
metadata:
  name: ${rule.name}-lb
  namespace: ${rule.namespace}
spec:
  type: LoadBalancer
  selector:
    app: ${rule.dest_name}
  ports:
    - protocol: ${rule.protocol}
      port: ${rule.external_port || rule.dest_port}
      targetPort: ${rule.dest_port}`;
    }

    // ==================== PORT FORWARDING ====================

    /**
     * Start port forward
     */
    async startPortForward(userId, options) {
        const { namespace, targetType, targetName, targetPort, localPort, localAddress } = options;

        // Check if port is already in use
        const [existing] = await db.query(
            'SELECT id FROM k8s_port_forwards WHERE local_port = ? AND status = "running"',
            [localPort]
        );

        if (existing.length > 0) {
            throw new Error(`Port ${localPort} is already in use`);
        }

        // Insert record
        const [result] = await db.query(`
            INSERT INTO k8s_port_forwards
            (user_id, namespace, target_type, target_name, target_port, local_port, local_address, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'starting')
        `, [userId, namespace || 'default', targetType, targetName, targetPort, localPort, localAddress || '127.0.0.1']);

        const forwardId = result.insertId;

        // In a real implementation, you would spawn kubectl port-forward here
        // For now, we simulate it
        await db.query(`
            UPDATE k8s_port_forwards
            SET status = 'running', started_at = NOW()
            WHERE id = ?
        `, [forwardId]);

        return {
            id: forwardId,
            localPort,
            targetPort,
            command: `kubectl port-forward ${targetType}/${targetName} ${localPort}:${targetPort} -n ${namespace || 'default'}`
        };
    }

    /**
     * Stop port forward
     */
    async stopPortForward(forwardId, userId) {
        const [forwards] = await db.query(
            'SELECT * FROM k8s_port_forwards WHERE id = ? AND user_id = ?',
            [forwardId, userId]
        );

        if (forwards.length === 0) {
            throw new Error('Port forward not found');
        }

        const forward = forwards[0];

        // Kill process if running
        if (forward.pid && this.activePortForwards.has(forwardId)) {
            const process = this.activePortForwards.get(forwardId);
            process.kill();
            this.activePortForwards.delete(forwardId);
        }

        await db.query(`
            UPDATE k8s_port_forwards
            SET status = 'stopped', stopped_at = NOW()
            WHERE id = ?
        `, [forwardId]);

        return true;
    }

    /**
     * Get active port forwards
     */
    async getActivePortForwards(userId) {
        const [forwards] = await db.query(`
            SELECT * FROM k8s_port_forwards
            WHERE user_id = ? AND status = 'running'
            ORDER BY created_at DESC
        `, [userId]);

        return forwards;
    }

    /**
     * Get all port forwards
     */
    async getAllPortForwards(userId, includeInactive = false) {
        let sql = 'SELECT * FROM k8s_port_forwards WHERE user_id = ?';
        if (!includeInactive) {
            sql += ' AND status IN ("starting", "running")';
        }
        sql += ' ORDER BY created_at DESC';

        const [forwards] = await db.query(sql, [userId]);
        return forwards;
    }

    // ==================== INGRESS RULES ====================

    /**
     * Create ingress rule
     */
    async createIngressRule(userId, ingressData) {
        const [result] = await db.query(`
            INSERT INTO k8s_ingress_rules
            (user_id, cluster_id, namespace, name, description, ingress_class,
             tls_enabled, tls_secret_name, tls_hosts, rules, annotations)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            userId,
            ingressData.clusterId || null,
            ingressData.namespace || 'default',
            ingressData.name,
            ingressData.description || null,
            ingressData.ingressClass || 'nginx',
            ingressData.tlsEnabled ? 1 : 0,
            ingressData.tlsSecretName || null,
            JSON.stringify(ingressData.tlsHosts || []),
            JSON.stringify(ingressData.rules),
            JSON.stringify(ingressData.annotations || {})
        ]);

        return { id: result.insertId, ...ingressData };
    }

    /**
     * Get user's ingress rules
     */
    async getUserIngressRules(userId, filters = {}) {
        let sql = 'SELECT * FROM k8s_ingress_rules WHERE user_id = ?';
        const params = [userId];

        if (filters.namespace) {
            sql += ' AND namespace = ?';
            params.push(filters.namespace);
        }

        if (filters.status) {
            sql += ' AND status = ?';
            params.push(filters.status);
        }

        sql += ' ORDER BY created_at DESC';

        const [rules] = await db.query(sql, params);

        // Parse JSON fields
        return rules.map(rule => ({
            ...rule,
            tls_hosts: JSON.parse(rule.tls_hosts || '[]'),
            rules: JSON.parse(rule.rules || '[]'),
            annotations: JSON.parse(rule.annotations || '{}')
        }));
    }

    /**
     * Generate ingress YAML
     */
    generateIngressYaml(ingress) {
        const rules = typeof ingress.rules === 'string' ? JSON.parse(ingress.rules) : ingress.rules;
        const annotations = typeof ingress.annotations === 'string' ? JSON.parse(ingress.annotations) : ingress.annotations;

        let yaml = `apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: ${ingress.name}
  namespace: ${ingress.namespace}
  annotations:
    kubernetes.io/ingress.class: "${ingress.ingress_class}"`;

        // Add custom annotations
        for (const [key, value] of Object.entries(annotations)) {
            yaml += `\n    ${key}: "${value}"`;
        }

        yaml += `
spec:`;

        // Add TLS if enabled
        if (ingress.tls_enabled) {
            const tlsHosts = typeof ingress.tls_hosts === 'string' ? JSON.parse(ingress.tls_hosts) : ingress.tls_hosts;
            yaml += `
  tls:
    - hosts:`;
            tlsHosts.forEach(host => {
                yaml += `\n        - ${host}`;
            });
            if (ingress.tls_secret_name) {
                yaml += `\n      secretName: ${ingress.tls_secret_name}`;
            }
        }

        // Add rules
        yaml += `
  rules:`;
        rules.forEach(rule => {
            yaml += `
    - host: ${rule.host}
      http:
        paths:`;
            (rule.paths || []).forEach(path => {
                yaml += `
          - path: ${path.path || '/'}
            pathType: ${path.pathType || 'Prefix'}
            backend:
              service:
                name: ${path.serviceName}
                port:
                  number: ${path.servicePort}`;
            });
        });

        return yaml;
    }

    // ==================== NETWORK POLICIES ====================

    /**
     * Create network policy
     */
    async createNetworkPolicy(userId, policyData) {
        const [result] = await db.query(`
            INSERT INTO k8s_network_policies
            (user_id, cluster_id, namespace, name, description, policy_type,
             pod_selector, ingress_rules, egress_rules)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            userId,
            policyData.clusterId || null,
            policyData.namespace || 'default',
            policyData.name,
            policyData.description || null,
            policyData.policyType || 'ingress',
            JSON.stringify(policyData.podSelector || {}),
            JSON.stringify(policyData.ingressRules || []),
            JSON.stringify(policyData.egressRules || [])
        ]);

        return { id: result.insertId, ...policyData };
    }

    /**
     * Get user's network policies
     */
    async getUserNetworkPolicies(userId) {
        const [policies] = await db.query(`
            SELECT * FROM k8s_network_policies
            WHERE user_id = ?
            ORDER BY created_at DESC
        `, [userId]);

        return policies.map(policy => ({
            ...policy,
            pod_selector: JSON.parse(policy.pod_selector || '{}'),
            ingress_rules: JSON.parse(policy.ingress_rules || '[]'),
            egress_rules: JSON.parse(policy.egress_rules || '[]')
        }));
    }

    // ==================== STATISTICS ====================

    /**
     * Get NAT statistics
     */
    async getNatStats(userId = null) {
        let whereClause = userId ? 'WHERE user_id = ?' : '';
        const params = userId ? [userId] : [];

        const [stats] = await db.query(`
            SELECT
                COUNT(*) as total_rules,
                SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_rules,
                SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as error_rules,
                SUM(CASE WHEN rule_type = 'port_forward' THEN 1 ELSE 0 END) as port_forward_rules,
                SUM(CASE WHEN rule_type = 'ingress' THEN 1 ELSE 0 END) as ingress_rules,
                SUM(CASE WHEN rule_type = 'load_balancer' THEN 1 ELSE 0 END) as lb_rules
            FROM k8s_nat_rules
            ${whereClause}
        `, params);

        // Get active port forwards
        const [forwardStats] = await db.query(`
            SELECT COUNT(*) as active_forwards
            FROM k8s_port_forwards
            WHERE status = 'running'
            ${userId ? 'AND user_id = ?' : ''}
        `, params);

        return {
            ...stats[0],
            active_forwards: forwardStats[0].active_forwards
        };
    }

    /**
     * Log NAT activity
     */
    async logActivity(userId, ruleId, ruleType, action, details, ipAddress) {
        await db.query(`
            INSERT INTO k8s_nat_activity_log
            (user_id, rule_id, rule_type, action, details, ip_address)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [userId, ruleId, ruleType, action, details, ipAddress]);
    }
}

// Export singleton instance
const k8sNatService = new K8sNatService();
module.exports = k8sNatService;
