# DevOps Monitoring System - Implementation Phases
## Code0.space Platform Integration

**Created:** December 2024
**Approach:** Hybrid Integration (Portainer + Grafana + Custom Dashboard)
**Goal:** Unified monitoring with SSO for admin and client areas

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Code0.space Platform                             │
│                    (Node.js + Express + MySQL)                           │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│   ┌──────────────┐    ┌──────────────┐    ┌──────────────┐              │
│   │    Admin     │    │    Client    │    │    Public    │              │
│   │    Panel     │    │    Portal    │    │   Website    │              │
│   └──────┬───────┘    └──────┬───────┘    └──────────────┘              │
│          │                   │                                           │
│          ▼                   ▼                                           │
│   ┌─────────────────────────────────────────────────────────┐           │
│   │              Monitoring Module (NEW)                     │           │
│   │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐      │           │
│   │  │  Dashboard  │  │ Containers  │  │   Metrics   │      │           │
│   │  │  (Custom)   │  │ (Portainer) │  │  (Grafana)  │      │           │
│   │  └─────────────┘  └─────────────┘  └─────────────┘      │           │
│   └─────────────────────────────────────────────────────────┘           │
│                              │                                           │
├──────────────────────────────┼───────────────────────────────────────────┤
│                              ▼                                           │
│   ┌─────────────────────────────────────────────────────────┐           │
│   │                    SSO Auth Layer                        │           │
│   │         (Auto-login to Portainer & Grafana)              │           │
│   └─────────────────────────────────────────────────────────┘           │
│                              │                                           │
└──────────────────────────────┼───────────────────────────────────────────┘
                               │
        ┌──────────────────────┼──────────────────────┐
        ▼                      ▼                      ▼
┌───────────────┐    ┌─────────────────┐    ┌───────────────┐
│   Portainer   │    │ Grafana+Prometheus │  │    Docker     │
│   (Port 9000) │    │   (Port 3001)    │    │   Containers  │
└───────────────┘    └─────────────────┘    └───────────────┘
```

---

## Phase 1: Infrastructure Setup (Docker Containers)
**Estimated Time:** 30 minutes
**Status:** NOT STARTED

### 1.1 Create Docker Compose File

**File:** `/home/hamza/Desktop/project/docker/monitoring-stack.yml`

```yaml
version: '3.8'

services:
  # Portainer - Container Management
  portainer:
    image: portainer/portainer-ce:latest
    container_name: code0_portainer
    restart: always
    ports:
      - "9000:9000"
      - "9443:9443"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - portainer_data:/data
    environment:
      - PORTAINER_ADMIN_PASSWORD=${PORTAINER_ADMIN_PASSWORD}
    networks:
      - monitoring

  # Prometheus - Metrics Collection
  prometheus:
    image: prom/prometheus:latest
    container_name: code0_prometheus
    restart: always
    ports:
      - "9090:9090"
    volumes:
      - ./prometheus/prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus_data:/prometheus
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.path=/prometheus'
      - '--web.enable-lifecycle'
    networks:
      - monitoring

  # Grafana - Visualization
  grafana:
    image: grafana/grafana:latest
    container_name: code0_grafana
    restart: always
    ports:
      - "3001:3000"
    volumes:
      - grafana_data:/var/lib/grafana
      - ./grafana/provisioning:/etc/grafana/provisioning
    environment:
      - GF_SECURITY_ADMIN_USER=${GRAFANA_ADMIN_USER}
      - GF_SECURITY_ADMIN_PASSWORD=${GRAFANA_ADMIN_PASSWORD}
      - GF_USERS_ALLOW_SIGN_UP=false
      - GF_AUTH_PROXY_ENABLED=true
      - GF_AUTH_PROXY_HEADER_NAME=X-WEBAUTH-USER
      - GF_AUTH_PROXY_HEADER_PROPERTY=username
      - GF_AUTH_PROXY_AUTO_SIGN_UP=true
      - GF_SERVER_ROOT_URL=http://localhost:3000/monitoring/grafana
    networks:
      - monitoring

  # Node Exporter - Host Metrics
  node-exporter:
    image: prom/node-exporter:latest
    container_name: code0_node_exporter
    restart: always
    ports:
      - "9100:9100"
    volumes:
      - /proc:/host/proc:ro
      - /sys:/host/sys:ro
      - /:/rootfs:ro
    command:
      - '--path.procfs=/host/proc'
      - '--path.sysfs=/host/sys'
      - '--path.rootfs=/rootfs'
    networks:
      - monitoring

  # cAdvisor - Container Metrics
  cadvisor:
    image: gcr.io/cadvisor/cadvisor:latest
    container_name: code0_cadvisor
    restart: always
    ports:
      - "8080:8080"
    volumes:
      - /:/rootfs:ro
      - /var/run:/var/run:ro
      - /sys:/sys:ro
      - /var/lib/docker/:/var/lib/docker:ro
    networks:
      - monitoring

volumes:
  portainer_data:
  prometheus_data:
  grafana_data:

networks:
  monitoring:
    driver: bridge
```

### 1.2 Prometheus Configuration

**File:** `/home/hamza/Desktop/project/docker/prometheus/prometheus.yml`

```yaml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

alerting:
  alertmanagers:
    - static_configs:
        - targets: []

