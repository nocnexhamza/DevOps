const { Server } = require('socket.io');
const db = require('../config/database');

let io = null;

/**
 * Initialize Socket.io server for real-time monitoring updates
 * @param {http.Server} server - HTTP server instance
 * @returns {Server} Socket.io server instance
 */
function init(server) {
    io = new Server(server, {
        cors: {
            origin: '*',
            methods: ['GET', 'POST']
        },
        path: '/socket.io'
    });

    io.on('connection', (socket) => {
        console.log(`[Socket.io] Client connected: ${socket.id}`);

        // Join environment room for targeted updates
        socket.on('join:environment', async (envId) => {
            socket.join(`env:${envId}`);
            console.log(`[Socket.io] Socket ${socket.id} joined environment: ${envId}`);
        });

        // Join client room for all their environments
        socket.on('join:client', async (clientId) => {
            socket.join(`client:${clientId}`);
            console.log(`[Socket.io] Socket ${socket.id} joined client room: ${clientId}`);
        });

        // Join admin room for global monitoring
        socket.on('join:admin', () => {
            socket.join('admin:monitoring');
            console.log(`[Socket.io] Socket ${socket.id} joined admin monitoring room`);
        });

        // Join K8s cluster room for installation progress
        socket.on('join:k8s:cluster', (clusterId) => {
            socket.join(`k8s:cluster:${clusterId}`);
            console.log(`[Socket.io] Socket ${socket.id} joined K8s cluster room: ${clusterId}`);
        });

        // Leave K8s cluster room
        socket.on('leave:k8s:cluster', (clusterId) => {
            socket.leave(`k8s:cluster:${clusterId}`);
            console.log(`[Socket.io] Socket ${socket.id} left K8s cluster room: ${clusterId}`);
        });

        // Join K8s client assignment room (for namespace updates)
        socket.on('join:k8s:assignment', (assignmentId) => {
            socket.join(`k8s:assignment:${assignmentId}`);
            console.log(`[Socket.io] Socket ${socket.id} joined K8s assignment room: ${assignmentId}`);
        });

        // Leave K8s client assignment room
        socket.on('leave:k8s:assignment', (assignmentId) => {
            socket.leave(`k8s:assignment:${assignmentId}`);
            console.log(`[Socket.io] Socket ${socket.id} left K8s assignment room: ${assignmentId}`);
        });

        // Join K8s pod logs stream
        socket.on('join:k8s:pod:logs', (data) => {
            const { assignmentId, podName } = data;
            socket.join(`k8s:pod:logs:${assignmentId}:${podName}`);
            console.log(`[Socket.io] Socket ${socket.id} joined K8s pod logs: ${podName}`);
        });

        // Leave K8s pod logs stream
        socket.on('leave:k8s:pod:logs', (data) => {
            const { assignmentId, podName } = data;
            socket.leave(`k8s:pod:logs:${assignmentId}:${podName}`);
            console.log(`[Socket.io] Socket ${socket.id} left K8s pod logs: ${podName}`);
        });

        // Request container status refresh
        socket.on('container:refresh', async (data) => {
            const { envId } = data;
            // Emit back to request a refresh from the service
            io.to(`env:${envId}`).emit('container:refreshing', { envId });
        });

        // Request logs streaming
        socket.on('logs:start', (data) => {
            const { containerId, envId } = data;
            socket.join(`logs:${containerId}`);
            console.log(`[Socket.io] Socket ${socket.id} started log stream for container: ${containerId}`);
        });

        socket.on('logs:stop', (data) => {
            const { containerId } = data;
            socket.leave(`logs:${containerId}`);
            console.log(`[Socket.io] Socket ${socket.id} stopped log stream for container: ${containerId}`);
        });

        socket.on('disconnect', () => {
            console.log(`[Socket.io] Client disconnected: ${socket.id}`);
        });

        socket.on('error', (error) => {
            console.error(`[Socket.io] Socket error for ${socket.id}:`, error);
        });
    });

    console.log('[Socket.io] Monitoring socket server initialized');
    return io;
}

/**
 * Get the Socket.io instance
 * @returns {Server|null} Socket.io server instance
 */
function getIO() {
    return io;
}

