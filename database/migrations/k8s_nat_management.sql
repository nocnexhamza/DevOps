-- Kubernetes NAT Management Migration
-- Manages NAT rules, port forwarding, and network policies for K8s clusters

-- NAT Rules Table
CREATE TABLE IF NOT EXISTS k8s_nat_rules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    cluster_id INT NULL,
    namespace VARCHAR(255) NOT NULL DEFAULT 'default',

    -- Rule identification
    name VARCHAR(255) NOT NULL,
    description TEXT NULL,

    -- NAT Configuration
    rule_type ENUM('port_forward', 'ingress', 'egress', 'load_balancer', 'node_port') NOT NULL,
    protocol ENUM('TCP', 'UDP', 'SCTP') DEFAULT 'TCP',

    -- Source
    source_type ENUM('pod', 'service', 'deployment', 'external') NOT NULL,
    source_name VARCHAR(255) NULL,
    source_port INT NULL,
    source_ip VARCHAR(45) NULL,
    source_cidr VARCHAR(50) NULL,

    -- Destination
    dest_type ENUM('pod', 'service', 'external', 'node') NOT NULL,
    dest_name VARCHAR(255) NULL,
    dest_port INT NOT NULL,
    dest_ip VARCHAR(45) NULL,
    dest_cidr VARCHAR(50) NULL,

    -- External access
    external_port INT NULL,
    external_ip VARCHAR(45) NULL,
    node_port INT NULL,

    -- Status
    status ENUM('pending', 'active', 'inactive', 'error', 'deleted') DEFAULT 'pending',
    is_enabled TINYINT(1) DEFAULT 1,
    error_message TEXT NULL,

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    last_applied_at TIMESTAMP NULL,

    -- Indexes
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_rules (user_id, status),
    INDEX idx_cluster_rules (cluster_id, namespace),
    INDEX idx_rule_type (rule_type, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Port Forwarding Sessions
CREATE TABLE IF NOT EXISTS k8s_port_forwards (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    nat_rule_id INT NULL,
    cluster_id INT NULL,
    namespace VARCHAR(255) NOT NULL DEFAULT 'default',

    -- Target
    target_type ENUM('pod', 'service', 'deployment') NOT NULL,
    target_name VARCHAR(255) NOT NULL,
    target_port INT NOT NULL,

    -- Local binding
    local_port INT NOT NULL,
    local_address VARCHAR(45) DEFAULT '127.0.0.1',

    -- Status
    status ENUM('starting', 'running', 'stopped', 'error') DEFAULT 'starting',
    pid INT NULL,
    error_message TEXT NULL,

    -- Timestamps
    started_at TIMESTAMP NULL,
    stopped_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (nat_rule_id) REFERENCES k8s_nat_rules(id) ON DELETE SET NULL,
    INDEX idx_user_forwards (user_id, status),
    INDEX idx_local_port (local_port)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Network Policies
CREATE TABLE IF NOT EXISTS k8s_network_policies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    cluster_id INT NULL,
    namespace VARCHAR(255) NOT NULL DEFAULT 'default',

    -- Policy identification
    name VARCHAR(255) NOT NULL,
    description TEXT NULL,

    -- Policy spec (stored as JSON)
    policy_type ENUM('ingress', 'egress', 'both') DEFAULT 'ingress',
    pod_selector JSON NULL,
    ingress_rules JSON NULL,
    egress_rules JSON NULL,

    -- Status
    status ENUM('pending', 'applied', 'error', 'deleted') DEFAULT 'pending',
    is_enabled TINYINT(1) DEFAULT 1,
    error_message TEXT NULL,

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    applied_at TIMESTAMP NULL,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_policies (user_id, status),
    INDEX idx_cluster_policies (cluster_id, namespace)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Ingress Rules
CREATE TABLE IF NOT EXISTS k8s_ingress_rules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    cluster_id INT NULL,
    namespace VARCHAR(255) NOT NULL DEFAULT 'default',

    -- Ingress identification
    name VARCHAR(255) NOT NULL,
    description TEXT NULL,
    ingress_class VARCHAR(100) DEFAULT 'nginx',

    -- TLS
    tls_enabled TINYINT(1) DEFAULT 0,
    tls_secret_name VARCHAR(255) NULL,
    tls_hosts JSON NULL,

    -- Rules (stored as JSON array)
    rules JSON NOT NULL,
    annotations JSON NULL,

    -- Status
    status ENUM('pending', 'applied', 'error', 'deleted') DEFAULT 'pending',
    is_enabled TINYINT(1) DEFAULT 1,
    external_ip VARCHAR(45) NULL,
    error_message TEXT NULL,

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    applied_at TIMESTAMP NULL,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_ingress (user_id, status),
    INDEX idx_cluster_ingress (cluster_id, namespace)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- NAT Activity Log
CREATE TABLE IF NOT EXISTS k8s_nat_activity_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    rule_id INT NULL,
    rule_type VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    details TEXT NULL,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_activity (user_id, created_at),
    INDEX idx_rule_activity (rule_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SELECT 'K8s NAT Management Migration Complete' as status;
