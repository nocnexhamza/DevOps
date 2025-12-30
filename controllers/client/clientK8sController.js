/**
 * Client Kubernetes Controller
 * Handles client-facing K8s operations: pods, deployments, services, logs, etc.
 */

const db = require('../../config/database');
const ClientK8sService = require('../../services/clientK8sService');
const K8sWatcherService = require('../../services/k8sWatcherService');

const clientK8sController = {
    // ==================== DASHBOARD ====================

    /**
     * K8s Dashboard - overview of client's namespace
     */
    dashboard: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;

            // Get resource counts
            const pods = await ClientK8sService.getClientPods(assignment.id);
            const deployments = await ClientK8sService.getClientDeployments(assignment.id);
            const services = await ClientK8sService.getClientServices(assignment.id);
            const usage = await ClientK8sService.getResourceUsage(assignment.id);
            const events = await ClientK8sService.getClientEvents(assignment.id, 10);

            res.render('kube/client/dashboard', {
                pageTitle: 'Kubernetes Dashboard',
                currentPage: 'kubernetes',
                user: req.session,
                assignment,
                pods: pods.data || [],
                deployments: deployments.data || [],
                services: services.data || [],
                usage: usage.data || {},
                events: events.data || []
            });
        } catch (error) {
            console.error('K8s dashboard error:', error);
            req.flash('error', 'Error loading Kubernetes dashboard');
            res.redirect('/kube/client/dashboard');
        }
    },

    // ==================== PODS ====================

    /**
     * List pods
     */
    pods: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const result = await ClientK8sService.getClientPods(assignment.id);

            res.render('kube/client/pods/index', {
                pageTitle: 'Pods',
                currentPage: 'kubernetes',
                user: req.session,
                assignment,
                pods: result.data || [],
                error: result.error
            });
        } catch (error) {
            req.flash('error', 'Error loading pods');
            res.redirect('/kube/client');
        }
    },

    /**
     * Pod detail with logs
     */
    podDetail: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const podName = req.params.name;

            // Get pod info
            const command = `kubectl get pod ${podName} -n ${assignment.namespace_name} -o json`;
            const result = await ClientK8sService.executeKubectl(assignment.cluster_id, command);

            if (!result.success) {
                req.flash('error', 'Pod not found');
                return res.redirect('/kube/client/pods');
            }

            const pod = JSON.parse(result.output);

            // Get recent logs
            const logs = await ClientK8sService.getPodLogs(assignment.id, podName, null, { tail: 100 });

            res.render('kube/client/pods/detail', {
                pageTitle: `Pod: ${podName}`,
                currentPage: 'kubernetes',
                user: req.session,
                assignment,
                pod,
                logs: logs.output || ''
            });
        } catch (error) {
            req.flash('error', 'Error loading pod details');
            res.redirect('/kube/client/pods');
        }
    },

    /**
     * Get pod logs (API)
     */
    podLogs: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { name } = req.params;
            const { container, tail, since } = req.query;

            const result = await ClientK8sService.getPodLogs(
                assignment.id,
                name,
                container,
                { tail: tail || 100, since }
            );

            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Delete pod
     */
    podDelete: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { name } = req.params;

            const result = await ClientK8sService.deleteResource(assignment.id, 'pod', name);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== DEPLOYMENTS ====================

    /**
     * List deployments
     */
    deployments: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const result = await ClientK8sService.getClientDeployments(assignment.id);

            res.render('kube/client/deployments/index', {
                pageTitle: 'Deployments',
                currentPage: 'kubernetes',
                user: req.session,
                assignment,
                deployments: result.data || [],
                error: result.error
            });
        } catch (error) {
            req.flash('error', 'Error loading deployments');
            res.redirect('/kube/client');
        }
    },

    /**
     * Scale deployment
     */
    scaleDeployment: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { name } = req.params;
            const { replicas } = req.body;

            if (replicas < 0 || replicas > assignment.pod_limit) {
                return res.json({
                    success: false,
                    error: `Replicas must be between 0 and ${assignment.pod_limit}`
                });
            }

            const result = await ClientK8sService.scaleDeployment(assignment.id, name, replicas);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Delete deployment
     */
    deploymentDelete: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { name } = req.params;

            const result = await ClientK8sService.deleteResource(assignment.id, 'deployment', name);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== SERVICES ====================

    /**
     * List services
     */
    services: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const result = await ClientK8sService.getClientServices(assignment.id);

            res.render('kube/client/services/index', {
                pageTitle: 'Services',
                currentPage: 'kubernetes',
                user: req.session,
                assignment,
                services: result.data || [],
                error: result.error
            });
        } catch (error) {
            req.flash('error', 'Error loading services');
            res.redirect('/kube/client');
        }
    },

    /**
     * Delete service
     */
    serviceDelete: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { name } = req.params;

            const result = await ClientK8sService.deleteResource(assignment.id, 'service', name);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== DEPLOY ====================

    /**
     * Deploy page with templates
     */
    deploy: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;

            // Get available templates
            const [templates] = await db.query(`
                SELECT * FROM client_k8s_app_templates
                WHERE is_active = TRUE
                ORDER BY is_featured DESC, usage_count DESC, name
            `);

            // Get deployment history
            const [history] = await db.query(`
                SELECT * FROM client_k8s_deployments
                WHERE assignment_id = ?
                ORDER BY created_at DESC
                LIMIT 10
            `, [assignment.id]);

            res.render('kube/client/deploy/index', {
                pageTitle: 'Deploy Application',
                currentPage: 'kubernetes',
                user: req.session,
                assignment,
                templates,
                history
            });
        } catch (error) {
            req.flash('error', 'Error loading deploy page');
            res.redirect('/kube/client');
        }
    },

    /**
     * Deploy from template
     */
    deployFromTemplate: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { template_id, variables } = req.body;

            // Get template
            const [templates] = await db.query(
                'SELECT * FROM client_k8s_app_templates WHERE id = ?',
                [template_id]
            );

            if (templates.length === 0) {
                return res.json({ success: false, error: 'Template not found' });
            }

            const template = templates[0];
            let yaml = template.yaml_template;

            // Replace variables
            yaml = yaml.replace(/\{\{NAMESPACE\}\}/g, assignment.namespace_name);
            for (const [key, value] of Object.entries(variables || {})) {
                yaml = yaml.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
            }

            // Apply YAML
            const result = await ClientK8sService.applyYaml(assignment.id, yaml);

            if (result.success) {
                // Record deployment
                await db.query(`
                    INSERT INTO client_k8s_deployments
                    (assignment_id, deployment_name, deployment_type, template_id, yaml_content, applied_variables, status, deployed_by, deployed_at)
                    VALUES (?, ?, 'template', ?, ?, ?, 'running', ?, NOW())
                `, [
                    assignment.id,
                    variables?.APP_NAME || template.name,
                    template_id,
                    yaml,
                    JSON.stringify(variables),
                    req.session.userId
                ]);

                // Update template usage count
                await db.query('UPDATE client_k8s_app_templates SET usage_count = usage_count + 1 WHERE id = ?', [template_id]);
            }

            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Deploy from YAML
     */
    deployFromYaml: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { yaml, name } = req.body;

            if (!yaml) {
                return res.json({ success: false, error: 'YAML content is required' });
            }

            const result = await ClientK8sService.applyYaml(assignment.id, yaml);

            if (result.success) {
                // Record deployment
                await db.query(`
                    INSERT INTO client_k8s_deployments
                    (assignment_id, deployment_name, deployment_type, yaml_content, status, deployed_by, deployed_at)
                    VALUES (?, ?, 'yaml', ?, 'running', ?, NOW())
                `, [
                    assignment.id,
                    name || 'custom-deployment',
                    yaml,
                    req.session.userId
                ]);
            }

            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== EVENTS & METRICS ====================

    /**
     * Events page
     */
    events: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const result = await ClientK8sService.getClientEvents(assignment.id, 100);

            res.render('kube/client/events', {
                pageTitle: 'Events',
                currentPage: 'kubernetes',
                user: req.session,
                assignment,
                events: result.data || [],
                error: result.error
            });
        } catch (error) {
            req.flash('error', 'Error loading events');
            res.redirect('/kube/client');
        }
    },

    /**
     * Metrics page
     */
    metrics: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const usage = await ClientK8sService.getResourceUsage(assignment.id);

            res.render('kube/client/metrics', {
                pageTitle: 'Resource Metrics',
                currentPage: 'kubernetes',
                user: req.session,
                assignment,
                usage: usage.data || {}
            });
        } catch (error) {
            req.flash('error', 'Error loading metrics');
            res.redirect('/kube/client');
        }
    },

    // ==================== ACCESS ====================

    /**
     * Access page - kubeconfig download, token info
     */
    access: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;

            res.render('kube/client/access', {
                pageTitle: 'Access & Credentials',
                currentPage: 'kubernetes',
                user: req.session,
                assignment
            });
        } catch (error) {
            req.flash('error', 'Error loading access page');
            res.redirect('/kube/client');
        }
    },

    /**
     * Download kubeconfig
     */
    downloadKubeconfig: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;

            if (!assignment.kubectl_access) {
                req.flash('error', 'Kubeconfig download not available for your plan');
                return res.redirect('/kube/client/access');
            }

            const result = await ClientK8sService.getKubeconfig(assignment.id);

            if (!result.success) {
                req.flash('error', result.error);
                return res.redirect('/kube/client/access');
            }

            res.setHeader('Content-Type', 'application/x-yaml');
            res.setHeader('Content-Disposition', `attachment; filename="${assignment.namespace_name}-kubeconfig.yaml"`);
            res.send(result.kubeconfig);
        } catch (error) {
            req.flash('error', 'Error downloading kubeconfig');
            res.redirect('/kube/client/access');
        }
    },

    // ==================== API ENDPOINTS ====================

    /**
     * Get pods API
     */
    apiPods: async (req, res) => {
        try {
            const result = await ClientK8sService.getClientPods(req.k8sAssignment.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Get deployments API
     */
    apiDeployments: async (req, res) => {
        try {
            const result = await ClientK8sService.getClientDeployments(req.k8sAssignment.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Get services API
     */
    apiServices: async (req, res) => {
        try {
            const result = await ClientK8sService.getClientServices(req.k8sAssignment.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Get events API
     */
    apiEvents: async (req, res) => {
        try {
            const result = await ClientK8sService.getClientEvents(req.k8sAssignment.id, 50);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Get usage API
     */
    apiUsage: async (req, res) => {
        try {
            const result = await ClientK8sService.getResourceUsage(req.k8sAssignment.id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== REAL-TIME WEBSOCKET ====================

    /**
     * Start watching namespace for real-time updates
     */
    startWatch: async (req, res) => {
        try {
            const assignmentId = req.k8sAssignment.id;
            await K8sWatcherService.startWatching(assignmentId);
            res.json({ success: true, message: 'Watcher started', assignmentId });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Stop watching namespace
     */
    stopWatch: async (req, res) => {
        try {
            const assignmentId = req.k8sAssignment.id;
            K8sWatcherService.stopWatching(assignmentId);
            res.json({ success: true, message: 'Watcher stopped', assignmentId });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Start pod log streaming
     */
    startLogStream: async (req, res) => {
        try {
            const assignmentId = req.k8sAssignment.id;
            const { podName, containerName } = req.body;

            if (!podName) {
                return res.json({ success: false, error: 'Pod name required' });
            }

            await K8sWatcherService.startPodLogStream(assignmentId, podName, containerName);
            res.json({ success: true, message: 'Log stream started', podName });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Stop pod log streaming
     */
    stopLogStream: async (req, res) => {
        try {
            const assignmentId = req.k8sAssignment.id;
            const { podName } = req.body;

            if (!podName) {
                return res.json({ success: false, error: 'Pod name required' });
            }

            K8sWatcherService.stopPodLogStream(assignmentId, podName);
            res.json({ success: true, message: 'Log stream stopped', podName });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== POD TERMINAL ====================

    /**
     * Pod terminal page (kubectl exec)
     */
    podTerminal: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { name } = req.params;
            const { container } = req.query;

            // Get pod details to get container list
            const podResult = await ClientK8sService.getPodDetail(assignment.id, name);

            if (!podResult.success) {
                req.flash('error', 'Pod not found');
                return res.redirect('/client/kubernetes/pods');
            }

            res.render('kube/client/pods/terminal', {
                pageTitle: `Terminal - ${name}`,
                currentPage: 'kubernetes',
                user: req.session,
                assignment,
                pod: podResult.data,
                podName: name,
                containerName: container || (podResult.data.containers && podResult.data.containers[0]?.name)
            });
        } catch (error) {
            req.flash('error', 'Error loading terminal');
            res.redirect('/client/kubernetes/pods');
        }
    },

    // ==================== BACKUPS ====================

    /**
     * Backups list page
     */
    backups: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const K8sBackupService = require('../../services/k8sBackupService');

            const backupsResult = await K8sBackupService.getBackups(assignment.id);
            const scheduleResult = await K8sBackupService.getSchedule(assignment.id);

            res.render('kube/client/backups/index', {
                pageTitle: 'Backups',
                currentPage: 'kubernetes',
                user: req.session,
                assignment,
                backups: backupsResult.data || [],
                schedule: scheduleResult.data,
                formatSize: K8sBackupService.formatSize
            });
        } catch (error) {
            req.flash('error', 'Error loading backups');
            res.redirect('/client/kubernetes');
        }
    },

    /**
     * Create a new backup
     */
    createBackup: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { name, description } = req.body;
            const K8sBackupService = require('../../services/k8sBackupService');

            if (!name) {
                req.flash('error', 'Backup name is required');
                return res.redirect('/client/kubernetes/backups');
            }

            const result = await K8sBackupService.createBackup(
                assignment.id,
                name,
                description || '',
                'manual',
                req.session.userId
            );

            if (result.success) {
                req.flash('success', `Backup created successfully. ${Object.values(result.resourceCounts).reduce((a, b) => a + b, 0)} resources backed up.`);
            } else {
                req.flash('error', `Backup failed: ${result.error}`);
            }

            res.redirect('/client/kubernetes/backups');
        } catch (error) {
            req.flash('error', 'Error creating backup');
            res.redirect('/client/kubernetes/backups');
        }
    },

    /**
     * View backup details
     */
    backupDetail: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { id } = req.params;
            const K8sBackupService = require('../../services/k8sBackupService');

            const backupResult = await K8sBackupService.getBackup(id);

            if (!backupResult.success || backupResult.data.assignment_id !== assignment.id) {
                req.flash('error', 'Backup not found');
                return res.redirect('/client/kubernetes/backups');
            }

            const backup = backupResult.data;
            backup.backup_data_parsed = JSON.parse(backup.backup_data || '{}');
            backup.resources_count_parsed = JSON.parse(backup.resources_count || '{}');

            res.render('kube/client/backups/detail', {
                pageTitle: `Backup - ${backup.name}`,
                currentPage: 'kubernetes',
                user: req.session,
                assignment,
                backup,
                formatSize: K8sBackupService.formatSize
            });
        } catch (error) {
            req.flash('error', 'Error loading backup');
            res.redirect('/client/kubernetes/backups');
        }
    },

    /**
     * Restore from backup
     */
    restoreBackup: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { id } = req.params;
            const { resources } = req.body;
            const K8sBackupService = require('../../services/k8sBackupService');

            // Verify backup belongs to this assignment
            const backupResult = await K8sBackupService.getBackup(id);
            if (!backupResult.success || backupResult.data.assignment_id !== assignment.id) {
                return res.json({ success: false, error: 'Backup not found' });
            }

            const options = {};
            if (resources && Array.isArray(resources)) {
                options.resources = resources;
            }

            const result = await K8sBackupService.restoreBackup(id, req.session.userId, options);

            if (result.success) {
                res.json({
                    success: true,
                    message: 'Restore completed',
                    restored: result.restored,
                    errors: result.errors
                });
            } else {
                res.json({ success: false, error: result.error });
            }
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Download backup as YAML
     */
    downloadBackup: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { id } = req.params;
            const K8sBackupService = require('../../services/k8sBackupService');

            // Verify backup belongs to this assignment
            const backupResult = await K8sBackupService.getBackup(id);
            if (!backupResult.success || backupResult.data.assignment_id !== assignment.id) {
                req.flash('error', 'Backup not found');
                return res.redirect('/client/kubernetes/backups');
            }

            const downloadResult = await K8sBackupService.downloadBackup(id);

            if (downloadResult.success) {
                res.setHeader('Content-Type', 'text/yaml');
                res.setHeader('Content-Disposition', `attachment; filename="${downloadResult.filename}"`);
                res.send(downloadResult.content);
            } else {
                req.flash('error', 'Error downloading backup');
                res.redirect('/client/kubernetes/backups');
            }
        } catch (error) {
            req.flash('error', 'Error downloading backup');
            res.redirect('/client/kubernetes/backups');
        }
    },

    /**
     * Delete backup
     */
    deleteBackup: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { id } = req.params;
            const K8sBackupService = require('../../services/k8sBackupService');

            // Verify backup belongs to this assignment
            const backupResult = await K8sBackupService.getBackup(id);
            if (!backupResult.success || backupResult.data.assignment_id !== assignment.id) {
                return res.json({ success: false, error: 'Backup not found' });
            }

            const result = await K8sBackupService.deleteBackup(id);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Configure backup schedule
     */
    configureBackupSchedule: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { type, time, day, retention, active } = req.body;
            const K8sBackupService = require('../../services/k8sBackupService');

            const result = await K8sBackupService.configureSchedule(assignment.id, {
                type,
                time,
                day: day ? parseInt(day) : null,
                retention: retention ? parseInt(retention) : 7,
                active: active === 'true' || active === true
            });

            if (result.success) {
                req.flash('success', 'Backup schedule updated');
            } else {
                req.flash('error', result.error);
            }

            res.redirect('/client/kubernetes/backups');
        } catch (error) {
            req.flash('error', 'Error updating schedule');
            res.redirect('/client/kubernetes/backups');
        }
    },

    // ==================== APP TEMPLATES ====================

    /**
     * Templates gallery page
     */
    templates: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const db = require('../../config/database');

            // Get all active templates
            const [templates] = await db.query(`
                SELECT * FROM client_k8s_app_templates
                WHERE is_active = TRUE
                ORDER BY is_featured DESC, category, name
            `);

            // Group by category
            const categories = {};
            templates.forEach(t => {
                const cat = t.category || 'Other';
                if (!categories[cat]) categories[cat] = [];
                categories[cat].push({
                    ...t,
                    variables: JSON.parse(t.variables || '[]')
                });
            });

            res.render('kube/client/templates/index', {
                pageTitle: 'App Templates',
                currentPage: 'kubernetes',
                user: req.session,
                assignment,
                categories,
                templates
            });
        } catch (error) {
            req.flash('error', 'Error loading templates');
            res.redirect('/client/kubernetes');
        }
    },

    /**
     * Template detail / deploy form
     */
    templateDetail: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { slug } = req.params;
            const db = require('../../config/database');

            const [templates] = await db.query(`
                SELECT * FROM client_k8s_app_templates WHERE slug = ? AND is_active = TRUE
            `, [slug]);

            if (templates.length === 0) {
                req.flash('error', 'Template not found');
                return res.redirect('/client/kubernetes/templates');
            }

            const template = templates[0];
            template.variables = JSON.parse(template.variables || '[]');

            res.render('kube/client/templates/deploy', {
                pageTitle: `Deploy ${template.name}`,
                currentPage: 'kubernetes',
                user: req.session,
                assignment,
                template
            });
        } catch (error) {
            req.flash('error', 'Error loading template');
            res.redirect('/client/kubernetes/templates');
        }
    },

    /**
     * Deploy from template
     */
    deployTemplate: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const { slug } = req.params;
            const db = require('../../config/database');

            const [templates] = await db.query(`
                SELECT * FROM client_k8s_app_templates WHERE slug = ? AND is_active = TRUE
            `, [slug]);

            if (templates.length === 0) {
                return res.json({ success: false, error: 'Template not found' });
            }

            const template = templates[0];
            let yaml = template.yaml_template;

            // Replace variables
            const variables = JSON.parse(template.variables || '[]');
            for (const v of variables) {
                const value = req.body[v.name] || v.default || '';
                yaml = yaml.replace(new RegExp(`{{${v.name}}}`, 'g'), value);
            }

            // Always set namespace
            yaml = yaml.replace(/{{NAMESPACE}}/g, assignment.namespace_name);

            // Apply the YAML
            const result = await ClientK8sService.applyYaml(assignment.id, yaml);

            if (result.success) {
                // Log deployment
                await db.query(`
                    INSERT INTO client_k8s_deployments
                    (assignment_id, template_id, name, yaml_applied, status, deployed_by)
                    VALUES (?, ?, ?, ?, 'deployed', ?)
                `, [
                    assignment.id,
                    template.id,
                    req.body.APP_NAME || template.name,
                    yaml,
                    req.session.userId
                ]);

                res.json({ success: true, message: `${template.name} deployed successfully` });
            } else {
                res.json({ success: false, error: result.error });
            }
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Get deployment history
     */
    deploymentHistory: async (req, res) => {
        try {
            const assignment = req.k8sAssignment;
            const db = require('../../config/database');

            const [deployments] = await db.query(`
                SELECT d.*, t.name as template_name, t.icon as template_icon, u.name as deployed_by_name
                FROM client_k8s_deployments d
                LEFT JOIN client_k8s_app_templates t ON d.template_id = t.id
                LEFT JOIN users u ON d.deployed_by = u.id
                WHERE d.assignment_id = ?
                ORDER BY d.created_at DESC
            `, [assignment.id]);

            res.render('kube/client/templates/history', {
                pageTitle: 'Deployment History',
                currentPage: 'kubernetes',
                user: req.session,
                assignment,
                deployments
            });
        } catch (error) {
            req.flash('error', 'Error loading history');
            res.redirect('/client/kubernetes/templates');
        }
    }
};

module.exports = clientK8sController;
