-- AWS EKS Management Migration
-- Run: mysql -u root -p'password' database_name < database/migrations/aws_eks_management.sql

-- AWS Credentials (encrypted storage)
CREATE TABLE IF NOT EXISTS aws_credentials (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    description TEXT,

    -- Credentials (encrypted)
    access_key_id_encrypted TEXT NOT NULL,
    secret_access_key_encrypted TEXT NOT NULL,

    -- Default region
    default_region VARCHAR(50) DEFAULT 'us-east-1',

    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,
    status ENUM('valid', 'invalid', 'expired', 'unchecked') DEFAULT 'unchecked',
    last_validated TIMESTAMP NULL,
    error_message TEXT,

    -- IAM Info (cached)
    iam_user_arn VARCHAR(255),
    iam_user_name VARCHAR(100),
    account_id VARCHAR(20),

    -- Permissions
    created_by INT,

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_credential_name (name),
    INDEX idx_status (status),
    INDEX idx_default (is_default)
);

-- EKS Clusters
CREATE TABLE IF NOT EXISTS eks_clusters (
    id INT PRIMARY KEY AUTO_INCREMENT,
    aws_credential_id INT NOT NULL,

    -- Cluster Info
    cluster_name VARCHAR(100) NOT NULL,
    cluster_arn VARCHAR(255),
    region VARCHAR(50) NOT NULL,

    -- Version
    kubernetes_version VARCHAR(20),
    platform_version VARCHAR(50),

    -- Status
    status ENUM('CREATING', 'ACTIVE', 'DELETING', 'FAILED', 'UPDATING', 'PENDING') DEFAULT 'PENDING',

    -- Networking
    vpc_id VARCHAR(50),
    subnet_ids JSON,
    security_group_ids JSON,
    cluster_security_group_id VARCHAR(50),

    -- Endpoint
    endpoint VARCHAR(500),
    endpoint_public_access BOOLEAN DEFAULT TRUE,
    endpoint_private_access BOOLEAN DEFAULT FALSE,
    public_access_cidrs JSON,

    -- Authentication
    certificate_authority TEXT,
    oidc_issuer VARCHAR(500),

    -- Logging
    logging_enabled BOOLEAN DEFAULT FALSE,
    logging_types JSON,

    -- Encryption
    encryption_config JSON,

    -- Role
    role_arn VARCHAR(255),

    -- Tags
    tags JSON,

    -- Managed by panel
    managed_by_panel BOOLEAN DEFAULT TRUE,

    -- Timestamps
    created_at_aws TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (aws_credential_id) REFERENCES aws_credentials(id) ON DELETE CASCADE,
    UNIQUE KEY unique_cluster (aws_credential_id, cluster_name, region),
    INDEX idx_status (status),
    INDEX idx_region (region)
);

-- EKS Node Groups
CREATE TABLE IF NOT EXISTS eks_node_groups (
    id INT PRIMARY KEY AUTO_INCREMENT,
    eks_cluster_id INT NOT NULL,

    -- Node Group Info
    nodegroup_name VARCHAR(100) NOT NULL,
    nodegroup_arn VARCHAR(255),

    -- Status
    status ENUM('CREATING', 'ACTIVE', 'UPDATING', 'DELETING', 'CREATE_FAILED', 'DELETE_FAILED', 'DEGRADED') DEFAULT 'CREATING',

    -- Scaling
    desired_size INT DEFAULT 2,
    min_size INT DEFAULT 1,
    max_size INT DEFAULT 5,

    -- Instance Configuration
    instance_types JSON,
    capacity_type ENUM('ON_DEMAND', 'SPOT') DEFAULT 'ON_DEMAND',
    disk_size INT DEFAULT 20,
    ami_type VARCHAR(50) DEFAULT 'AL2_x86_64',

    -- Networking
    subnet_ids JSON,
    remote_access_sg VARCHAR(50),

    -- IAM
    node_role_arn VARCHAR(255),

    -- Labels & Taints
    labels JSON,
    taints JSON,

    -- Launch Template
    launch_template_id VARCHAR(50),
    launch_template_version VARCHAR(20),

    -- Tags
    tags JSON,

    -- Health
    health_issues JSON,

    -- Timestamps
    created_at_aws TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (eks_cluster_id) REFERENCES eks_clusters(id) ON DELETE CASCADE,
    UNIQUE KEY unique_nodegroup (eks_cluster_id, nodegroup_name),
    INDEX idx_status (status)
);

