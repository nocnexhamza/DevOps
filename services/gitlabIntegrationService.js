/**
 * GitLab Integration Service
 * Handles GitLab API interactions, webhook processing, and pipeline management
 */

const axios = require('axios');
const crypto = require('crypto');

class GitLabIntegrationService {
    constructor(apiUrl, accessToken) {
        this.apiUrl = apiUrl.replace(/\/$/, ''); // Remove trailing slash
        this.accessToken = accessToken;
        this.client = axios.create({
            baseURL: this.apiUrl,
            headers: {
                'PRIVATE-TOKEN': accessToken,
                'Content-Type': 'application/json'
            },
            timeout: 30000
        });
    }

    /**
     * Test connection to GitLab instance
     */
    async testConnection() {
        try {
            const response = await this.client.get('/api/v4/user');
            return {
                success: true,
                user: response.data.username,
                name: response.data.name,
                email: response.data.email
            };
        } catch (error) {
            return {
                success: false,
                error: error.response?.data?.message || error.message
            };
        }
    }

    /**
     * Get list of projects accessible to the token
     */
    async getProjects(search = '', page = 1, perPage = 20) {
        try {
            const params = {
                page,
                per_page: perPage,
                order_by: 'last_activity_at',
                sort: 'desc',
                membership: true
            };
            if (search) {
                params.search = search;
            }
            const response = await this.client.get('/api/v4/projects', { params });
            return {
                projects: response.data.map(p => ({
                    id: p.id,
                    name: p.name,
                    path: p.path_with_namespace,
                    url: p.web_url,
                    defaultBranch: p.default_branch,
                    lastActivity: p.last_activity_at,
                    visibility: p.visibility
                })),
                total: parseInt(response.headers['x-total'] || '0'),
                page: parseInt(response.headers['x-page'] || '1')
            };
        } catch (error) {
            throw new Error(`Failed to fetch projects: ${error.message}`);
        }
    }

    /**
     * Get project details by ID or path
     */
    async getProject(projectId) {
        try {
            const encodedId = encodeURIComponent(projectId);
            const response = await this.client.get(`/api/v4/projects/${encodedId}`);
            return {
                id: response.data.id,
                name: response.data.name,
                path: response.data.path_with_namespace,
                url: response.data.web_url,
                defaultBranch: response.data.default_branch,
                description: response.data.description,
                createdAt: response.data.created_at,
                lastActivity: response.data.last_activity_at
            };
        } catch (error) {
            throw new Error(`Failed to fetch project: ${error.message}`);
        }
    }

    /**
     * Get branches for a project
     */
    async getBranches(projectId) {
        try {
            const encodedId = encodeURIComponent(projectId);
            const response = await this.client.get(`/api/v4/projects/${encodedId}/repository/branches`);
            return response.data.map(b => ({
                name: b.name,
                default: b.default,
                protected: b.protected,
                lastCommit: b.commit?.id,
                lastCommitDate: b.commit?.created_at
            }));
        } catch (error) {
            throw new Error(`Failed to fetch branches: ${error.message}`);
        }
    }

    /**
     * Get pipelines for a project
     */
    async getPipelines(projectId, options = {}) {
        try {
            const encodedId = encodeURIComponent(projectId);
            const params = {
                page: options.page || 1,
                per_page: options.perPage || 20,
                order_by: 'id',
                sort: 'desc'
            };
            if (options.ref) params.ref = options.ref;
            if (options.status) params.status = options.status;

            const response = await this.client.get(`/api/v4/projects/${encodedId}/pipelines`, { params });
            return {
                pipelines: response.data.map(p => ({
                    id: p.id,
                    iid: p.iid,
                    status: p.status,
                    ref: p.ref,
                    sha: p.sha,
                    source: p.source,
                    createdAt: p.created_at,
                    updatedAt: p.updated_at,
                    webUrl: p.web_url
                })),
                total: parseInt(response.headers['x-total'] || '0')
            };
        } catch (error) {
            throw new Error(`Failed to fetch pipelines: ${error.message}`);
        }
    }

