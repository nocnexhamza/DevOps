/**
 * Client Kubernetes Routes
 * Routes for client-facing K8s operations
 */

const express = require('express');
const router = express.Router();
const clientK8sController = require('../controllers/client/clientK8sController');
const { hasK8sAssignment, hasK8sFeature, validateNamespaceAccess } = require('../middleware/k8sAuth');

// All routes require active K8s assignment
router.use(hasK8sAssignment);

// ==================== DASHBOARD ====================
router.get('/', clientK8sController.dashboard);

// ==================== PODS ====================
router.get('/pods', clientK8sController.pods);
router.get('/pods/:name', clientK8sController.podDetail);
router.get('/pods/:name/logs', hasK8sFeature('log_streaming'), clientK8sController.podLogs);
router.post('/pods/:name/delete', clientK8sController.podDelete);

// ==================== DEPLOYMENTS ====================
router.get('/deployments', clientK8sController.deployments);
router.post('/deployments/:name/scale', clientK8sController.scaleDeployment);
router.post('/deployments/:name/delete', clientK8sController.deploymentDelete);

// ==================== SERVICES ====================
router.get('/services', clientK8sController.services);
router.post('/services/:name/delete', clientK8sController.serviceDelete);

// ==================== DEPLOY ====================
router.get('/deploy', clientK8sController.deploy);
router.post('/deploy/template', clientK8sController.deployFromTemplate);
router.post('/deploy/yaml', clientK8sController.deployFromYaml);

// ==================== EVENTS & METRICS ====================
router.get('/events', clientK8sController.events);
router.get('/metrics', hasK8sFeature('metrics_access'), clientK8sController.metrics);

// ==================== ACCESS ====================
router.get('/access', clientK8sController.access);
router.get('/access/kubeconfig', hasK8sFeature('kubectl_access'), clientK8sController.downloadKubeconfig);

// ==================== API ENDPOINTS ====================
router.get('/api/pods', clientK8sController.apiPods);
router.get('/api/deployments', clientK8sController.apiDeployments);
router.get('/api/services', clientK8sController.apiServices);
router.get('/api/events', clientK8sController.apiEvents);
router.get('/api/usage', clientK8sController.apiUsage);

// ==================== REAL-TIME WEBSOCKET ====================
router.post('/api/watch/start', clientK8sController.startWatch);
router.post('/api/watch/stop', clientK8sController.stopWatch);
router.post('/api/logs/stream/start', hasK8sFeature('log_streaming'), clientK8sController.startLogStream);
router.post('/api/logs/stream/stop', clientK8sController.stopLogStream);

// ==================== POD TERMINAL (kubectl exec) ====================
router.get('/pods/:name/terminal', hasK8sFeature('web_terminal'), clientK8sController.podTerminal);

// ==================== BACKUPS ====================
router.get('/backups', clientK8sController.backups);
router.post('/backups/create', clientK8sController.createBackup);
router.get('/backups/:id', clientK8sController.backupDetail);
router.post('/backups/:id/restore', clientK8sController.restoreBackup);
router.get('/backups/:id/download', clientK8sController.downloadBackup);
router.delete('/backups/:id', clientK8sController.deleteBackup);
router.post('/backups/schedule', clientK8sController.configureBackupSchedule);

// ==================== APP TEMPLATES ====================
router.get('/templates', clientK8sController.templates);
router.get('/templates/history', clientK8sController.deploymentHistory);
router.get('/templates/:slug', clientK8sController.templateDetail);
router.post('/templates/:slug/deploy', clientK8sController.deployTemplate);

module.exports = router;