scrape_configs:
  - job_name: 'prometheus'
    static_configs:
      - targets: ['localhost:9090']

  - job_name: 'node-exporter'
    static_configs:
      - targets: ['node-exporter:9100']

  - job_name: 'cadvisor'
    static_configs:
      - targets: ['cadvisor:8080']

  - job_name: 'docker'
    static_configs:
      - targets: ['host.docker.internal:9323']
```

### 1.3 Environment Variables

**File:** `/home/hamza/Desktop/project/docker/.env`

```bash
# Portainer
PORTAINER_ADMIN_PASSWORD=your_secure_password_here

# Grafana
GRAFANA_ADMIN_USER=admin
GRAFANA_ADMIN_PASSWORD=your_secure_password_here

# Database (for monitoring tables)
MYSQL_HOST=localhost
MYSQL_DATABASE=code0space_db
```

### 1.4 Deployment Commands

```bash
# Navigate to docker directory
cd /home/hamza/Desktop/project/docker

# Create required directories
mkdir -p prometheus grafana/provisioning/dashboards grafana/provisioning/datasources

# Start the monitoring stack
docker-compose -f monitoring-stack.yml up -d

# Verify containers are running
docker ps

# Check logs if needed
docker logs code0_portainer
docker logs code0_grafana
docker logs code0_prometheus
```

---

## Phase 2: Database Schema
**Estimated Time:** 15 minutes
**Status:** NOT STARTED

### 2.1 Migration File

**File:** `/home/hamza/Desktop/project/database/migrations/phase4_monitoring.sql`

```sql
-- =====================================================
-- PHASE 4: DEVOPS MONITORING TABLES
-- =====================================================

-- 1. Monitoring Configuration (Portainer/Grafana connections)
CREATE TABLE IF NOT EXISTS monitoring_config (
    id INT AUTO_INCREMENT PRIMARY KEY,
    service_name ENUM('portainer', 'grafana', 'prometheus') NOT NULL,
    api_url VARCHAR(255) NOT NULL,
    api_username VARCHAR(100),
    api_password_encrypted TEXT,
    api_token_encrypted TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    last_health_check DATETIME,
    health_status ENUM('healthy', 'unhealthy', 'unknown') DEFAULT 'unknown',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Client Environments (Links clients to their monitoring resources)
CREATE TABLE IF NOT EXISTS client_environments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    client_id INT NOT NULL,
    environment_name VARCHAR(100) NOT NULL,
    environment_type ENUM('development', 'staging', 'production') DEFAULT 'development',

    -- Portainer Access
    portainer_endpoint_id INT,
    portainer_user_id INT,
    portainer_team_id INT,
    portainer_stack_id INT,

    -- Grafana Access
    grafana_org_id INT,
    grafana_user_id INT,
    grafana_folder_uid VARCHAR(50),

    -- Resource Limits
    cpu_limit VARCHAR(20) DEFAULT '1',
    memory_limit VARCHAR(20) DEFAULT '512M',
    storage_limit VARCHAR(20) DEFAULT '5G',
    container_limit INT DEFAULT 5,

    -- Status
    status ENUM('active', 'suspended', 'pending') DEFAULT 'pending',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_client_env (client_id, environment_name)
);

-- 3. Client Containers (Track containers per client)
CREATE TABLE IF NOT EXISTS client_containers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    environment_id INT NOT NULL,
    container_id VARCHAR(64) NOT NULL,
    container_name VARCHAR(255) NOT NULL,
    image VARCHAR(255),
    status ENUM('running', 'stopped', 'paused', 'restarting', 'exited', 'dead') DEFAULT 'stopped',
    ports JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_status_check DATETIME,

    FOREIGN KEY (environment_id) REFERENCES client_environments(id) ON DELETE CASCADE,
    INDEX idx_container_id (container_id)
);

-- 4. Deployment Templates (Pre-configured stacks for one-click deploy)
CREATE TABLE IF NOT EXISTS deployment_templates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    category VARCHAR(50),
    docker_compose TEXT NOT NULL,
    environment_variables JSON,
    required_resources JSON,
    icon VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Client Deployments (History of deployments)
CREATE TABLE IF NOT EXISTS client_deployments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    environment_id INT NOT NULL,
    template_id INT,
    deployment_name VARCHAR(100) NOT NULL,
    docker_compose TEXT,
    environment_variables JSON,
    status ENUM('pending', 'deploying', 'running', 'failed', 'stopped', 'removed') DEFAULT 'pending',
    deployed_by INT,
    error_message TEXT,
    started_at DATETIME,
    completed_at DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (environment_id) REFERENCES client_environments(id) ON DELETE CASCADE,
    FOREIGN KEY (template_id) REFERENCES deployment_templates(id) ON DELETE SET NULL,
    FOREIGN KEY (deployed_by) REFERENCES users(id) ON DELETE SET NULL
);

