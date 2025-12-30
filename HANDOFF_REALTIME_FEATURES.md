# Handoff: Real-Time WebSocket Features - Kubernetes Portal

## Overview
Implemented real-time WebSocket features for the Kubernetes client portal including live status updates, pod logs streaming, and kubectl exec terminal.

---

## Implementation Status: COMPLETE

### Files Created

| File | Purpose |
|------|---------|
| `/services/k8sWatcherService.js` | Polls K8s clusters and emits WebSocket events for changes |
| `/services/k8sExecService.js` | WebSocket handler for kubectl exec into pods |
| `/views/kube/client/pods/terminal.ejs` | Pod terminal UI with xterm.js |

### Files Modified

| File | Changes |
|------|---------|
| `/services/monitoringSocketService.js` | Added K8s namespace events (pods, deployments, services, logs) |
| `/routes/clientK8s.js` | Added watch start/stop and log streaming routes |
| `/controllers/client/clientK8sController.js` | Added watcher control and pod terminal methods |
| `/server.js` | Integrated K8s exec WebSocket server |

---

## Features Implemented

### 1. Real-Time Status Updates

**Socket.io Events:**
```javascript
// Join assignment room
socket.emit('join:k8s:assignment', assignmentId);

// Listen for events
socket.on('k8s:pods:update', (data) => { /* pods array */ });
socket.on('k8s:pod:status', (data) => { /* single pod change */ });
socket.on('k8s:deployments:update', (data) => { /* deployments array */ });
socket.on('k8s:deployment:status', (data) => { /* deployment progress */ });
socket.on('k8s:services:update', (data) => { /* services array */ });
socket.on('k8s:event', (data) => { /* K8s event (warning, etc.) */ });
socket.on('k8s:resources:usage', (data) => { /* resource usage */ });
```

### 2. Pod Logs Streaming

**Socket.io Events:**
```javascript
// Join pod logs room
socket.emit('join:k8s:pod:logs', { assignmentId, podName });

// Listen for logs
socket.on('k8s:pod:logs', (data) => { /* log content */ });

// Leave when done
socket.emit('leave:k8s:pod:logs', { assignmentId, podName });
```

**API Endpoints:**
```
POST /client/kubernetes/api/logs/stream/start  - Start streaming
POST /client/kubernetes/api/logs/stream/stop   - Stop streaming
```

### 3. kubectl exec Terminal

**WebSocket URL:**
```
ws://{host}/ws/k8s-exec/{assignmentId}/{podName}?container={containerName}
```

**Message Types:**
```javascript
// Client -> Server
{ type: 'auth' }                           // Authenticate
{ type: 'data', data: 'input' }           // Terminal input
{ type: 'resize', rows: 24, cols: 80 }    // Terminal resize
{ type: 'disconnect' }                     // Close session

// Server -> Client
{ type: 'connected' }                      // Ready
{ type: 'data', data: 'output' }          // Terminal output
{ type: 'error', message: '...' }         // Error
{ type: 'disconnected', message: '...' }  // Session ended
```

---

## K8sWatcherService API

```javascript
const K8sWatcherService = require('./services/k8sWatcherService');

// Start watching a namespace
K8sWatcherService.startWatching(assignmentId);

// Stop watching
K8sWatcherService.stopWatching(assignmentId);

// Start pod log streaming
K8sWatcherService.startPodLogStream(assignmentId, podName, containerName);

// Stop log streaming
K8sWatcherService.stopPodLogStream(assignmentId, podName);

// Get active watchers count
K8sWatcherService.getActiveWatchersCount();

// Stop all watchers
K8sWatcherService.stopAllWatchers();
```

---

## MonitoringSocketService Events

### K8s Client Namespace Events (Added)

| Function | Event Name | Description |
|----------|------------|-------------|
| `emitK8sPodStatus()` | `k8s:pod:status` | Single pod status change |
| `emitK8sPodsUpdate()` | `k8s:pods:update` | Full pods list update |
| `emitK8sDeploymentStatus()` | `k8s:deployment:status` | Deployment status change |
| `emitK8sDeploymentsUpdate()` | `k8s:deployments:update` | Full deployments list |
| `emitK8sEvent()` | `k8s:event` | K8s event (warning, error) |
| `emitK8sResourceUsage()` | `k8s:resources:usage` | Namespace resource usage |
| `emitK8sPodLogs()` | `k8s:pod:logs` | Pod log output |
| `emitK8sServicesUpdate()` | `k8s:services:update` | Services list update |

---

## Client Routes

### Watch Control
```
POST /client/kubernetes/api/watch/start    - Start namespace watcher
POST /client/kubernetes/api/watch/stop     - Stop namespace watcher
```

### Log Streaming
```
POST /client/kubernetes/api/logs/stream/start   - Start pod log stream
POST /client/kubernetes/api/logs/stream/stop    - Stop pod log stream
```

### Pod Terminal
```
GET /client/kubernetes/pods/:name/terminal  - Pod terminal page
```

---

## Client-Side Usage Example

### Real-Time Dashboard Updates
```html
<script src="/socket.io/socket.io.js"></script>
<script>
const socket = io();
const assignmentId = <%= assignment.id %>;

// Join assignment room
socket.emit('join:k8s:assignment', assignmentId);

// Start backend watcher
fetch('/client/kubernetes/api/watch/start', { method: 'POST' });

// Listen for updates
socket.on('k8s:pods:update', (data) => {
    updatePodsUI(data.pods);
});

socket.on('k8s:pod:status', (data) => {
    updatePodStatus(data.pod);
    showNotification(`Pod ${data.pod.name} is now ${data.pod.status}`);
});

socket.on('k8s:event', (data) => {
    if (data.event.type === 'Warning') {
        showWarning(data.event.message);
    }
});

// Cleanup on page leave
window.addEventListener('beforeunload', () => {
    fetch('/client/kubernetes/api/watch/stop', { method: 'POST' });
    socket.emit('leave:k8s:assignment', assignmentId);
});
</script>
```

### Pod Logs Streaming
```html
<script>
function startLogStream(podName) {
    // Join logs room
    socket.emit('join:k8s:pod:logs', { assignmentId, podName });

    // Start backend stream
    fetch('/client/kubernetes/api/logs/stream/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ podName })
    });

    // Listen for logs
    socket.on('k8s:pod:logs', (data) => {
        appendLogs(data.logs);
    });
}

function stopLogStream(podName) {
    socket.emit('leave:k8s:pod:logs', { assignmentId, podName });
    fetch('/client/kubernetes/api/logs/stream/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ podName })
    });
}
</script>
```

---

## Poll Intervals

| Feature | Interval |
|---------|----------|
| Namespace watcher (pods, deployments, services) | 5 seconds |
| Pod logs streaming | 2 seconds |

---

## Security Notes

- WebSocket connections require valid session cookie
- K8s exec uses temporary kubeconfig files (deleted after session)
- Exec sessions are logged to `client_k8s_usage_logs`
- Feature access controlled by `hasK8sFeature` middleware

---

## Testing

1. Start server: `npm start`
2. Login as client with K8s assignment
3. Navigate to K8s dashboard: `/client/kubernetes`
4. Open browser console to see WebSocket events
5. Test pod terminal: Click "Terminal" on any running pod

---

**Document Version:** 1.0
**Created:** December 2024
**Status:** Complete
