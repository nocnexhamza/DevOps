/**
 * Webhook Routes for CI/CD Integrations
 * Handles incoming webhooks from GitLab, Jenkins, GitHub, etc.
 */

const express = require('express');
const router = express.Router();
const db = require('../config/database');
const GitLabIntegrationService = require('../services/gitlabIntegrationService');
const JenkinsIntegrationService = require('../services/jenkinsIntegrationService');

/**
 * GitLab Webhook Endpoint
 * POST /webhooks/gitlab/:integrationId
 */
router.post('/gitlab/:integrationId', async (req, res) => {
    const { integrationId } = req.params;
    const eventType = req.headers['x-gitlab-event'];
    const token = req.headers['x-gitlab-token'];

    try {
        // Log the webhook
        await db.query(
            `INSERT INTO k8s_webhook_logs (integration_id, provider, event_type, payload_json, headers_json, ip_address)
             VALUES (?, 'gitlab', ?, ?, ?, ?)`,
            [
                integrationId,
                eventType,
                JSON.stringify(req.body),
                JSON.stringify({
                    'x-gitlab-event': eventType,
                    'x-gitlab-instance': req.headers['x-gitlab-instance']
                }),
                req.ip
            ]
        );

        // Get integration config
        const [integrations] = await db.query(
            'SELECT * FROM k8s_cicd_integrations WHERE id = ? AND provider = ?',
            [integrationId, 'gitlab']
        );

        if (integrations.length === 0) {
            return res.status(404).json({ error: 'Integration not found' });
        }

        const integration = integrations[0];

        // Verify webhook secret
        if (integration.webhook_secret && token !== integration.webhook_secret) {
            await db.query(
                'UPDATE k8s_webhook_logs SET error_message = ? WHERE integration_id = ? ORDER BY id DESC LIMIT 1',
                ['Invalid webhook secret', integrationId]
            );
            return res.status(401).json({ error: 'Invalid webhook secret' });
        }

        // Parse event
        const eventInfo = GitLabIntegrationService.parseWebhookEvent(req.headers, req.body);

        // Process based on event type
        let processed = false;

        if (eventType === 'Pipeline Hook') {
            const pipelineData = GitLabIntegrationService.processPipelineWebhook(req.body);
            await processPipelineEvent(integration, pipelineData);
            processed = true;
        } else if (eventType === 'Push Hook') {
            const pushData = GitLabIntegrationService.processPushWebhook(req.body);
            // If auto-deploy is enabled, trigger deployment
            if (integration.auto_deploy && shouldTriggerDeploy(integration, pushData.branch)) {
                await triggerDeployment(integration, pushData);
            }
            processed = true;
        } else if (eventType === 'Merge Request Hook') {
            // Handle merge request events if needed
            processed = true;
        }

        // Mark as processed
        await db.query(
            'UPDATE k8s_webhook_logs SET processed = TRUE WHERE integration_id = ? ORDER BY id DESC LIMIT 1',
            [integrationId]
        );

        res.json({ success: true, processed, eventType: eventInfo.type });

    } catch (error) {
        console.error('GitLab webhook error:', error);
        await db.query(
            'UPDATE k8s_webhook_logs SET error_message = ? WHERE integration_id = ? ORDER BY id DESC LIMIT 1',
            [error.message, integrationId]
        ).catch(() => {});
        res.status(500).json({ error: 'Webhook processing failed' });
    }
});

/**
 * Jenkins Webhook Endpoint
 * POST /webhooks/jenkins/:integrationId
 */
router.post('/jenkins/:integrationId', async (req, res) => {
    const { integrationId } = req.params;

    try {
        // Log the webhook
        await db.query(
            `INSERT INTO k8s_webhook_logs (integration_id, provider, event_type, payload_json, headers_json, ip_address)
             VALUES (?, 'jenkins', ?, ?, ?, ?)`,
            [
                integrationId,
                req.body.build?.phase || 'unknown',
                JSON.stringify(req.body),
                JSON.stringify({
                    'content-type': req.headers['content-type']
                }),
                req.ip
            ]
        );

        // Get integration config
        const [integrations] = await db.query(
            'SELECT * FROM k8s_cicd_integrations WHERE id = ? AND provider = ?',
            [integrationId, 'jenkins']
        );

        if (integrations.length === 0) {
            return res.status(404).json({ error: 'Integration not found' });
        }

        const integration = integrations[0];

        // Verify token if configured
        if (integration.webhook_secret) {
            if (!JenkinsIntegrationService.verifyWebhookToken(req.headers, integration.webhook_secret)) {
                await db.query(
                    'UPDATE k8s_webhook_logs SET error_message = ? WHERE integration_id = ? ORDER BY id DESC LIMIT 1',
                    ['Invalid webhook token', integrationId]
                );
                return res.status(401).json({ error: 'Invalid webhook token' });
            }
        }

        // Process webhook
        const buildData = JenkinsIntegrationService.processWebhook(req.body);
        await processJenkinsBuildEvent(integration, buildData);

        // Mark as processed
        await db.query(
            'UPDATE k8s_webhook_logs SET processed = TRUE WHERE integration_id = ? ORDER BY id DESC LIMIT 1',
            [integrationId]
        );

        res.json({ success: true, processed: true });

    } catch (error) {
        console.error('Jenkins webhook error:', error);
        await db.query(
            'UPDATE k8s_webhook_logs SET error_message = ? WHERE integration_id = ? ORDER BY id DESC LIMIT 1',
            [error.message, integrationId]
        ).catch(() => {});
        res.status(500).json({ error: 'Webhook processing failed' });
    }
});

