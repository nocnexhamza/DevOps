/**
 * Jenkins Integration Service
 * Handles Jenkins API interactions, job management, and build triggers
 */

const axios = require('axios');

class JenkinsIntegrationService {
    constructor(baseUrl, username, apiToken) {
        this.baseUrl = baseUrl.replace(/\/$/, '');
        this.username = username;
        this.apiToken = apiToken;

        // Create axios client with basic auth
        const auth = Buffer.from(`${username}:${apiToken}`).toString('base64');
        this.client = axios.create({
            baseURL: this.baseUrl,
            headers: {
                'Authorization': `Basic ${auth}`,
                'Content-Type': 'application/json'
            },
            timeout: 30000
        });
    }

    /**
     * Test connection to Jenkins instance
     */
    async testConnection() {
        try {
            const response = await this.client.get('/api/json');
            return {
                success: true,
                version: response.headers['x-jenkins'],
                mode: response.data.mode,
                numExecutors: response.data.numExecutors,
                description: response.data.description
            };
        } catch (error) {
            return {
                success: false,
                error: error.response?.data?.message || error.message
            };
        }
    }

    /**
     * Get all jobs/pipelines
     */
    async getJobs(folder = '') {
        try {
            const path = folder ? `/job/${encodeURIComponent(folder)}/api/json` : '/api/json';
            const response = await this.client.get(path, {
                params: { tree: 'jobs[name,url,color,buildable,lastBuild[number,result,timestamp,duration]]' }
            });

            return (response.data.jobs || []).map(job => ({
                name: job.name,
                url: job.url,
                status: this.parseJobColor(job.color),
                buildable: job.buildable,
                lastBuild: job.lastBuild ? {
                    number: job.lastBuild.number,
                    result: job.lastBuild.result,
                    timestamp: new Date(job.lastBuild.timestamp),
                    duration: job.lastBuild.duration
                } : null
            }));
        } catch (error) {
            throw new Error(`Failed to fetch jobs: ${error.message}`);
        }
    }

    /**
     * Get job details
     */
    async getJobDetails(jobName) {
        try {
            const encodedName = encodeURIComponent(jobName);
            const response = await this.client.get(`/job/${encodedName}/api/json`, {
                params: {
                    tree: 'name,url,description,buildable,inQueue,color,healthReport[description,score],property[parameterDefinitions[name,type,defaultParameterValue[value],description]],lastBuild[number],lastSuccessfulBuild[number],lastFailedBuild[number]'
                }
            });

            const job = response.data;
            return {
                name: job.name,
                url: job.url,
                description: job.description,
                buildable: job.buildable,
                inQueue: job.inQueue,
                status: this.parseJobColor(job.color),
                health: job.healthReport?.[0] ? {
                    description: job.healthReport[0].description,
                    score: job.healthReport[0].score
                } : null,
                parameters: (job.property || [])
                    .filter(p => p.parameterDefinitions)
                    .flatMap(p => p.parameterDefinitions.map(param => ({
                        name: param.name,
                        type: param.type,
                        defaultValue: param.defaultParameterValue?.value,
                        description: param.description
                    }))),
                lastBuildNumber: job.lastBuild?.number,
                lastSuccessfulBuild: job.lastSuccessfulBuild?.number,
                lastFailedBuild: job.lastFailedBuild?.number
            };
        } catch (error) {
            throw new Error(`Failed to fetch job details: ${error.message}`);
        }
    }

    /**
     * Get build history for a job
     */
    async getBuildHistory(jobName, limit = 20) {
        try {
            const encodedName = encodeURIComponent(jobName);
            const response = await this.client.get(`/job/${encodedName}/api/json`, {
                params: {
                    tree: `builds[number,url,result,timestamp,duration,displayName,building]{0,${limit}}`
                }
            });

            return (response.data.builds || []).map(build => ({
                number: build.number,
                url: build.url,
                result: build.result,
                timestamp: new Date(build.timestamp),
                duration: build.duration,
                displayName: build.displayName,
                building: build.building
            }));
        } catch (error) {
            throw new Error(`Failed to fetch build history: ${error.message}`);
        }
    }

