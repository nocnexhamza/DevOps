const db = require('../config/database');
const portainerService = require('../services/portainerService');
const grafanaService = require('../services/grafanaService');
const prometheusService = require('../services/prometheusService');
const sshDockerService = require('../services/sshDockerService');
const { logActivity } = require('../services/activityLogService');

const monitoringController = {
    // Dashboard - Overview of all monitoring services
    dashboard: async (req, res) => {
        try {
            // Get service health status
            const [portainerHealth, grafanaHealth, prometheusHealth] = await Promise.all([
                portainerService.healthCheck().catch(e => ({ healthy: false, error: e.message })),
                grafanaService.healthCheck().catch(e => ({ healthy: false, error: e.message })),
                prometheusService.healthCheck().catch(e => ({ healthy: false, error: e.message }))
            ]);

            // Get monitoring config
            const [configs] = await db.query('SELECT * FROM monitoring_config ORDER BY service_name');

            // Get environment stats
            const [envStats] = await db.query(`
                SELECT
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
                    SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) as suspended,
                    SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending
                FROM client_environments
            `);

            // Get container stats - fetch live from Portainer
            let containerStats = [{ total: 0, running: 0, stopped: 0, exited: 0 }];
            try {
                const endpointId = await portainerService.getDefaultEndpointId();
                const liveContainers = await portainerService.getContainers(endpointId, true);
                containerStats = [{
                    total: liveContainers.length,
                    running: liveContainers.filter(c => c.State === 'running').length,
                    stopped: liveContainers.filter(c => c.State === 'exited' || c.State === 'dead').length,
                    exited: liveContainers.filter(c => c.State === 'exited').length
                }];
            } catch (err) {
                console.error('Failed to get live container stats:', err.message);
                // Fallback to database
                const [dbStats] = await db.query(`
                    SELECT
                        COUNT(*) as total,
                        SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) as running,
                        SUM(CASE WHEN status = 'stopped' THEN 1 ELSE 0 END) as stopped,
                        SUM(CASE WHEN status = 'exited' THEN 1 ELSE 0 END) as exited
                    FROM client_containers
                `);
                containerStats = dbStats;
            }

            // Get deployment stats
            const [deploymentStats] = await db.query(`
                SELECT
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) as running,
                    SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed
                FROM client_deployments
            `);

            // Get recent activity
            const [recentActivity] = await db.query(`
                SELECT mal.*, u.full_name as user_name
                FROM monitoring_activity_logs mal
                LEFT JOIN users u ON mal.user_id = u.id
                ORDER BY mal.created_at DESC
                LIMIT 10
            `);

            // Get active alerts
            const [activeAlerts] = await db.query(`
                SELECT mai.*, mar.name as rule_name, mar.severity
                FROM monitoring_alert_incidents mai
                JOIN monitoring_alert_rules mar ON mai.rule_id = mar.id
                WHERE mai.status = 'firing'
                ORDER BY mai.triggered_at DESC
                LIMIT 5
            `);

            // Get system metrics from Prometheus
            let systemMetrics = null;
            if (prometheusHealth.healthy) {
                try {
                    const [cpuResult, memoryResult, diskResult] = await Promise.all([
                        prometheusService.getSystemCpuUsage(),
                        prometheusService.getSystemMemoryUsage(),
                        prometheusService.getSystemDiskUsage()
                    ]);

                    systemMetrics = {
                        cpu: cpuResult.data?.result?.[0]?.value?.[1] || 0,
                        memory: memoryResult.data?.result?.[0]?.value?.[1] || 0,
                        disk: diskResult.data?.result?.[0]?.value?.[1] || 0
                    };
                } catch (e) {
                    console.error('Failed to get system metrics:', e.message);
                }
            }

            res.render('admin/monitoring/dashboard', {
                title: 'Monitoring Dashboard',
                services: {
                    portainer: portainerHealth,
                    grafana: grafanaHealth,
                    prometheus: prometheusHealth
                },
                configs,
                envStats: envStats[0],
                containerStats: containerStats[0],
                deploymentStats: deploymentStats[0],
                recentActivity,
                activeAlerts,
                systemMetrics,
                user: req.session
            });
        } catch (error) {
            console.error('Monitoring dashboard error:', error);
            req.flash('error', 'Failed to load monitoring dashboard');
            res.redirect('/admin/dashboard');
        }
    },

    // Configuration Management
    configIndex: async (req, res) => {
        try {
            const [configs] = await db.query('SELECT * FROM monitoring_config ORDER BY service_name');

            res.render('admin/monitoring/config', {
                title: 'Monitoring Configuration',
                configs,
                user: req.session
            });
        } catch (error) {
            console.error('Config index error:', error);
            req.flash('error', 'Failed to load configuration');
            res.redirect('/admin/monitoring');
        }
    },

    configUpdate: async (req, res) => {
        try {
            const { service_name, api_url, api_username, api_password, api_token } = req.body;

            await db.query(`
                UPDATE monitoring_config
                SET api_url = ?, api_username = ?,
                    api_password_encrypted = CASE WHEN ? != '' THEN ? ELSE api_password_encrypted END,
                    api_token_encrypted = CASE WHEN ? != '' THEN ? ELSE api_token_encrypted END,
                    updated_at = NOW()
                WHERE service_name = ?
            `, [api_url, api_username, api_password, api_password, api_token, api_token, service_name]);

            await logActivity(req.session.userId, 'config_change', `Updated ${service_name} configuration`, req.ip, req.get('user-agent'));

            req.flash('success', `${service_name} configuration updated successfully`);
            res.redirect('/admin/monitoring/config');
        } catch (error) {
            console.error('Config update error:', error);
            req.flash('error', 'Failed to update configuration');
            res.redirect('/admin/monitoring/config');
        }
    },

    // Environments Management
    environmentsIndex: async (req, res) => {
        try {
            const [environments] = await db.query(`
                SELECT ce.*, u.full_name as client_name, u.email as client_email,
                    (SELECT COUNT(*) FROM client_containers WHERE environment_id = ce.id) as container_count,
                    (SELECT COUNT(*) FROM client_deployments WHERE environment_id = ce.id AND status = 'running') as deployment_count
                FROM client_environments ce
                JOIN users u ON ce.client_id = u.id
                ORDER BY ce.created_at DESC
            `);

            res.render('admin/monitoring/environments', {
                title: 'Client Environments',
                environments,
                user: req.session
            });
        } catch (error) {
            console.error('Environments index error:', error);
            req.flash('error', 'Failed to load environments');
            res.redirect('/admin/monitoring');
        }
    },

    environmentCreate: async (req, res) => {
        try {
            const [clients] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client' AND status = 'active'");

            res.render('admin/monitoring/environment-form', {
                title: 'Create Environment',
                environment: null,
                clients,
                user: req.session
            });
        } catch (error) {
            console.error('Environment create form error:', error);
            req.flash('error', 'Failed to load form');
            res.redirect('/admin/monitoring/environments');
        }
    },

    environmentStore: async (req, res) => {
        try {
            const {
                client_id, environment_name, environment_type,
                cpu_limit, memory_limit, storage_limit, container_limit, notes
            } = req.body;

            const [result] = await db.query(`
                INSERT INTO client_environments
                (client_id, environment_name, environment_type, cpu_limit, memory_limit, storage_limit, container_limit, notes, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')
            `, [client_id, environment_name, environment_type, cpu_limit, memory_limit, storage_limit, container_limit, notes]);

            await logActivity(req.session.userId, 'config_change', `Created environment: ${environment_name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Environment created successfully');
            res.redirect('/admin/monitoring/environments');
        } catch (error) {
            console.error('Environment store error:', error);
            req.flash('error', 'Failed to create environment');
            res.redirect('/admin/monitoring/environments/create');
        }
    },

    environmentView: async (req, res) => {
        try {
            const { id } = req.params;

            const [environments] = await db.query(`
                SELECT ce.*, u.full_name as client_name, u.email as client_email
                FROM client_environments ce
                JOIN users u ON ce.client_id = u.id
                WHERE ce.id = ?
            `, [id]);

            if (environments.length === 0) {
                req.flash('error', 'Environment not found');
                return res.redirect('/admin/monitoring/environments');
            }

            const environment = environments[0];

            // Get containers
            const [containers] = await db.query(
                'SELECT * FROM client_containers WHERE environment_id = ? ORDER BY container_name',
                [id]
            );

            // Get deployments
            const [deployments] = await db.query(`
                SELECT cd.*, dt.name as template_name
                FROM client_deployments cd
                LEFT JOIN deployment_templates dt ON cd.template_id = dt.id
                WHERE cd.environment_id = ?
                ORDER BY cd.created_at DESC
            `, [id]);

            // Get resource usage
            const [usageLogs] = await db.query(`
                SELECT * FROM resource_usage_logs
                WHERE environment_id = ?
                ORDER BY recorded_at DESC
                LIMIT 100
            `, [id]);

            res.render('admin/monitoring/environment-view', {
                title: `Environment: ${environment.environment_name}`,
                environment,
                containers,
                deployments,
                usageLogs,
                user: req.session
            });
        } catch (error) {
            console.error('Environment view error:', error);
            req.flash('error', 'Failed to load environment');
            res.redirect('/admin/monitoring/environments');
        }
    },

    environmentEdit: async (req, res) => {
        try {
            const { id } = req.params;

            const [environments] = await db.query('SELECT * FROM client_environments WHERE id = ?', [id]);
            const [clients] = await db.query("SELECT id, full_name, email FROM users WHERE role = 'client'");

            if (environments.length === 0) {
                req.flash('error', 'Environment not found');
                return res.redirect('/admin/monitoring/environments');
            }

            res.render('admin/monitoring/environment-form', {
                title: 'Edit Environment',
                environment: environments[0],
                clients,
                user: req.session
            });
        } catch (error) {
            console.error('Environment edit error:', error);
            req.flash('error', 'Failed to load environment');
            res.redirect('/admin/monitoring/environments');
        }
    },

    environmentUpdate: async (req, res) => {
        try {
            const { id } = req.params;
            const {
                client_id, environment_name, environment_type, status,
                cpu_limit, memory_limit, storage_limit, container_limit,
                portainer_endpoint_id, grafana_org_id, notes
            } = req.body;

            await db.query(`
                UPDATE client_environments
                SET client_id = ?, environment_name = ?, environment_type = ?, status = ?,
                    cpu_limit = ?, memory_limit = ?, storage_limit = ?, container_limit = ?,
                    portainer_endpoint_id = ?, grafana_org_id = ?, notes = ?, updated_at = NOW()
                WHERE id = ?
            `, [client_id, environment_name, environment_type, status,
                cpu_limit, memory_limit, storage_limit, container_limit,
                portainer_endpoint_id || null, grafana_org_id || null, notes, id]);

            await logActivity(req.session.userId, 'config_change', `Updated environment: ${environment_name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Environment updated successfully');
            res.redirect(`/admin/monitoring/environments/${id}`);
        } catch (error) {
            console.error('Environment update error:', error);
            req.flash('error', 'Failed to update environment');
            res.redirect(`/admin/monitoring/environments/${req.params.id}/edit`);
        }
    },

    environmentDelete: async (req, res) => {
        try {
            const { id } = req.params;

            const [environments] = await db.query('SELECT environment_name FROM client_environments WHERE id = ?', [id]);

            await db.query('DELETE FROM client_environments WHERE id = ?', [id]);

            await logActivity(req.session.userId, 'config_change', `Deleted environment: ${environments[0]?.environment_name}`, req.ip, req.get('user-agent'));

            req.flash('success', 'Environment deleted successfully');
            res.redirect('/admin/monitoring/environments');
        } catch (error) {
            console.error('Environment delete error:', error);
            req.flash('error', 'Failed to delete environment');
            res.redirect('/admin/monitoring/environments');
        }
    },

    // Containers Management - Fetch from Portainer AND SSH Docker hosts
    containersIndex: async (req, res) => {
        try {
            const { source } = req.query; // Filter: 'portainer', 'ssh', or 'all'
            let portainerContainers = [];
            let sshContainers = [];
            let portainerError = null;
            let sshErrors = [];

            // Fetch containers from Portainer (unless filtering to SSH only)
            if (source !== 'ssh') {
                try {
                    const endpointId = await portainerService.getDefaultEndpointId();
                    const rawContainers = await portainerService.getContainers(endpointId, true);
                    portainerContainers = rawContainers.map(c => ({
                        id: c.Id,
                        container_id: c.Id,
                        container_name: c.Names[0]?.replace(/^\//, '') || c.Id.substring(0, 12),
                        image: c.Image,
                        status: c.State.toLowerCase(),
                        state_status: c.Status,
                        created: new Date(c.Created * 1000).toLocaleString(),
                        ports: c.Ports?.map(p => p.PublicPort ? `${p.PublicPort}:${p.PrivatePort}/${p.Type}` : `${p.PrivatePort}/${p.Type}`).filter(Boolean) || [],
                        labels: c.Labels || {},
                        is_live: true,
                        source: 'portainer',
                        server_name: 'Portainer (Local)',
                        server_id: null
                    }));
                } catch (err) {
                    console.error('Failed to fetch live containers from Portainer:', err.message);
                    portainerError = err.message;
                }
            }

            // Fetch containers from SSH Docker hosts (unless filtering to Portainer only)
            if (source !== 'portainer') {
                try {
                    const dockerServers = await sshDockerService.getDockerEnabledServers();

                    for (const server of dockerServers) {
                        try {
                            const containers = await sshDockerService.getContainers(server.id);
                            sshContainers = sshContainers.concat(containers.map(c => ({
                                ...c,
                                id: `${server.id}_${c.container_id}`,
                                is_live: true,
                                source: 'ssh',
                                server_name: server.name,
                                server_id: server.id,
                                owner_name: server.owner_name
                            })));
                        } catch (err) {
                            console.error(`Failed to fetch containers from ${server.name}:`, err.message);
                            sshErrors.push({ server: server.name, error: err.message });
                        }
                    }
                } catch (err) {
                    console.error('Failed to get Docker-enabled servers:', err.message);
                }
            }

            // Get synced containers from database for client assignment info
            const [dbContainers] = await db.query(`
                SELECT cc.*, ce.environment_name, u.full_name as client_name
                FROM client_containers cc
                JOIN client_environments ce ON cc.environment_id = ce.id
                JOIN users u ON ce.client_id = u.id
            `);

            // Create lookup map for client info
            const dbContainerMap = {};
            dbContainers.forEach(c => {
                dbContainerMap[c.container_id] = c;
            });

            // Merge: add client info to portainer containers
            const mergedPortainerContainers = portainerContainers.map(c => {
                const dbInfo = dbContainerMap[c.container_id];
                return {
                    ...c,
                    environment_name: dbInfo?.environment_name || 'Unassigned',
                    client_name: dbInfo?.client_name || '-',
                    db_id: dbInfo?.id || null
                };
            });

            // Combine all containers
            const allContainers = [...mergedPortainerContainers, ...sshContainers];

            // Get Docker-enabled servers for filter dropdown
            const [dockerServers] = await db.query(`
                SELECT id, name, hostname, docker_container_count, last_docker_scan, docker_scan_status
                FROM client_servers
                WHERE docker_enabled = TRUE AND status = 'active'
                ORDER BY name
            `);

            res.render('admin/monitoring/containers', {
                title: 'Containers',
                containers: allContainers,
                portainerError,
                sshErrors,
                liveCount: allContainers.length,
                portainerCount: portainerContainers.length,
                sshCount: sshContainers.length,
                dockerServers,
                currentSource: source || 'all',
                user: req.session
            });
        } catch (error) {
            console.error('Containers index error:', error);
            req.flash('error', 'Failed to load containers');
            res.redirect('/admin/monitoring');
        }
    },

    containerAction: async (req, res) => {
        try {
            const { id } = req.params; // Format: "serverId_containerId" for SSH, or just containerId for Portainer
            const { action, source, server_id } = req.body;

            // Determine if this is an SSH container or Portainer container
            if (source === 'ssh' && server_id) {
                // SSH Docker container action
                let result;
                switch (action) {
                    case 'start':
                        result = await sshDockerService.startContainer(server_id, id, req.session.userId, req.ip);
                        break;
                    case 'stop':
                        result = await sshDockerService.stopContainer(server_id, id, req.session.userId, req.ip);
                        break;
                    case 'restart':
                        result = await sshDockerService.restartContainer(server_id, id, req.session.userId, req.ip);
                        break;
                    case 'remove':
                        result = await sshDockerService.removeContainer(server_id, id, true, req.session.userId, req.ip);
                        break;
                    default:
                        req.flash('error', 'Invalid action');
                        return res.redirect('/admin/monitoring/containers');
                }

                req.flash('success', `Container ${action} successful`);
            } else {
                // Portainer container action (existing logic)
                const endpointId = await portainerService.getDefaultEndpointId();

                let result;
                switch (action) {
                    case 'start':
                        result = await portainerService.startContainer(endpointId, id);
                        break;
                    case 'stop':
                        result = await portainerService.stopContainer(endpointId, id);
                        break;
                    case 'restart':
                        result = await portainerService.restartContainer(endpointId, id);
                        break;
                    default:
                        req.flash('error', 'Invalid action');
                        return res.redirect('/admin/monitoring/containers');
                }

                // Update database if container is synced
                await db.query('UPDATE client_containers SET status = ? WHERE container_id = ?',
                    [action === 'stop' ? 'stopped' : 'running', id]);

                // Log activity
                await db.query(`
                    INSERT INTO monitoring_activity_logs (user_id, action_type, resource_type, resource_id, ip_address, user_agent)
                    VALUES (?, ?, 'container', ?, ?, ?)
                `, [req.session.userId, `container_${action}`, id.substring(0, 12), req.ip, req.get('user-agent')]);

                req.flash('success', `Container ${action} successful`);
            }

            res.redirect('/admin/monitoring/containers');
        } catch (error) {
            console.error('Container action error:', error);
            req.flash('error', `Failed to ${req.body.action} container: ${error.message}`);
            res.redirect('/admin/monitoring/containers');
        }
    },

    // SSH Docker container logs
    sshContainerLogs: async (req, res) => {
        try {
            const { serverId, containerId } = req.params;
            const { tail = 100 } = req.query;

            const logs = await sshDockerService.getContainerLogs(serverId, containerId, tail);
            res.json({ logs });
        } catch (error) {
            console.error('SSH container logs error:', error);
            res.json({ error: error.message });
        }
    },

    // SSH Docker container stats
    sshContainerStats: async (req, res) => {
        try {
            const { serverId, containerId } = req.params;
            const stats = await sshDockerService.getContainerStats(serverId, containerId);
            res.json({ stats });
        } catch (error) {
            console.error('SSH container stats error:', error);
            res.json({ error: error.message });
        }
    },

    // Scan all SSH Docker hosts
    scanDockerHosts: async (req, res) => {
        try {
            const results = await sshDockerService.scanAllServers();
            req.flash('success', `Scanned ${results.length} Docker hosts`);
            res.redirect('/admin/monitoring/containers');
        } catch (error) {
            console.error('Scan Docker hosts error:', error);
            req.flash('error', 'Failed to scan Docker hosts: ' + error.message);
            res.redirect('/admin/monitoring/containers');
        }
    },

    // Check Docker on a specific server
    checkServerDocker: async (req, res) => {
        try {
            const { serverId } = req.params;
            const result = await sshDockerService.checkDocker(serverId);
            res.json(result);
        } catch (error) {
            res.json({ success: false, error: error.message });
        }
    },

    // Docker terminal page
    dockerTerminal: async (req, res) => {
        try {
            const { serverId, containerId } = req.params;

            // Get server info
            const [servers] = await db.query(`
                SELECT cs.*, u.full_name as owner_name
                FROM client_servers cs
                LEFT JOIN users u ON cs.user_id = u.id
                WHERE cs.id = ?
            `, [serverId]);

            if (servers.length === 0) {
                req.flash('error', 'Server not found');
                return res.redirect('/admin/monitoring/containers');
            }

            const server = servers[0];

            // Get container info from cache
            const [containers] = await db.query(
                'SELECT * FROM ssh_docker_containers WHERE server_id = ? AND container_id = ?',
                [serverId, containerId]
            );

            const container = containers[0] || { container_id: containerId, container_name: containerId };

            res.render('admin/monitoring/docker-terminal', {
                title: `Terminal: ${container.container_name}`,
                server,
                container,
                user: req.session
            });
        } catch (error) {
            console.error('Docker terminal error:', error);
            req.flash('error', 'Failed to load terminal');
            res.redirect('/admin/monitoring/containers');
        }
    },

    containerLogs: async (req, res) => {
        try {
            const { id } = req.params; // Docker container ID
            const { tail = 100 } = req.query;
            const endpointId = await portainerService.getDefaultEndpointId();

            const logs = await portainerService.getContainerLogs(endpointId, id, tail);
            res.json({ logs });
        } catch (error) {
            console.error('Container logs error:', error);
            res.json({ error: error.message });
        }
    },

    containerStats: async (req, res) => {
        try {
            const { id } = req.params; // Docker container ID
            const endpointId = await portainerService.getDefaultEndpointId();

            const stats = await portainerService.getContainerStats(endpointId, id);

            res.json({ stats });
        } catch (error) {
            console.error('Container stats error:', error);
            res.json({ error: error.message });
        }
    },

    // Templates Management
    templatesIndex: async (req, res) => {
        try {
            // Only show non-deleted templates
            const [templates] = await db.query('SELECT * FROM deployment_templates WHERE deleted_at IS NULL ORDER BY is_featured DESC, name');

            // Get count of deleted templates for recycle bin badge
            const [deletedCount] = await db.query('SELECT COUNT(*) as count FROM deployment_templates WHERE deleted_at IS NOT NULL');

            res.render('admin/monitoring/templates', {
                title: 'Deployment Templates',
                templates,
                deletedCount: deletedCount[0].count,
                user: req.session
            });
        } catch (error) {
            console.error('Templates index error:', error);
            req.flash('error', 'Failed to load templates');
            res.redirect('/admin/monitoring');
        }
    },

    templateCreate: async (req, res) => {
        res.render('admin/monitoring/template-form', {
            title: 'Create Template',
            template: null,
            user: req.session
        });
    },

    templateStore: async (req, res) => {
        try {
            const { name, slug, description, category, docker_compose, icon, is_active, is_featured } = req.body;

            await db.query(`
                INSERT INTO deployment_templates
                (name, slug, description, category, docker_compose, icon, is_active, is_featured)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `, [name, slug, description, category, docker_compose, icon, is_active === 'on' ? 1 : 0, is_featured === 'on' ? 1 : 0]);

            req.flash('success', 'Template created successfully');
            res.redirect('/admin/monitoring/templates');
        } catch (error) {
            console.error('Template store error:', error);
            req.flash('error', 'Failed to create template');
            res.redirect('/admin/monitoring/templates/create');
        }
    },

    templateEdit: async (req, res) => {
        try {
            const { id } = req.params;
            const [templates] = await db.query('SELECT * FROM deployment_templates WHERE id = ?', [id]);

            if (templates.length === 0) {
                req.flash('error', 'Template not found');
                return res.redirect('/admin/monitoring/templates');
            }

            res.render('admin/monitoring/template-form', {
                title: 'Edit Template',
                template: templates[0],
                user: req.session
            });
        } catch (error) {
            console.error('Template edit error:', error);
            req.flash('error', 'Failed to load template');
            res.redirect('/admin/monitoring/templates');
        }
    },

    templateUpdate: async (req, res) => {
        try {
            const { id } = req.params;
            const { name, slug, description, category, docker_compose, icon, is_active, is_featured } = req.body;

            await db.query(`
                UPDATE deployment_templates
                SET name = ?, slug = ?, description = ?, category = ?, docker_compose = ?,
                    icon = ?, is_active = ?, is_featured = ?, updated_at = NOW()
                WHERE id = ?
            `, [name, slug, description, category, docker_compose, icon, is_active === 'on' ? 1 : 0, is_featured === 'on' ? 1 : 0, id]);

            req.flash('success', 'Template updated successfully');
            res.redirect('/admin/monitoring/templates');
        } catch (error) {
            console.error('Template update error:', error);
            req.flash('error', 'Failed to update template');
            res.redirect(`/admin/monitoring/templates/${req.params.id}/edit`);
        }
    },

    templateDelete: async (req, res) => {
        try {
            const { id } = req.params;
            // Soft delete - move to recycle bin
            await db.query('UPDATE deployment_templates SET deleted_at = NOW(), deleted_by = ? WHERE id = ?', [req.session.userId, id]);

            req.flash('success', 'Template moved to recycle bin');
            res.redirect('/admin/monitoring/templates');
        } catch (error) {
            console.error('Template delete error:', error);
            req.flash('error', 'Failed to delete template');
            res.redirect('/admin/monitoring/templates');
        }
    },

    // Recycle Bin for Templates
    templatesRecycleBin: async (req, res) => {
        try {
            const [templates] = await db.query(`
                SELECT dt.*, u.full_name as deleted_by_name
                FROM deployment_templates dt
                LEFT JOIN users u ON dt.deleted_by = u.id
                WHERE dt.deleted_at IS NOT NULL
                ORDER BY dt.deleted_at DESC
            `);

            res.render('admin/monitoring/templates-recycle-bin', {
                title: 'Recycle Bin - Templates',
                templates,
                user: req.session
            });
        } catch (error) {
            console.error('Templates recycle bin error:', error);
            req.flash('error', 'Failed to load recycle bin');
            res.redirect('/admin/monitoring/templates');
        }
    },

    templateRestore: async (req, res) => {
        try {
            const { id } = req.params;
            await db.query('UPDATE deployment_templates SET deleted_at = NULL, deleted_by = NULL WHERE id = ?', [id]);

            req.flash('success', 'Template restored successfully');
            res.redirect('/admin/monitoring/templates/recycle-bin');
        } catch (error) {
            console.error('Template restore error:', error);
            req.flash('error', 'Failed to restore template');
            res.redirect('/admin/monitoring/templates/recycle-bin');
        }
    },

    templatePermanentDelete: async (req, res) => {
        try {
            const { id } = req.params;
            // Permanently delete from database
            await db.query('DELETE FROM deployment_templates WHERE id = ? AND deleted_at IS NOT NULL', [id]);

            req.flash('success', 'Template permanently deleted');
            res.redirect('/admin/monitoring/templates/recycle-bin');
        } catch (error) {
            console.error('Template permanent delete error:', error);
            req.flash('error', 'Failed to permanently delete template');
            res.redirect('/admin/monitoring/templates/recycle-bin');
        }
    },

    templateEmptyRecycleBin: async (req, res) => {
        try {
            // Delete all templates in recycle bin
            await db.query('DELETE FROM deployment_templates WHERE deleted_at IS NOT NULL');

            req.flash('success', 'Recycle bin emptied successfully');
            res.redirect('/admin/monitoring/templates/recycle-bin');
        } catch (error) {
            console.error('Empty recycle bin error:', error);
            req.flash('error', 'Failed to empty recycle bin');
            res.redirect('/admin/monitoring/templates/recycle-bin');
        }
    },

    // Deployments Management
    deploymentsIndex: async (req, res) => {
        try {
            const [deployments] = await db.query(`
                SELECT cd.*, ce.environment_name, u.full_name as client_name, dt.name as template_name
                FROM client_deployments cd
                JOIN client_environments ce ON cd.environment_id = ce.id
                JOIN users u ON ce.client_id = u.id
                LEFT JOIN deployment_templates dt ON cd.template_id = dt.id
                ORDER BY cd.created_at DESC
            `);

            res.render('admin/monitoring/deployments', {
                title: 'Deployments',
                deployments,
                user: req.session
            });
        } catch (error) {
            console.error('Deployments index error:', error);
            req.flash('error', 'Failed to load deployments');
            res.redirect('/admin/monitoring');
        }
    },

    deploymentCreate: async (req, res) => {
        try {
            const [environments] = await db.query(`
                SELECT ce.*, u.full_name as client_name
                FROM client_environments ce
                JOIN users u ON ce.client_id = u.id
                WHERE ce.status = 'active'
            `);
            const [templates] = await db.query('SELECT * FROM deployment_templates WHERE is_active = TRUE ORDER BY is_featured DESC, name');

            // Get Docker-enabled servers for SSH deployment option
            const [dockerServers] = await db.query(`
                SELECT id, name, hostname, docker_container_count, docker_scan_status
                FROM client_servers
                WHERE docker_enabled = TRUE AND status = 'active'
                ORDER BY name
            `);

            res.render('admin/monitoring/deployment-form', {
                title: 'New Deployment',
                deployment: null,
                environments,
                templates,
                dockerServers,
                user: req.session
            });
        } catch (error) {
            console.error('Deployment create form error:', error);
            req.flash('error', 'Failed to load form');
            res.redirect('/admin/monitoring/deployments');
        }
    },

    deploymentStore: async (req, res) => {
        try {
            const { environment_id, template_id, deployment_name, docker_compose, env_key, env_value, target_type, server_id } = req.body;

            // Process environment variables from form arrays
            let envVarsObj = {};
            if (env_key && env_value) {
                const keys = Array.isArray(env_key) ? env_key : [env_key];
                const values = Array.isArray(env_value) ? env_value : [env_value];
                keys.forEach((key, i) => {
                    if (key && key.trim()) {
                        envVarsObj[key.trim()] = values[i] || '';
                    }
                });
            }
            const envVarsJson = JSON.stringify(envVarsObj);

            // If template selected, get template docker compose
            let composeContent = docker_compose;
            if (template_id && !docker_compose) {
                const [templates] = await db.query('SELECT docker_compose FROM deployment_templates WHERE id = ?', [template_id]);
                if (templates.length > 0) {
                    composeContent = templates[0].docker_compose;
                }
            }

            const [result] = await db.query(`
                INSERT INTO client_deployments
                (environment_id, template_id, deployment_name, docker_compose, environment_variables, deployed_by, status)
                VALUES (?, ?, ?, ?, ?, ?, 'pending')
            `, [environment_id, template_id || null, deployment_name, composeContent, envVarsJson, req.session.userId]);

            // Handle SSH Docker Host deployment
            if (target_type === 'ssh' && server_id) {
                try {
                    await db.query('UPDATE client_deployments SET status = ?, started_at = NOW() WHERE id = ?', ['deploying', result.insertId]);

                    // Deploy via SSH using docker-compose
                    const deployResult = await sshDockerService.deployCompose(
                        server_id,
                        composeContent,
                        deployment_name,
                        req.session.userId,
                        req.ip
                    );

                    await db.query('UPDATE client_deployments SET status = ?, completed_at = NOW() WHERE id = ?',
                        ['running', result.insertId]);

                    if (template_id) {
                        await db.query('UPDATE deployment_templates SET usage_count = usage_count + 1 WHERE id = ?', [template_id]);
                    }

                    req.flash('success', 'Deployment created successfully on SSH host');
                } catch (deployError) {
                    await db.query('UPDATE client_deployments SET status = ?, error_message = ? WHERE id = ?',
                        ['failed', deployError.message, result.insertId]);
                    req.flash('error', 'Deployment failed: ' + deployError.message);
                }
            } else {
                // Portainer deployment (existing logic)
                const [environments] = await db.query('SELECT * FROM client_environments WHERE id = ?', [environment_id]);

                if (environments.length > 0 && environments[0].portainer_endpoint_id) {
                    try {
                        // Update status to deploying
                        await db.query('UPDATE client_deployments SET status = ?, started_at = NOW() WHERE id = ?', ['deploying', result.insertId]);

                        // Deploy to Portainer - convert object to array format
                        const envVarsArray = Object.entries(envVarsObj).map(([name, value]) => ({ name, value }));
                        const stackResult = await portainerService.deployStack(
                            environments[0].portainer_endpoint_id,
                            deployment_name,
                            composeContent,
                            envVarsArray
                        );

                        // Update with stack ID and running status
                        await db.query('UPDATE client_deployments SET stack_id = ?, status = ?, completed_at = NOW() WHERE id = ?',
                            [stackResult.Id, 'running', result.insertId]);

                        // Update template usage count
                        if (template_id) {
                            await db.query('UPDATE deployment_templates SET usage_count = usage_count + 1 WHERE id = ?', [template_id]);
                        }
                    } catch (deployError) {
                        await db.query('UPDATE client_deployments SET status = ?, error_message = ? WHERE id = ?',
                            ['failed', deployError.message, result.insertId]);
                    }
                }
            }

            await db.query(`
                INSERT INTO monitoring_activity_logs (user_id, environment_id, action_type, resource_type, resource_id, resource_name, ip_address, user_agent)
                VALUES (?, ?, 'deploy', 'stack', ?, ?, ?, ?)
            `, [req.session.userId, environment_id, result.insertId, deployment_name, req.ip, req.get('user-agent')]);

            req.flash('success', 'Deployment created successfully');
            res.redirect('/admin/monitoring/deployments');
        } catch (error) {
            console.error('Deployment store error:', error);
            req.flash('error', 'Failed to create deployment: ' + error.message);
            res.redirect('/admin/monitoring/deployments/create');
        }
    },

    deploymentAction: async (req, res) => {
        try {
            const { id } = req.params;
            const { action } = req.body;

            const [deployments] = await db.query(`
                SELECT cd.*, ce.portainer_endpoint_id
                FROM client_deployments cd
                JOIN client_environments ce ON cd.environment_id = ce.id
                WHERE cd.id = ?
            `, [id]);

            if (deployments.length === 0) {
                req.flash('error', 'Deployment not found');
                return res.redirect('/admin/monitoring/deployments');
            }

            const deployment = deployments[0];
            const endpointId = deployment.portainer_endpoint_id || 1;

            if (!deployment.stack_id) {
                req.flash('error', 'No stack associated with this deployment');
                return res.redirect('/admin/monitoring/deployments');
            }

            switch (action) {
                case 'start':
                    await portainerService.startStack(deployment.stack_id, endpointId);
                    await db.query('UPDATE client_deployments SET status = ? WHERE id = ?', ['running', id]);
                    break;
                case 'stop':
                    await portainerService.stopStack(deployment.stack_id, endpointId);
                    await db.query('UPDATE client_deployments SET status = ?, stopped_at = NOW() WHERE id = ?', ['stopped', id]);
                    break;
                case 'remove':
                    await portainerService.deleteStack(deployment.stack_id, endpointId);
                    await db.query('UPDATE client_deployments SET status = ? WHERE id = ?', ['removed', id]);
                    break;
                default:
                    req.flash('error', 'Invalid action');
                    return res.redirect('/admin/monitoring/deployments');
            }

            await db.query(`
                INSERT INTO monitoring_activity_logs (user_id, environment_id, action_type, resource_type, resource_id, resource_name, ip_address, user_agent)
                VALUES (?, ?, ?, 'stack', ?, ?, ?, ?)
            `, [req.session.userId, deployment.environment_id, action === 'remove' ? 'undeploy' : `container_${action}`, deployment.stack_id, deployment.deployment_name, req.ip, req.get('user-agent')]);

            req.flash('success', `Deployment ${action} successful`);
            res.redirect('/admin/monitoring/deployments');
        } catch (error) {
            console.error('Deployment action error:', error);
            req.flash('error', `Failed to ${req.body.action} deployment: ${error.message}`);
            res.redirect('/admin/monitoring/deployments');
        }
    },

    // Alerts Management
    alertsIndex: async (req, res) => {
        try {
            const [rules] = await db.query(`
                SELECT mar.*, ce.environment_name,
                    (SELECT COUNT(*) FROM monitoring_alert_incidents WHERE rule_id = mar.id AND status = 'firing') as active_incidents
                FROM monitoring_alert_rules mar
                LEFT JOIN client_environments ce ON mar.environment_id = ce.id
                ORDER BY mar.is_active DESC, mar.severity
            `);

            const [incidents] = await db.query(`
                SELECT mai.*, mar.name as rule_name, mar.severity, ce.environment_name
                FROM monitoring_alert_incidents mai
                JOIN monitoring_alert_rules mar ON mai.rule_id = mar.id
                LEFT JOIN client_environments ce ON mai.environment_id = ce.id
                WHERE mai.status IN ('firing', 'acknowledged')
                ORDER BY mai.triggered_at DESC
            `);

            res.render('admin/monitoring/alerts', {
                title: 'Alerts',
                rules,
                incidents,
                user: req.session
            });
        } catch (error) {
            console.error('Alerts index error:', error);
            req.flash('error', 'Failed to load alerts');
            res.redirect('/admin/monitoring');
        }
    },

    alertAcknowledge: async (req, res) => {
        try {
            const { id } = req.params;
            const { notes } = req.body;

            await db.query(`
                UPDATE monitoring_alert_incidents
                SET status = 'acknowledged', acknowledged_at = NOW(), acknowledged_by = ?, notes = ?
                WHERE id = ?
            `, [req.session.userId, notes, id]);

            await db.query(`
                INSERT INTO monitoring_activity_logs (user_id, action_type, resource_type, resource_id, details, ip_address, user_agent)
                VALUES (?, 'alert_ack', 'alert', ?, ?, ?, ?)
            `, [req.session.userId, id, JSON.stringify({ notes }), req.ip, req.get('user-agent')]);

            req.flash('success', 'Alert acknowledged');
            res.redirect('/admin/monitoring/alerts');
        } catch (error) {
            console.error('Alert acknowledge error:', error);
            req.flash('error', 'Failed to acknowledge alert');
            res.redirect('/admin/monitoring/alerts');
        }
    },

    alertResolve: async (req, res) => {
        try {
            const { id } = req.params;
            const { notes } = req.body;

            await db.query(`
                UPDATE monitoring_alert_incidents
                SET status = 'resolved', resolved_at = NOW(), resolved_by = ?, notes = CONCAT(IFNULL(notes, ''), '\n', ?)
                WHERE id = ?
            `, [req.session.userId, notes, id]);

            await db.query(`
                INSERT INTO monitoring_activity_logs (user_id, action_type, resource_type, resource_id, details, ip_address, user_agent)
                VALUES (?, 'alert_resolve', 'alert', ?, ?, ?, ?)
            `, [req.session.userId, id, JSON.stringify({ notes }), req.ip, req.get('user-agent')]);

            req.flash('success', 'Alert resolved');
            res.redirect('/admin/monitoring/alerts');
        } catch (error) {
            console.error('Alert resolve error:', error);
            req.flash('error', 'Failed to resolve alert');
            res.redirect('/admin/monitoring/alerts');
        }
    },

    // API Endpoints for real-time data
    apiSystemMetrics: async (req, res) => {
        try {
            const [cpuResult, memoryResult, diskResult] = await Promise.all([
                prometheusService.getSystemCpuUsage(),
                prometheusService.getSystemMemoryUsage(),
                prometheusService.getSystemDiskUsage()
            ]);

            res.json({
                cpu: parseFloat(cpuResult.data?.result?.[0]?.value?.[1] || 0).toFixed(2),
                memory: parseFloat(memoryResult.data?.result?.[0]?.value?.[1] || 0).toFixed(2),
                disk: parseFloat(diskResult.data?.result?.[0]?.value?.[1] || 0).toFixed(2)
            });
        } catch (error) {
            res.json({ error: error.message });
        }
    },

    apiContainerMetrics: async (req, res) => {
        try {
            const { name } = req.params;
            const [cpuResult, memoryResult] = await Promise.all([
                prometheusService.getContainerCpuUsage(name),
                prometheusService.getContainerMemoryPercent(name)
            ]);

            res.json({
                cpu: parseFloat(cpuResult.data?.result?.[0]?.value?.[1] || 0).toFixed(2),
                memory: parseFloat(memoryResult.data?.result?.[0]?.value?.[1] || 0).toFixed(2)
            });
        } catch (error) {
            res.json({ error: error.message });
        }
    },

    apiServiceHealth: async (req, res) => {
        try {
            const [portainer, grafana, prometheus] = await Promise.all([
                portainerService.healthCheck(),
                grafanaService.healthCheck(),
                prometheusService.healthCheck()
            ]);

            res.json({ portainer, grafana, prometheus });
        } catch (error) {
            res.json({ error: error.message });
        }
    },

    // Sync containers from Portainer
    syncContainers: async (req, res) => {
        try {
            const { environment_id } = req.params;

            const [environments] = await db.query('SELECT * FROM client_environments WHERE id = ?', [environment_id]);

            if (environments.length === 0) {
                req.flash('error', 'Environment not found');
                return res.redirect('/admin/monitoring/environments');
            }

            const env = environments[0];
            const defaultEndpoint = await portainerService.getDefaultEndpointId();
            const endpointId = env.portainer_endpoint_id || defaultEndpoint;

            const containers = await portainerService.getContainers(endpointId);

            for (const container of containers) {
                const containerName = container.Names[0]?.replace('/', '') || container.Id.substring(0, 12);

                await db.query(`
                    INSERT INTO client_containers (environment_id, container_id, container_name, image, status, ports, labels, last_status_check)
                    VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
                    ON DUPLICATE KEY UPDATE
                        container_name = VALUES(container_name),
                        image = VALUES(image),
                        status = VALUES(status),
                        ports = VALUES(ports),
                        labels = VALUES(labels),
                        last_status_check = NOW()
                `, [
                    environment_id,
                    container.Id,
                    containerName,
                    container.Image,
                    container.State.toLowerCase(),
                    JSON.stringify(container.Ports),
                    JSON.stringify(container.Labels)
                ]);
            }

            req.flash('success', `Synced ${containers.length} containers`);
            res.redirect(`/admin/monitoring/environments/${environment_id}`);
        } catch (error) {
            console.error('Sync containers error:', error);
            req.flash('error', 'Failed to sync containers: ' + error.message);
            res.redirect('/admin/monitoring/environments');
        }
    },

    // Docker Hub Search API
    dockerHubSearch: async (req, res) => {
        try {
            const query = req.query.q || '';
            if (!query.trim()) {
                return res.json({ success: false, error: 'Search query required' });
            }

            const https = require('https');

            // Search Docker Hub API
            const searchUrl = `https://hub.docker.com/v2/search/repositories/?query=${encodeURIComponent(query)}&page_size=20`;

            const response = await new Promise((resolve, reject) => {
                https.get(searchUrl, {
                    headers: {
                        'User-Agent': 'Code0Space-Admin/1.0'
                    }
                }, (resp) => {
                    let data = '';
                    resp.on('data', chunk => data += chunk);
                    resp.on('end', () => {
                        try {
                            resolve(JSON.parse(data));
                        } catch (e) {
                            reject(new Error('Invalid JSON response'));
                        }
                    });
                }).on('error', reject);
            });

            // Transform the results
            const results = (response.results || []).map(img => ({
                name: img.repo_name || img.name,
                description: img.short_description || img.description || '',
                star_count: img.star_count || 0,
                pull_count: img.pull_count || 0,
                is_official: img.is_official || false,
                is_automated: img.is_automated || false
            }));

            res.json({ success: true, results });
        } catch (error) {
            console.error('Docker Hub search error:', error);
            res.json({ success: false, error: 'Failed to search Docker Hub' });
        }
    }
};

module.exports = monitoringController;