-- EKS Fargate Profiles
CREATE TABLE IF NOT EXISTS eks_fargate_profiles (
    id INT PRIMARY KEY AUTO_INCREMENT,
    eks_cluster_id INT NOT NULL,

    -- Profile Info
    profile_name VARCHAR(100) NOT NULL,
    profile_arn VARCHAR(255),

    -- Status
    status ENUM('CREATING', 'ACTIVE', 'DELETING', 'CREATE_FAILED', 'DELETE_FAILED') DEFAULT 'CREATING',

    -- Configuration
    pod_execution_role_arn VARCHAR(255),
    subnet_ids JSON,
    selectors JSON,

    -- Tags
    tags JSON,

    -- Timestamps
    created_at_aws TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (eks_cluster_id) REFERENCES eks_clusters(id) ON DELETE CASCADE,
    UNIQUE KEY unique_profile (eks_cluster_id, profile_name),
    INDEX idx_status (status)
);

-- EKS Addons
CREATE TABLE IF NOT EXISTS eks_addons (
    id INT PRIMARY KEY AUTO_INCREMENT,
    eks_cluster_id INT NOT NULL,

    -- Addon Info
    addon_name VARCHAR(100) NOT NULL,
    addon_version VARCHAR(50),

    -- Status
    status ENUM('CREATING', 'ACTIVE', 'CREATE_FAILED', 'UPDATING', 'DELETING', 'DELETE_FAILED', 'DEGRADED') DEFAULT 'CREATING',

    -- Configuration
    service_account_role_arn VARCHAR(255),
    configuration_values TEXT,
    resolve_conflicts VARCHAR(20) DEFAULT 'OVERWRITE',

    -- Health
    health_issues JSON,

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (eks_cluster_id) REFERENCES eks_clusters(id) ON DELETE CASCADE,
    UNIQUE KEY unique_addon (eks_cluster_id, addon_name),
    INDEX idx_status (status)
);

-- AWS Regions Reference
CREATE TABLE IF NOT EXISTS aws_regions (
    code VARCHAR(20) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    is_enabled BOOLEAN DEFAULT TRUE,

    INDEX idx_enabled (is_enabled)
);

-- Insert AWS regions
INSERT INTO aws_regions (code, name) VALUES
('us-east-1', 'US East (N. Virginia)'),
('us-east-2', 'US East (Ohio)'),
('us-west-1', 'US West (N. California)'),
('us-west-2', 'US West (Oregon)'),
('eu-west-1', 'EU (Ireland)'),
('eu-west-2', 'EU (London)'),
('eu-west-3', 'EU (Paris)'),
('eu-central-1', 'EU (Frankfurt)'),
('eu-north-1', 'EU (Stockholm)'),
('ap-northeast-1', 'Asia Pacific (Tokyo)'),
('ap-northeast-2', 'Asia Pacific (Seoul)'),
('ap-northeast-3', 'Asia Pacific (Osaka)'),
('ap-southeast-1', 'Asia Pacific (Singapore)'),
('ap-southeast-2', 'Asia Pacific (Sydney)'),
('ap-south-1', 'Asia Pacific (Mumbai)'),
('sa-east-1', 'South America (São Paulo)'),
('ca-central-1', 'Canada (Central)'),
('me-south-1', 'Middle East (Bahrain)'),
('af-south-1', 'Africa (Cape Town)')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- EKS Kubernetes Versions Reference
CREATE TABLE IF NOT EXISTS eks_kubernetes_versions (
    version VARCHAR(10) PRIMARY KEY,
    is_default BOOLEAN DEFAULT FALSE,
    is_deprecated BOOLEAN DEFAULT FALSE,
    end_of_support DATE,

    INDEX idx_default (is_default)
);