    /**
     * Get build details
     */
    async getBuildDetails(jobName, buildNumber) {
        try {
            const encodedName = encodeURIComponent(jobName);
            const response = await this.client.get(`/job/${encodedName}/${buildNumber}/api/json`);

            const build = response.data;
            return {
                number: build.number,
                url: build.url,
                result: build.result,
                building: build.building,
                timestamp: new Date(build.timestamp),
                duration: build.duration,
                estimatedDuration: build.estimatedDuration,
                displayName: build.displayName,
                description: build.description,
                executor: build.executor,
                builtOn: build.builtOn,
                artifacts: (build.artifacts || []).map(a => ({
                    fileName: a.fileName,
                    relativePath: a.relativePath
                })),
                changeSets: (build.changeSets || []).flatMap(cs =>
                    (cs.items || []).map(item => ({
                        commitId: item.commitId,
                        author: item.author?.fullName,
                        message: item.msg,
                        timestamp: item.timestamp ? new Date(item.timestamp) : null
                    }))
                ),
                culprits: (build.culprits || []).map(c => c.fullName)
            };
        } catch (error) {
            throw new Error(`Failed to fetch build details: ${error.message}`);
        }
    }

    /**
     * Get build console output/log
     */
    async getBuildLog(jobName, buildNumber, start = 0) {
        try {
            const encodedName = encodeURIComponent(jobName);
            const response = await this.client.get(
                `/job/${encodedName}/${buildNumber}/logText/progressiveText`,
                {
                    params: { start },
                    transformResponse: [data => data] // Keep raw text
                }
            );

            return {
                log: response.data,
                moreData: response.headers['x-more-data'] === 'true',
                textSize: parseInt(response.headers['x-text-size'] || '0')
            };
        } catch (error) {
            throw new Error(`Failed to fetch build log: ${error.message}`);
        }
    }

    /**
     * Trigger a build
     */
    async triggerBuild(jobName, parameters = {}) {
        try {
            const encodedName = encodeURIComponent(jobName);
            let endpoint = `/job/${encodedName}/build`;

            // Check if job has parameters
            const jobDetails = await this.getJobDetails(jobName);

            if (jobDetails.parameters && jobDetails.parameters.length > 0) {
                endpoint = `/job/${encodedName}/buildWithParameters`;
            }

            // Get crumb for CSRF protection
            const crumb = await this.getCrumb();
            const headers = {};
            if (crumb) {
                headers[crumb.crumbRequestField] = crumb.crumb;
            }

            const response = await this.client.post(endpoint, null, {
                params: parameters,
                headers
            });

            // Extract queue item ID from location header
            const queueLocation = response.headers.location;
            const queueId = queueLocation?.match(/\/queue\/item\/(\d+)/)?.[1];

            return {
                queued: true,
                queueId: queueId ? parseInt(queueId) : null,
                location: queueLocation
            };
        } catch (error) {
            throw new Error(`Failed to trigger build: ${error.response?.data || error.message}`);
        }
    }

    /**
     * Stop a running build
     */
    async stopBuild(jobName, buildNumber) {
        try {
            const encodedName = encodeURIComponent(jobName);
            const crumb = await this.getCrumb();
            const headers = {};
            if (crumb) {
                headers[crumb.crumbRequestField] = crumb.crumb;
            }

            await this.client.post(`/job/${encodedName}/${buildNumber}/stop`, null, { headers });
            return { success: true };
        } catch (error) {
            throw new Error(`Failed to stop build: ${error.message}`);
        }
    }

    /**
     * Get queue item status
     */
    async getQueueItem(queueId) {
        try {
            const response = await this.client.get(`/queue/item/${queueId}/api/json`);
            const item = response.data;

            return {
                id: item.id,
                blocked: item.blocked,
                buildable: item.buildable,
                stuck: item.stuck,
                pending: item.pending,
                why: item.why,
                executable: item.executable ? {
                    number: item.executable.number,
                    url: item.executable.url
                } : null,
                cancelled: item.cancelled
            };
        } catch (error) {
            if (error.response?.status === 404) {
                return { id: queueId, notFound: true };
            }
            throw new Error(`Failed to get queue item: ${error.message}`);
        }
    }