    /**
     * Get pipeline details including jobs
     */
    async getPipelineDetails(projectId, pipelineId) {
        try {
            const encodedId = encodeURIComponent(projectId);
            const [pipelineRes, jobsRes] = await Promise.all([
                this.client.get(`/api/v4/projects/${encodedId}/pipelines/${pipelineId}`),
                this.client.get(`/api/v4/projects/${encodedId}/pipelines/${pipelineId}/jobs`)
            ]);

            const pipeline = pipelineRes.data;
            const jobs = jobsRes.data;

            // Group jobs by stage
            const stages = {};
            jobs.forEach(job => {
                if (!stages[job.stage]) {
                    stages[job.stage] = [];
                }
                stages[job.stage].push({
                    id: job.id,
                    name: job.name,
                    status: job.status,
                    startedAt: job.started_at,
                    finishedAt: job.finished_at,
                    duration: job.duration,
                    webUrl: job.web_url,
                    runner: job.runner?.description
                });
            });

            return {
                id: pipeline.id,
                status: pipeline.status,
                ref: pipeline.ref,
                sha: pipeline.sha,
                source: pipeline.source,
                createdAt: pipeline.created_at,
                startedAt: pipeline.started_at,
                finishedAt: pipeline.finished_at,
                duration: pipeline.duration,
                coverage: pipeline.coverage,
                webUrl: pipeline.web_url,
                user: pipeline.user?.name,
                stages: Object.keys(stages).map(name => ({
                    name,
                    jobs: stages[name]
                }))
            };
        } catch (error) {
            throw new Error(`Failed to fetch pipeline details: ${error.message}`);
        }
    }