/**
 * Emit container status update to a specific environment
 * @param {number} envId - Environment ID
 * @param {object} containers - Container status data
 */
function emitContainerStatus(envId, containers) {
    if (io) {
        io.to(`env:${envId}`).emit('container:status', {
            envId,
            containers,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit container action result
 * @param {number} envId - Environment ID
 * @param {string} containerId - Container ID
 * @param {string} action - Action performed (start, stop, restart)
 * @param {boolean} success - Whether action succeeded
 * @param {string} message - Result message
 */
function emitContainerAction(envId, containerId, action, success, message) {
    if (io) {
        io.to(`env:${envId}`).emit('container:action', {
            containerId,
            action,
            success,
            message,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit deployment status update
 * @param {number} envId - Environment ID
 * @param {number} deploymentId - Deployment ID
 * @param {string} status - Deployment status
 * @param {number} progress - Progress percentage (0-100)
 * @param {string} message - Status message
 */
function emitDeploymentStatus(envId, deploymentId, status, progress, message) {
    if (io) {
        io.to(`env:${envId}`).emit('deployment:status', {
            deploymentId,
            status,
            progress,
            message,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit real-time metrics update
 * @param {number} envId - Environment ID
 * @param {object} metrics - Metrics data (cpu, memory, network)
 */
function emitMetrics(envId, metrics) {
    if (io) {
        io.to(`env:${envId}`).emit('metrics:update', {
            envId,
            metrics,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit container logs
 * @param {string} containerId - Container ID
 * @param {string} logs - Log content
 */
function emitLogs(containerId, logs) {
    if (io) {
        io.to(`logs:${containerId}`).emit('logs:data', {
            containerId,
            logs,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit alert notification to admin
 * @param {object} alert - Alert data
 */
function emitAlert(alert) {
    if (io) {
        io.to('admin:monitoring').emit('alert:new', {
            alert,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit service health status update to admin
 * @param {object} services - Service health data
 */
function emitServiceHealth(services) {
    if (io) {
        io.to('admin:monitoring').emit('services:health', {
            services,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Broadcast to all clients in an environment
 * @param {number} envId - Environment ID
 * @param {string} event - Event name
 * @param {object} data - Event data
 */
function broadcastToEnvironment(envId, event, data) {
    if (io) {
        io.to(`env:${envId}`).emit(event, {
            ...data,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Broadcast to a specific client
 * @param {number} clientId - Client ID
 * @param {string} event - Event name
 * @param {object} data - Event data
 */
function broadcastToClient(clientId, event, data) {
    if (io) {
        io.to(`client:${clientId}`).emit(event, {
            ...data,
            timestamp: new Date().toISOString()
        });
    }
}

// ==================== K8S INSTALLATION PROGRESS ====================

/**
 * Emit K8s cluster installation progress
 * @param {number} clusterId - Cluster ID
 * @param {object} progress - Progress data
 */
function emitK8sInstallProgress(clusterId, progress) {
    if (io) {
        io.to(`k8s:cluster:${clusterId}`).emit('k8s:install:progress', {
            clusterId,
            ...progress,
            timestamp: new Date().toISOString()
        });
        // Also emit to admin room
        io.to('admin:monitoring').emit('k8s:install:progress', {
            clusterId,
            ...progress,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit K8s node installation progress
 * @param {number} clusterId - Cluster ID
 * @param {number} nodeId - Node ID
 * @param {object} progress - Progress data
 */
function emitK8sNodeProgress(clusterId, nodeId, progress) {
    if (io) {
        io.to(`k8s:cluster:${clusterId}`).emit('k8s:node:progress', {
            clusterId,
            nodeId,
            ...progress,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit K8s installation completed
 * @param {number} clusterId - Cluster ID
 * @param {boolean} success - Whether installation succeeded
 * @param {string} message - Result message
 */
function emitK8sInstallComplete(clusterId, success, message) {
    if (io) {
        io.to(`k8s:cluster:${clusterId}`).emit('k8s:install:complete', {
            clusterId,
            success,
            message,
            timestamp: new Date().toISOString()
        });
        io.to('admin:monitoring').emit('k8s:install:complete', {
            clusterId,
            success,
            message,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit K8s installation log output
 * @param {number} clusterId - Cluster ID
 * @param {string} output - Log output
 * @param {string} type - Output type (stdout, stderr, info)
 */
function emitK8sInstallLog(clusterId, output, type = 'stdout') {
    if (io) {
        io.to(`k8s:cluster:${clusterId}`).emit('k8s:install:log', {
            clusterId,
            output,
            type,
            timestamp: new Date().toISOString()
        });
    }
}

// ==================== K8S CLIENT NAMESPACE EVENTS ====================

/**
 * Emit K8s pod status update to client namespace
 * @param {number} assignmentId - Client K8s assignment ID
 * @param {object} podData - Pod status data
 */
function emitK8sPodStatus(assignmentId, podData) {
    if (io) {
        io.to(`k8s:assignment:${assignmentId}`).emit('k8s:pod:status', {
            assignmentId,
            pod: podData,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit K8s pods list update
 * @param {number} assignmentId - Client K8s assignment ID
 * @param {array} pods - Array of pod data
 */
function emitK8sPodsUpdate(assignmentId, pods) {
    if (io) {
        io.to(`k8s:assignment:${assignmentId}`).emit('k8s:pods:update', {
            assignmentId,
            pods,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit K8s deployment status update
 * @param {number} assignmentId - Client K8s assignment ID
 * @param {object} deployment - Deployment data
 */
function emitK8sDeploymentStatus(assignmentId, deployment) {
    if (io) {
        io.to(`k8s:assignment:${assignmentId}`).emit('k8s:deployment:status', {
            assignmentId,
            deployment,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit K8s deployments list update
 * @param {number} assignmentId - Client K8s assignment ID
 * @param {array} deployments - Array of deployment data
 */
function emitK8sDeploymentsUpdate(assignmentId, deployments) {
    if (io) {
        io.to(`k8s:assignment:${assignmentId}`).emit('k8s:deployments:update', {
            assignmentId,
            deployments,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit K8s event (pod created, deleted, warning, etc.)
 * @param {number} assignmentId - Client K8s assignment ID
 * @param {object} event - K8s event data
 */
function emitK8sEvent(assignmentId, event) {
    if (io) {
        io.to(`k8s:assignment:${assignmentId}`).emit('k8s:event', {
            assignmentId,
            event,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit K8s namespace resource usage
 * @param {number} assignmentId - Client K8s assignment ID
 * @param {object} usage - Resource usage data (cpu, memory, pods count)
 */
function emitK8sResourceUsage(assignmentId, usage) {
    if (io) {
        io.to(`k8s:assignment:${assignmentId}`).emit('k8s:resources:usage', {
            assignmentId,
            usage,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit K8s pod logs
 * @param {number} assignmentId - Client K8s assignment ID
 * @param {string} podName - Pod name
 * @param {string} logs - Log content
 */
function emitK8sPodLogs(assignmentId, podName, logs) {
    if (io) {
        io.to(`k8s:pod:logs:${assignmentId}:${podName}`).emit('k8s:pod:logs', {
            assignmentId,
            podName,
            logs,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * Emit K8s services update
 * @param {number} assignmentId - Client K8s assignment ID
 * @param {array} services - Array of service data
 */
function emitK8sServicesUpdate(assignmentId, services) {
    if (io) {
        io.to(`k8s:assignment:${assignmentId}`).emit('k8s:services:update', {
            assignmentId,
            services,
            timestamp: new Date().toISOString()
        });
    }
}

module.exports = {
    init,
    getIO,
    emitContainerStatus,
    emitContainerAction,
    emitDeploymentStatus,
    emitMetrics,
    emitLogs,
    emitAlert,
    emitServiceHealth,
    broadcastToEnvironment,
    broadcastToClient,
    // K8s installation
    emitK8sInstallProgress,
    emitK8sNodeProgress,
    emitK8sInstallComplete,
    emitK8sInstallLog,
    // K8s client namespace events
    emitK8sPodStatus,
    emitK8sPodsUpdate,
    emitK8sDeploymentStatus,
    emitK8sDeploymentsUpdate,
    emitK8sEvent,
    emitK8sResourceUsage,
    emitK8sPodLogs,
    emitK8sServicesUpdate
};