/**
 * GitHub Webhook Endpoint (placeholder for future)
 * POST /webhooks/github/:integrationId
 */
router.post('/github/:integrationId', async (req, res) => {
    const { integrationId } = req.params;
    const eventType = req.headers['x-github-event'];

    try {
        // Log the webhook
        await db.query(
            `INSERT INTO k8s_webhook_logs (integration_id, provider, event_type, payload_json, headers_json, ip_address)
             VALUES (?, 'github', ?, ?, ?, ?)`,
            [
                integrationId,
                eventType,
                JSON.stringify(req.body),
                JSON.stringify({
                    'x-github-event': eventType,
                    'x-github-delivery': req.headers['x-github-delivery']
                }),
                req.ip
            ]
        );

        // TODO: Implement GitHub webhook processing
        res.json({ success: true, message: 'GitHub webhooks coming soon' });

    } catch (error) {
        console.error('GitHub webhook error:', error);
        res.status(500).json({ error: 'Webhook processing failed' });
    }
});

/**
 * Generic Webhook Endpoint
 * POST /webhooks/generic/:integrationId
 */
router.post('/generic/:integrationId', async (req, res) => {
    const { integrationId } = req.params;

    try {
        await db.query(
            `INSERT INTO k8s_webhook_logs (integration_id, provider, event_type, payload_json, headers_json, ip_address, processed)
             VALUES (?, 'generic', 'webhook', ?, ?, ?, TRUE)`,
            [integrationId, JSON.stringify(req.body), JSON.stringify(req.headers), req.ip]
        );

        res.json({ success: true });
    } catch (error) {
        console.error('Generic webhook error:', error);
        res.status(500).json({ error: 'Webhook processing failed' });
    }
});

/**
 * Helper: Process GitLab pipeline event
 */