-- Insert supported EKS versions
INSERT INTO eks_kubernetes_versions (version, is_default, is_deprecated) VALUES
('1.31', FALSE, FALSE),
('1.30', TRUE, FALSE),
('1.29', FALSE, FALSE),
('1.28', FALSE, FALSE),
('1.27', FALSE, TRUE)
ON DUPLICATE KEY UPDATE is_default = VALUES(is_default);

-- EC2 Instance Types for EKS
CREATE TABLE IF NOT EXISTS ec2_instance_types (
    instance_type VARCHAR(50) PRIMARY KEY,
    category VARCHAR(50),
    vcpu INT,
    memory_gb DECIMAL(10,2),
    network_performance VARCHAR(50),
    is_recommended BOOLEAN DEFAULT FALSE,

    INDEX idx_category (category),
    INDEX idx_recommended (is_recommended)
);

-- Insert common instance types for EKS
INSERT INTO ec2_instance_types (instance_type, category, vcpu, memory_gb, network_performance, is_recommended) VALUES
('t3.micro', 'General Purpose', 2, 1, 'Low to Moderate', FALSE),
('t3.small', 'General Purpose', 2, 2, 'Low to Moderate', FALSE),
('t3.medium', 'General Purpose', 2, 4, 'Low to Moderate', TRUE),
('t3.large', 'General Purpose', 2, 8, 'Low to Moderate', TRUE),
('t3.xlarge', 'General Purpose', 4, 16, 'Moderate', FALSE),
('t3.2xlarge', 'General Purpose', 8, 32, 'Moderate', FALSE),
('m5.large', 'General Purpose', 2, 8, 'Up to 10 Gbps', TRUE),
('m5.xlarge', 'General Purpose', 4, 16, 'Up to 10 Gbps', TRUE),
('m5.2xlarge', 'General Purpose', 8, 32, 'Up to 10 Gbps', FALSE),
('m5.4xlarge', 'General Purpose', 16, 64, 'Up to 10 Gbps', FALSE),
('c5.large', 'Compute Optimized', 2, 4, 'Up to 10 Gbps', FALSE),
('c5.xlarge', 'Compute Optimized', 4, 8, 'Up to 10 Gbps', FALSE),
('c5.2xlarge', 'Compute Optimized', 8, 16, 'Up to 10 Gbps', FALSE),
('r5.large', 'Memory Optimized', 2, 16, 'Up to 10 Gbps', FALSE),
('r5.xlarge', 'Memory Optimized', 4, 32, 'Up to 10 Gbps', FALSE),
('r5.2xlarge', 'Memory Optimized', 8, 64, 'Up to 10 Gbps', FALSE)
ON DUPLICATE KEY UPDATE is_recommended = VALUES(is_recommended);

-- Activity Log for EKS Operations
CREATE TABLE IF NOT EXISTS eks_activity_log (
    id INT PRIMARY KEY AUTO_INCREMENT,
    aws_credential_id INT,
    eks_cluster_id INT,

    -- Activity Info
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50),
    resource_name VARCHAR(100),

    -- Status
    status ENUM('started', 'completed', 'failed') DEFAULT 'started',

    -- Details
    request_params JSON,
    response_data JSON,
    error_message TEXT,

    -- User
    performed_by INT,

    -- Timestamps
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,

    INDEX idx_cluster (eks_cluster_id),
    INDEX idx_action (action),
    INDEX idx_status (status)
);

-- =====================================================
-- SELF-HOSTED KUBERNETES (k3s, kubeadm, existing)
-- =====================================================