-- 6. Alert Rules
CREATE TABLE IF NOT EXISTS monitoring_alert_rules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    environment_id INT,
    metric_type ENUM('cpu', 'memory', 'disk', 'network', 'container_status', 'custom') NOT NULL,
    metric_query VARCHAR(500),
    operator ENUM('gt', 'lt', 'eq', 'ne', 'gte', 'lte') NOT NULL,
    threshold DECIMAL(10,2) NOT NULL,
    duration_seconds INT DEFAULT 300,
    severity ENUM('critical', 'warning', 'info') DEFAULT 'warning',
    notification_channels JSON,
    is_active BOOLEAN DEFAULT TRUE,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (environment_id) REFERENCES client_environments(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- 7. Alert Incidents
CREATE TABLE IF NOT EXISTS monitoring_alert_incidents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    rule_id INT NOT NULL,
    environment_id INT,
    container_id VARCHAR(64),
    triggered_value DECIMAL(10,2),
    status ENUM('firing', 'acknowledged', 'resolved') DEFAULT 'firing',
    triggered_at DATETIME NOT NULL,
    acknowledged_at DATETIME,
    acknowledged_by INT,
    resolved_at DATETIME,
    notes TEXT,

    FOREIGN KEY (rule_id) REFERENCES monitoring_alert_rules(id) ON DELETE CASCADE,
    FOREIGN KEY (environment_id) REFERENCES client_environments(id) ON DELETE CASCADE,
    INDEX idx_alert_status (status, triggered_at)
);

-- 8. Resource Usage Logs (For billing/cost tracking)
CREATE TABLE IF NOT EXISTS resource_usage_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    environment_id INT NOT NULL,
    container_id VARCHAR(64),
    cpu_usage DECIMAL(5,2),
    memory_usage BIGINT,
    memory_limit BIGINT,
    network_rx BIGINT,
    network_tx BIGINT,
    disk_read BIGINT,
    disk_write BIGINT,
    recorded_at DATETIME NOT NULL,

    FOREIGN KEY (environment_id) REFERENCES client_environments(id) ON DELETE CASCADE,
    INDEX idx_usage_time (environment_id, recorded_at)
);

-- 9. SSO Tokens (For auto-login to Portainer/Grafana)
CREATE TABLE IF NOT EXISTS monitoring_sso_tokens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    service_name ENUM('portainer', 'grafana') NOT NULL,
    access_token TEXT,
    refresh_token TEXT,
    expires_at DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_service (user_id, service_name)
);

-- =====================================================
-- INSERT DEFAULT DATA
-- =====================================================

-- Default monitoring configuration (update with real values)
INSERT INTO monitoring_config (service_name, api_url, api_username, is_active) VALUES
('portainer', 'http://localhost:9000', 'admin', TRUE),
('grafana', 'http://localhost:3001', 'admin', TRUE),
('prometheus', 'http://localhost:9090', NULL, TRUE);

-- Default deployment templates
INSERT INTO deployment_templates (name, description, category, docker_compose, icon, is_active) VALUES
('WordPress', 'WordPress with MySQL database', 'CMS',
'version: "3.8"\nservices:\n  wordpress:\n    image: wordpress:latest\n    ports:\n      - "8080:80"\n    environment:\n      WORDPRESS_DB_HOST: db\n      WORDPRESS_DB_USER: wordpress\n      WORDPRESS_DB_PASSWORD: ${DB_PASSWORD}\n      WORDPRESS_DB_NAME: wordpress\n    volumes:\n      - wordpress_data:/var/www/html\n  db:\n    image: mysql:5.7\n    environment:\n      MYSQL_DATABASE: wordpress\n      MYSQL_USER: wordpress\n      MYSQL_PASSWORD: ${DB_PASSWORD}\n      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD}\n    volumes:\n      - db_data:/var/lib/mysql\nvolumes:\n  wordpress_data:\n  db_data:',
'fab fa-wordpress', TRUE),

('Node.js App', 'Node.js application with PM2', 'Backend',
'version: "3.8"\nservices:\n  app:\n    image: node:18-alpine\n    working_dir: /app\n    volumes:\n      - ./app:/app\n    ports:\n      - "3000:3000"\n    command: npm start\n    environment:\n      NODE_ENV: production',
'fab fa-node-js', TRUE),

('MySQL Database', 'Standalone MySQL server', 'Database',
'version: "3.8"\nservices:\n  mysql:\n    image: mysql:8.0\n    ports:\n      - "3306:3306"\n    environment:\n      MYSQL_ROOT_PASSWORD: ${ROOT_PASSWORD}\n      MYSQL_DATABASE: ${DB_NAME}\n    volumes:\n      - mysql_data:/var/lib/mysql\nvolumes:\n  mysql_data:',
'fas fa-database', TRUE),

('Redis Cache', 'Redis in-memory cache', 'Cache',
'version: "3.8"\nservices:\n  redis:\n    image: redis:alpine\n    ports:\n      - "6379:6379"\n    volumes:\n      - redis_data:/data\nvolumes:\n  redis_data:',
'fas fa-bolt', TRUE),

('Nginx Proxy', 'Nginx reverse proxy', 'Web Server',
'version: "3.8"\nservices:\n  nginx:\n    image: nginx:alpine\n    ports:\n      - "80:80"\n      - "443:443"\n    volumes:\n      - ./nginx.conf:/etc/nginx/nginx.conf\n      - ./certs:/etc/nginx/certs',
'fas fa-server', TRUE);
```

### 2.2 Run Migration

```bash
mysql -u root -p code0space_db < database/migrations/phase4_monitoring.sql
```

---

## Phase 3: Backend Integration
**Estimated Time:** 2-3 hours
**Status:** NOT STARTED

### 3.1 Portainer Service

**File:** `/home/hamza/Desktop/project/services/portainerService.js`

```javascript
const axios = require('axios');
const db = require('../db');
const { encrypt, decrypt } = require('../utils/encryption');