async function processPipelineEvent(integration, pipelineData) {
    // Check if event already exists
    const [existing] = await db.query(
        'SELECT id FROM k8s_pipeline_events WHERE integration_id = ? AND pipeline_id = ?',
        [integration.id, pipelineData.pipelineId.toString()]
    );

    const statusMap = {
        'created': 'pending',
        'waiting_for_resource': 'pending',
        'preparing': 'pending',
        'pending': 'pending',
        'running': 'running',
        'success': 'success',
        'failed': 'failed',
        'canceled': 'cancelled',
        'skipped': 'skipped',
        'manual': 'pending'
    };

    const status = statusMap[pipelineData.status] || 'pending';

    if (existing.length > 0) {
        // Update existing event
        await db.query(
            `UPDATE k8s_pipeline_events
             SET status = ?, completed_at = ?, duration_seconds = ?, stages_json = ?
             WHERE id = ?`,
            [
                status,
                pipelineData.finishedAt || null,
                pipelineData.duration || null,
                JSON.stringify(pipelineData.builds),
                existing[0].id
            ]
        );
    } else {
        // Create new event
        await db.query(
            `INSERT INTO k8s_pipeline_events
             (integration_id, event_type, pipeline_id, commit_sha, branch, author, status, stages_json, triggered_at, started_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
            [
                integration.id,
                pipelineData.source || 'webhook',
                pipelineData.pipelineId.toString(),
                pipelineData.sha,
                pipelineData.ref,
                pipelineData.user,
                status,
                JSON.stringify(pipelineData.builds),
                pipelineData.createdAt
            ]
        );
    }

    // Update metrics
    await updatePipelineMetrics(integration.id, status);

    // If pipeline completed successfully and auto-deploy is enabled
    if (status === 'success' && integration.auto_deploy && integration.target_cluster_id) {
        await triggerDeploymentFromPipeline(integration, pipelineData);
    }
}

/**
 * Helper: Process Jenkins build event
 */
async function processJenkinsBuildEvent(integration, buildData) {
    const phase = buildData.build.phase;
    const buildNumber = buildData.build.number;

    const statusMap = {
        'SUCCESS': 'success',
        'FAILURE': 'failed',
        'ABORTED': 'cancelled',
        'UNSTABLE': 'failed',
        'NOT_BUILT': 'skipped'
    };

    // Check if event already exists
    const [existing] = await db.query(
        'SELECT id FROM k8s_pipeline_events WHERE integration_id = ? AND pipeline_id = ?',
        [integration.id, buildNumber?.toString()]
    );

    if (phase === 'STARTED') {
        if (existing.length === 0) {
            await db.query(
                `INSERT INTO k8s_pipeline_events
                 (integration_id, event_type, pipeline_id, commit_sha, branch, status, triggered_at, started_at)
                 VALUES (?, 'manual', ?, ?, ?, 'running', NOW(), NOW())`,
                [
                    integration.id,
                    buildNumber?.toString(),
                    buildData.build.scm?.commit,
                    buildData.build.scm?.branch
                ]
            );
        }
    } else if (phase === 'COMPLETED' || phase === 'FINALIZED') {
        const status = statusMap[buildData.build.status] || 'pending';

        if (existing.length > 0) {
            await db.query(
                `UPDATE k8s_pipeline_events
                 SET status = ?, completed_at = NOW()
                 WHERE id = ?`,
                [status, existing[0].id]
            );
        } else {
            await db.query(
                `INSERT INTO k8s_pipeline_events
                 (integration_id, event_type, pipeline_id, commit_sha, branch, status, triggered_at, completed_at)
                 VALUES (?, 'manual', ?, ?, ?, ?, NOW(), NOW())`,
                [
                    integration.id,
                    buildNumber?.toString(),
                    buildData.build.scm?.commit,
                    buildData.build.scm?.branch,
                    status
                ]
            );
        }

        // Update metrics
        await updatePipelineMetrics(integration.id, status);

        // Trigger deployment if successful
        if (status === 'success' && integration.auto_deploy && integration.target_cluster_id) {
            await triggerDeploymentFromJenkins(integration, buildData);
        }
    }
}

/**
 * Helper: Update daily pipeline metrics
 */
async function updatePipelineMetrics(integrationId, status) {
    const today = new Date().toISOString().split('T')[0];

    try {
        const [existing] = await db.query(
            'SELECT * FROM k8s_pipeline_metrics WHERE integration_id = ? AND date = ?',
            [integrationId, today]
        );

        if (existing.length > 0) {
            const updates = ['total_runs = total_runs + 1'];
            if (status === 'success') updates.push('successful_runs = successful_runs + 1');
            if (status === 'failed') updates.push('failed_runs = failed_runs + 1');

            await db.query(
                `UPDATE k8s_pipeline_metrics SET ${updates.join(', ')} WHERE id = ?`,
                [existing[0].id]
            );
        } else {
            await db.query(
                `INSERT INTO k8s_pipeline_metrics
                 (integration_id, date, total_runs, successful_runs, failed_runs)
                 VALUES (?, ?, 1, ?, ?)`,
                [integrationId, today, status === 'success' ? 1 : 0, status === 'failed' ? 1 : 0]
            );
        }
    } catch (error) {
        console.error('Failed to update metrics:', error);
    }
}

/**
 * Helper: Check if branch should trigger deployment
 */
function shouldTriggerDeploy(integration, branch) {
    if (!integration.branch_pattern) return false;
    const patterns = integration.branch_pattern.split(',').map(p => p.trim());
    return patterns.some(pattern => {
        if (pattern.includes('*')) {
            const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
            return regex.test(branch);
        }
        return pattern === branch;
    });
}

/**
 * Helper: Trigger Kubernetes deployment
 */
async function triggerDeployment(integration, data) {
    if (!integration.target_cluster_id || !integration.target_namespace) return;

    try {
        await db.query(
            `INSERT INTO k8s_deployment_triggers
             (integration_id, cluster_id, namespace, deployment_name, image_tag, trigger_type, status, triggered_at)
             VALUES (?, ?, ?, ?, ?, 'automatic', 'pending', NOW())`,
            [
                integration.id,
                integration.target_cluster_id,
                integration.target_namespace,
                integration.name,
                data.after?.substring(0, 8) || 'latest'
            ]
        );
    } catch (error) {
        console.error('Failed to trigger deployment:', error);
    }
}

/**
 * Helper: Trigger deployment from pipeline success
 */
async function triggerDeploymentFromPipeline(integration, pipelineData) {
    await triggerDeployment(integration, { after: pipelineData.sha });
}

/**
 * Helper: Trigger deployment from Jenkins build
 */
async function triggerDeploymentFromJenkins(integration, buildData) {
    await triggerDeployment(integration, { after: buildData.build.scm?.commit });
}

module.exports = router;
