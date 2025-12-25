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
    broadcastToClient
};