class PortainerService {
    constructor() {
        this.baseUrl = null;
        this.adminToken = null;
    }

    // Initialize connection from database config
    async init() {
        const [config] = await db.query(
            'SELECT * FROM monitoring_config WHERE service_name = ? AND is_active = TRUE',
            ['portainer']
        );

        if (config.length > 0) {
            this.baseUrl = config[0].api_url;
            if (config[0].api_token_encrypted) {
                this.adminToken = decrypt(config[0].api_token_encrypted);
            }
        }
    }

    // Admin authentication
    async authenticate(username, password) {
        try {
            const response = await axios.post(`${this.baseUrl}/api/auth`, {
                username,
                password
            });
            return response.data.jwt;
        } catch (error) {
            console.error('Portainer auth error:', error.message);
            throw new Error('Failed to authenticate with Portainer');
        }
    }

    // Get all endpoints (Docker hosts)
    async getEndpoints(token) {
        const response = await axios.get(`${this.baseUrl}/api/endpoints`, {
            headers: { 'Authorization': `Bearer ${token || this.adminToken}` }
        });
        return response.data;
    }

    // Get containers for an endpoint
    async getContainers(endpointId, token) {
        const response = await axios.get(
            `${this.baseUrl}/api/endpoints/${endpointId}/docker/containers/json?all=true`,
            { headers: { 'Authorization': `Bearer ${token || this.adminToken}` } }
        );
        return response.data;
    }

    // Get container stats
    async getContainerStats(endpointId, containerId, token) {
        const response = await axios.get(
            `${this.baseUrl}/api/endpoints/${endpointId}/docker/containers/${containerId}/stats?stream=false`,
            { headers: { 'Authorization': `Bearer ${token || this.adminToken}` } }
        );
        return response.data;
    }

    // Start container
    async startContainer(endpointId, containerId, token) {
        await axios.post(
            `${this.baseUrl}/api/endpoints/${endpointId}/docker/containers/${containerId}/start`,
            {},
            { headers: { 'Authorization': `Bearer ${token || this.adminToken}` } }
        );
    }

    // Stop container
    async stopContainer(endpointId, containerId, token) {
        await axios.post(
            `${this.baseUrl}/api/endpoints/${endpointId}/docker/containers/${containerId}/stop`,
            {},
            { headers: { 'Authorization': `Bearer ${token || this.adminToken}` } }
        );
    }

    // Restart container
    async restartContainer(endpointId, containerId, token) {
        await axios.post(
            `${this.baseUrl}/api/endpoints/${endpointId}/docker/containers/${containerId}/restart`,
            {},
            { headers: { 'Authorization': `Bearer ${token || this.adminToken}` } }
        );
    }

    // Get container logs
    async getContainerLogs(endpointId, containerId, token, tail = 100) {
        const response = await axios.get(
            `${this.baseUrl}/api/endpoints/${endpointId}/docker/containers/${containerId}/logs?stdout=true&stderr=true&tail=${tail}`,
            { headers: { 'Authorization': `Bearer ${token || this.adminToken}` } }
        );
        return response.data;
    }

    // Create user in Portainer
    async createUser(username, password, role = 2) {
        const response = await axios.post(
            `${this.baseUrl}/api/users`,
            { username, password, role },
            { headers: { 'Authorization': `Bearer ${this.adminToken}` } }
        );
        return response.data;
    }

    // Create team
    async createTeam(name) {
        const response = await axios.post(
            `${this.baseUrl}/api/teams`,
            { name },
            { headers: { 'Authorization': `Bearer ${this.adminToken}` } }
        );
        return response.data;
    }

    // Assign user to team
    async addUserToTeam(teamId, userId) {
        await axios.put(
            `${this.baseUrl}/api/teams/${teamId}/memberships/${userId}`,
            { role: 2 },
            { headers: { 'Authorization': `Bearer ${this.adminToken}` } }
        );
    }

    // Deploy stack
    async deployStack(endpointId, stackName, composeContent, envVars = [], token) {
        const response = await axios.post(
            `${this.baseUrl}/api/stacks?type=2&method=string&endpointId=${endpointId}`,
            {
                name: stackName,
                stackFileContent: composeContent,
                env: envVars
            },
            { headers: { 'Authorization': `Bearer ${token || this.adminToken}` } }
        );
        return response.data;
    }

    // Health check
    async healthCheck() {
        try {
            const response = await axios.get(`${this.baseUrl}/api/status`);
            return { healthy: true, version: response.data.Version };
        } catch (error) {
            return { healthy: false, error: error.message };
        }
    }
}

module.exports = new PortainerService();
```

### 3.2 Grafana Service

**File:** `/home/hamza/Desktop/project/services/grafanaService.js`

```javascript
const axios = require('axios');
const db = require('../db');
const { decrypt } = require('../utils/encryption');

class GrafanaService {
    constructor() {
        this.baseUrl = null;
        this.adminAuth = null;
    }

    async init() {
        const [config] = await db.query(
            'SELECT * FROM monitoring_config WHERE service_name = ? AND is_active = TRUE',
            ['grafana']
        );

        if (config.length > 0) {
            this.baseUrl = config[0].api_url;
            const password = config[0].api_password_encrypted
                ? decrypt(config[0].api_password_encrypted)
                : 'admin';
            this.adminAuth = Buffer.from(`${config[0].api_username}:${password}`).toString('base64');
        }
    }

