-- =====================================================
-- PHASE 4: DEVOPS MONITORING TABLES
-- Code0.space Platform
-- =====================================================

-- 1. Monitoring Configuration (Portainer/Grafana/Prometheus connections)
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
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_service (service_name)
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
    portainer_stack_ids JSON,

    -- Grafana Access
    grafana_org_id INT,
    grafana_user_id INT,
    grafana_folder_uid VARCHAR(50),

    -- Resource Limits
    cpu_limit VARCHAR(20) DEFAULT '2',
    memory_limit VARCHAR(20) DEFAULT '2G',
    storage_limit VARCHAR(20) DEFAULT '10G',
    container_limit INT DEFAULT 10,

    -- Status
    status ENUM('active', 'suspended', 'pending', 'deleted') DEFAULT 'pending',
    notes TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_client_env (client_id, environment_name),
    INDEX idx_client_env_status (status),
    INDEX idx_client_env_client (client_id)
);

-- 3. Client Containers (Track containers per client environment)
CREATE TABLE IF NOT EXISTS client_containers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    environment_id INT NOT NULL,
    container_id VARCHAR(64) NOT NULL,
    container_name VARCHAR(255) NOT NULL,
    image VARCHAR(255),
    image_tag VARCHAR(100),
    status ENUM('running', 'stopped', 'paused', 'restarting', 'exited', 'dead', 'created') DEFAULT 'created',
    ports JSON,
    environment_vars JSON,
    labels JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    started_at DATETIME,
    last_status_check DATETIME,

    FOREIGN KEY (environment_id) REFERENCES client_environments(id) ON DELETE CASCADE,
    UNIQUE KEY unique_container (environment_id, container_id),
    INDEX idx_container_status (status),
    INDEX idx_container_env (environment_id)
);

-- 4. Deployment Templates (Pre-configured stacks for one-click deploy)
CREATE TABLE IF NOT EXISTS deployment_templates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    description TEXT,
    category VARCHAR(50),
    docker_compose LONGTEXT NOT NULL,
    environment_variables JSON,
    required_resources JSON,
    icon VARCHAR(50) DEFAULT 'fas fa-cube',
    documentation_url VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    is_featured BOOLEAN DEFAULT FALSE,
    usage_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_template_slug (slug),
    INDEX idx_template_category (category),
    INDEX idx_template_active (is_active)
);

-- 5. Client Deployments (History of deployments)
CREATE TABLE IF NOT EXISTS client_deployments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    environment_id INT NOT NULL,
    template_id INT,
    deployment_name VARCHAR(100) NOT NULL,
    stack_id INT,
    docker_compose LONGTEXT,
    environment_variables JSON,
    status ENUM('pending', 'deploying', 'running', 'failed', 'stopped', 'removed', 'updating') DEFAULT 'pending',
    deployed_by INT,
    error_message TEXT,
    started_at DATETIME,
    completed_at DATETIME,
    stopped_at DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (environment_id) REFERENCES client_environments(id) ON DELETE CASCADE,
    FOREIGN KEY (template_id) REFERENCES deployment_templates(id) ON DELETE SET NULL,
    FOREIGN KEY (deployed_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_deployment_env (environment_id),
    INDEX idx_deployment_status (status)
);

-- 6. Alert Rules
CREATE TABLE IF NOT EXISTS monitoring_alert_rules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    environment_id INT,
    metric_type ENUM('cpu', 'memory', 'disk', 'network', 'container_status', 'response_time', 'custom') NOT NULL,
    metric_query VARCHAR(500),
    operator ENUM('gt', 'lt', 'eq', 'ne', 'gte', 'lte') NOT NULL,
    threshold DECIMAL(10,2) NOT NULL,
    threshold_unit VARCHAR(20),
    duration_seconds INT DEFAULT 300,
    severity ENUM('critical', 'warning', 'info') DEFAULT 'warning',
    notification_channels JSON,
    is_active BOOLEAN DEFAULT TRUE,
    last_triggered DATETIME,
    trigger_count INT DEFAULT 0,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (environment_id) REFERENCES client_environments(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_alert_rule_active (is_active),
    INDEX idx_alert_rule_env (environment_id)
);

-- 7. Alert Incidents
CREATE TABLE IF NOT EXISTS monitoring_alert_incidents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    rule_id INT NOT NULL,
    environment_id INT,
    container_id VARCHAR(64),
    resource_name VARCHAR(255),
    triggered_value DECIMAL(10,2),
    threshold_value DECIMAL(10,2),
    status ENUM('firing', 'acknowledged', 'resolved', 'silenced') DEFAULT 'firing',
    triggered_at DATETIME NOT NULL,
    acknowledged_at DATETIME,
    acknowledged_by INT,
    resolved_at DATETIME,
    resolved_by INT,
    notes TEXT,
    notification_sent BOOLEAN DEFAULT FALSE,

    FOREIGN KEY (rule_id) REFERENCES monitoring_alert_rules(id) ON DELETE CASCADE,
    FOREIGN KEY (environment_id) REFERENCES client_environments(id) ON DELETE CASCADE,
    FOREIGN KEY (acknowledged_by) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_incident_status (status),
    INDEX idx_incident_time (triggered_at),
    INDEX idx_incident_rule (rule_id)
);