    /**
     * Trigger a new pipeline
     */
    async triggerPipeline(projectId, ref, variables = []) {
        try {
            const encodedId = encodeURIComponent(projectId);
            const body = { ref };
            if (variables.length > 0) {
                body.variables = variables.map(v => ({
                    key: v.key,
                    value: v.value,
                    variable_type: v.type || 'env_var'
                }));
            }

            const response = await this.client.post(`/api/v4/projects/${encodedId}/pipeline`, body);
            return {
                id: response.data.id,
                status: response.data.status,
                ref: response.data.ref,
                webUrl: response.data.web_url
            };
        } catch (error) {
            throw new Error(`Failed to trigger pipeline: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Cancel a running pipeline
     */
    async cancelPipeline(projectId, pipelineId) {
        try {
            const encodedId = encodeURIComponent(projectId);
            const response = await this.client.post(`/api/v4/projects/${encodedId}/pipelines/${pipelineId}/cancel`);
            return {
                id: response.data.id,
                status: response.data.status
            };
        } catch (error) {
            throw new Error(`Failed to cancel pipeline: ${error.message}`);
        }
    }

    /**
     * Retry a failed pipeline
     */
    async retryPipeline(projectId, pipelineId) {
        try {
            const encodedId = encodeURIComponent(projectId);
            const response = await this.client.post(`/api/v4/projects/${encodedId}/pipelines/${pipelineId}/retry`);
            return {
                id: response.data.id,
                status: response.data.status,
                webUrl: response.data.web_url
            };
        } catch (error) {
            throw new Error(`Failed to retry pipeline: ${error.message}`);
        }
    }

    /**
     * Get job logs/trace
     */
    async getJobTrace(projectId, jobId) {
        try {
            const encodedId = encodeURIComponent(projectId);
            const response = await this.client.get(`/api/v4/projects/${encodedId}/jobs/${jobId}/trace`);
            return response.data;
        } catch (error) {
            throw new Error(`Failed to fetch job trace: ${error.message}`);
        }
    }

    /**
     * Get merge requests for a project
     */
    async getMergeRequests(projectId, state = 'opened') {
        try {
            const encodedId = encodeURIComponent(projectId);
            const response = await this.client.get(`/api/v4/projects/${encodedId}/merge_requests`, {
                params: { state, order_by: 'updated_at', sort: 'desc', per_page: 20 }
            });
            return response.data.map(mr => ({
                id: mr.id,
                iid: mr.iid,
                title: mr.title,
                state: mr.state,
                sourceBranch: mr.source_branch,
                targetBranch: mr.target_branch,
                author: mr.author?.name,
                webUrl: mr.web_url,
                createdAt: mr.created_at,
                updatedAt: mr.updated_at
            }));
        } catch (error) {
            throw new Error(`Failed to fetch merge requests: ${error.message}`);
        }
    }

    /**
     * Create a project webhook
     */
    async createWebhook(projectId, webhookUrl, secret, events = {}) {
        try {
            const encodedId = encodeURIComponent(projectId);
            const body = {
                url: webhookUrl,
                token: secret,
                push_events: events.push !== false,
                merge_requests_events: events.mergeRequest !== false,
                pipeline_events: events.pipeline !== false,
                tag_push_events: events.tagPush || false,
                deployment_events: events.deployment || false,
                enable_ssl_verification: true
            };

            const response = await this.client.post(`/api/v4/projects/${encodedId}/hooks`, body);
            return {
                id: response.data.id,
                url: response.data.url,
                createdAt: response.data.created_at
            };
        } catch (error) {
            throw new Error(`Failed to create webhook: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Delete a project webhook
     */
    async deleteWebhook(projectId, hookId) {
        try {
            const encodedId = encodeURIComponent(projectId);
            await this.client.delete(`/api/v4/projects/${encodedId}/hooks/${hookId}`);
            return { success: true };
        } catch (error) {
            throw new Error(`Failed to delete webhook: ${error.message}`);
        }
    }

    /**
     * Get container registry repositories
     */
    async getContainerRepositories(projectId) {
        try {
            const encodedId = encodeURIComponent(projectId);
            const response = await this.client.get(`/api/v4/projects/${encodedId}/registry/repositories`);
            return response.data.map(repo => ({
                id: repo.id,
                name: repo.name,
                path: repo.path,
                location: repo.location,
                tagsCount: repo.tags_count
            }));
        } catch (error) {
            // Registry might not be enabled
            if (error.response?.status === 404) {
                return [];
            }
            throw new Error(`Failed to fetch container repositories: ${error.message}`);
        }
    }

    /**
     * Get tags for a container repository
     */
    async getContainerTags(projectId, repositoryId) {
        try {
            const encodedId = encodeURIComponent(projectId);
            const response = await this.client.get(
                `/api/v4/projects/${encodedId}/registry/repositories/${repositoryId}/tags`
            );
            return response.data.map(tag => ({
                name: tag.name,
                path: tag.path,
                location: tag.location,
                createdAt: tag.created_at
            }));
        } catch (error) {
            throw new Error(`Failed to fetch container tags: ${error.message}`);
        }
    }

    /**
     * Verify webhook signature
     */
    static verifyWebhookSignature(payload, signature, secret) {
        if (!signature || !secret) return false;
        return signature === secret;
    }

    /**
     * Parse webhook event type
     */
    static parseWebhookEvent(headers, body) {
        const eventType = headers['x-gitlab-event'];

        const eventMap = {
            'Push Hook': 'push',
            'Tag Push Hook': 'tag_push',
            'Merge Request Hook': 'merge_request',
            'Pipeline Hook': 'pipeline',
            'Deployment Hook': 'deployment',
            'Job Hook': 'job'
        };

        return {
            type: eventMap[eventType] || 'unknown',
            raw: eventType,
            projectId: body.project?.id,
            projectPath: body.project?.path_with_namespace,
            ref: body.ref || body.object_attributes?.source_branch,
            sha: body.checkout_sha || body.object_attributes?.sha || body.commit?.id,
            user: body.user_name || body.user?.name,
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Process pipeline webhook
     */
    static processPipelineWebhook(body) {
        const pipeline = body.object_attributes;
        const builds = body.builds || [];

        return {
            pipelineId: pipeline.id,
            status: pipeline.status,
            ref: pipeline.ref,
            sha: pipeline.sha,
            source: pipeline.source,
            stages: pipeline.stages,
            createdAt: pipeline.created_at,
            finishedAt: pipeline.finished_at,
            duration: pipeline.duration,
            builds: builds.map(b => ({
                id: b.id,
                name: b.name,
                stage: b.stage,
                status: b.status,
                startedAt: b.started_at,
                finishedAt: b.finished_at
            })),
            project: {
                id: body.project.id,
                path: body.project.path_with_namespace,
                url: body.project.web_url
            },
            user: body.user?.name
        };
    }

    /**
     * Process push webhook
     */
    static processPushWebhook(body) {
        return {
            ref: body.ref,
            branch: body.ref?.replace('refs/heads/', ''),
            before: body.before,
            after: body.after,
            commits: (body.commits || []).map(c => ({
                id: c.id,
                message: c.message,
                author: c.author?.name,
                timestamp: c.timestamp,
                url: c.url
            })),
            totalCommits: body.total_commits_count,
            project: {
                id: body.project.id,
                path: body.project.path_with_namespace,
                url: body.project.web_url
            },
            user: body.user_name
        };
    }
}

module.exports = GitLabIntegrationService;
