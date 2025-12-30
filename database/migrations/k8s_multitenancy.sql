-- =====================================================
-- KUBERNETES MULTI-TENANCY SYSTEM
-- Run: mysql -u root -p your_database < database/migrations/k8s_multitenancy.sql
-- =====================================================

-- 1. Kubernetes Hosting Tiers/Packages
CREATE TABLE IF NOT EXISTS k8s_hosting_tiers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    tier_type ENUM('shared', 'dedicated') NOT NULL,

    -- Resource Quotas
    cpu_limit VARCHAR(20) NOT NULL DEFAULT '1',
    memory_limit VARCHAR(20) NOT NULL DEFAULT '1Gi',
    storage_limit VARCHAR(20) NOT NULL DEFAULT '10Gi',
    pod_limit INT DEFAULT 10,
    service_limit INT DEFAULT 5,
    configmap_limit INT DEFAULT 10,
    secret_limit INT DEFAULT 10,
    pvc_limit INT DEFAULT 5,

    -- Network Features
    ingress_enabled BOOLEAN DEFAULT TRUE,
    loadbalancer_enabled BOOLEAN DEFAULT FALSE,
    nodeport_enabled BOOLEAN DEFAULT FALSE,

    -- Access Features
    kubectl_access BOOLEAN DEFAULT FALSE,
    web_terminal BOOLEAN DEFAULT TRUE,
    log_streaming BOOLEAN DEFAULT TRUE,
    metrics_access BOOLEAN DEFAULT TRUE,

    -- Pricing
    price_monthly DECIMAL(10,2) DEFAULT 0,
    price_yearly DECIMAL(10,2) DEFAULT 0,

    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    is_featured BOOLEAN DEFAULT FALSE,
    display_order INT DEFAULT 0,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_tier_type (tier_type),
    INDEX idx_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Client Kubernetes Assignments