    // Get dashboards
    async getDashboards() {
        const response = await axios.get(`${this.baseUrl}/api/search?type=dash-db`, {
            headers: { 'Authorization': `Basic ${this.adminAuth}` }
        });
        return response.data;
    }

    // Get dashboard by UID
    async getDashboard(uid) {
        const response = await axios.get(`${this.baseUrl}/api/dashboards/uid/${uid}`, {
            headers: { 'Authorization': `Basic ${this.adminAuth}` }
        });
        return response.data;
    }

    // Create organization for client
    async createOrg(name) {
        const response = await axios.post(
            `${this.baseUrl}/api/orgs`,
            { name },
            { headers: { 'Authorization': `Basic ${this.adminAuth}` } }
        );
        return response.data;
    }

    // Create user
    async createUser(email, login, password, orgId) {
        const response = await axios.post(
            `${this.baseUrl}/api/admin/users`,
            { email, login, password, OrgId: orgId },
            { headers: { 'Authorization': `Basic ${this.adminAuth}` } }
        );
        return response.data;
    }

    // Get metrics from Prometheus via Grafana
    async queryMetrics(query, start, end, step = '60s') {
        const response = await axios.get(
            `${this.baseUrl}/api/datasources/proxy/1/api/v1/query_range`,
            {
                params: { query, start, end, step },
                headers: { 'Authorization': `Basic ${this.adminAuth}` }
            }
        );
        return response.data;
    }

    // Health check
    async healthCheck() {
        try {
            const response = await axios.get(`${this.baseUrl}/api/health`);
            return { healthy: true, version: response.data.version };
        } catch (error) {
            return { healthy: false, error: error.message };
        }
    }
}

module.exports = new GrafanaService();
```

### 3.3 Monitoring Controller (Admin)

**File:** `/home/hamza/Desktop/project/controllers/monitoringController.js`

```javascript
const db = require('../db');
const portainerService = require('../services/portainerService');
const grafanaService = require('../services/grafanaService');

