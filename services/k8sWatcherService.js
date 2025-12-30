/**
 * Kubernetes Watcher Service
 * Polls K8s clusters for changes and emits real-time WebSocket events
 */

const db = require('../config/database');
const ClientK8sService = require('./clientK8sService');
const monitoringSocket = require('./monitoringSocketService');

// Store active watchers
const activeWatchers = new Map();

// Poll interval (in milliseconds)
const POLL_INTERVAL = 5000; // 5 seconds

/**
 * Start watching a client's K8s namespace
 * @param {number} assignmentId - Client K8s assignment ID
 */
async function startWatching(assignmentId) {
    if (activeWatchers.has(assignmentId)) {
        console.log(`[K8sWatcher] Already watching assignment ${assignmentId}`);
        return;
    }

    console.log(`[K8sWatcher] Starting watcher for assignment ${assignmentId}`);

    // Store previous state for comparison
    let previousState = {
        pods: [],
        deployments: [],
        services: [],
        events: []
    };

    const watcherInterval = setInterval(async () => {
        try {
            // Get current state
            const podsResult = await ClientK8sService.getClientPods(assignmentId);
            const deploymentsResult = await ClientK8sService.getClientDeployments(assignmentId);
            const servicesResult = await ClientK8sService.getClientServices(assignmentId);
            const eventsResult = await ClientK8sService.getClientEvents(assignmentId);

            // Compare and emit changes
            if (podsResult.success) {
                const currentPods = podsResult.data || [];
                const changes = detectPodChanges(previousState.pods, currentPods);

                if (changes.hasChanges) {
                    // Emit full pods update
                    monitoringSocket.emitK8sPodsUpdate(assignmentId, currentPods);

                    // Emit individual pod status changes
                    changes.changed.forEach(pod => {
                        monitoringSocket.emitK8sPodStatus(assignmentId, pod);
                    });
                }
                previousState.pods = currentPods;
            }

            if (deploymentsResult.success) {
                const currentDeployments = deploymentsResult.data || [];
                const changes = detectDeploymentChanges(previousState.deployments, currentDeployments);

                if (changes.hasChanges) {
                    monitoringSocket.emitK8sDeploymentsUpdate(assignmentId, currentDeployments);

                    changes.changed.forEach(deployment => {
                        monitoringSocket.emitK8sDeploymentStatus(assignmentId, deployment);
                    });
                }
                previousState.deployments = currentDeployments;
            }

            if (servicesResult.success) {
                const currentServices = servicesResult.data || [];
                if (JSON.stringify(previousState.services) !== JSON.stringify(currentServices)) {
                    monitoringSocket.emitK8sServicesUpdate(assignmentId, currentServices);
                }
                previousState.services = currentServices;
            }

            if (eventsResult.success) {
                const currentEvents = eventsResult.data || [];
                const newEvents = detectNewEvents(previousState.events, currentEvents);

                newEvents.forEach(event => {
                    monitoringSocket.emitK8sEvent(assignmentId, event);
                });
                previousState.events = currentEvents;
            }

            // Calculate and emit resource usage
            const usage = calculateResourceUsage(previousState.pods);
            monitoringSocket.emitK8sResourceUsage(assignmentId, usage);

        } catch (error) {
            console.error(`[K8sWatcher] Error watching assignment ${assignmentId}:`, error.message);
        }
    }, POLL_INTERVAL);

    activeWatchers.set(assignmentId, {
        interval: watcherInterval,
        startedAt: new Date()
    });
}

/**
 * Stop watching a client's K8s namespace
 * @param {number} assignmentId - Client K8s assignment ID
 */
function stopWatching(assignmentId) {
    const watcher = activeWatchers.get(assignmentId);
    if (watcher) {
        clearInterval(watcher.interval);
        activeWatchers.delete(assignmentId);
        console.log(`[K8sWatcher] Stopped watcher for assignment ${assignmentId}`);
    }
}

/**
 * Detect changes in pods
 */
function detectPodChanges(previousPods, currentPods) {
    const changes = {
        hasChanges: false,
        added: [],
        removed: [],
        changed: []
    };

    const prevMap = new Map(previousPods.map(p => [p.name, p]));
    const currMap = new Map(currentPods.map(p => [p.name, p]));

    // Check for added and changed pods
    currentPods.forEach(pod => {
        const prevPod = prevMap.get(pod.name);
        if (!prevPod) {
            changes.added.push(pod);
            changes.hasChanges = true;
        } else if (prevPod.status !== pod.status ||
                   prevPod.ready !== pod.ready ||
                   prevPod.restarts !== pod.restarts) {
            changes.changed.push(pod);
            changes.hasChanges = true;
        }
    });

    // Check for removed pods
    previousPods.forEach(pod => {
        if (!currMap.has(pod.name)) {
            changes.removed.push(pod);
            changes.hasChanges = true;
        }
    });

    return changes;
}

/**
 * Detect changes in deployments
 */
