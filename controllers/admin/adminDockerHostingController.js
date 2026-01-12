/**
 * Admin Docker Hosting Controller
 * Manages hosting packages, client assignments, and usage
 */

const db = require('../../config/database');

const adminDockerHostingController = {
    // ==================== DASHBOARD ====================

    /**
     * Docker Hosting Dashboard
     */
    dashboard: async (req, res) => {
        try {
            // Get package stats
            const [packageStats] = await db.query(`
                SELECT COUNT(*) as total,
                       SUM(CASE WHEN is_active = TRUE THEN 1 ELSE 0 END) as active
                FROM docker_hosting_packages
            `);

            // Get assignment stats
            const [assignmentStats] = await db.query(`
                SELECT status, COUNT(*) as count
                FROM client_docker_assignments
                GROUP BY status
            `);

            // Get recent assignments
            const [recentAssignments] = await db.query(`
                SELECT a.*, u.full_name as client_name, u.email as client_email, p.name as package_name
                FROM client_docker_assignments a
                JOIN users u ON a.client_id = u.id
                JOIN docker_hosting_packages p ON a.package_id = p.id
                ORDER BY a.created_at DESC
                LIMIT 10
            `);

            // Get monthly revenue
            const [revenueStats] = await db.query(`
                SELECT
                    SUM(CASE WHEN billing_cycle = 'monthly' THEN amount ELSE 0 END) as monthly_revenue,
                    SUM(CASE WHEN billing_cycle = 'yearly' THEN amount/12 ELSE 0 END) as yearly_avg_monthly,
                    COUNT(*) as total_subscriptions
                FROM client_docker_assignments
                WHERE status = 'active'
            `);

            // Get top packages by subscription count
            const [topPackages] = await db.query(`
                SELECT p.name, p.slug, COUNT(a.id) as subscription_count
                FROM docker_hosting_packages p
                LEFT JOIN client_docker_assignments a ON p.id = a.package_id AND a.status = 'active'
                WHERE p.is_active = TRUE
                GROUP BY p.id
                ORDER BY subscription_count DESC
                LIMIT 5
            `);

            res.render('admin/docker-hosting/dashboard', {
                pageTitle: 'Docker Hosting',
                activePage: 'docker-hosting',
                user: req.session,
                packageStats: packageStats[0] || { total: 0, active: 0 },
                assignmentStats,
                recentAssignments,
                revenueStats: revenueStats[0] || { monthly_revenue: 0, yearly_avg_monthly: 0, total_subscriptions: 0 },
                topPackages
            });
        } catch (error) {
            console.error('Docker Hosting dashboard error:', error);
            req.flash('error', 'Error loading dashboard');
            res.redirect('/admin/dashboard');
        }
    },

    // ==================== PACKAGES ====================

    /**
     * List all packages
     */
    packages: async (req, res) => {
        try {
            const [packages] = await db.query(`
                SELECT p.*,
                       COUNT(a.id) as assignment_count
                FROM docker_hosting_packages p
                LEFT JOIN client_docker_assignments a ON p.id = a.package_id AND a.status = 'active'
                GROUP BY p.id
                ORDER BY p.display_order, p.price_monthly
            `);

            // Parse features JSON for each package
            packages.forEach(pkg => {
                if (pkg.features) {
                    try {
                        pkg.features = typeof pkg.features === 'string' ? JSON.parse(pkg.features) : pkg.features;
                    } catch (e) {
                        pkg.features = [];
                    }
                } else {
                    pkg.features = [];
                }
            });

            res.render('admin/docker-hosting/packages/index', {
                pageTitle: 'Docker Packages',
                activePage: 'docker-packages',
                user: req.session,
                packages
            });
        } catch (error) {
            console.error('Packages list error:', error);
            req.flash('error', 'Error loading packages');
            res.redirect('/admin/docker-hosting');
        }
    },

    /**
     * Show create/edit package form
     */
    packageForm: async (req, res) => {
        const packageId = req.params.id;
        let pkg = null;

        if (packageId) {
            try {
                const [packages] = await db.query('SELECT * FROM docker_hosting_packages WHERE id = ?', [packageId]);
                if (packages.length > 0) {
                    pkg = packages[0];
                    if (pkg.features) {
                        try {
                            pkg.features = typeof pkg.features === 'string' ? JSON.parse(pkg.features) : pkg.features;
                        } catch (e) {
                            pkg.features = [];
                        }
                    }
                }
            } catch (error) {
                console.error('Package fetch error:', error);
                req.flash('error', 'Error loading package');
                return res.redirect('/admin/docker-hosting/packages');
            }
        }

        res.render('admin/docker-hosting/packages/form', {
            pageTitle: pkg ? 'Edit Package' : 'Create Package',
            activePage: 'docker-packages',
            user: req.session,
            package: pkg,
            isEdit: !!pkg
        });
    },

    /**
     * Create new package
     */
    packageCreate: async (req, res) => {
        try {
            const {
                name, slug, description, short_description,
                vcpu_cores, ram_gb, storage_gb, bandwidth_tb, container_limit,
                features, price_monthly, price_yearly, setup_fee,
                is_popular, is_active, display_order, badge_text
            } = req.body;

            // Process features - convert textarea lines to JSON array
            let featuresArray = [];
            if (features) {
                featuresArray = features.split('\n').map(f => f.trim()).filter(f => f.length > 0);
            }

            await db.query(`
                INSERT INTO docker_hosting_packages
                (name, slug, description, short_description, vcpu_cores, ram_gb, storage_gb,
                bandwidth_tb, container_limit, features, price_monthly, price_yearly, setup_fee,
                is_popular, is_active, display_order, badge_text)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                name, slug, description, short_description,
                vcpu_cores || 1, ram_gb || 2, storage_gb || 20,
                bandwidth_tb || 2, container_limit || 3,
                JSON.stringify(featuresArray),
                price_monthly || 0, price_yearly || null, setup_fee || 0,
                is_popular === 'on' ? 1 : 0,
                is_active === 'on' ? 1 : 0,
                display_order || 0, badge_text || null
            ]);

            req.flash('success', 'Package created successfully');
            res.redirect('/admin/docker-hosting/packages');
        } catch (error) {
            console.error('Package create error:', error);
            req.flash('error', 'Error creating package: ' + error.message);
            res.redirect('/admin/docker-hosting/packages/new');
        }
    },

    /**
     * Update package
     */
    packageUpdate: async (req, res) => {
        const packageId = req.params.id;
        try {
            const {
                name, slug, description, short_description,
                vcpu_cores, ram_gb, storage_gb, bandwidth_tb, container_limit,
                features, price_monthly, price_yearly, setup_fee,
                is_popular, is_active, display_order, badge_text
            } = req.body;

            // Process features
            let featuresArray = [];
            if (features) {
                featuresArray = features.split('\n').map(f => f.trim()).filter(f => f.length > 0);
            }

            await db.query(`
                UPDATE docker_hosting_packages SET
                name = ?, slug = ?, description = ?, short_description = ?,
                vcpu_cores = ?, ram_gb = ?, storage_gb = ?, bandwidth_tb = ?, container_limit = ?,
                features = ?, price_monthly = ?, price_yearly = ?, setup_fee = ?,
                is_popular = ?, is_active = ?, display_order = ?, badge_text = ?
                WHERE id = ?
            `, [
                name, slug, description, short_description,
                vcpu_cores || 1, ram_gb || 2, storage_gb || 20,
                bandwidth_tb || 2, container_limit || 3,
                JSON.stringify(featuresArray),
                price_monthly || 0, price_yearly || null, setup_fee || 0,
                is_popular === 'on' ? 1 : 0,
                is_active === 'on' ? 1 : 0,
                display_order || 0, badge_text || null,
                packageId
            ]);

            req.flash('success', 'Package updated successfully');
            res.redirect('/admin/docker-hosting/packages');
        } catch (error) {
            console.error('Package update error:', error);
            req.flash('error', 'Error updating package: ' + error.message);
            res.redirect('/admin/docker-hosting/packages/' + packageId + '/edit');
        }
    },

    /**
     * Delete package
     */
    packageDelete: async (req, res) => {
        const packageId = req.params.id;
        try {
            // Check if package has active assignments
            const [assignments] = await db.query(
                'SELECT COUNT(*) as count FROM client_docker_assignments WHERE package_id = ? AND status IN ("active", "pending", "provisioning")',
                [packageId]
            );

            if (assignments[0].count > 0) {
                req.flash('error', 'Cannot delete package with active assignments');
                return res.redirect('/admin/docker-hosting/packages');
            }

            await db.query('DELETE FROM docker_hosting_packages WHERE id = ?', [packageId]);
            req.flash('success', 'Package deleted successfully');
            res.redirect('/admin/docker-hosting/packages');
        } catch (error) {
            console.error('Package delete error:', error);
            req.flash('error', 'Error deleting package');
            res.redirect('/admin/docker-hosting/packages');
        }
    },

    // ==================== ASSIGNMENTS ====================

    /**
     * List all client assignments
     */
    assignments: async (req, res) => {
        try {
            const { status, package_id, search } = req.query;

            let query = `
                SELECT a.*, u.full_name as client_name, u.email as client_email,
                       p.name as package_name, p.vcpu_cores, p.ram_gb, p.storage_gb, p.container_limit
                FROM client_docker_assignments a
                JOIN users u ON a.client_id = u.id
                JOIN docker_hosting_packages p ON a.package_id = p.id
                WHERE 1=1
            `;
            const params = [];

            if (status) {
                query += ' AND a.status = ?';
                params.push(status);
            }

            if (package_id) {
                query += ' AND a.package_id = ?';
                params.push(package_id);
            }

            if (search) {
                query += ' AND (u.full_name LIKE ? OR u.email LIKE ?)';
                params.push(`%${search}%`, `%${search}%`);
            }

            query += ' ORDER BY a.created_at DESC';

            const [assignments] = await db.query(query, params);
            const [packages] = await db.query('SELECT id, name FROM docker_hosting_packages WHERE is_active = TRUE ORDER BY display_order');

            res.render('admin/docker-hosting/assignments/index', {
                pageTitle: 'Client Assignments',
                activePage: 'docker-assignments',
                user: req.session,
                assignments,
                packages,
                filters: { status, package_id, search },
                csrfToken: req.csrfToken ? req.csrfToken() : ''
            });
        } catch (error) {
            console.error('Assignments list error:', error);
            req.flash('error', 'Error loading assignments');
            res.redirect('/admin/docker-hosting');
        }
    },

    /**
     * Show create assignment form
     */
    assignmentNew: async (req, res) => {
        try {
            const [clients] = await db.query(
                "SELECT id, full_name, email FROM users WHERE role = 'client' AND status = 'active' ORDER BY full_name"
            );
            const [packages] = await db.query(
                'SELECT * FROM docker_hosting_packages WHERE is_active = TRUE ORDER BY display_order'
            );

            // Parse features for each package
            packages.forEach(pkg => {
                if (pkg.features) {
                    try {
                        pkg.features = typeof pkg.features === 'string' ? JSON.parse(pkg.features) : pkg.features;
                    } catch (e) {
                        pkg.features = [];
                    }
                }
            });

            res.render('admin/docker-hosting/assignments/form', {
                pageTitle: 'New Assignment',
                activePage: 'docker-assignments',
                user: req.session,
                clients,
                packages,
                assignment: null,
                isEdit: false,
                csrfToken: req.csrfToken ? req.csrfToken() : ''
            });
        } catch (error) {
            console.error('Assignment form error:', error);
            req.flash('error', 'Error loading form');
            res.redirect('/admin/docker-hosting/assignments');
        }
    },

    /**
     * Create new assignment
     */
    assignmentCreate: async (req, res) => {
        try {
            const { client_id, package_id, billing_cycle } = req.body;

            // Get package pricing
            const [packages] = await db.query('SELECT * FROM docker_hosting_packages WHERE id = ?', [package_id]);
            if (packages.length === 0) {
                req.flash('error', 'Invalid package selected');
                return res.redirect('/admin/docker-hosting/assignments/new');
            }

            const pkg = packages[0];
            const amount = billing_cycle === 'yearly' ? pkg.price_yearly : pkg.price_monthly;

            // Calculate next billing date
            const nextBillingDate = new Date();
            if (billing_cycle === 'yearly') {
                nextBillingDate.setFullYear(nextBillingDate.getFullYear() + 1);
            } else {
                nextBillingDate.setMonth(nextBillingDate.getMonth() + 1);
            }

            await db.query(`
                INSERT INTO client_docker_assignments
                (client_id, package_id, billing_cycle, amount, next_billing_date, status, created_by)
                VALUES (?, ?, ?, ?, ?, 'pending', ?)
            `, [client_id, package_id, billing_cycle, amount, nextBillingDate, req.session.userId]);

            req.flash('success', 'Assignment created successfully');
            res.redirect('/admin/docker-hosting/assignments');
        } catch (error) {
            console.error('Assignment create error:', error);
            req.flash('error', 'Error creating assignment: ' + error.message);
            res.redirect('/admin/docker-hosting/assignments/new');
        }
    },

    /**
     * View assignment details
     */
    assignmentView: async (req, res) => {
        try {
            const assignmentId = req.params.id;

            const [assignments] = await db.query(`
                SELECT a.*, u.full_name as client_name, u.email as client_email,
                       p.name as package_name, p.vcpu_cores, p.ram_gb, p.storage_gb,
                       p.bandwidth_tb, p.container_limit, p.features
                FROM client_docker_assignments a
                JOIN users u ON a.client_id = u.id
                JOIN docker_hosting_packages p ON a.package_id = p.id
                WHERE a.id = ?
            `, [assignmentId]);

            if (assignments.length === 0) {
                req.flash('error', 'Assignment not found');
                return res.redirect('/admin/docker-hosting/assignments');
            }

            const assignment = assignments[0];

            // Parse features
            if (assignment.features) {
                try {
                    assignment.features = typeof assignment.features === 'string'
                        ? JSON.parse(assignment.features) : assignment.features;
                } catch (e) {
                    assignment.features = [];
                }
            }

            // Get recent usage logs
            const [usageLogs] = await db.query(`
                SELECT * FROM client_docker_usage_logs
                WHERE assignment_id = ?
                ORDER BY recorded_at DESC
                LIMIT 24
            `, [assignmentId]);

            // Get recent activity logs
            const [activityLogs] = await db.query(`
                SELECT l.*, u.full_name as user_name
                FROM docker_activity_logs l
                LEFT JOIN users u ON l.user_id = u.id
                WHERE l.assignment_id = ?
                ORDER BY l.created_at DESC
                LIMIT 20
            `, [assignmentId]);

            res.render('admin/docker-hosting/assignments/view', {
                pageTitle: 'Assignment Details',
                activePage: 'docker-assignments',
                user: req.session,
                assignment,
                usageLogs,
                activityLogs,
                csrfToken: req.csrfToken ? req.csrfToken() : ''
            });
        } catch (error) {
            console.error('Assignment view error:', error);
            req.flash('error', 'Error loading assignment');
            res.redirect('/admin/docker-hosting/assignments');
        }
    },

    /**
     * Provision assignment (activate the Docker environment)
     */
    assignmentProvision: async (req, res) => {
        const assignmentId = req.params.id;
        try {
            // Update status to provisioning
            await db.query(
                "UPDATE client_docker_assignments SET status = 'provisioning', status_message = 'Setting up environment...' WHERE id = ?",
                [assignmentId]
            );

            // TODO: Actually provision the Docker environment
            // For now, we'll just mark it as active after a simulated delay

            // Simulate provisioning (in production, this would be an async job)
            await db.query(
                "UPDATE client_docker_assignments SET status = 'active', provisioned_at = NOW(), status_message = NULL WHERE id = ?",
                [assignmentId]
            );

            // Log the activity
            await db.query(`
                INSERT INTO docker_activity_logs (assignment_id, user_id, action, resource_type, response_status)
                VALUES (?, ?, 'provision', 'environment', 'success')
            `, [assignmentId, req.session.userId]);

            req.flash('success', 'Assignment provisioned successfully');
            res.redirect('/admin/docker-hosting/assignments/' + assignmentId);
        } catch (error) {
            console.error('Assignment provision error:', error);
            await db.query(
                "UPDATE client_docker_assignments SET status = 'pending', status_message = ? WHERE id = ?",
                [error.message, assignmentId]
            );
            req.flash('error', 'Error provisioning assignment: ' + error.message);
            res.redirect('/admin/docker-hosting/assignments/' + assignmentId);
        }
    },

    /**
     * Suspend assignment
     */
    assignmentSuspend: async (req, res) => {
        const assignmentId = req.params.id;
        try {
            const { reason } = req.body;

            await db.query(
                "UPDATE client_docker_assignments SET status = 'suspended', status_message = ? WHERE id = ?",
                [reason || 'Suspended by admin', assignmentId]
            );

            // Log the activity
            await db.query(`
                INSERT INTO docker_activity_logs (assignment_id, user_id, action, resource_type, response_status, request_data)
                VALUES (?, ?, 'suspend', 'assignment', 'success', ?)
            `, [assignmentId, req.session.userId, JSON.stringify({ reason })]);

            req.flash('success', 'Assignment suspended');
            res.redirect('/admin/docker-hosting/assignments/' + assignmentId);
        } catch (error) {
            console.error('Assignment suspend error:', error);
            req.flash('error', 'Error suspending assignment');
            res.redirect('/admin/docker-hosting/assignments/' + assignmentId);
        }
    },

    /**
     * Reactivate suspended assignment
     */
    assignmentReactivate: async (req, res) => {
        const assignmentId = req.params.id;
        try {
            await db.query(
                "UPDATE client_docker_assignments SET status = 'active', status_message = NULL WHERE id = ?",
                [assignmentId]
            );

            // Log the activity
            await db.query(`
                INSERT INTO docker_activity_logs (assignment_id, user_id, action, resource_type, response_status)
                VALUES (?, ?, 'reactivate', 'assignment', 'success')
            `, [assignmentId, req.session.userId]);

            req.flash('success', 'Assignment reactivated');
            res.redirect('/admin/docker-hosting/assignments/' + assignmentId);
        } catch (error) {
            console.error('Assignment reactivate error:', error);
            req.flash('error', 'Error reactivating assignment');
            res.redirect('/admin/docker-hosting/assignments/' + assignmentId);
        }
    },

    /**
     * Cancel/Delete assignment
     */
    assignmentDelete: async (req, res) => {
        const assignmentId = req.params.id;
        try {
            // Soft delete by setting status to deleted
            await db.query(
                "UPDATE client_docker_assignments SET status = 'deleted', status_message = 'Cancelled by admin' WHERE id = ?",
                [assignmentId]
            );

            // Log the activity
            await db.query(`
                INSERT INTO docker_activity_logs (assignment_id, user_id, action, resource_type, response_status)
                VALUES (?, ?, 'delete', 'assignment', 'success')
            `, [assignmentId, req.session.userId]);

            req.flash('success', 'Assignment cancelled');
            res.redirect('/admin/docker-hosting/assignments');
        } catch (error) {
            console.error('Assignment delete error:', error);
            req.flash('error', 'Error cancelling assignment');
            res.redirect('/admin/docker-hosting/assignments');
        }
    },

    // ==================== USAGE REPORTS ====================

    /**
     * Usage reports dashboard
     */
    usageReport: async (req, res) => {
        try {
            // Get overall usage stats
            const [usageStats] = await db.query(`
                SELECT
                    COUNT(DISTINCT a.id) as total_active,
                    SUM(p.vcpu_cores) as total_vcpu,
                    SUM(p.ram_gb) as total_ram,
                    SUM(p.storage_gb) as total_storage
                FROM client_docker_assignments a
                JOIN docker_hosting_packages p ON a.package_id = p.id
                WHERE a.status = 'active'
            `);

            // Get usage by package
            const [usageByPackage] = await db.query(`
                SELECT p.name, p.slug, COUNT(a.id) as count,
                       SUM(a.amount) as monthly_revenue
                FROM docker_hosting_packages p
                LEFT JOIN client_docker_assignments a ON p.id = a.package_id AND a.status = 'active'
                GROUP BY p.id
                ORDER BY count DESC
            `);

            // Get recent usage logs (last 24 hours average)
            const [recentUsage] = await db.query(`
                SELECT
                    a.id as assignment_id,
                    u.full_name as client_name,
                    p.name as package_name,
                    AVG(l.cpu_usage_percent) as avg_cpu,
                    AVG(l.memory_usage_mb) as avg_memory,
                    MAX(l.storage_usage_mb) as storage_used,
                    MAX(l.container_count) as container_count
                FROM client_docker_assignments a
                JOIN users u ON a.client_id = u.id
                JOIN docker_hosting_packages p ON a.package_id = p.id
                LEFT JOIN client_docker_usage_logs l ON a.id = l.assignment_id
                    AND l.recorded_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
                WHERE a.status = 'active'
                GROUP BY a.id
                ORDER BY avg_cpu DESC
                LIMIT 20
            `);

            res.render('admin/docker-hosting/usage/index', {
                pageTitle: 'Usage Reports',
                activePage: 'docker-usage',
                user: req.session,
                usageStats: usageStats[0] || {},
                usageByPackage,
                recentUsage
            });
        } catch (error) {
            console.error('Usage report error:', error);
            req.flash('error', 'Error loading usage reports');
            res.redirect('/admin/docker-hosting');
        }
    }
};

module.exports = adminDockerHostingController;