-- 8. Resource Usage Logs (For metrics/billing)
CREATE TABLE IF NOT EXISTS resource_usage_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    environment_id INT NOT NULL,
    container_id VARCHAR(64),
    container_name VARCHAR(255),
    cpu_percent DECIMAL(5,2),
    memory_usage BIGINT,
    memory_limit BIGINT,
    memory_percent DECIMAL(5,2),
    network_rx_bytes BIGINT DEFAULT 0,
    network_tx_bytes BIGINT DEFAULT 0,
    disk_read_bytes BIGINT DEFAULT 0,
    disk_write_bytes BIGINT DEFAULT 0,
    recorded_at DATETIME NOT NULL,

    FOREIGN KEY (environment_id) REFERENCES client_environments(id) ON DELETE CASCADE,
    INDEX idx_usage_env_time (environment_id, recorded_at),
    INDEX idx_usage_container (container_id, recorded_at)
) ENGINE=InnoDB;

-- 9. SSO Tokens (For auto-login to Portainer/Grafana)
CREATE TABLE IF NOT EXISTS monitoring_sso_tokens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    service_name ENUM('portainer', 'grafana') NOT NULL,
    service_user_id INT,
    access_token TEXT,
    refresh_token TEXT,
    expires_at DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_service (user_id, service_name)
);

-- 10. Activity Logs for Monitoring Actions
CREATE TABLE IF NOT EXISTS monitoring_activity_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    environment_id INT,
    action_type ENUM('container_start', 'container_stop', 'container_restart', 'deploy', 'undeploy', 'scale', 'config_change', 'alert_ack', 'alert_resolve') NOT NULL,
    resource_type VARCHAR(50),
    resource_id VARCHAR(100),
    resource_name VARCHAR(255),
    details JSON,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (environment_id) REFERENCES client_environments(id) ON DELETE SET NULL,
    INDEX idx_monitoring_log_user (user_id),
    INDEX idx_monitoring_log_env (environment_id),
    INDEX idx_monitoring_log_time (created_at)
);

-- =====================================================
-- INSERT DEFAULT DATA
-- =====================================================

-- Default monitoring configuration
INSERT INTO monitoring_config (service_name, api_url, api_username, is_active, health_status) VALUES
('portainer', 'http://localhost:9000', 'admin', TRUE, 'unknown'),
('grafana', 'http://localhost:3001', 'admin', TRUE, 'unknown'),
('prometheus', 'http://localhost:9090', NULL, TRUE, 'unknown')
ON DUPLICATE KEY UPDATE api_url = VALUES(api_url);

-- Default deployment templates
INSERT INTO deployment_templates (name, slug, description, category, docker_compose, icon, is_active, is_featured) VALUES
('WordPress', 'wordpress', 'WordPress CMS with MySQL database', 'CMS',
'version: "3.8"
services:
  wordpress:
    image: wordpress:latest
    restart: always
    ports:
      - "${PORT:-8080}:80"
    environment:
      WORDPRESS_DB_HOST: db
      WORDPRESS_DB_USER: wordpress
      WORDPRESS_DB_PASSWORD: ${DB_PASSWORD:-wordpress}
      WORDPRESS_DB_NAME: wordpress
    volumes:
      - wordpress_data:/var/www/html
    depends_on:
      - db
  db:
    image: mysql:5.7
    restart: always
    environment:
      MYSQL_DATABASE: wordpress
      MYSQL_USER: wordpress
      MYSQL_PASSWORD: ${DB_PASSWORD:-wordpress}
      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD:-rootpassword}
    volumes:
      - db_data:/var/lib/mysql
volumes:
  wordpress_data:
  db_data:',
'fab fa-wordpress', TRUE, TRUE),

('Node.js Application', 'nodejs', 'Node.js application with PM2 process manager', 'Backend',
'version: "3.8"
services:
  app:
    image: node:18-alpine
    restart: always
    working_dir: /app
    ports:
      - "${PORT:-3000}:3000"
    environment:
      NODE_ENV: ${NODE_ENV:-production}
    volumes:
      - ./app:/app
    command: sh -c "npm install && npm start"',
'fab fa-node-js', TRUE, TRUE),