-- Self-hosted Kubernetes Clusters
CREATE TABLE IF NOT EXISTS selfhosted_k8s_clusters (
    id INT PRIMARY KEY AUTO_INCREMENT,

    -- Cluster Info
    name VARCHAR(100) NOT NULL,
    description TEXT,
    cluster_type ENUM('k3s', 'kubeadm', 'microk8s', 'existing') NOT NULL,

    -- Version
    kubernetes_version VARCHAR(20),

    -- Status
    status ENUM('pending', 'installing', 'active', 'degraded', 'offline', 'error') DEFAULT 'pending',
    status_message TEXT,

    -- Connection
    api_server_url VARCHAR(500),
    kubeconfig_encrypted TEXT,

    -- Master/Control Plane Node
    master_server_id INT,
    master_ip VARCHAR(45),
    master_hostname VARCHAR(255),

    -- Cluster Token (for joining nodes)
    cluster_token_encrypted TEXT,

    -- Network
    pod_cidr VARCHAR(50) DEFAULT '10.42.0.0/16',
    service_cidr VARCHAR(50) DEFAULT '10.43.0.0/16',
    cluster_dns VARCHAR(45) DEFAULT '10.43.0.10',

    -- Features
    traefik_enabled BOOLEAN DEFAULT TRUE,
    servicelb_enabled BOOLEAN DEFAULT TRUE,
    local_storage_enabled BOOLEAN DEFAULT TRUE,
    metrics_server_enabled BOOLEAN DEFAULT TRUE,

    -- Stats (cached)
    node_count INT DEFAULT 0,
    pod_count INT DEFAULT 0,
    namespace_count INT DEFAULT 0,

    -- Health
    last_health_check TIMESTAMP NULL,
    health_status ENUM('healthy', 'warning', 'critical', 'unknown') DEFAULT 'unknown',

    -- Timestamps
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_cluster_name (name),
    INDEX idx_status (status),
    INDEX idx_type (cluster_type)
);

-- Self-hosted K8s Nodes
CREATE TABLE IF NOT EXISTS selfhosted_k8s_nodes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    cluster_id INT NOT NULL,

    -- Node Info
    node_name VARCHAR(255) NOT NULL,
    role ENUM('master', 'worker') DEFAULT 'worker',

    -- Server Reference (links to your servers table)
    server_id INT,

    -- Connection
    ip_address VARCHAR(45) NOT NULL,
    hostname VARCHAR(255),
    ssh_port INT DEFAULT 22,
    ssh_user VARCHAR(100) DEFAULT 'root',
    ssh_key_id INT,

    -- Status
    status ENUM('pending', 'joining', 'ready', 'not_ready', 'offline', 'draining', 'error') DEFAULT 'pending',
    status_message TEXT,

    -- Node Info (from kubectl)
    kubelet_version VARCHAR(20),
    container_runtime VARCHAR(100),
    os_image VARCHAR(100),
    kernel_version VARCHAR(50),
    architecture VARCHAR(20),

    -- Resources
    cpu_capacity VARCHAR(20),
    memory_capacity VARCHAR(20),
    pods_capacity INT,
    cpu_allocatable VARCHAR(20),
    memory_allocatable VARCHAR(20),
    pods_allocatable INT,

    -- Conditions
    conditions JSON,

    -- Labels & Taints
    labels JSON,
    taints JSON,

    -- Timestamps
    joined_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (cluster_id) REFERENCES selfhosted_k8s_clusters(id) ON DELETE CASCADE,
    UNIQUE KEY unique_node (cluster_id, node_name),
    INDEX idx_status (status),
    INDEX idx_role (role)
);

-- K8s Installation Jobs
CREATE TABLE IF NOT EXISTS k8s_installation_jobs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    cluster_id INT,
    node_id INT,

    -- Job Info
    job_type ENUM('install_master', 'install_worker', 'join_node', 'upgrade', 'uninstall', 'reset') NOT NULL,

    -- Status
    status ENUM('pending', 'running', 'completed', 'failed', 'cancelled') DEFAULT 'pending',
    progress INT DEFAULT 0,
    current_step VARCHAR(255),

    -- Logs
    output_log LONGTEXT,
    error_log TEXT,

    -- Timestamps
    started_at TIMESTAMP NULL,
    completed_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_cluster (cluster_id),
    INDEX idx_status (status)
);

