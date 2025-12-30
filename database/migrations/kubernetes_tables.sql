-- Kubernetes Management Tables
-- Run: mysql -u root -p'password' database_name < database/migrations/kubernetes_tables.sql

-- Kubernetes Clusters
CREATE TABLE IF NOT EXISTS kube_clusters (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE,
    description TEXT,

    -- Connection Details
    api_server VARCHAR(255),
    kubeconfig LONGTEXT,
    auth_type ENUM('kubeconfig', 'token', 'certificate', 'rancher') DEFAULT 'kubeconfig',
    auth_token TEXT,
    ca_certificate TEXT,
    client_certificate TEXT,
    client_key TEXT,

    -- Cluster Info
    version VARCHAR(50),
    provider ENUM('self-managed', 'aws-eks', 'gcp-gke', 'azure-aks', 'digitalocean', 'linode', 'rancher', 'other') DEFAULT 'self-managed',
    region VARCHAR(100),

    -- Status
    status ENUM('connecting', 'healthy', 'warning', 'critical', 'disconnected') DEFAULT 'connecting',
    last_health_check TIMESTAMP NULL,

    -- Metrics Cache
    nodes_count INT DEFAULT 0,
    pods_count INT DEFAULT 0,
    cpu_usage DECIMAL(5,2) DEFAULT 0,
    memory_usage DECIMAL(5,2) DEFAULT 0,

    -- Settings
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by INT,

    INDEX idx_status (status),
    INDEX idx_provider (provider)
);

-- Kubernetes Namespaces (cached)
CREATE TABLE IF NOT EXISTS kube_namespaces (
    id INT PRIMARY KEY AUTO_INCREMENT,
    cluster_id INT NOT NULL,
    name VARCHAR(253) NOT NULL,
    status VARCHAR(50),
    labels JSON,
    annotations JSON,
    resource_quota JSON,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_cluster_namespace (cluster_id, name),
    FOREIGN KEY (cluster_id) REFERENCES kube_clusters(id) ON DELETE CASCADE
);

-- Kubernetes Deployments (cached)
CREATE TABLE IF NOT EXISTS kube_deployments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    cluster_id INT NOT NULL,
    namespace VARCHAR(253) NOT NULL,
    name VARCHAR(253) NOT NULL,

    -- Deployment Info
    replicas INT DEFAULT 1,
    available_replicas INT DEFAULT 0,
    ready_replicas INT DEFAULT 0,
    updated_replicas INT DEFAULT 0,

    -- Container Info
    image VARCHAR(500),
    containers JSON,

    -- Status
    status ENUM('running', 'pending', 'failed', 'updating') DEFAULT 'pending',
    conditions JSON,

    -- Labels & Selectors
    labels JSON,
    selector JSON,

    -- Timestamps
    k8s_created_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_deployment (cluster_id, namespace, name),
    FOREIGN KEY (cluster_id) REFERENCES kube_clusters(id) ON DELETE CASCADE,
    INDEX idx_namespace (namespace),
    INDEX idx_status (status)
);

-- Kubernetes Services (cached)
CREATE TABLE IF NOT EXISTS kube_services (
    id INT PRIMARY KEY AUTO_INCREMENT,
    cluster_id INT NOT NULL,
    namespace VARCHAR(253) NOT NULL,
    name VARCHAR(253) NOT NULL,

    -- Service Info
    type ENUM('ClusterIP', 'NodePort', 'LoadBalancer', 'ExternalName') DEFAULT 'ClusterIP',
    cluster_ip VARCHAR(45),
    external_ip VARCHAR(255),
    ports JSON,
    selector JSON,

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_service (cluster_id, namespace, name),
    FOREIGN KEY (cluster_id) REFERENCES kube_clusters(id) ON DELETE CASCADE
);

-- Kubernetes Pods (cached - recent only)
CREATE TABLE IF NOT EXISTS kube_pods (
    id INT PRIMARY KEY AUTO_INCREMENT,
    cluster_id INT NOT NULL,
    namespace VARCHAR(253) NOT NULL,
    name VARCHAR(253) NOT NULL,

    -- Pod Info
    phase ENUM('Pending', 'Running', 'Succeeded', 'Failed', 'Unknown') DEFAULT 'Pending',
    node_name VARCHAR(253),
    ip VARCHAR(45),

    -- Container Info
    containers JSON,
    init_containers JSON,

    -- Resource Usage
    cpu_request VARCHAR(20),
    cpu_limit VARCHAR(20),
    memory_request VARCHAR(20),
    memory_limit VARCHAR(20),

    -- Status
    conditions JSON,
    restart_count INT DEFAULT 0,

    -- Timestamps
    k8s_created_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_pod (cluster_id, namespace, name),
    FOREIGN KEY (cluster_id) REFERENCES kube_clusters(id) ON DELETE CASCADE,
    INDEX idx_phase (phase),
    INDEX idx_node (node_name)
);

