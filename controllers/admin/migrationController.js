/**
 * Migration Controller
 * Handles Kubernetes migration management, inventory scanning, and checklist
 */

const db = require('../../config/database');
const k8sInventoryService = require('../../services/k8sInventoryService');

const migrationController = {
    /**
     * List all migrations
     */
    list: async (req, res) => {
        try {
            const [migrations] = await db.query(`
                SELECT m.*,
                       sc.name as source_cluster_name,
                       tc.name as target_cluster_name,
                       (SELECT COUNT(*) FROM k8s_migration_inventories WHERE migration_id = m.id) as inventory_count,
                       (SELECT COUNT(*) FROM k8s_migration_checklists WHERE migration_id = m.id AND is_completed = TRUE) as completed_tasks,
                       (SELECT COUNT(*) FROM k8s_migration_checklists WHERE migration_id = m.id) as total_tasks
                FROM k8s_migrations m
                LEFT JOIN k8s_clusters sc ON m.source_cluster_id = sc.id
                LEFT JOIN k8s_clusters tc ON m.target_cluster_id = tc.id
                ORDER BY m.created_at DESC
            `);

            const [clusters] = await db.query('SELECT id, name FROM k8s_clusters WHERE status = "active"');

            res.render('admin/migrations/index', {
                pageTitle: 'Kubernetes Migrations',
                migrations,
                clusters,
                messages: req.flash(),
                csrfToken: req.csrfToken ? req.csrfToken() : ''
            });
        } catch (error) {
            console.error('Migration list error:', error);
            req.flash('error', 'Failed to load migrations');
            res.redirect('/admin/migrations');
        }
    },

    /**
     * Show create migration form
     */
    create: async (req, res) => {
        try {
            const [clusters] = await db.query('SELECT id, name, api_url FROM k8s_clusters WHERE status = "connected"');

            res.render('admin/migrations/form', {
                pageTitle: 'Create Migration',
                migration: null,
                clusters,
                messages: req.flash(),
                csrfToken: req.csrfToken ? req.csrfToken() : ''
            });
        } catch (error) {
            console.error('Create migration form error:', error);
            req.flash('error', 'Failed to load form');
            res.redirect('/admin/migrations');
        }
    },

    /**
     * Store new migration
     */
    store: async (req, res) => {
        try {
            const {
                name, description, source_cluster_id, target_cluster_id,
                scheduled_start, scheduled_end, rollback_plan, notes
            } = req.body;

            // Create migration
            const [result] = await db.query(`
                INSERT INTO k8s_migrations
                (name, description, source_cluster_id, target_cluster_id, scheduled_start, scheduled_end, rollback_plan, notes, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [name, description, source_cluster_id || null, target_cluster_id || null,
                scheduled_start || null, scheduled_end || null, rollback_plan, notes, req.session.userId]);

            const migrationId = result.insertId;

            // Create default checklist from templates
            await db.query(`
                INSERT INTO k8s_migration_checklists (migration_id, phase, task_order, task_title, task_description, is_required)
                SELECT ?, phase, task_order, task_title, task_description, is_required
                FROM k8s_checklist_templates
                ORDER BY phase, task_order
            `, [migrationId]);

            // Log activity
            await db.query(`
                INSERT INTO k8s_migration_logs (migration_id, action, action_type, description, performed_by)
                VALUES (?, 'Migration created', 'milestone', ?, ?)
            `, [migrationId, `Migration "${name}" created`, req.session.userId]);

            req.flash('success', 'Migration created successfully');
            res.redirect(`/admin/migrations/${migrationId}`);
        } catch (error) {
            console.error('Store migration error:', error);
            req.flash('error', 'Failed to create migration');
            res.redirect('/admin/migrations/new');
        }
    },

    /**
     * Show migration details
     */
    show: async (req, res) => {
        try {
            const { id } = req.params;

            const [migrations] = await db.query(`
                SELECT m.*,
                       sc.name as source_cluster_name, sc.api_url as source_api_url,
                       tc.name as target_cluster_name, tc.api_url as target_api_url,
                       u.full_name as created_by_name
                FROM k8s_migrations m
                LEFT JOIN k8s_clusters sc ON m.source_cluster_id = sc.id
                LEFT JOIN k8s_clusters tc ON m.target_cluster_id = tc.id
                LEFT JOIN users u ON m.created_by = u.id
                WHERE m.id = ?
            `, [id]);

            if (migrations.length === 0) {
                req.flash('error', 'Migration not found');
                return res.redirect('/admin/migrations');
            }

            const migration = migrations[0];

            // Get inventory summary
            const [inventorySummary] = await db.query(`
                SELECT resource_type, COUNT(*) as count, status
                FROM k8s_migration_inventories
                WHERE migration_id = ?
                GROUP BY resource_type, status
            `, [id]);

            // Get checklist by phase
            const [checklist] = await db.query(`
                SELECT c.*, u.full_name as completed_by_name
                FROM k8s_migration_checklists c
                LEFT JOIN users u ON c.completed_by = u.id
                WHERE c.migration_id = ?
                ORDER BY c.phase, c.task_order
            `, [id]);

            // Group checklist by phase
            const checklistByPhase = {};
            for (const task of checklist) {
                if (!checklistByPhase[task.phase]) {
                    checklistByPhase[task.phase] = [];
                }
                checklistByPhase[task.phase].push(task);
            }

            // Get recent logs
            const [logs] = await db.query(`
                SELECT l.*, u.full_name as performed_by_name
                FROM k8s_migration_logs l
                LEFT JOIN users u ON l.performed_by = u.id
                WHERE l.migration_id = ?
                ORDER BY l.created_at DESC
                LIMIT 20
            `, [id]);

            // Get comparison results
            const [comparisons] = await db.query(`
                SELECT * FROM k8s_migration_comparisons
                WHERE migration_id = ?
                ORDER BY comparison_date DESC
                LIMIT 5
            `, [id]);

            res.render('admin/migrations/show', {
                pageTitle: migration.name,
                migration,
                inventorySummary,
                checklistByPhase,
                logs,
                comparisons,
                messages: req.flash(),
                csrfToken: req.csrfToken ? req.csrfToken() : ''
            });
        } catch (error) {
            console.error('Show migration error:', error);
            req.flash('error', 'Failed to load migration');
            res.redirect('/admin/migrations');
        }
    },

    /**
     * Update migration status/phase
     */
    updateStatus: async (req, res) => {
        try {
            const { id } = req.params;
            const { status } = req.body;

            const validStatuses = ['planning', 'pre_migration', 'cutover', 'hypercare', 'completed', 'failed', 'cancelled'];
            if (!validStatuses.includes(status)) {
                return res.json({ success: false, message: 'Invalid status' });
            }

            // Update status
            const updateData = { status };
            if (status === 'cutover') {
                updateData.actual_start = new Date();
            } else if (['completed', 'failed', 'cancelled'].includes(status)) {
                updateData.actual_end = new Date();
            }

            await db.query('UPDATE k8s_migrations SET status = ?, actual_start = COALESCE(actual_start, ?), actual_end = ? WHERE id = ?',
                [status, updateData.actual_start || null, updateData.actual_end || null, id]);

            // Log activity
            await db.query(`
                INSERT INTO k8s_migration_logs (migration_id, action, action_type, description, performed_by)
                VALUES (?, ?, 'milestone', ?, ?)
            `, [id, `Status changed to ${status}`, `Migration status updated to ${status}`, req.session.userId]);

            res.json({ success: true });
        } catch (error) {
            console.error('Update status error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    /**
     * Show inventory page
     */
    inventory: async (req, res) => {
        try {
            const { id } = req.params;

            const [migrations] = await db.query(`
                SELECT m.*, sc.name as source_cluster_name, tc.name as target_cluster_name
                FROM k8s_migrations m
                LEFT JOIN k8s_clusters sc ON m.source_cluster_id = sc.id
                LEFT JOIN k8s_clusters tc ON m.target_cluster_id = tc.id
                WHERE m.id = ?
            `, [id]);

            if (migrations.length === 0) {
                req.flash('error', 'Migration not found');
                return res.redirect('/admin/migrations');
            }

            const migration = migrations[0];

            // Get inventory with filters
            const { resource_type, namespace, status } = req.query;
            let query = 'SELECT * FROM k8s_migration_inventories WHERE migration_id = ?';
            const params = [id];

            if (resource_type) {
                query += ' AND resource_type = ?';
                params.push(resource_type);
            }
            if (namespace) {
                query += ' AND namespace = ?';
                params.push(namespace);
            }
            if (status) {
                query += ' AND status = ?';
                params.push(status);
            }

            query += ' ORDER BY namespace, resource_type, resource_name';

            const [inventory] = await db.query(query, params);

            // Get unique namespaces and types for filters
            const [namespaces] = await db.query(
                'SELECT DISTINCT namespace FROM k8s_migration_inventories WHERE migration_id = ? ORDER BY namespace',
                [id]
            );
            const [types] = await db.query(
                'SELECT DISTINCT resource_type FROM k8s_migration_inventories WHERE migration_id = ? ORDER BY resource_type',
                [id]
            );

            res.render('admin/migrations/inventory', {
                pageTitle: `Inventory - ${migration.name}`,
                migration,
                inventory,
                namespaces: namespaces.map(n => n.namespace),
                resourceTypes: types.map(t => t.resource_type),
                filters: { resource_type, namespace, status },
                messages: req.flash(),
                csrfToken: req.csrfToken ? req.csrfToken() : ''
            });
        } catch (error) {
            console.error('Inventory error:', error);
            req.flash('error', 'Failed to load inventory');
            res.redirect('/admin/migrations');
        }
    },

    /**
     * Scan cluster for resources
     */
    scanCluster: async (req, res) => {
        try {
            const { id } = req.params;
            const { cluster_id, skip_system } = req.body;

            // Get migration
            const [migrations] = await db.query('SELECT * FROM k8s_migrations WHERE id = ?', [id]);
            if (migrations.length === 0) {
                return res.json({ success: false, message: 'Migration not found' });
            }

            // Log start
            await db.query(`
                INSERT INTO k8s_migration_logs (migration_id, action, action_type, description, performed_by)
                VALUES (?, 'Inventory scan started', 'info', ?, ?)
            `, [id, `Scanning cluster ID ${cluster_id}`, req.session.userId]);

            // Perform scan
            const results = await k8sInventoryService.scanCluster(cluster_id, id, {
                skipSystemNamespaces: skip_system !== 'false'
            });

            // Log completion
            await db.query(`
                INSERT INTO k8s_migration_logs (migration_id, action, action_type, description, performed_by)
                VALUES (?, 'Inventory scan completed', 'success', ?, ?)
            `, [id, `Found ${results.summary.total} resources`, req.session.userId]);

            res.json({
                success: true,
                summary: results.summary,
                errors: results.errors
            });
        } catch (error) {
            console.error('Scan cluster error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    /**
     * Compare clusters
     */
    compareCluster: async (req, res) => {
        try {
            const { id } = req.params;

            const [migrations] = await db.query('SELECT * FROM k8s_migrations WHERE id = ?', [id]);
            if (migrations.length === 0) {
                return res.json({ success: false, message: 'Migration not found' });
            }

            const migration = migrations[0];
            if (!migration.source_cluster_id || !migration.target_cluster_id) {
                return res.json({ success: false, message: 'Both source and target clusters must be set' });
            }

            const comparison = await k8sInventoryService.compareInventories(
                migration.source_cluster_id,
                migration.target_cluster_id,
                id
            );

            // Log comparison
            await db.query(`
                INSERT INTO k8s_migration_logs (migration_id, action, action_type, description, performed_by)
                VALUES (?, 'Cluster comparison', 'info', ?, ?)
            `, [id, `Compatibility score: ${comparison.compatibilityScore}%`, req.session.userId]);

            res.json({ success: true, comparison });
        } catch (error) {
            console.error('Compare clusters error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    /**
     * Update checklist task
     */
    updateChecklist: async (req, res) => {
        try {
            const { id, taskId } = req.params;
            const { is_completed, notes, blockers } = req.body;

            await db.query(`
                UPDATE k8s_migration_checklists
                SET is_completed = ?, completed_by = ?, completed_at = ?, notes = ?, blockers = ?
                WHERE id = ? AND migration_id = ?
            `, [
                is_completed ? 1 : 0,
                is_completed ? req.session.userId : null,
                is_completed ? new Date() : null,
                notes || null,
                blockers || null,
                taskId,
                id
            ]);

            // Log activity
            const [tasks] = await db.query('SELECT task_title FROM k8s_migration_checklists WHERE id = ?', [taskId]);
            if (tasks.length > 0) {
                await db.query(`
                    INSERT INTO k8s_migration_logs (migration_id, action, action_type, description, performed_by)
                    VALUES (?, ?, ?, ?, ?)
                `, [id, is_completed ? 'Task completed' : 'Task unchecked', is_completed ? 'success' : 'info', tasks[0].task_title, req.session.userId]);
            }

            res.json({ success: true });
        } catch (error) {
            console.error('Update checklist error:', error);
            res.json({ success: false, message: error.message });
        }
    },

    /**
     * Export inventory
     */
    exportInventory: async (req, res) => {
        try {
            const { id } = req.params;
            const { format } = req.query;

            const content = await k8sInventoryService.exportInventory(id, format || 'yaml');

            const filename = `migration-${id}-inventory.${format === 'json' ? 'json' : 'yaml'}`;
            res.setHeader('Content-Type', format === 'json' ? 'application/json' : 'text/yaml');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            res.send(content);
        } catch (error) {
            console.error('Export inventory error:', error);
            req.flash('error', 'Failed to export inventory');
            res.redirect(`/admin/migrations/${req.params.id}/inventory`);
        }
    },

    /**
     * Delete migration
     */
    delete: async (req, res) => {
        try {
            const { id } = req.params;

            await db.query('DELETE FROM k8s_migrations WHERE id = ?', [id]);

            req.flash('success', 'Migration deleted successfully');
            res.redirect('/admin/migrations');
        } catch (error) {
            console.error('Delete migration error:', error);
            req.flash('error', 'Failed to delete migration');
            res.redirect('/admin/migrations');
        }
    }
};

module.exports = migrationController;