-- K8s Templates (predefined deployments)
CREATE TABLE IF NOT EXISTS k8s_templates (
    id INT PRIMARY KEY AUTO_INCREMENT,

    -- Template Info
    name VARCHAR(100) NOT NULL,
    description TEXT,
    category VARCHAR(50),
    icon VARCHAR(50),

    -- YAML Content
    yaml_content LONGTEXT NOT NULL,

    -- Metadata
    is_system BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_template_name (name),
    INDEX idx_category (category)
);

-- Insert default templates
INSERT INTO k8s_templates (name, description, category, icon, yaml_content, is_system) VALUES
('NGINX Web Server', 'Basic NGINX deployment with service', 'Web Servers', 'fa-globe',
'apiVersion: apps/v1
kind: Deployment
metadata:
  name: nginx-deployment
  labels:
    app: nginx
spec:
  replicas: 2
  selector:
    matchLabels:
      app: nginx
  template:
    metadata:
      labels:
        app: nginx
    spec:
      containers:
      - name: nginx
        image: nginx:latest
        ports:
        - containerPort: 80
---
apiVersion: v1
kind: Service
metadata:
  name: nginx-service
spec:
  selector:
    app: nginx
  ports:
  - port: 80
    targetPort: 80
  type: LoadBalancer', TRUE),

('MySQL Database', 'MySQL with persistent storage', 'Databases', 'fa-database',
'apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: mysql-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 10Gi
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: mysql
spec:
  selector:
    matchLabels:
      app: mysql
  template:
    metadata:
      labels:
        app: mysql
    spec:
      containers:
      - name: mysql
        image: mysql:8.0
        env:
        - name: MYSQL_ROOT_PASSWORD
          value: "changeme"
        ports:
        - containerPort: 3306
        volumeMounts:
        - name: mysql-storage
          mountPath: /var/lib/mysql
      volumes:
      - name: mysql-storage
        persistentVolumeClaim:
          claimName: mysql-pvc
---
apiVersion: v1
kind: Service
metadata:
  name: mysql-service
spec:
  selector:
    app: mysql
  ports:
  - port: 3306
  type: ClusterIP', TRUE),

('Redis Cache', 'Redis in-memory cache', 'Databases', 'fa-bolt',
'apiVersion: apps/v1
kind: Deployment
metadata:
  name: redis
spec:
  selector:
    matchLabels:
      app: redis
  template:
    metadata:
      labels:
        app: redis
    spec:
      containers:
      - name: redis
        image: redis:alpine
        ports:
        - containerPort: 6379
---
apiVersion: v1
kind: Service
metadata:
  name: redis-service
spec:
  selector:
    app: redis
  ports:
  - port: 6379
  type: ClusterIP', TRUE),

('WordPress', 'WordPress with MySQL', 'CMS', 'fa-wordpress',
'apiVersion: v1
kind: Secret
metadata:
  name: wordpress-secrets
type: Opaque
stringData:
  mysql-password: "changeme"
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: wordpress
spec:
  selector:
    matchLabels:
      app: wordpress
  template:
    metadata:
      labels:
        app: wordpress
    spec:
      containers:
      - name: wordpress
        image: wordpress:latest
        env:
        - name: WORDPRESS_DB_HOST
          value: mysql-service
        - name: WORDPRESS_DB_PASSWORD
          valueFrom:
            secretKeyRef:
              name: wordpress-secrets
              key: mysql-password
        ports:
        - containerPort: 80
---
apiVersion: v1
kind: Service
metadata:
  name: wordpress-service
spec:
  selector:
    app: wordpress
  ports:
  - port: 80
  type: LoadBalancer', TRUE)

ON DUPLICATE KEY UPDATE description = VALUES(description);
