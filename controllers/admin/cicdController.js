/**
 * CI/CD Integration Controller
 * Handles GitLab, Jenkins, and Pipeline management in the admin panel
 */

const db = require('../../config/database');
const GitLabIntegrationService = require('../../services/gitlabIntegrationService');
const JenkinsIntegrationService = require('../../services/jenkinsIntegrationService');
const crypto = require('crypto');

// Encryption helpers for credentials
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || crypto.randomBytes(32).toString('hex').slice(0, 32);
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
        const textParts = text.split(':');
        const iv = Buffer.from(textParts.shift(), 'hex');
        const encryptedText = Buffer.from(textParts.join(':'), 'hex');
        const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
        let decrypted = decipher.update(encryptedText);
        decrypted = Buffer.concat([decrypted, decipher.final()]);
        return decrypted.toString();
    } catch (e) {
        return null;
    }
}

const cicdController = {
    /**
     * List all CI/CD integrations
     */
    async list(req, res) {
        try {
            const [integrations] = await db.query(`
                SELECT ci.*, k.name as cluster_name,
                       (SELECT COUNT(*) FROM k8s_pipeline_events WHERE integration_id = ci.id) as total_pipelines,
                       (SELECT COUNT(*) FROM k8s_pipeline_events WHERE integration_id = ci.id AND status = 'success') as successful_pipelines
                FROM k8s_cicd_integrations ci
                LEFT JOIN k8s_clusters k ON ci.target_cluster_id = k.id
                ORDER BY ci.created_at DESC
            `);

            // Get recent activity
            const [recentEvents] = await db.query(`
                SELECT pe.*, ci.name as integration_name, ci.provider
                FROM k8s_pipeline_events pe
                JOIN k8s_cicd_integrations ci ON pe.integration_id = ci.id
                ORDER BY pe.created_at DESC
                LIMIT 10
            `);

            // Get stats
            const [stats] = await db.query(`
                SELECT
                    COUNT(*) as total,
                    SUM(CASE WHEN provider = 'gitlab' THEN 1 ELSE 0 END) as gitlab_count,
                    SUM(CASE WHEN provider = 'jenkins' THEN 1 ELSE 0 END) as jenkins_count,
                    SUM(CASE WHEN is_enabled = 1 THEN 1 ELSE 0 END) as enabled_count
                FROM k8s_cicd_integrations
            `);

            res.render('admin/integrations/index', {
                pageTitle: 'CI/CD Integrations',
                integrations,
                recentEvents,
                stats: stats[0],
                csrfToken: req.csrfToken()
            });
        } catch (error) {
            console.error('Error listing integrations:', error);
            req.flash('error', 'Failed to load integrations');
            res.redirect('/admin/kubernetes');
        }
    },

    /**
     * Show create integration form
     */
    async create(req, res) {
        try {
            const [clients] = await db.query("SELECT id, CONCAT(first_name, ' ', last_name) as name FROM users WHERE role = 'client' ORDER BY first_name");
            const [clusters] = await db.query('SELECT id, name FROM k8s_clusters ORDER BY name');

            res.render('admin/integrations/form', {
                pageTitle: 'Add CI/CD Integration',
                integration: null,
                clients,
                clusters,
                csrfToken: req.csrfToken()
            });
        } catch (error) {
            console.error('Error loading create form:', error);
            req.flash('error', 'Failed to load form');
            res.redirect('/admin/integrations');
        }
    },

    /**
     * Store new integration
     */
    async store(req, res) {
        try {
            const {
                name, description, provider, client_id,
                api_url, api_token, username,
                repo_url, branch_pattern,
                target_cluster_id, target_namespace,
                auto_deploy
            } = req.body;

            // Generate webhook secret
            const webhookSecret = crypto.randomBytes(32).toString('hex');

            // Encrypt credentials
            let credentials = {};
            if (provider === 'gitlab') {
                credentials = { accessToken: api_token };
            } else if (provider === 'jenkins') {
                credentials = { username, apiToken: api_token };
            }

            const [result] = await db.query(
                `INSERT INTO k8s_cicd_integrations
                 (client_id, provider, name, description, api_url, credentials_encrypted, webhook_secret,
                  repo_url, branch_pattern, target_cluster_id, target_namespace, auto_deploy, created_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    client_id || null,
                    provider,
                    name,
                    description || null,
                    api_url,
                    encrypt(JSON.stringify(credentials)),
                    webhookSecret,
                    repo_url || null,
                    branch_pattern || 'main',
                    target_cluster_id || null,
                    target_namespace || null,
                    auto_deploy === 'on' ? 1 : 0,
                    req.session.user?.id || null
                ]
            );

            req.flash('success', 'Integration created successfully');
            res.redirect(`/admin/integrations/${result.insertId}`);
        } catch (error) {
            console.error('Error creating integration:', error);
            req.flash('error', 'Failed to create integration: ' + error.message);
            res.redirect('/admin/integrations/new');
        }
    },

    /**
     * Show integration details
     */
    async show(req, res) {
        try {
            const { id } = req.params;

            const [integrations] = await db.query(`
                SELECT ci.*, CONCAT(u.first_name, ' ', u.last_name) as client_name, k.name as cluster_name
                FROM k8s_cicd_integrations ci
                LEFT JOIN users u ON ci.client_id = u.id
                LEFT JOIN k8s_clusters k ON ci.target_cluster_id = k.id
                WHERE ci.id = ?
            `, [id]);

            if (integrations.length === 0) {
                req.flash('error', 'Integration not found');
                return res.redirect('/admin/integrations');
            }

            const integration = integrations[0];

            // Get pipeline events
            const [events] = await db.query(`
                SELECT * FROM k8s_pipeline_events
                WHERE integration_id = ?
                ORDER BY created_at DESC
                LIMIT 50
            `, [id]);

            // Get deployment triggers
            const [triggers] = await db.query(`
                SELECT dt.*, k.name as cluster_name
                FROM k8s_deployment_triggers dt
                LEFT JOIN k8s_clusters k ON dt.cluster_id = k.id
                WHERE dt.integration_id = ?
                ORDER BY dt.created_at DESC
                LIMIT 20
            `, [id]);

            // Get metrics (last 30 days)
            const [metrics] = await db.query(`
                SELECT * FROM k8s_pipeline_metrics
                WHERE integration_id = ?
                AND date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
                ORDER BY date
            `, [id]);

            // Get recent webhook logs
            const [webhookLogs] = await db.query(`
                SELECT * FROM k8s_webhook_logs
                WHERE integration_id = ?
                ORDER BY created_at DESC
                LIMIT 10
            `, [id]);

            // Generate webhook URL
            const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
            const webhookUrl = `${baseUrl}/webhooks/${integration.provider}/${integration.id}`;

            res.render('admin/integrations/show', {
                pageTitle: integration.name,
                integration,
                events,
                triggers,
                metrics,
                webhookLogs,
                webhookUrl,
                csrfToken: req.csrfToken()
            });
        } catch (error) {
            console.error('Error showing integration:', error);
            req.flash('error', 'Failed to load integration');
            res.redirect('/admin/integrations');
        }
    },

    /**
     * Show edit form
     */
    async edit(req, res) {
        try {
            const { id } = req.params;

            const [integrations] = await db.query('SELECT * FROM k8s_cicd_integrations WHERE id = ?', [id]);

            if (integrations.length === 0) {
                req.flash('error', 'Integration not found');
                return res.redirect('/admin/integrations');
            }

            const [clients] = await db.query("SELECT id, CONCAT(first_name, ' ', last_name) as name FROM users WHERE role = 'client' ORDER BY first_name");
            const [clusters] = await db.query('SELECT id, name FROM k8s_clusters ORDER BY name');

            res.render('admin/integrations/form', {
                pageTitle: 'Edit Integration',
                integration: integrations[0],
                clients,
                clusters,
                csrfToken: req.csrfToken()
            });
        } catch (error) {
            console.error('Error loading edit form:', error);
            req.flash('error', 'Failed to load form');
            res.redirect('/admin/integrations');
        }
    },

    /**
     * Update integration
     */
    async update(req, res) {
        try {
            const { id } = req.params;
            const {
                name, description, provider,
                api_url, api_token, username,
                repo_url, branch_pattern,
                target_cluster_id, target_namespace,
                auto_deploy, is_enabled
            } = req.body;

            let updateQuery = `
                UPDATE k8s_cicd_integrations SET
                    name = ?, description = ?, api_url = ?,
                    repo_url = ?, branch_pattern = ?,
                    target_cluster_id = ?, target_namespace = ?,
                    auto_deploy = ?, is_enabled = ?
                WHERE id = ?
            `;
            let params = [
                name, description || null, api_url,
                repo_url || null, branch_pattern || 'main',
                target_cluster_id || null, target_namespace || null,
                auto_deploy === 'on' ? 1 : 0,
                is_enabled === 'on' ? 1 : 0,
                id
            ];

            // If new credentials provided, update them
            if (api_token) {
                let credentials = {};
                if (provider === 'gitlab') {
                    credentials = { accessToken: api_token };
                } else if (provider === 'jenkins') {
                    credentials = { username, apiToken: api_token };
                }
                updateQuery = `
                    UPDATE k8s_cicd_integrations SET
                        name = ?, description = ?, api_url = ?,
                        credentials_encrypted = ?,
                        repo_url = ?, branch_pattern = ?,
                        target_cluster_id = ?, target_namespace = ?,
                        auto_deploy = ?, is_enabled = ?
                    WHERE id = ?
                `;
                params = [
                    name, description || null, api_url,
                    encrypt(JSON.stringify(credentials)),
                    repo_url || null, branch_pattern || 'main',
                    target_cluster_id || null, target_namespace || null,
                    auto_deploy === 'on' ? 1 : 0,
                    is_enabled === 'on' ? 1 : 0,
                    id
                ];
            }

            await db.query(updateQuery, params);

            req.flash('success', 'Integration updated successfully');
            res.redirect(`/admin/integrations/${id}`);
        } catch (error) {
            console.error('Error updating integration:', error);
            req.flash('error', 'Failed to update integration: ' + error.message);
            res.redirect(`/admin/integrations/${req.params.id}/edit`);
        }
    },

    /**
     * Delete integration
     */
    async delete(req, res) {
        try {
            const { id } = req.params;
            await db.query('DELETE FROM k8s_cicd_integrations WHERE id = ?', [id]);
            req.flash('success', 'Integration deleted successfully');
            res.redirect('/admin/integrations');
        } catch (error) {
            console.error('Error deleting integration:', error);
            req.flash('error', 'Failed to delete integration');
            res.redirect('/admin/integrations');
        }
    },

    /**
     * Test integration connection
     */
    async testConnection(req, res) {
        try {
            const { id } = req.params;

            const [integrations] = await db.query(
                'SELECT * FROM k8s_cicd_integrations WHERE id = ?',
                [id]
            );

            if (integrations.length === 0) {
                return res.json({ success: false, error: 'Integration not found' });
            }

            const integration = integrations[0];
            const credentials = JSON.parse(decrypt(integration.credentials_encrypted) || '{}');

            let result;
            if (integration.provider === 'gitlab') {
                const gitlab = new GitLabIntegrationService(integration.api_url, credentials.accessToken);
                result = await gitlab.testConnection();
            } else if (integration.provider === 'jenkins') {
                const jenkins = new JenkinsIntegrationService(integration.api_url, credentials.username, credentials.apiToken);
                result = await jenkins.testConnection();
            } else {
                return res.json({ success: false, error: 'Unsupported provider' });
            }

            // Update last_sync_at
            if (result.success) {
                await db.query('UPDATE k8s_cicd_integrations SET last_sync_at = NOW() WHERE id = ?', [id]);
            }

            res.json(result);
        } catch (error) {
            console.error('Error testing connection:', error);
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Get projects/jobs from the integration
     */
    async getProjects(req, res) {
        try {
            const { id } = req.params;
            const { search } = req.query;

            const [integrations] = await db.query(
                'SELECT * FROM k8s_cicd_integrations WHERE id = ?',
                [id]
            );

            if (integrations.length === 0) {
                return res.json({ success: false, error: 'Integration not found' });
            }

            const integration = integrations[0];
            const credentials = JSON.parse(decrypt(integration.credentials_encrypted) || '{}');

            let result;
            if (integration.provider === 'gitlab') {
                const gitlab = new GitLabIntegrationService(integration.api_url, credentials.accessToken);
                result = await gitlab.getProjects(search);
            } else if (integration.provider === 'jenkins') {
                const jenkins = new JenkinsIntegrationService(integration.api_url, credentials.username, credentials.apiToken);
                result = { projects: await jenkins.getJobs() };
            }

            res.json(result);
        } catch (error) {
            console.error('Error fetching projects:', error);
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Get pipelines/builds
     */
    async getPipelines(req, res) {
        try {
            const { id } = req.params;
            const { projectId, page } = req.query;

            const [integrations] = await db.query(
                'SELECT * FROM k8s_cicd_integrations WHERE id = ?',
                [id]
            );

            if (integrations.length === 0) {
                return res.json({ success: false, error: 'Integration not found' });
            }

            const integration = integrations[0];
            const credentials = JSON.parse(decrypt(integration.credentials_encrypted) || '{}');

            let result;
            if (integration.provider === 'gitlab') {
                const gitlab = new GitLabIntegrationService(integration.api_url, credentials.accessToken);
                result = await gitlab.getPipelines(projectId, { page: parseInt(page) || 1 });
            } else if (integration.provider === 'jenkins') {
                const jenkins = new JenkinsIntegrationService(integration.api_url, credentials.username, credentials.apiToken);
                result = { pipelines: await jenkins.getBuildHistory(projectId) };
            }

            res.json(result);
        } catch (error) {
            console.error('Error fetching pipelines:', error);
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Trigger a new pipeline/build
     */
    async triggerPipeline(req, res) {
        try {
            const { id } = req.params;
            const { projectId, ref, variables } = req.body;

            const [integrations] = await db.query(
                'SELECT * FROM k8s_cicd_integrations WHERE id = ?',
                [id]
            );

            if (integrations.length === 0) {
                return res.json({ success: false, error: 'Integration not found' });
            }

            const integration = integrations[0];
            const credentials = JSON.parse(decrypt(integration.credentials_encrypted) || '{}');

            let result;
            if (integration.provider === 'gitlab') {
                const gitlab = new GitLabIntegrationService(integration.api_url, credentials.accessToken);
                result = await gitlab.triggerPipeline(projectId, ref || 'main', variables || []);
            } else if (integration.provider === 'jenkins') {
                const jenkins = new JenkinsIntegrationService(integration.api_url, credentials.username, credentials.apiToken);
                result = await jenkins.triggerBuild(projectId, variables || {});
            }

            // Log the trigger
            await db.query(
                `INSERT INTO k8s_pipeline_events
                 (integration_id, event_type, pipeline_id, branch, status, triggered_at)
                 VALUES (?, 'manual', ?, ?, 'pending', NOW())`,
                [id, result.id || result.queueId, ref || 'main']
            );

            res.json({ success: true, ...result });
        } catch (error) {
            console.error('Error triggering pipeline:', error);
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Regenerate webhook secret
     */
    async regenerateWebhookSecret(req, res) {
        try {
            const { id } = req.params;
            const newSecret = crypto.randomBytes(32).toString('hex');

            await db.query(
                'UPDATE k8s_cicd_integrations SET webhook_secret = ? WHERE id = ?',
                [newSecret, id]
            );

            res.json({ success: true, secret: newSecret });
        } catch (error) {
            console.error('Error regenerating secret:', error);
            res.json({ success: false, error: error.message });
        }
    },

    /**
     * Pipeline dashboard view
     */
    async dashboard(req, res) {
        try {
            // Get overall stats
            const [overallStats] = await db.query(`
                SELECT
                    COUNT(DISTINCT ci.id) as total_integrations,
                    (SELECT COUNT(*) FROM k8s_pipeline_events WHERE created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)) as pipelines_24h,
                    (SELECT COUNT(*) FROM k8s_pipeline_events WHERE status = 'success' AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)) as success_24h,
                    (SELECT COUNT(*) FROM k8s_pipeline_events WHERE status = 'failed' AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)) as failed_24h,
                    (SELECT COUNT(*) FROM k8s_deployment_triggers WHERE created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)) as deployments_24h
                FROM k8s_cicd_integrations ci
            `);

            // Get recent pipelines with integration info
            const [recentPipelines] = await db.query(`
                SELECT pe.*, ci.name as integration_name, ci.provider
                FROM k8s_pipeline_events pe
                JOIN k8s_cicd_integrations ci ON pe.integration_id = ci.id
                ORDER BY pe.created_at DESC
                LIMIT 20
            `);

            // Get running pipelines
            const [runningPipelines] = await db.query(`
                SELECT pe.*, ci.name as integration_name, ci.provider
                FROM k8s_pipeline_events pe
                JOIN k8s_cicd_integrations ci ON pe.integration_id = ci.id
                WHERE pe.status = 'running'
                ORDER BY pe.started_at DESC
            `);

            // Get daily metrics for chart (last 14 days)
            const [dailyMetrics] = await db.query(`
                SELECT
                    date,
                    SUM(total_runs) as total,
                    SUM(successful_runs) as success,
                    SUM(failed_runs) as failed
                FROM k8s_pipeline_metrics
                WHERE date >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
                GROUP BY date
                ORDER BY date
            `);

            // Get integration health
            const [integrationHealth] = await db.query(`
                SELECT
                    ci.id, ci.name, ci.provider, ci.is_enabled,
                    COUNT(pe.id) as total_runs,
                    SUM(CASE WHEN pe.status = 'success' THEN 1 ELSE 0 END) as success_runs,
                    SUM(CASE WHEN pe.status = 'failed' THEN 1 ELSE 0 END) as failed_runs,
                    MAX(pe.created_at) as last_run
                FROM k8s_cicd_integrations ci
                LEFT JOIN k8s_pipeline_events pe ON ci.id = pe.integration_id
                    AND pe.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
                GROUP BY ci.id
                ORDER BY total_runs DESC
            `);

            res.render('admin/integrations/dashboard', {
                pageTitle: 'Pipeline Dashboard',
                stats: overallStats[0],
                recentPipelines,
                runningPipelines,
                dailyMetrics,
                integrationHealth,
                csrfToken: req.csrfToken()
            });
        } catch (error) {
            console.error('Error loading dashboard:', error);
            req.flash('error', 'Failed to load dashboard');
            res.redirect('/admin/integrations');
        }
    },

    /**
     * View pipeline event details
     */
    async pipelineDetails(req, res) {
        try {
            const { id, eventId } = req.params;

            const [events] = await db.query(`
                SELECT pe.*, ci.name as integration_name, ci.provider, ci.api_url
                FROM k8s_pipeline_events pe
                JOIN k8s_cicd_integrations ci ON pe.integration_id = ci.id
                WHERE pe.id = ?
            `, [eventId]);

            if (events.length === 0) {
                req.flash('error', 'Pipeline event not found');
                return res.redirect(`/admin/integrations/${id}`);
            }

            const event = events[0];

            // Get stages
            const [stages] = await db.query(`
                SELECT * FROM k8s_pipeline_stages
                WHERE event_id = ?
                ORDER BY stage_order
            `, [eventId]);

            // Get jobs for each stage
            for (const stage of stages) {
                const [jobs] = await db.query(
                    'SELECT * FROM k8s_pipeline_jobs WHERE stage_id = ?',
                    [stage.id]
                );
                stage.jobs = jobs;
            }

            res.render('admin/integrations/pipeline-details', {
                pageTitle: `Pipeline #${event.pipeline_id}`,
                event,
                stages,
                csrfToken: req.csrfToken()
            });
        } catch (error) {
            console.error('Error loading pipeline details:', error);
            req.flash('error', 'Failed to load pipeline details');
            res.redirect(`/admin/integrations/${req.params.id}`);
        }
    }
};

module.exports = cicdController;
