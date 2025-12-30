-- Helm System Database Migration
-- Run: mysql -u root -p your_database < database/migrations/helm_system.sql

-- Helm Repositories
CREATE TABLE IF NOT EXISTS helm_repositories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    url VARCHAR(500) NOT NULL,
    description TEXT,
    username VARCHAR(100),
    password VARCHAR(255),
    status ENUM('active', 'error', 'syncing') DEFAULT 'active',
    chart_count INT DEFAULT 0,
    last_synced TIMESTAMP NULL,
    last_error TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_name (name),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Helm Charts (cached from repositories)
CREATE TABLE IF NOT EXISTS helm_charts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    repository_id INT NOT NULL,
    repository_name VARCHAR(100) NOT NULL,
    name VARCHAR(255) NOT NULL,
    version VARCHAR(50) NOT NULL,
    app_version VARCHAR(50),
    description TEXT,
    icon VARCHAR(500),
    home VARCHAR(500),
    keywords JSON,
    maintainers JSON,
    sources JSON,
    all_versions JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_repository (repository_id),
    INDEX idx_name (name),
    INDEX idx_search (name, description(100)),
    FOREIGN KEY (repository_id) REFERENCES helm_repositories(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Helm Releases (installed charts)
CREATE TABLE IF NOT EXISTS helm_releases (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cluster_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    namespace VARCHAR(100) DEFAULT 'default',
    chart_name VARCHAR(255) NOT NULL,
    chart_version VARCHAR(50) NOT NULL,
    app_version VARCHAR(50),
    values_yaml TEXT,
    revision INT DEFAULT 1,
    status ENUM('pending', 'deployed', 'failed', 'uninstalling', 'uninstalled', 'superseded') DEFAULT 'pending',
    status_message TEXT,
    notes TEXT,
    first_deployed TIMESTAMP NULL,
    last_deployed TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_cluster (cluster_id),
    INDEX idx_namespace (namespace),
    INDEX idx_status (status),
    UNIQUE KEY unique_release (cluster_id, name, namespace),
    FOREIGN KEY (cluster_id) REFERENCES selfhosted_k8s_clusters(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Helm Release History
CREATE TABLE IF NOT EXISTS helm_release_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    release_id INT NOT NULL,
    revision INT NOT NULL,
    chart_version VARCHAR(50) NOT NULL,
    values_yaml TEXT,
    status VARCHAR(50),
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_release (release_id),
    INDEX idx_revision (revision),
    FOREIGN KEY (release_id) REFERENCES helm_releases(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Insert default repositories
INSERT IGNORE INTO helm_repositories (name, url, description) VALUES
('bitnami', 'https://charts.bitnami.com/bitnami', 'Bitnami Helm Charts - Production-ready applications'),
('prometheus-community', 'https://prometheus-community.github.io/helm-charts', 'Prometheus Community Helm Charts'),
('grafana', 'https://grafana.github.io/helm-charts', 'Grafana Helm Charts'),
('jetstack', 'https://charts.jetstack.io', 'Jetstack Charts (cert-manager)'),
('ingress-nginx', 'https://kubernetes.github.io/ingress-nginx', 'NGINX Ingress Controller');

SELECT 'Helm system tables created successfully' AS status;
