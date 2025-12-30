/**
 * Kubernetes Backup Service
 * Handles namespace backup and restore operations
 */

const db = require('../config/database');
const ClientK8sService = require('./clientK8sService');

class K8sBackupService {
    /**
     * Create a backup of all resources in a namespace
     * @param {number} assignmentId - Client K8s assignment ID
     * @param {string} name - Backup name
     * @param {string} description - Backup description
     * @param {string} backupType - Type: manual, scheduled, pre_update
     * @param {number} createdBy - User ID who created the backup
     */
    static async createBackup(assignmentId, name, description = '', backupType = 'manual', createdBy = null) {
        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            // Get assignment details
            const [assignments] = await connection.query(`
                SELECT a.*, c.name as cluster_name
                FROM client_k8s_assignments a
                JOIN k8s_selfhosted_clusters c ON a.cluster_id = c.id
                WHERE a.id = ? AND a.status = 'active'
            `, [assignmentId]);

            if (assignments.length === 0) {
                throw new Error('Assignment not found or inactive');
            }

            const assignment = assignments[0];

            // Create backup record with pending status
            const [result] = await connection.query(`
                INSERT INTO client_k8s_backups
                (assignment_id, name, description, backup_type, backup_data, status, created_by)
                VALUES (?, ?, ?, ?, '{}', 'pending', ?)
            `, [assignmentId, name, description, backupType, createdBy]);

            const backupId = result.insertId;

            // Fetch all resources from the namespace
            const backupData = {
                metadata: {
                    assignment_id: assignmentId,
                    namespace: assignment.namespace_name,
                    cluster: assignment.cluster_name,
                    created_at: new Date().toISOString(),
                    backup_type: backupType
                },
                resources: {}
            };

            const resourceCounts = {};

            // Get Deployments
            const deploymentsResult = await ClientK8sService.getClientDeployments(assignmentId);
            if (deploymentsResult.success && deploymentsResult.data) {
                backupData.resources.deployments = [];
                for (const dep of deploymentsResult.data) {
                    const yaml = await this.getResourceYaml(assignment, 'deployment', dep.name);
                    if (yaml) backupData.resources.deployments.push(yaml);
                }
                resourceCounts.deployments = backupData.resources.deployments.length;
            }

            // Get Services
            const servicesResult = await ClientK8sService.getClientServices(assignmentId);
            if (servicesResult.success && servicesResult.data) {
                backupData.resources.services = [];
                for (const svc of servicesResult.data) {
                    const yaml = await this.getResourceYaml(assignment, 'service', svc.name);
                    if (yaml) backupData.resources.services.push(yaml);
                }
                resourceCounts.services = backupData.resources.services.length;
            }

            // Get ConfigMaps
            const configMapsResult = await ClientK8sService.getClientConfigMaps(assignmentId);
            if (configMapsResult.success && configMapsResult.data) {
                backupData.resources.configmaps = [];
                for (const cm of configMapsResult.data) {
                    const yaml = await this.getResourceYaml(assignment, 'configmap', cm.name);
                    if (yaml) backupData.resources.configmaps.push(yaml);
                }
                resourceCounts.configmaps = backupData.resources.configmaps.length;
            }

            // Get Secrets (excluding service account tokens)
            const secretsResult = await ClientK8sService.getClientSecrets(assignmentId);
            if (secretsResult.success && secretsResult.data) {
                backupData.resources.secrets = [];
                for (const secret of secretsResult.data) {
                    if (secret.type !== 'kubernetes.io/service-account-token') {
                        const yaml = await this.getResourceYaml(assignment, 'secret', secret.name);
                        if (yaml) backupData.resources.secrets.push(yaml);
                    }
                }
                resourceCounts.secrets = backupData.resources.secrets.length;
            }

            // Get PersistentVolumeClaims
            const pvcsResult = await ClientK8sService.getClientPVCs(assignmentId);
            if (pvcsResult.success && pvcsResult.data) {
                backupData.resources.pvcs = [];
                for (const pvc of pvcsResult.data) {
                    const yaml = await this.getResourceYaml(assignment, 'pvc', pvc.name);
                    if (yaml) backupData.resources.pvcs.push(yaml);
                }
                resourceCounts.pvcs = backupData.resources.pvcs.length;
            }

            // Get Ingresses
            const ingressesResult = await ClientK8sService.getClientIngresses(assignmentId);
            if (ingressesResult.success && ingressesResult.data) {
                backupData.resources.ingresses = [];
                for (const ing of ingressesResult.data) {
                    const yaml = await this.getResourceYaml(assignment, 'ingress', ing.name);
                    if (yaml) backupData.resources.ingresses.push(yaml);
                }
                resourceCounts.ingresses = backupData.resources.ingresses.length;
            }

            // Calculate size
            const backupJson = JSON.stringify(backupData);
            const sizeBytes = Buffer.byteLength(backupJson, 'utf8');

            // Update backup record
            await connection.query(`
                UPDATE client_k8s_backups
                SET backup_data = ?, resources_count = ?, size_bytes = ?, status = 'completed'
                WHERE id = ?
            `, [backupJson, JSON.stringify(resourceCounts), sizeBytes, backupId]);

            await connection.commit();

            return {
                success: true,
                backupId,
                resourceCounts,
                sizeBytes
            };

        } catch (error) {
            await connection.rollback();
            console.error('[K8sBackup] Create backup error:', error);

            // Update backup status to failed if it was created
            try {
                await db.query(`
                    UPDATE client_k8s_backups
                    SET status = 'failed', error_message = ?
                    WHERE assignment_id = ? AND status = 'pending'
                    ORDER BY id DESC LIMIT 1
                `, [error.message, assignmentId]);
            } catch (e) {}

            return { success: false, error: error.message };
        } finally {
            connection.release();
        }
    }

    /**
     * Get resource YAML from cluster
     */
    static async getResourceYaml(assignment, resourceType, resourceName) {
        try {
            const command = `kubectl get ${resourceType} ${resourceName} -n ${assignment.namespace_name} -o yaml`;
            const result = await ClientK8sService.executeKubectl(assignment.cluster_id, command);

            if (result.success) {
                // Clean up the YAML (remove status, metadata that shouldn't be restored)
                let yaml = result.output;
                yaml = this.cleanYamlForBackup(yaml, resourceType);
                return yaml;
            }
            return null;
        } catch (error) {
            console.error(`[K8sBackup] Error getting ${resourceType}/${resourceName}:`, error.message);
            return null;
        }
    }

    /**
     * Clean YAML for backup (remove runtime fields)
     */
    static cleanYamlForBackup(yaml, resourceType) {
        // Remove fields that shouldn't be restored
        const linesToRemove = [
            /^\s*resourceVersion:.*/gm,
            /^\s*uid:.*/gm,
            /^\s*creationTimestamp:.*/gm,
            /^\s*generation:.*/gm,
            /^\s*selfLink:.*/gm,
            /^\s*managedFields:.*/gm,
            /^\s*- manager:.*/gm,
            /^\s*operation:.*/gm,
            /^\s*time:.*/gm,
            /^\s*fieldsType:.*/gm,
            /^\s*fieldsV1:.*/gm,
        ];

        let cleaned = yaml;
        linesToRemove.forEach(regex => {
            cleaned = cleaned.replace(regex, '');
        });

        // Remove status section for deployments/services
        if (['deployment', 'service', 'pvc'].includes(resourceType)) {
            cleaned = cleaned.replace(/^status:[\s\S]*?(?=^[a-zA-Z]|\Z)/gm, '');
        }

        // Remove empty lines
        cleaned = cleaned.replace(/^\s*[\r\n]/gm, '');

        return cleaned;
    }

    /**
     * Restore from a backup
     * @param {number} backupId - Backup ID to restore from
     * @param {number} restoredBy - User ID performing restore
     * @param {object} options - Restore options (selective restore)
     */
    static async restoreBackup(backupId, restoredBy = null, options = {}) {
        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            // Get backup
            const [backups] = await connection.query(`
                SELECT b.*, a.namespace_name, a.cluster_id
                FROM client_k8s_backups b
                JOIN client_k8s_assignments a ON b.assignment_id = a.id
                WHERE b.id = ? AND b.status = 'completed'
            `, [backupId]);

            if (backups.length === 0) {
                throw new Error('Backup not found or not completed');
            }

            const backup = backups[0];
            const backupData = JSON.parse(backup.backup_data);

            // Create restore log
            const [logResult] = await connection.query(`
                INSERT INTO client_k8s_restore_logs
                (backup_id, assignment_id, status, restored_by)
                VALUES (?, ?, 'in_progress', ?)
            `, [backupId, backup.assignment_id, restoredBy]);

            const restoreLogId = logResult.insertId;

            // Update backup status
            await connection.query(`
                UPDATE client_k8s_backups SET status = 'restoring' WHERE id = ?
            `, [backupId]);

            await connection.commit();

            // Perform restore (outside transaction for kubectl operations)
            const restoredResources = {};
            const errors = [];

            // Restore order: PVCs -> ConfigMaps -> Secrets -> Deployments -> Services -> Ingresses
            const restoreOrder = ['pvcs', 'configmaps', 'secrets', 'deployments', 'services', 'ingresses'];

            for (const resourceType of restoreOrder) {
                if (!backupData.resources[resourceType]) continue;
                if (options.resources && !options.resources.includes(resourceType)) continue;

                restoredResources[resourceType] = [];

                for (const yaml of backupData.resources[resourceType]) {
                    try {
                        const result = await ClientK8sService.applyYaml(backup.assignment_id, yaml);
                        if (result.success) {
                            restoredResources[resourceType].push('restored');
                        } else {
                            errors.push(`${resourceType}: ${result.error}`);
                        }
                    } catch (error) {
                        errors.push(`${resourceType}: ${error.message}`);
                    }
                }
            }

            // Update restore log and backup status
            const finalStatus = errors.length === 0 ? 'completed' : 'completed';
            await db.query(`
                UPDATE client_k8s_restore_logs
                SET status = ?, resources_restored = ?, completed_at = NOW(),
                    error_message = ?
                WHERE id = ?
            `, [finalStatus, JSON.stringify(restoredResources), errors.join('; ') || null, restoreLogId]);

            await db.query(`
                UPDATE client_k8s_backups SET status = 'completed' WHERE id = ?
            `, [backupId]);

            return {
                success: true,
                restored: restoredResources,
                errors
            };

        } catch (error) {
            await connection.rollback();
            console.error('[K8sBackup] Restore error:', error);
            return { success: false, error: error.message };
        } finally {
            connection.release();
        }
    }

    /**
     * Get backups for an assignment
     */
    static async getBackups(assignmentId) {
        try {
            const [backups] = await db.query(`
                SELECT b.*, u.name as created_by_name
                FROM client_k8s_backups b
                LEFT JOIN users u ON b.created_by = u.id
                WHERE b.assignment_id = ?
                ORDER BY b.created_at DESC
            `, [assignmentId]);

            return { success: true, data: backups };
        } catch (error) {
            console.error('[K8sBackup] Get backups error:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Get single backup details
     */
    static async getBackup(backupId) {
        try {
            const [backups] = await db.query(`
                SELECT b.*, u.name as created_by_name,
                       a.namespace_name, a.cluster_id
                FROM client_k8s_backups b
                LEFT JOIN users u ON b.created_by = u.id
                JOIN client_k8s_assignments a ON b.assignment_id = a.id
                WHERE b.id = ?
            `, [backupId]);

            if (backups.length === 0) {
                return { success: false, error: 'Backup not found' };
            }

            return { success: true, data: backups[0] };
        } catch (error) {
            console.error('[K8sBackup] Get backup error:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Delete a backup
     */
    static async deleteBackup(backupId) {
        try {
            await db.query(`DELETE FROM client_k8s_backups WHERE id = ?`, [backupId]);
            return { success: true };
        } catch (error) {
            console.error('[K8sBackup] Delete backup error:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Download backup as YAML file
     */
    static async downloadBackup(backupId) {
        try {
            const backup = await this.getBackup(backupId);
            if (!backup.success) {
                return backup;
            }

            const backupData = JSON.parse(backup.data.backup_data);
            let yamlContent = `# Kubernetes Backup\n`;
            yamlContent += `# Namespace: ${backupData.metadata.namespace}\n`;
            yamlContent += `# Created: ${backupData.metadata.created_at}\n`;
            yamlContent += `# Type: ${backupData.metadata.backup_type}\n\n`;

            // Combine all YAML resources
            const resourceOrder = ['pvcs', 'configmaps', 'secrets', 'deployments', 'services', 'ingresses'];

            for (const resourceType of resourceOrder) {
                if (backupData.resources[resourceType] && backupData.resources[resourceType].length > 0) {
                    yamlContent += `# ==================== ${resourceType.toUpperCase()} ====================\n`;
                    for (const yaml of backupData.resources[resourceType]) {
                        yamlContent += yaml + '\n---\n';
                    }
                }
            }

            return {
                success: true,
                filename: `backup-${backup.data.name}-${backup.data.id}.yaml`,
                content: yamlContent
            };
        } catch (error) {
            console.error('[K8sBackup] Download backup error:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Configure scheduled backups
     */
    static async configureSchedule(assignmentId, schedule) {
        try {
            await db.query(`
                INSERT INTO client_k8s_backup_schedules
                (assignment_id, schedule_type, schedule_time, schedule_day, retention_count, is_active)
                VALUES (?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    schedule_type = VALUES(schedule_type),
                    schedule_time = VALUES(schedule_time),
                    schedule_day = VALUES(schedule_day),
                    retention_count = VALUES(retention_count),
                    is_active = VALUES(is_active)
            `, [
                assignmentId,
                schedule.type || 'daily',
                schedule.time || '02:00:00',
                schedule.day || null,
                schedule.retention || 7,
                schedule.active !== false
            ]);

            return { success: true };
        } catch (error) {
            console.error('[K8sBackup] Configure schedule error:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Get schedule configuration
     */
    static async getSchedule(assignmentId) {
        try {
            const [schedules] = await db.query(`
                SELECT * FROM client_k8s_backup_schedules WHERE assignment_id = ?
            `, [assignmentId]);

            return { success: true, data: schedules[0] || null };
        } catch (error) {
            console.error('[K8sBackup] Get schedule error:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Get restore history
     */
    static async getRestoreHistory(assignmentId) {
        try {
            const [logs] = await db.query(`
                SELECT rl.*, b.name as backup_name, u.name as restored_by_name
                FROM client_k8s_restore_logs rl
                JOIN client_k8s_backups b ON rl.backup_id = b.id
                LEFT JOIN users u ON rl.restored_by = u.id
                WHERE rl.assignment_id = ?
                ORDER BY rl.started_at DESC
            `, [assignmentId]);

            return { success: true, data: logs };
        } catch (error) {
            console.error('[K8sBackup] Get restore history error:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Format backup size for display
     */
    static formatSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
}

module.exports = K8sBackupService;
