/**
 * Admin K8s Hosting Controller
 * Manages hosting tiers, client assignments, and templates
 */

const db = require('../../config/database');
const ClientK8sService = require('../../services/clientK8sService');
const K8sOAuthService = require('../../services/k8sOAuthService');

const adminK8sHostingController = {
    // ==================== DASHBOARD ====================

    /**
     * K8s Hosting Dashboard
     */
    dashboard: async (req, res) => {
        try {
            // Get stats
            const [tierStats] = await db.query(`
                SELECT tier_type, COUNT(*) as count
                FROM k8s_hosting_tiers WHERE is_active = TRUE
                GROUP BY tier_type
            `);

            const [assignmentStats] = await db.query(`
                SELECT status, COUNT(*) as count
                FROM client_k8s_assignments
                GROUP BY status
            `);

            const [recentAssignments] = await db.query(`
                SELECT a.*, u.full_name as client_name, t.name as tier_name
                FROM client_k8s_assignments a
                JOIN users u ON a.client_id = u.id
                JOIN k8s_hosting_tiers t ON a.tier_id = t.id
                ORDER BY a.created_at DESC
                LIMIT 10
            `);

            res.render('admin/k8s-hosting/dashboard', {
                pageTitle: 'K8s Hosting',
                currentPage: 'k8s-hosting',
                user: req.session,
                tierStats,
                assignmentStats,
                recentAssignments
            });
        } catch (error) {
            console.error('K8s Hosting dashboard error:', error);
            req.flash('error', 'Error loading dashboard');
            res.redirect('/admin/dashboard');
        }
    },

    // ==================== TIERS ====================

    /**
     * List all tiers
     */
    tiers: async (req, res) => {
        try {
            const [tiers] = await db.query(`
                SELECT t.*,
                       COUNT(a.id) as assignment_count
                FROM k8s_hosting_tiers t
                LEFT JOIN client_k8s_assignments a ON t.id = a.tier_id AND a.status = 'active'
                GROUP BY t.id
                ORDER BY t.display_order, t.price_monthly
            `);

            res.render('admin/k8s-hosting/tiers/index', {
                pageTitle: 'Hosting Tiers',
                currentPage: 'k8s-hosting',
                user: req.session,
                tiers
            });
        } catch (error) {
            console.error('Tiers list error:', error);
            req.flash('error', 'Error loading tiers');
            res.redirect('/admin/k8s-hosting');
        }
    },

    /**
     * Show create tier form
     */
    tierCreate: async (req, res) => {
        if (req.method === 'GET') {
            res.render('admin/k8s-hosting/tiers/form', {
                pageTitle: 'Create Tier',
                currentPage: 'k8s-hosting',
                user: req.session,
                tier: null,
                isEdit: false
            });
        } else {
            try {
                const {
                    name, slug, description, tier_type,
                    cpu_limit, memory_limit, storage_limit,
                    pod_limit, service_limit, configmap_limit, secret_limit, pvc_limit,
                    ingress_enabled, loadbalancer_enabled, nodeport_enabled,
                    kubectl_access, web_terminal, log_streaming, metrics_access,
                    price_monthly, price_yearly, is_active, is_featured, display_order
                } = req.body;

                await db.query(`
                    INSERT INTO k8s_hosting_tiers
                    (name, slug, description, tier_type,
                     cpu_limit, memory_limit, storage_limit,
                     pod_limit, service_limit, configmap_limit, secret_limit, pvc_limit,
                     ingress_enabled, loadbalancer_enabled, nodeport_enabled,
                     kubectl_access, web_terminal, log_streaming, metrics_access,
                     price_monthly, price_yearly, is_active, is_featured, display_order)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                    name, slug, description, tier_type,
                    cpu_limit, memory_limit, storage_limit,
                    pod_limit || 10, service_limit || 5, configmap_limit || 10, secret_limit || 10, pvc_limit || 5,
                    ingress_enabled === 'on', loadbalancer_enabled === 'on', nodeport_enabled === 'on',
                    kubectl_access === 'on', web_terminal === 'on', log_streaming === 'on', metrics_access === 'on',
                    price_monthly || 0, price_yearly || 0, is_active === 'on', is_featured === 'on', display_order || 0
                ]);

                req.flash('success', 'Tier created successfully');
                res.redirect('/admin/k8s-hosting/tiers');
            } catch (error) {
                console.error('Tier create error:', error);
                req.flash('error', 'Error creating tier: ' + error.message);
                res.redirect('/admin/k8s-hosting/tiers/new');
            }
        }
    },

    /**
     * Edit tier
     */
    tierEdit: async (req, res) => {
        const tierId = req.params.id;

        if (req.method === 'GET') {
            try {
                const [tiers] = await db.query('SELECT * FROM k8s_hosting_tiers WHERE id = ?', [tierId]);
                if (tiers.length === 0) {
                    req.flash('error', 'Tier not found');
                    return res.redirect('/admin/k8s-hosting/tiers');
                }

                res.render('admin/k8s-hosting/tiers/form', {
                    pageTitle: 'Edit Tier',
                    currentPage: 'k8s-hosting',
                    user: req.session,
                    tier: tiers[0],
                    isEdit: true
                });
            } catch (error) {
                req.flash('error', 'Error loading tier');
                res.redirect('/admin/k8s-hosting/tiers');
            }
        } else {
            try {
                const {
                    name, description,
                    cpu_limit, memory_limit, storage_limit,
                    pod_limit, service_limit, configmap_limit, secret_limit, pvc_limit,
                    ingress_enabled, loadbalancer_enabled, nodeport_enabled,
                    kubectl_access, web_terminal, log_streaming, metrics_access,
                    price_monthly, price_yearly, is_active, is_featured, display_order
                } = req.body;

                await db.query(`
                    UPDATE k8s_hosting_tiers SET
                        name = ?, description = ?,
                        cpu_limit = ?, memory_limit = ?, storage_limit = ?,
                        pod_limit = ?, service_limit = ?, configmap_limit = ?, secret_limit = ?, pvc_limit = ?,
                        ingress_enabled = ?, loadbalancer_enabled = ?, nodeport_enabled = ?,
                        kubectl_access = ?, web_terminal = ?, log_streaming = ?, metrics_access = ?,
                        price_monthly = ?, price_yearly = ?, is_active = ?, is_featured = ?, display_order = ?
                    WHERE id = ?
                `, [
                    name, description,
                    cpu_limit, memory_limit, storage_limit,
                    pod_limit, service_limit, configmap_limit, secret_limit, pvc_limit,
                    ingress_enabled === 'on', loadbalancer_enabled === 'on', nodeport_enabled === 'on',
                    kubectl_access === 'on', web_terminal === 'on', log_streaming === 'on', metrics_access === 'on',
                    price_monthly, price_yearly, is_active === 'on', is_featured === 'on', display_order,
                    tierId
                ]);

                req.flash('success', 'Tier updated successfully');
                res.redirect('/admin/k8s-hosting/tiers');
            } catch (error) {
                req.flash('error', 'Error updating tier: ' + error.message);
                res.redirect(`/admin/k8s-hosting/tiers/${tierId}/edit`);
            }
        }
    },

    /**
     * Delete tier
     */
    tierDelete: async (req, res) => {
        try {
            const tierId = req.params.id;

            // Check for active assignments
            const [assignments] = await db.query(
                'SELECT COUNT(*) as count FROM client_k8s_assignments WHERE tier_id = ? AND status = "active"',
                [tierId]
            );

            if (assignments[0].count > 0) {
                return res.json({ success: false, error: 'Cannot delete tier with active assignments' });
            }

            await db.query('DELETE FROM k8s_hosting_tiers WHERE id = ?', [tierId]);
            res.json({ success: true });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== ASSIGNMENTS ====================

    /**
     * List all assignments
     */
    assignments: async (req, res) => {
        try {
            const { status, tier_type } = req.query;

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

            if (status) {
                query += ' AND a.status = ?';
                params.push(status);
            }
            if (tier_type) {
                query += ' AND t.tier_type = ?';
                params.push(tier_type);
            }

            query += ' ORDER BY a.created_at DESC';

            const [assignments] = await db.query(query, params);

            res.render('admin/k8s-hosting/assignments/index', {
                pageTitle: 'Client Assignments',
                currentPage: 'k8s-hosting',
                user: req.session,
                assignments,
                filters: { status, tier_type }
            });
        } catch (error) {
            console.error('Assignments list error:', error);
            req.flash('error', 'Error loading assignments');
            res.redirect('/admin/k8s-hosting');
        }
    },

    /**
     * Create assignment form
     */
    assignmentCreate: async (req, res) => {
        if (req.method === 'GET') {
            try {
                const [clients] = await db.query(`
                    SELECT u.id, u.full_name, u.email
                    FROM users u
                    WHERE u.role = 'client' AND u.status = 'active'
                    AND u.id NOT IN (SELECT client_id FROM client_k8s_assignments WHERE status IN ('active', 'provisioning'))
                    ORDER BY u.full_name
                `);

                const [tiers] = await db.query('SELECT * FROM k8s_hosting_tiers WHERE is_active = TRUE ORDER BY display_order');
                const [clusters] = await db.query('SELECT * FROM selfhosted_k8s_clusters WHERE status = "active" ORDER BY name');

                res.render('admin/k8s-hosting/assignments/form', {
                    pageTitle: 'Create Assignment',
                    currentPage: 'k8s-hosting',
                    user: req.session,
                    clients,
                    tiers,
                    clusters,
                    assignment: null
                });
            } catch (error) {
                req.flash('error', 'Error loading form');
                res.redirect('/admin/k8s-hosting/assignments');
            }
        } else {
            try {
                const { client_id, tier_id, cluster_id, custom_cpu, custom_memory, custom_storage } = req.body;

                // Get tier info
                const [tiers] = await db.query('SELECT tier_type FROM k8s_hosting_tiers WHERE id = ?', [tier_id]);
                if (tiers.length === 0) {
                    req.flash('error', 'Invalid tier selected');
                    return res.redirect('/admin/k8s-hosting/assignments/new');
                }

                const assignmentType = tiers[0].tier_type === 'shared' ? 'shared_namespace' : 'dedicated_cluster';

                // Build custom quotas if provided
                let customQuotas = null;
                if (custom_cpu || custom_memory || custom_storage) {
                    customQuotas = {};
                    if (custom_cpu) customQuotas.cpu = custom_cpu;
                    if (custom_memory) customQuotas.memory = custom_memory;
                    if (custom_storage) customQuotas.storage = custom_storage;
                }

                const result = await ClientK8sService.createAssignment({
                    clientId: client_id,
                    tierId: tier_id,
                    assignmentType,
                    clusterId: cluster_id,
                    customQuotas,
                    createdBy: req.session.userId
                });

                if (!result.success) {
                    req.flash('error', result.error);
                    return res.redirect('/admin/k8s-hosting/assignments/new');
                }

                req.flash('success', 'Assignment created. Click "Provision" to set up the namespace.');
                res.redirect('/admin/k8s-hosting/assignments');
            } catch (error) {
                req.flash('error', 'Error creating assignment: ' + error.message);
                res.redirect('/admin/k8s-hosting/assignments/new');
            }
        }
    },

    /**
     * Provision namespace/cluster
     */
    assignmentProvision: async (req, res) => {
        try {
            const assignmentId = req.params.id;

            const result = await ClientK8sService.provisionNamespace(assignmentId);

            if (result.success) {
                res.json({ success: true, message: 'Namespace provisioned successfully' });
            } else {
                res.json({ success: false, error: result.error });
            }
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Customize assignment quotas
     */
    assignmentCustomize: async (req, res) => {
        const assignmentId = req.params.id;

        if (req.method === 'GET') {
            try {
                const [assignments] = await db.query(`
                    SELECT a.*, t.*, u.full_name as client_name
                    FROM client_k8s_assignments a
                    JOIN k8s_hosting_tiers t ON a.tier_id = t.id
                    JOIN users u ON a.client_id = u.id
                    WHERE a.id = ?
                `, [assignmentId]);

                if (assignments.length === 0) {
                    req.flash('error', 'Assignment not found');
                    return res.redirect('/admin/k8s-hosting/assignments');
                }

                res.render('admin/k8s-hosting/assignments/customize', {
                    pageTitle: 'Customize Quotas',
                    currentPage: 'k8s-hosting',
                    user: req.session,
                    assignment: assignments[0]
                });
            } catch (error) {
                req.flash('error', 'Error loading assignment');
                res.redirect('/admin/k8s-hosting/assignments');
            }
        } else {
            try {
                const { cpu, memory, storage, pods, services } = req.body;

                const customQuotas = { cpu, memory, storage, pods, services };

                await db.query(
                    'UPDATE client_k8s_assignments SET custom_quotas = ? WHERE id = ?',
                    [JSON.stringify(customQuotas), assignmentId]
                );

                req.flash('success', 'Quotas updated. Re-provision to apply changes.');
                res.redirect('/admin/k8s-hosting/assignments');
            } catch (error) {
                req.flash('error', 'Error updating quotas');
                res.redirect(`/admin/k8s-hosting/assignments/${assignmentId}/customize`);
            }
        }
    },

    /**
     * Suspend assignment
     */
    assignmentSuspend: async (req, res) => {
        try {
            const assignmentId = req.params.id;

            await db.query(
                'UPDATE client_k8s_assignments SET status = ?, status_message = ? WHERE id = ?',
                ['suspended', 'Suspended by administrator', assignmentId]
            );

            res.json({ success: true });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Reactivate assignment
     */
    assignmentReactivate: async (req, res) => {
        try {
            const assignmentId = req.params.id;

            await db.query(
                'UPDATE client_k8s_assignments SET status = ?, status_message = NULL WHERE id = ?',
                ['active', assignmentId]
            );

            res.json({ success: true });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Delete assignment
     */
    assignmentDelete: async (req, res) => {
        try {
            const assignmentId = req.params.id;

            // Get assignment info for cleanup
            const [assignments] = await db.query(
                'SELECT * FROM client_k8s_assignments WHERE id = ?',
                [assignmentId]
            );

            if (assignments.length > 0) {
                const assignment = assignments[0];

                // TODO: Delete namespace from cluster
                // await ClientK8sService.deleteNamespace(assignment.cluster_id, assignment.namespace_name);
            }

            await db.query('DELETE FROM client_k8s_assignments WHERE id = ?', [assignmentId]);

            res.json({ success: true });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== TEMPLATES ====================

    /**
     * List templates
     */
    templates: async (req, res) => {
        try {
            const [templates] = await db.query(`
                SELECT * FROM client_k8s_app_templates
                ORDER BY is_featured DESC, usage_count DESC, name
            `);

            res.render('admin/k8s-hosting/templates/index', {
                pageTitle: 'App Templates',
                currentPage: 'k8s-hosting',
                user: req.session,
                templates
            });
        } catch (error) {
            req.flash('error', 'Error loading templates');
            res.redirect('/admin/k8s-hosting');
        }
    },

    /**
     * Create/Edit template
     */
    templateForm: async (req, res) => {
        const templateId = req.params.id;

        if (req.method === 'GET') {
            try {
                let template = null;
                if (templateId) {
                    const [templates] = await db.query('SELECT * FROM client_k8s_app_templates WHERE id = ?', [templateId]);
                    template = templates[0] || null;
                }

                res.render('admin/k8s-hosting/templates/form', {
                    pageTitle: templateId ? 'Edit Template' : 'Create Template',
                    currentPage: 'k8s-hosting',
                    user: req.session,
                    template
                });
            } catch (error) {
                req.flash('error', 'Error loading template');
                res.redirect('/admin/k8s-hosting/templates');
            }
        } else {
            try {
                const {
                    name, slug, description, category, icon,
                    yaml_template, variables, min_cpu, min_memory, min_storage,
                    tier_restrictions, is_active, is_featured
                } = req.body;

                if (templateId) {
                    await db.query(`
                        UPDATE client_k8s_app_templates SET
                            name = ?, description = ?, category = ?, icon = ?,
                            yaml_template = ?, variables = ?, min_cpu = ?, min_memory = ?, min_storage = ?,
                            tier_restrictions = ?, is_active = ?, is_featured = ?
                        WHERE id = ?
                    `, [
                        name, description, category, icon,
                        yaml_template, variables, min_cpu, min_memory, min_storage,
                        tier_restrictions, is_active === 'on', is_featured === 'on',
                        templateId
                    ]);
                } else {
                    await db.query(`
                        INSERT INTO client_k8s_app_templates
                        (name, slug, description, category, icon, yaml_template, variables,
                         min_cpu, min_memory, min_storage, tier_restrictions, is_active, is_featured)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `, [
                        name, slug, description, category, icon,
                        yaml_template, variables, min_cpu, min_memory, min_storage,
                        tier_restrictions, is_active === 'on', is_featured === 'on'
                    ]);
                }

                req.flash('success', 'Template saved successfully');
                res.redirect('/admin/k8s-hosting/templates');
            } catch (error) {
                req.flash('error', 'Error saving template: ' + error.message);
                res.redirect(templateId ? `/admin/k8s-hosting/templates/${templateId}/edit` : '/admin/k8s-hosting/templates/new');
            }
        }
    },

    /**
     * Delete template
     */
    templateDelete: async (req, res) => {
        try {
            await db.query('DELETE FROM client_k8s_app_templates WHERE id = ?', [req.params.id]);
            res.json({ success: true });
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // ==================== USAGE REPORTS ====================

    /**
     * Usage overview
     */
    usageReport: async (req, res) => {
        try {
            const [usage] = await db.query(`
                SELECT a.id, a.namespace_name, a.last_activity_at,
                       u.full_name as client_name,
                       t.name as tier_name, t.cpu_limit, t.memory_limit,
                       (SELECT COUNT(*) FROM client_k8s_deployments WHERE assignment_id = a.id AND status = 'running') as deployment_count
                FROM client_k8s_assignments a
                JOIN users u ON a.client_id = u.id
                JOIN k8s_hosting_tiers t ON a.tier_id = t.id
                WHERE a.status = 'active'
                ORDER BY a.last_activity_at DESC
            `);

            res.render('admin/k8s-hosting/usage/index', {
                pageTitle: 'Usage Report',
                currentPage: 'k8s-hosting',
                user: req.session,
                usage
            });
        } catch (error) {
            req.flash('error', 'Error loading usage report');
            res.redirect('/admin/k8s-hosting');
        }
    },

    // ==================== OAUTH SETTINGS ====================

    /**
     * OAuth Settings Page
     */
    oauthSettings: async (req, res) => {
        try {
            const result = await K8sOAuthService.getProviders();

            // Determine base URL for callback
            const protocol = req.secure ? 'https' : 'http';
            const baseUrl = `${protocol}://${req.get('host')}`;

            res.render('admin/k8s-hosting/oauth/index', {
                pageTitle: 'OAuth Settings',
                currentPage: 'k8s-hosting',
                user: req.session,
                providers: result.success ? result.data : [],
                baseUrl,
                success: req.flash('success')[0],
                error: req.flash('error')[0]
            });
        } catch (error) {
            req.flash('error', 'Error loading OAuth settings');
            res.redirect('/admin/k8s-hosting');
        }
    },

    /**
     * Configure OAuth Provider
     */
    oauthConfigure: async (req, res) => {
        try {
            const { provider } = req.params;
            const { client_id, client_secret, tenant_id, is_enabled } = req.body;

            const result = await K8sOAuthService.configureProvider(provider, {
                client_id,
                client_secret,
                tenant_id,
                is_enabled: is_enabled === 'on'
            });

            if (result.success) {
                req.flash('success', `${provider} OAuth configuration saved successfully`);
            } else {
                req.flash('error', result.error || 'Failed to save configuration');
            }

            res.redirect('/admin/k8s-hosting/oauth');
        } catch (error) {
            req.flash('error', 'Error saving OAuth configuration');
            res.redirect('/admin/k8s-hosting/oauth');
        }
    }
};

module.exports = adminK8sHostingController;