const monitoringController = {
    // ==================== ADMIN DASHBOARD ====================

    dashboard: async (req, res) => {
        try {
            // Initialize services
            await portainerService.init();
            await grafanaService.init();

            // Get health status
            const portainerHealth = await portainerService.healthCheck();
            const grafanaHealth = await grafanaService.healthCheck();

            // Get statistics
            const [envStats] = await db.query(`
                SELECT
                    COUNT(*) as total_environments,
                    SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_environments,
                    SUM(container_limit) as total_container_slots
                FROM client_environments
            `);

            const [alertStats] = await db.query(`
                SELECT
                    COUNT(*) as total_alerts,
                    SUM(CASE WHEN status = 'firing' THEN 1 ELSE 0 END) as active_alerts
                FROM monitoring_alert_incidents
                WHERE triggered_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)
            `);

            // Get container stats if Portainer is healthy
            let containerStats = { running: 0, stopped: 0, total: 0 };
            if (portainerHealth.healthy) {
                const token = await portainerService.authenticate('admin', process.env.PORTAINER_ADMIN_PASSWORD);
                const endpoints = await portainerService.getEndpoints(token);

                for (const endpoint of endpoints) {
                    const containers = await portainerService.getContainers(endpoint.Id, token);
                    containerStats.total += containers.length;
                    containerStats.running += containers.filter(c => c.State === 'running').length;
                    containerStats.stopped += containers.filter(c => c.State !== 'running').length;
                }
            }

            res.render('admin/monitoring/dashboard', {
                pageTitle: 'Monitoring Dashboard',
                portainerHealth,
                grafanaHealth,
                envStats: envStats[0],
                alertStats: alertStats[0],
                containerStats
            });
        } catch (error) {
            console.error('Monitoring dashboard error:', error);
            req.flash('error', 'Error loading monitoring dashboard');
            res.redirect('/admin/dashboard');
        }
    },

    // ==================== ENVIRONMENTS ====================

    environments: async (req, res) => {
        try {
            const [environments] = await db.query(`
                SELECT ce.*, u.full_name as client_name, u.email as client_email,
                    (SELECT COUNT(*) FROM client_containers WHERE environment_id = ce.id) as container_count
                FROM client_environments ce
                JOIN users u ON ce.client_id = u.id
                ORDER BY ce.created_at DESC
            `);

            const [clients] = await db.query(`
                SELECT id, full_name, email FROM users WHERE role = 'client' ORDER BY full_name
            `);

            res.render('admin/monitoring/environments', {
                pageTitle: 'Client Environments',
                environments,
                clients
            });
        } catch (error) {
            console.error('Environments error:', error);
            req.flash('error', 'Error loading environments');
            res.redirect('/admin/monitoring');
        }
    },

    createEnvironment: async (req, res) => {
        try {
            const { client_id, environment_name, environment_type, cpu_limit, memory_limit, storage_limit, container_limit } = req.body;

            // Create environment record
            const [result] = await db.query(`
                INSERT INTO client_environments
                (client_id, environment_name, environment_type, cpu_limit, memory_limit, storage_limit, container_limit, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'active')
            `, [client_id, environment_name, environment_type, cpu_limit, memory_limit, storage_limit, container_limit]);

            // Create Portainer user and team for client
            await portainerService.init();
            const [client] = await db.query('SELECT * FROM users WHERE id = ?', [client_id]);

            if (client.length > 0) {
                try {
                    const portainerUser = await portainerService.createUser(
                        `client_${client_id}`,
                        require('crypto').randomBytes(16).toString('hex'),
                        2 // Standard user role
                    );

                    const team = await portainerService.createTeam(`client_${client_id}_team`);
                    await portainerService.addUserToTeam(team.Id, portainerUser.Id);

                    // Update environment with Portainer IDs
                    await db.query(`
                        UPDATE client_environments
                        SET portainer_user_id = ?, portainer_team_id = ?
                        WHERE id = ?
                    `, [portainerUser.Id, team.Id, result.insertId]);
                } catch (portainerError) {
                    console.error('Portainer setup error:', portainerError);
                }
            }

            req.flash('success', 'Environment created successfully');
            res.redirect('/admin/monitoring/environments');
        } catch (error) {
            console.error('Create environment error:', error);
            req.flash('error', 'Error creating environment');
            res.redirect('/admin/monitoring/environments');
        }
    },

    // ==================== CONTAINERS ====================

    containers: async (req, res) => {
        try {
            await portainerService.init();
            const health = await portainerService.healthCheck();

            if (!health.healthy) {
                return res.render('admin/monitoring/containers', {
                    pageTitle: 'Containers',
                    error: 'Portainer is not available',
                    containers: [],
                    endpoints: []
                });
            }

            const token = await portainerService.authenticate('admin', process.env.PORTAINER_ADMIN_PASSWORD);
            const endpoints = await portainerService.getEndpoints(token);

            let allContainers = [];
            for (const endpoint of endpoints) {
                const containers = await portainerService.getContainers(endpoint.Id, token);
                allContainers = allContainers.concat(
                    containers.map(c => ({
                        ...c,
                        endpointId: endpoint.Id,
                        endpointName: endpoint.Name
                    }))
                );
            }

            res.render('admin/monitoring/containers', {
                pageTitle: 'Containers',
                containers: allContainers,
                endpoints,
                error: null
            });
        } catch (error) {
            console.error('Containers error:', error);
            res.render('admin/monitoring/containers', {
                pageTitle: 'Containers',
                error: error.message,
                containers: [],
                endpoints: []
            });
        }
    },

    containerAction: async (req, res) => {
        try {
            const { endpointId, containerId, action } = req.body;
            await portainerService.init();
            const token = await portainerService.authenticate('admin', process.env.PORTAINER_ADMIN_PASSWORD);

            switch (action) {
                case 'start':
                    await portainerService.startContainer(endpointId, containerId, token);
                    break;
                case 'stop':
                    await portainerService.stopContainer(endpointId, containerId, token);
                    break;
                case 'restart':
                    await portainerService.restartContainer(endpointId, containerId, token);
                    break;
            }

            req.flash('success', `Container ${action}ed successfully`);
            res.redirect('/admin/monitoring/containers');
        } catch (error) {
            console.error('Container action error:', error);
            req.flash('error', `Failed to ${req.body.action} container`);
            res.redirect('/admin/monitoring/containers');
        }
    },

    // ==================== ALERTS ====================

    alerts: async (req, res) => {
        try {
            const [rules] = await db.query(`
                SELECT mar.*, ce.environment_name, u.full_name as created_by_name
                FROM monitoring_alert_rules mar
                LEFT JOIN client_environments ce ON mar.environment_id = ce.id
                LEFT JOIN users u ON mar.created_by = u.id
                ORDER BY mar.created_at DESC
            `);

            const [incidents] = await db.query(`
                SELECT mai.*, mar.name as rule_name, ce.environment_name
                FROM monitoring_alert_incidents mai
                JOIN monitoring_alert_rules mar ON mai.rule_id = mar.id
                LEFT JOIN client_environments ce ON mai.environment_id = ce.id
                WHERE mai.triggered_at > DATE_SUB(NOW(), INTERVAL 7 DAY)
                ORDER BY mai.triggered_at DESC
                LIMIT 50
            `);

            const [environments] = await db.query('SELECT id, environment_name FROM client_environments');

            res.render('admin/monitoring/alerts', {
                pageTitle: 'Alert Management',
                rules,
                incidents,
                environments
            });
        } catch (error) {
            console.error('Alerts error:', error);
            req.flash('error', 'Error loading alerts');
            res.redirect('/admin/monitoring');
        }
    },

    createAlertRule: async (req, res) => {
        try {
            const { name, description, environment_id, metric_type, operator, threshold, duration_seconds, severity } = req.body;

            await db.query(`
                INSERT INTO monitoring_alert_rules
                (name, description, environment_id, metric_type, operator, threshold, duration_seconds, severity, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [name, description, environment_id || null, metric_type, operator, threshold, duration_seconds, severity, req.session.userId]);

            req.flash('success', 'Alert rule created successfully');
            res.redirect('/admin/monitoring/alerts');
        } catch (error) {
            console.error('Create alert error:', error);
            req.flash('error', 'Error creating alert rule');
            res.redirect('/admin/monitoring/alerts');
        }
    },

    // ==================== TEMPLATES ====================

    templates: async (req, res) => {
        try {
            const [templates] = await db.query('SELECT * FROM deployment_templates ORDER BY category, name');

            res.render('admin/monitoring/templates', {
                pageTitle: 'Deployment Templates',
                templates
            });
        } catch (error) {
            console.error('Templates error:', error);
            req.flash('error', 'Error loading templates');
            res.redirect('/admin/monitoring');
        }
    },

    // ==================== SETTINGS ====================

    settings: async (req, res) => {
        try {
            const [configs] = await db.query('SELECT * FROM monitoring_config');

            res.render('admin/monitoring/settings', {
                pageTitle: 'Monitoring Settings',
                configs
            });
        } catch (error) {
            console.error('Settings error:', error);
            req.flash('error', 'Error loading settings');
            res.redirect('/admin/monitoring');
        }
    },

    updateSettings: async (req, res) => {
        try {
            const { service_name, api_url, api_username, api_password } = req.body;

            await db.query(`
                UPDATE monitoring_config
                SET api_url = ?, api_username = ?,
                    api_password_encrypted = CASE WHEN ? != '' THEN ? ELSE api_password_encrypted END,
                    updated_at = NOW()
                WHERE service_name = ?
            `, [api_url, api_username, api_password, api_password ? require('../utils/encryption').encrypt(api_password) : '', service_name]);

            req.flash('success', 'Settings updated successfully');
            res.redirect('/admin/monitoring/settings');
        } catch (error) {
            console.error('Update settings error:', error);
            req.flash('error', 'Error updating settings');
            res.redirect('/admin/monitoring/settings');
        }
    }
};

module.exports = monitoringController;
```

### 3.4 Monitoring Routes (Admin)

**File:** `/home/hamza/Desktop/project/routes/adminMonitoring.js`

```javascript
const express = require('express');
const router = express.Router();
const monitoringController = require('../controllers/monitoringController');
const { isAdmin } = require('../middleware/auth');

// All routes require admin authentication
router.use(isAdmin);

// Dashboard
router.get('/', monitoringController.dashboard);
router.get('/dashboard', monitoringController.dashboard);

// Environments
router.get('/environments', monitoringController.environments);
router.post('/environments', monitoringController.createEnvironment);
router.post('/environments/:id/update', monitoringController.updateEnvironment);
router.post('/environments/:id/delete', monitoringController.deleteEnvironment);

// Containers
router.get('/containers', monitoringController.containers);
router.post('/containers/action', monitoringController.containerAction);
router.get('/containers/:endpointId/:containerId/logs', monitoringController.containerLogs);
router.get('/containers/:endpointId/:containerId/stats', monitoringController.containerStats);

// Alerts
router.get('/alerts', monitoringController.alerts);
router.post('/alerts', monitoringController.createAlertRule);
router.post('/alerts/:id/update', monitoringController.updateAlertRule);
router.post('/alerts/:id/delete', monitoringController.deleteAlertRule);
router.post('/alerts/incidents/:id/acknowledge', monitoringController.acknowledgeAlert);
router.post('/alerts/incidents/:id/resolve', monitoringController.resolveAlert);

// Templates
router.get('/templates', monitoringController.templates);
router.post('/templates', monitoringController.createTemplate);
router.post('/templates/:id/update', monitoringController.updateTemplate);
router.post('/templates/:id/delete', monitoringController.deleteTemplate);

// Settings
router.get('/settings', monitoringController.settings);
router.post('/settings', monitoringController.updateSettings);
router.post('/settings/test-connection', monitoringController.testConnection);

module.exports = router;
```

---

## Phase 4: Admin Views
**Estimated Time:** 3-4 hours
**Status:** NOT STARTED

### 4.1 Files to Create

```
/views/admin/monitoring/
├── dashboard.ejs       → Main monitoring overview
├── environments.ejs    → Client environment management
├── containers.ejs      → Container listing and actions
├── alerts.ejs          → Alert rules and incidents
├── templates.ejs       → Deployment templates
├── settings.ejs        → Portainer/Grafana configuration
└── partials/
    ├── container-card.ejs
    ├── environment-modal.ejs
    └── alert-modal.ejs
```

### 4.2 Dashboard View Structure

```html
<!-- Key sections for dashboard.ejs -->
1. Health Status Cards (Portainer, Grafana, Prometheus)
2. Quick Stats (Environments, Containers, Active Alerts)
3. Container Status Chart (Running vs Stopped)
4. Recent Alerts Table
5. Resource Usage Graphs (if Grafana available)
6. Quick Actions (Add Environment, View Containers, etc.)
```

---

## Phase 5: Client Monitoring Views
**Estimated Time:** 2-3 hours
**Status:** NOT STARTED

### 5.1 Files to Create

```
/views/client/monitoring/
├── dashboard.ejs       → Client's environment overview
├── containers.ejs      → Their containers only
├── logs.ejs            → Container logs viewer
├── deploy.ejs          → Deploy from templates
├── metrics.ejs         → Resource usage graphs
└── deployments.ejs     → Deployment history
```

### 5.2 Client Controller Methods

```javascript
// Add to clientController.js
monitoringDashboard    → Client's environment status
monitoringContainers   → List client's containers
monitoringLogs         → View container logs
monitoringDeploy       → Deploy from template
monitoringMetrics      → Resource usage data
containerAction        → Start/Stop/Restart (their containers only)
```

---

## Phase 6: Real-time Updates (Socket.io)
**Estimated Time:** 1-2 hours
**Status:** NOT STARTED

### 6.1 Events to Implement

```javascript
// Server → Client events
'container:status'     → Container state changes
'metrics:update'       → Live resource metrics
'alert:triggered'      → New alert notification
'deployment:progress'  → Deployment status updates
'logs:stream'          → Real-time log streaming
```

### 6.2 Implementation

```javascript
// In server.js - add to existing Socket.io setup
io.on('connection', (socket) => {
    // Join room based on user role
    if (socket.user.role === 'admin') {
        socket.join('admin:monitoring');
    } else {
        socket.join(`client:${socket.user.id}:monitoring`);
    }

    // Subscribe to container logs
    socket.on('logs:subscribe', async ({ endpointId, containerId }) => {
        // Stream logs via Portainer API
    });

    // Subscribe to metrics
    socket.on('metrics:subscribe', async ({ environmentId }) => {
        // Start metrics polling
    });
});
```

---

## Phase 7: Admin Sidebar Update
**Estimated Time:** 15 minutes
**Status:** NOT STARTED

### 7.1 Add Monitoring Section

```html
<!-- Add to /views/admin/partials/admin-sidebar.ejs -->

<!-- After SUPPORT section -->
<div class="menu-divider"></div>
<div class="menu-label">MONITORING</div>

<a href="/admin/monitoring" class="menu-item <%= pageTitle === 'Monitoring Dashboard' ? 'active' : '' %>">
    <i class="fas fa-tachometer-alt"></i>
    <span>Dashboard</span>
</a>
<a href="/admin/monitoring/environments" class="menu-item <%= pageTitle === 'Client Environments' ? 'active' : '' %>">
    <i class="fas fa-layer-group"></i>
    <span>Environments</span>
</a>
<a href="/admin/monitoring/containers" class="menu-item <%= pageTitle === 'Containers' ? 'active' : '' %>">
    <i class="fab fa-docker"></i>
    <span>Containers</span>
</a>
<a href="/admin/monitoring/alerts" class="menu-item <%= pageTitle === 'Alert Management' ? 'active' : '' %>">
    <i class="fas fa-bell"></i>
    <span>Alerts</span>
</a>
<a href="/admin/monitoring/templates" class="menu-item <%= pageTitle === 'Deployment Templates' ? 'active' : '' %>">
    <i class="fas fa-cubes"></i>
    <span>Templates</span>
</a>
<a href="/admin/monitoring/settings" class="menu-item <%= pageTitle === 'Monitoring Settings' ? 'active' : '' %>">
    <i class="fas fa-cog"></i>
    <span>Settings</span>
</a>
```

---

## Phase 8: Client Sidebar Update
**Estimated Time:** 15 minutes
**Status:** NOT STARTED

### 8.1 Add Monitoring Section

```html
<!-- Add to /views/client/partials/client-sidebar.ejs -->

<!-- After My Servers -->
<a href="/client/monitoring" class="menu-item <%= pageTitle.includes('Monitoring') ? 'active' : '' %>">
    <i class="fas fa-chart-line"></i>
    <span>My Environment</span>
</a>
```

---

## Implementation Checklist

### Phase 1: Infrastructure [ ]
- [ ] Create docker directory structure
- [ ] Create docker-compose file
- [ ] Create prometheus config
- [ ] Create .env file
- [ ] Deploy containers
- [ ] Verify all services running

### Phase 2: Database [ ]
- [ ] Create migration file
- [ ] Run migration
- [ ] Verify tables created
- [ ] Verify default data inserted

### Phase 3: Backend [ ]
- [ ] Create portainerService.js
- [ ] Create grafanaService.js
- [ ] Create monitoringController.js
- [ ] Create adminMonitoring.js routes
- [ ] Add routes to server.js
- [ ] Test API connections

### Phase 4: Admin Views [ ]
- [ ] Create dashboard.ejs
- [ ] Create environments.ejs
- [ ] Create containers.ejs
- [ ] Create alerts.ejs
- [ ] Create templates.ejs
- [ ] Create settings.ejs
- [ ] Update admin sidebar

### Phase 5: Client Views [ ]
- [ ] Create client monitoring dashboard
- [ ] Create client containers view
- [ ] Create client logs view
- [ ] Create client deploy view
- [ ] Add client controller methods
- [ ] Add client routes
- [ ] Update client sidebar

### Phase 6: Real-time [ ]
- [ ] Add Socket.io monitoring events
- [ ] Implement container status updates
- [ ] Implement log streaming
- [ ] Implement metrics updates

### Phase 7: Testing [ ]
- [ ] Test admin dashboard
- [ ] Test container actions
- [ ] Test alert creation
- [ ] Test client environment access
- [ ] Test SSO flow

---

## Quick Resume Commands

```bash
# When starting next session, run:
cd /home/hamza/Desktop/project
cat DEVOPS_MONITORING_PHASES.md | head -100

# Check current docker status
docker ps

# Check if monitoring stack is running
docker ps --filter "name=code0_"

# View logs
docker logs code0_portainer
docker logs code0_grafana

# Start monitoring stack (if not running)
cd docker && docker-compose -f monitoring-stack.yml up -d
```

---

## Notes

- Portainer CE is free and sufficient for this use case
- Grafana OSS is free and supports auth proxy
- Consider adding Loki for log aggregation later
- SSL/TLS should be configured for production
- Backup Portainer data volume regularly