function detectDeploymentChanges(previousDeployments, currentDeployments) {
    const changes = {
        hasChanges: false,
        added: [],
        removed: [],
        changed: []
    };

    const prevMap = new Map(previousDeployments.map(d => [d.name, d]));
    const currMap = new Map(currentDeployments.map(d => [d.name, d]));

    currentDeployments.forEach(deployment => {
        const prevDeployment = prevMap.get(deployment.name);
        if (!prevDeployment) {
            changes.added.push(deployment);
            changes.hasChanges = true;
        } else if (prevDeployment.ready !== deployment.ready ||
                   prevDeployment.available !== deployment.available ||
                   prevDeployment.replicas !== deployment.replicas) {
            changes.changed.push(deployment);
            changes.hasChanges = true;
        }
    });

    previousDeployments.forEach(deployment => {
        if (!currMap.has(deployment.name)) {
            changes.removed.push(deployment);
            changes.hasChanges = true;
        }
    });

    return changes;
}

/**
 * Detect new events
 */
function detectNewEvents(previousEvents, currentEvents) {
    const prevIds = new Set(previousEvents.map(e => `${e.name}-${e.lastTimestamp}`));
    return currentEvents.filter(e => !prevIds.has(`${e.name}-${e.lastTimestamp}`));
}

/**
 * Calculate resource usage from pods
 */
function calculateResourceUsage(pods) {
    let totalCpuRequests = 0;
    let totalMemoryRequests = 0;
    let runningPods = 0;
    let pendingPods = 0;
    let failedPods = 0;

    pods.forEach(pod => {
        if (pod.status === 'Running') runningPods++;
        else if (pod.status === 'Pending') pendingPods++;
        else if (pod.status === 'Failed' || pod.status === 'Error') failedPods++;

        // Parse CPU and memory from pod spec if available
        if (pod.cpu) {
            totalCpuRequests += parseCpu(pod.cpu);
        }
        if (pod.memory) {
            totalMemoryRequests += parseMemory(pod.memory);
        }
    });

    return {
        pods: {
            total: pods.length,
            running: runningPods,
            pending: pendingPods,
            failed: failedPods
        },
        cpu: {
            requests: totalCpuRequests
        },
        memory: {
            requests: totalMemoryRequests
        }
    };
}

/**
 * Parse CPU value to millicores
 */
function parseCpu(cpu) {
    if (!cpu) return 0;
    if (typeof cpu === 'number') return cpu;

    const str = cpu.toString();
    if (str.endsWith('m')) {
        return parseInt(str.slice(0, -1));
    }
    return parseFloat(str) * 1000;
}

/**
 * Parse memory value to bytes
 */
function parseMemory(memory) {
    if (!memory) return 0;
    if (typeof memory === 'number') return memory;

    const str = memory.toString();
    const units = {
        'Ki': 1024,
        'Mi': 1024 * 1024,
        'Gi': 1024 * 1024 * 1024,
        'Ti': 1024 * 1024 * 1024 * 1024,
        'K': 1000,
        'M': 1000 * 1000,
        'G': 1000 * 1000 * 1000,
        'T': 1000 * 1000 * 1000 * 1000
    };

    for (const [unit, multiplier] of Object.entries(units)) {
        if (str.endsWith(unit)) {
            return parseFloat(str.slice(0, -unit.length)) * multiplier;
        }
    }
    return parseFloat(str);
}

/**
 * Stream pod logs via WebSocket
 * @param {number} assignmentId - Client K8s assignment ID
 * @param {string} podName - Pod name
 * @param {string} containerName - Container name (optional)
 */
async function startPodLogStream(assignmentId, podName, containerName = null) {
    const streamKey = `${assignmentId}:${podName}`;

    if (activeWatchers.has(`logs:${streamKey}`)) {
        console.log(`[K8sWatcher] Already streaming logs for ${podName}`);
        return;
    }

    console.log(`[K8sWatcher] Starting log stream for pod ${podName}`);

    let lastLogTimestamp = null;

    const logInterval = setInterval(async () => {
        try {
            const result = await ClientK8sService.getPodLogs(assignmentId, podName, {
                container: containerName,
                sinceTime: lastLogTimestamp,
                tailLines: lastLogTimestamp ? null : 100
            });

            if (result.success && result.data) {
                monitoringSocket.emitK8sPodLogs(assignmentId, podName, result.data);
                lastLogTimestamp = new Date().toISOString();
            }
        } catch (error) {
            console.error(`[K8sWatcher] Error streaming logs for ${podName}:`, error.message);
        }
    }, 2000); // Poll logs every 2 seconds

    activeWatchers.set(`logs:${streamKey}`, {
        interval: logInterval,
        startedAt: new Date()
    });
}

/**
 * Stop pod log stream
 */
function stopPodLogStream(assignmentId, podName) {
    const streamKey = `logs:${assignmentId}:${podName}`;
    const watcher = activeWatchers.get(streamKey);
    if (watcher) {
        clearInterval(watcher.interval);
        activeWatchers.delete(streamKey);
        console.log(`[K8sWatcher] Stopped log stream for pod ${podName}`);
    }
}

/**
 * Get active watchers count
 */
function getActiveWatchersCount() {
    return activeWatchers.size;
}

/**
 * Stop all watchers
 */
function stopAllWatchers() {
    activeWatchers.forEach((watcher, key) => {
        clearInterval(watcher.interval);
    });
    activeWatchers.clear();
    console.log('[K8sWatcher] Stopped all watchers');
}

module.exports = {
    startWatching,
    stopWatching,
    startPodLogStream,
    stopPodLogStream,
    getActiveWatchersCount,
    stopAllWatchers
};