('MySQL Database', 'mysql', 'Standalone MySQL 8.0 database server', 'Database',
'version: "3.8"
services:
  mysql:
    image: mysql:8.0
    restart: always
    ports:
      - "${PORT:-3306}:3306"
    environment:
      MYSQL_ROOT_PASSWORD: ${ROOT_PASSWORD:-rootpassword}
      MYSQL_DATABASE: ${DB_NAME:-mydb}
      MYSQL_USER: ${DB_USER:-user}
      MYSQL_PASSWORD: ${DB_PASSWORD:-password}
    volumes:
      - mysql_data:/var/lib/mysql
    command: --default-authentication-plugin=mysql_native_password
volumes:
  mysql_data:',
'fas fa-database', TRUE, FALSE),

('PostgreSQL Database', 'postgresql', 'PostgreSQL 15 database server', 'Database',
'version: "3.8"
services:
  postgres:
    image: postgres:15-alpine
    restart: always
    ports:
      - "${PORT:-5432}:5432"
    environment:
      POSTGRES_DB: ${DB_NAME:-mydb}
      POSTGRES_USER: ${DB_USER:-postgres}
      POSTGRES_PASSWORD: ${DB_PASSWORD:-password}
    volumes:
      - postgres_data:/var/lib/postgresql/data
volumes:
  postgres_data:',
'fas fa-database', TRUE, FALSE),

('Redis Cache', 'redis', 'Redis in-memory cache and message broker', 'Cache',
'version: "3.8"
services:
  redis:
    image: redis:7-alpine
    restart: always
    ports:
      - "${PORT:-6379}:6379"
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD:-}
    volumes:
      - redis_data:/data
volumes:
  redis_data:',
'fas fa-bolt', TRUE, FALSE),

('Nginx Web Server', 'nginx', 'Nginx web server and reverse proxy', 'Web Server',
'version: "3.8"
services:
  nginx:
    image: nginx:alpine
    restart: always
    ports:
      - "${HTTP_PORT:-80}:80"
      - "${HTTPS_PORT:-443}:443"
    volumes:
      - ./html:/usr/share/nginx/html:ro
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./certs:/etc/nginx/certs:ro',
'fas fa-server', TRUE, FALSE),

('MongoDB', 'mongodb', 'MongoDB NoSQL database', 'Database',
'version: "3.8"
services:
  mongodb:
    image: mongo:6
    restart: always
    ports:
      - "${PORT:-27017}:27017"
    environment:
      MONGO_INITDB_ROOT_USERNAME: ${MONGO_USER:-admin}
      MONGO_INITDB_ROOT_PASSWORD: ${MONGO_PASSWORD:-password}
    volumes:
      - mongodb_data:/data/db
volumes:
  mongodb_data:',
'fas fa-leaf', TRUE, FALSE),

('Laravel Application', 'laravel', 'Laravel PHP application with Nginx and MySQL', 'Backend',
'version: "3.8"
services:
  app:
    image: php:8.2-fpm
    restart: always
    volumes:
      - ./src:/var/www/html
    depends_on:
      - db
  nginx:
    image: nginx:alpine
    restart: always
    ports:
      - "${PORT:-80}:80"
    volumes:
      - ./src:/var/www/html
      - ./nginx.conf:/etc/nginx/conf.d/default.conf
    depends_on:
      - app
  db:
    image: mysql:8.0
    restart: always
    environment:
      MYSQL_DATABASE: ${DB_NAME:-laravel}
      MYSQL_USER: ${DB_USER:-laravel}
      MYSQL_PASSWORD: ${DB_PASSWORD:-password}
      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD:-rootpassword}
    volumes:
      - db_data:/var/lib/mysql
volumes:
  db_data:',
'fab fa-laravel', TRUE, TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Default alert rules (global)
INSERT INTO monitoring_alert_rules (name, description, metric_type, operator, threshold, threshold_unit, duration_seconds, severity, is_active, created_by) VALUES
('High CPU Usage', 'Alert when CPU usage exceeds 80%', 'cpu', 'gt', 80.00, '%', 300, 'warning', TRUE, 1),
('Critical CPU Usage', 'Alert when CPU usage exceeds 95%', 'cpu', 'gt', 95.00, '%', 120, 'critical', TRUE, 1),
('High Memory Usage', 'Alert when memory usage exceeds 85%', 'memory', 'gt', 85.00, '%', 300, 'warning', TRUE, 1),
('Critical Memory Usage', 'Alert when memory usage exceeds 95%', 'memory', 'gt', 95.00, '%', 120, 'critical', TRUE, 1),
('Disk Space Warning', 'Alert when disk usage exceeds 80%', 'disk', 'gt', 80.00, '%', 600, 'warning', TRUE, 1),
('Container Stopped', 'Alert when a container stops unexpectedly', 'container_status', 'eq', 0, 'running', 60, 'critical', TRUE, 1);