-- Helm Repositories
CREATE TABLE IF NOT EXISTS helm_repositories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL UNIQUE,
    url VARCHAR(500) NOT NULL,
    description TEXT,

    -- Auth (optional)
    username VARCHAR(255),
    password_encrypted TEXT,

    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    last_sync TIMESTAMP NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Helm Releases
CREATE TABLE IF NOT EXISTS helm_releases (
    id INT PRIMARY KEY AUTO_INCREMENT,
    cluster_id INT NOT NULL,
    namespace VARCHAR(253) NOT NULL,
    name VARCHAR(253) NOT NULL,

    -- Chart Info
    chart_name VARCHAR(255),
    chart_version VARCHAR(50),
    app_version VARCHAR(50),
    repository_id INT,

    -- Release Info
    revision INT DEFAULT 1,
    status ENUM('deployed', 'failed', 'pending', 'uninstalling', 'superseded') DEFAULT 'pending',
    values_yaml LONGTEXT,

    -- Timestamps
    first_deployed TIMESTAMP NULL,
    last_deployed TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_release (cluster_id, namespace, name),
    FOREIGN KEY (cluster_id) REFERENCES kube_clusters(id) ON DELETE CASCADE,
    FOREIGN KEY (repository_id) REFERENCES helm_repositories(id) ON DELETE SET NULL
);

-- Kubernetes Alerts
CREATE TABLE IF NOT EXISTS kube_alerts (
    id INT PRIMARY KEY AUTO_INCREMENT,
    cluster_id INT,
    namespace VARCHAR(253),
    resource_type VARCHAR(50),
    resource_name VARCHAR(253),

    -- Alert Info
    severity ENUM('info', 'warning', 'critical') DEFAULT 'warning',
    title VARCHAR(255) NOT NULL,
    message TEXT,

    -- Status
    status ENUM('firing', 'resolved', 'acknowledged') DEFAULT 'firing',
    acknowledged_by INT,
    acknowledged_at TIMESTAMP NULL,
    resolved_at TIMESTAMP NULL,

    -- Timestamps
    triggered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (cluster_id) REFERENCES kube_clusters(id) ON DELETE CASCADE,
    INDEX idx_status (status),
    INDEX idx_severity (severity)
);

-- External Integrations
CREATE TABLE IF NOT EXISTS kube_integrations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    type ENUM('rancher', 'argocd', 'harbor', 'prometheus', 'grafana', 'vault', 'lens', 'other') NOT NULL,

    -- Connection
    api_url VARCHAR(500),
    api_token_encrypted TEXT,
    username VARCHAR(255),
    password_encrypted TEXT,

    -- Config
    config JSON,

    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    status ENUM('connected', 'disconnected', 'error') DEFAULT 'disconnected',
    last_check TIMESTAMP NULL,
    error_message TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_integration (type, api_url)
);

-- Insert default Helm repositories
INSERT INTO helm_repositories (name, url, description) VALUES
('bitnami', 'https://charts.bitnami.com/bitnami', 'Bitnami Helm Charts'),
('stable', 'https://charts.helm.sh/stable', 'Helm Stable Charts (deprecated)'),
('ingress-nginx', 'https://kubernetes.github.io/ingress-nginx', 'Ingress NGINX Controller'),
('jetstack', 'https://charts.jetstack.io', 'Cert-Manager and other Jetstack charts'),
('prometheus-community', 'https://prometheus-community.github.io/helm-charts', 'Prometheus Community Charts'),
('grafana', 'https://grafana.github.io/helm-charts', 'Grafana Helm Charts')
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- Add Kubernetes link to admin sidebar settings
INSERT INTO settings (setting_key, setting_value, description) VALUES
('kube_portal_enabled', 'true', 'Enable Kubernetes management portal'),
('kube_portal_url', '/kube/dashboard', 'Kubernetes portal URL')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