    /**
     * Get Jenkins crumb for CSRF protection
     */
    async getCrumb() {
        try {
            const response = await this.client.get('/crumbIssuer/api/json');
            return {
                crumb: response.data.crumb,
                crumbRequestField: response.data.crumbRequestField
            };
        } catch (error) {
            // Crumb might be disabled
            return null;
        }
    }

    /**
     * Get pipeline stages for a Pipeline job
     */
    async getPipelineStages(jobName, buildNumber) {
        try {
            const encodedName = encodeURIComponent(jobName);
            const response = await this.client.get(
                `/job/${encodedName}/${buildNumber}/wfapi/describe`
            );

            return {
                id: response.data.id,
                name: response.data.name,
                status: response.data.status,
                startTimeMillis: response.data.startTimeMillis,
                durationMillis: response.data.durationMillis,
                stages: (response.data.stages || []).map(stage => ({
                    id: stage.id,
                    name: stage.name,
                    status: stage.status,
                    startTimeMillis: stage.startTimeMillis,
                    durationMillis: stage.durationMillis
                }))
            };
        } catch (error) {
            // Might not be a Pipeline job
            return null;
        }
    }

    /**
     * Get nodes/agents
     */
    async getNodes() {
        try {
            const response = await this.client.get('/computer/api/json', {
                params: { tree: 'computer[displayName,description,offline,temporarilyOffline,idle,numExecutors,executors[currentExecutable[url]]]' }
            });

            return (response.data.computer || []).map(node => ({
                name: node.displayName,
                description: node.description,
                offline: node.offline,
                temporarilyOffline: node.temporarilyOffline,
                idle: node.idle,
                numExecutors: node.numExecutors,
                busyExecutors: node.executors?.filter(e => e.currentExecutable).length || 0
            }));
        } catch (error) {
            throw new Error(`Failed to fetch nodes: ${error.message}`);
        }
    }

    /**
     * Get overall queue
     */
    async getQueue() {
        try {
            const response = await this.client.get('/queue/api/json');
            return (response.data.items || []).map(item => ({
                id: item.id,
                task: item.task?.name,
                url: item.task?.url,
                why: item.why,
                stuck: item.stuck,
                blocked: item.blocked,
                buildable: item.buildable
            }));
        } catch (error) {
            throw new Error(`Failed to fetch queue: ${error.message}`);
        }
    }

    /**
     * Parse Jenkins job color to status
     */
    parseJobColor(color) {
        if (!color) return 'unknown';

        const colorMap = {
            'blue': 'success',
            'blue_anime': 'running',
            'yellow': 'unstable',
            'yellow_anime': 'running',
            'red': 'failed',
            'red_anime': 'running',
            'grey': 'pending',
            'grey_anime': 'running',
            'disabled': 'disabled',
            'aborted': 'aborted',
            'aborted_anime': 'running',
            'notbuilt': 'notbuilt',
            'notbuilt_anime': 'running'
        };

        return colorMap[color] || color;
    }

    /**
     * Process Jenkins webhook notification
     */
    static processWebhook(body) {
        // Jenkins Generic Webhook Trigger format
        return {
            name: body.name || body.build?.full_url?.match(/job\/([^/]+)/)?.[1],
            build: {
                number: body.build?.number,
                url: body.build?.full_url,
                phase: body.build?.phase, // STARTED, COMPLETED, FINALIZED
                status: body.build?.status, // SUCCESS, FAILURE, ABORTED, UNSTABLE
                scm: body.build?.scm ? {
                    commit: body.build.scm.commit,
                    branch: body.build.scm.branch,
                    url: body.build.scm.url
                } : null
            },
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Verify webhook token
     */
    static verifyWebhookToken(headers, expectedToken) {
        const token = headers['x-jenkins-token'] || headers['authorization'];
        if (!expectedToken) return true;
        return token === expectedToken || token === `Bearer ${expectedToken}`;
    }
}

module.exports = JenkinsIntegrationService;