CREATE TABLE IF NOT EXISTS client_k8s_assignments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    client_id INT NOT NULL,
    tier_id INT NOT NULL,

    -- Assignment Type
    assignment_type ENUM('shared_namespace', 'dedicated_cluster') NOT NULL,

    -- For Shared Hosting (Namespace-based)
    cluster_id INT,
    namespace_name VARCHAR(253),

    -- For Dedicated Clusters
    dedicated_cluster_id INT,

    -- Custom Quota Overrides (JSON)
    custom_quotas JSON,

    -- ServiceAccount & RBAC
    service_account_name VARCHAR(253),
    service_account_token_encrypted TEXT,
    role_type ENUM('namespace_admin', 'namespace_developer', 'namespace_viewer') DEFAULT 'namespace_admin',
    kubeconfig_encrypted TEXT,

    -- OAuth Configuration
    oauth_enabled BOOLEAN DEFAULT FALSE,
    oauth_provider ENUM('google', 'github', 'azure_ad') DEFAULT NULL,
    oauth_token_encrypted TEXT,
    oauth_refresh_token_encrypted TEXT,
    oauth_token_expires_at TIMESTAMP NULL,

    -- Status
    status ENUM('pending', 'provisioning', 'active', 'suspended', 'deleted') DEFAULT 'pending',
    status_message TEXT,

    -- Usage Tracking
    last_activity_at TIMESTAMP NULL,

    -- Timestamps
    provisioned_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by INT,

    FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (tier_id) REFERENCES k8s_hosting_tiers(id),
    FOREIGN KEY (cluster_id) REFERENCES selfhosted_k8s_clusters(id) ON DELETE SET NULL,
    FOREIGN KEY (dedicated_cluster_id) REFERENCES selfhosted_k8s_clusters(id) ON DELETE SET NULL,
    UNIQUE KEY unique_client_namespace (cluster_id, namespace_name),
    INDEX idx_client (client_id),
    INDEX idx_status (status),
    INDEX idx_type (assignment_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Client K8s Resource Usage Logs
CREATE TABLE IF NOT EXISTS client_k8s_usage_logs (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    assignment_id INT NOT NULL,

    -- Resource Metrics
    cpu_usage_millicores INT DEFAULT 0,
    memory_usage_bytes BIGINT DEFAULT 0,
    storage_usage_bytes BIGINT DEFAULT 0,
    pod_count INT DEFAULT 0,
    service_count INT DEFAULT 0,

    -- Quota Limits (snapshot)
    cpu_limit_millicores INT,
    memory_limit_bytes BIGINT,
    storage_limit_bytes BIGINT,

    -- Calculated Percentages
    cpu_percent DECIMAL(5,2) DEFAULT 0,
    memory_percent DECIMAL(5,2) DEFAULT 0,
    storage_percent DECIMAL(5,2) DEFAULT 0,

    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (assignment_id) REFERENCES client_k8s_assignments(id) ON DELETE CASCADE,
    INDEX idx_assignment_time (assignment_id, recorded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Client K8s Application Templates
CREATE TABLE IF NOT EXISTS client_k8s_app_templates (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    category VARCHAR(50),
    icon VARCHAR(50) DEFAULT 'fas fa-cube',

    -- Template Content
    yaml_template LONGTEXT NOT NULL,

    -- Required Variables
    variables JSON,

    -- Resource Requirements
    min_cpu VARCHAR(20),
    min_memory VARCHAR(20),
    min_storage VARCHAR(20),

    -- Tier Restrictions (null = all tiers)
    tier_restrictions JSON,

    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    is_featured BOOLEAN DEFAULT FALSE,
    usage_count INT DEFAULT 0,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_category (category),
    INDEX idx_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Client K8s Deployments History
CREATE TABLE IF NOT EXISTS client_k8s_deployments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    assignment_id INT NOT NULL,

    -- Deployment Info
    deployment_name VARCHAR(253) NOT NULL,
    deployment_type ENUM('template', 'yaml', 'helm') DEFAULT 'yaml',
    template_id INT,

    -- YAML Content
    yaml_content LONGTEXT,
    applied_variables JSON,

    -- Status
    status ENUM('pending', 'applying', 'running', 'failed', 'deleted') DEFAULT 'pending',
    error_message TEXT,

    -- K8s Resources Created
    resources_created JSON,

    -- Timestamps
    deployed_by INT,
    deployed_at TIMESTAMP NULL,
    deleted_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (assignment_id) REFERENCES client_k8s_assignments(id) ON DELETE CASCADE,
    FOREIGN KEY (template_id) REFERENCES client_k8s_app_templates(id) ON DELETE SET NULL,
    FOREIGN KEY (deployed_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_assignment (assignment_id),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. K8s RBAC Role Templates
CREATE TABLE IF NOT EXISTS k8s_rbac_templates (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    role_type ENUM('namespace_admin', 'namespace_developer', 'namespace_viewer', 'custom') NOT NULL,

    -- Role YAML
    role_yaml LONGTEXT NOT NULL,

    -- Role Binding YAML
    rolebinding_yaml LONGTEXT NOT NULL,

    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY unique_role_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. OAuth Provider Configurations
CREATE TABLE IF NOT EXISTS k8s_oauth_providers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    provider ENUM('google', 'github', 'azure_ad') NOT NULL UNIQUE,

    -- OAuth App Credentials
    client_id_encrypted TEXT NOT NULL,
    client_secret_encrypted TEXT NOT NULL,

    -- URLs
    auth_url VARCHAR(500),
    token_url VARCHAR(500),
    userinfo_url VARCHAR(500),

    -- Scopes
    scopes VARCHAR(500),

    -- Status
    is_enabled BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Managed Features for Dedicated Clusters
CREATE TABLE IF NOT EXISTS k8s_managed_features (
    id INT PRIMARY KEY AUTO_INCREMENT,
    assignment_id INT NOT NULL,

    -- Feature Toggles
    monitoring_enabled BOOLEAN DEFAULT TRUE,
    logging_enabled BOOLEAN DEFAULT TRUE,
    backup_enabled BOOLEAN DEFAULT FALSE,
    autoscaling_enabled BOOLEAN DEFAULT FALSE,

    -- Add-ons
    ingress_controller ENUM('nginx', 'traefik', 'none') DEFAULT 'traefik',
    cert_manager_enabled BOOLEAN DEFAULT FALSE,
    external_dns_enabled BOOLEAN DEFAULT FALSE,

    -- Prometheus/Grafana
    metrics_server_enabled BOOLEAN DEFAULT TRUE,
    prometheus_enabled BOOLEAN DEFAULT FALSE,
    grafana_enabled BOOLEAN DEFAULT FALSE,
    grafana_url VARCHAR(500),
    grafana_credentials_encrypted TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (assignment_id) REFERENCES client_k8s_assignments(id) ON DELETE CASCADE,
    UNIQUE KEY unique_assignment (assignment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. K8s Activity Logs (Audit Trail)
CREATE TABLE IF NOT EXISTS k8s_activity_logs (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    assignment_id INT NOT NULL,
    user_id INT,

    -- Action Details
    action VARCHAR(50) NOT NULL,
    resource_type VARCHAR(50),
    resource_name VARCHAR(253),

    -- Request/Response
    request_data JSON,
    response_status VARCHAR(50),
    error_message TEXT,

    -- Metadata
    ip_address VARCHAR(45),
    user_agent TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (assignment_id) REFERENCES client_k8s_assignments(id) ON DELETE CASCADE,
    INDEX idx_assignment (assignment_id),
    INDEX idx_action (action),
    INDEX idx_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- INSERT DEFAULT DATA
-- =====================================================

-- Default Hosting Tiers
INSERT INTO k8s_hosting_tiers (name, slug, tier_type, cpu_limit, memory_limit, storage_limit, pod_limit, service_limit, kubectl_access, price_monthly, is_featured, display_order) VALUES
('Starter', 'starter', 'shared', '1', '1Gi', '10Gi', 5, 3, FALSE, 29.00, FALSE, 1),
('Pro', 'pro', 'shared', '2', '4Gi', '50Gi', 20, 10, FALSE, 99.00, TRUE, 2),
('Enterprise', 'enterprise', 'shared', '4', '8Gi', '100Gi', 50, 25, TRUE, 249.00, FALSE, 3),
('Dedicated Starter', 'dedicated-starter', 'dedicated', '8', '16Gi', '200Gi', 100, 50, TRUE, 499.00, FALSE, 4),
('Dedicated Pro', 'dedicated-pro', 'dedicated', '16', '32Gi', '500Gi', 250, 100, TRUE, 999.00, TRUE, 5)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Default RBAC Templates
INSERT INTO k8s_rbac_templates (name, description, role_type, role_yaml, rolebinding_yaml) VALUES
('Namespace Admin', 'Full access to all namespace resources', 'namespace_admin',
'apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: namespace-admin
  namespace: {{NAMESPACE}}
rules:
- apiGroups: ["*"]
  resources: ["*"]
  verbs: ["*"]',
'apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: namespace-admin-binding
  namespace: {{NAMESPACE}}
subjects:
- kind: ServiceAccount
  name: {{SERVICE_ACCOUNT}}
  namespace: {{NAMESPACE}}
roleRef:
  kind: Role
  name: namespace-admin
  apiGroup: rbac.authorization.k8s.io'),

('Namespace Developer', 'Deploy and manage applications, no RBAC access', 'namespace_developer',
'apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: namespace-developer
  namespace: {{NAMESPACE}}
rules:
- apiGroups: ["", "apps", "batch", "networking.k8s.io"]
  resources: ["pods", "deployments", "replicasets", "services", "configmaps", "secrets", "ingresses", "jobs", "cronjobs", "persistentvolumeclaims"]
  verbs: ["get", "list", "watch", "create", "update", "patch", "delete"]
- apiGroups: [""]
  resources: ["pods/log", "pods/exec", "pods/portforward"]
  verbs: ["get", "create"]
- apiGroups: [""]
  resources: ["events"]
  verbs: ["get", "list", "watch"]',
'apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: namespace-developer-binding
  namespace: {{NAMESPACE}}
subjects:
- kind: ServiceAccount
  name: {{SERVICE_ACCOUNT}}
  namespace: {{NAMESPACE}}
roleRef:
  kind: Role
  name: namespace-developer
  apiGroup: rbac.authorization.k8s.io'),

('Namespace Viewer', 'Read-only access to namespace resources', 'namespace_viewer',
'apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: namespace-viewer
  namespace: {{NAMESPACE}}
rules:
- apiGroups: ["*"]
  resources: ["*"]
  verbs: ["get", "list", "watch"]',
'apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: namespace-viewer-binding
  namespace: {{NAMESPACE}}
subjects:
- kind: ServiceAccount
  name: {{SERVICE_ACCOUNT}}
  namespace: {{NAMESPACE}}
roleRef:
  kind: Role
  name: namespace-viewer
  apiGroup: rbac.authorization.k8s.io')
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- Default OAuth Provider URLs
INSERT INTO k8s_oauth_providers (provider, client_id_encrypted, client_secret_encrypted, auth_url, token_url, userinfo_url, scopes, is_enabled) VALUES
('google', '', '', 'https://accounts.google.com/o/oauth2/v2/auth', 'https://oauth2.googleapis.com/token', 'https://openidconnect.googleapis.com/v1/userinfo', 'openid email profile', FALSE),
('github', '', '', 'https://github.com/login/oauth/authorize', 'https://github.com/login/oauth/access_token', 'https://api.github.com/user', 'read:user user:email', FALSE),
('azure_ad', '', '', 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize', 'https://login.microsoftonline.com/common/oauth2/v2.0/token', 'https://graph.microsoft.com/v1.0/me', 'openid email profile', FALSE)
ON DUPLICATE KEY UPDATE provider = VALUES(provider);

-- Default Application Templates
INSERT INTO client_k8s_app_templates (name, slug, description, category, icon, yaml_template, variables, min_cpu, min_memory, is_featured) VALUES
('Nginx Web Server', 'nginx', 'Simple Nginx web server deployment', 'Web', 'fas fa-server',
'apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: {{REPLICAS}}
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      containers:
      - name: nginx
        image: nginx:{{VERSION}}
        ports:
        - containerPort: 80
        resources:
          requests:
            cpu: "100m"
            memory: "128Mi"
          limits:
            cpu: "500m"
            memory: "256Mi"
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: 80
    targetPort: 80
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"nginx-app","required":true},{"name":"REPLICAS","label":"Replicas","default":"1","required":true},{"name":"VERSION","label":"Nginx Version","default":"latest","required":false}]',
'100m', '128Mi', TRUE),

('Node.js Application', 'nodejs', 'Node.js application with environment variables', 'Backend', 'fab fa-node-js',
'apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: {{REPLICAS}}
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      containers:
      - name: nodejs
        image: {{IMAGE}}
        ports:
        - containerPort: {{PORT}}
        env:
        - name: NODE_ENV
          value: "production"
        - name: PORT
          value: "{{PORT}}"
        resources:
          requests:
            cpu: "200m"
            memory: "256Mi"
          limits:
            cpu: "1000m"
            memory: "512Mi"
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: {{PORT}}
    targetPort: {{PORT}}
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"nodejs-app","required":true},{"name":"IMAGE","label":"Docker Image","default":"node:18-alpine","required":true},{"name":"PORT","label":"Port","default":"3000","required":true},{"name":"REPLICAS","label":"Replicas","default":"1","required":true}]',
'200m', '256Mi', TRUE),

('MySQL Database', 'mysql', 'MySQL database with persistent storage', 'Database', 'fas fa-database',
'apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: {{APP_NAME}}-pvc
  namespace: {{NAMESPACE}}
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: {{STORAGE_SIZE}}
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      containers:
      - name: mysql
        image: mysql:{{VERSION}}
        env:
        - name: MYSQL_ROOT_PASSWORD
          value: "{{ROOT_PASSWORD}}"
        - name: MYSQL_DATABASE
          value: "{{DATABASE_NAME}}"
        ports:
        - containerPort: 3306
        volumeMounts:
        - name: mysql-data
          mountPath: /var/lib/mysql
        resources:
          requests:
            cpu: "500m"
            memory: "512Mi"
          limits:
            cpu: "1000m"
            memory: "1Gi"
      volumes:
      - name: mysql-data
        persistentVolumeClaim:
          claimName: {{APP_NAME}}-pvc
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: 3306
    targetPort: 3306
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"mysql","required":true},{"name":"VERSION","label":"MySQL Version","default":"8.0","required":true},{"name":"ROOT_PASSWORD","label":"Root Password","default":"","required":true,"type":"password"},{"name":"DATABASE_NAME","label":"Database Name","default":"mydb","required":true},{"name":"STORAGE_SIZE","label":"Storage Size","default":"5Gi","required":true}]',
'500m', '512Mi', TRUE),

('Redis Cache', 'redis', 'Redis in-memory cache server', 'Cache', 'fas fa-memory',
'apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      containers:
      - name: redis
        image: redis:{{VERSION}}
        ports:
        - containerPort: 6379
        resources:
          requests:
            cpu: "100m"
            memory: "128Mi"
          limits:
            cpu: "500m"
            memory: "256Mi"
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: 6379
    targetPort: 6379
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"redis","required":true},{"name":"VERSION","label":"Redis Version","default":"7-alpine","required":false}]',
'100m', '128Mi', FALSE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

SELECT 'K8s Multi-Tenancy tables created successfully' AS status;
