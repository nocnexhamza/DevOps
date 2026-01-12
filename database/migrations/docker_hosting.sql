-- =====================================================
-- DOCKER HOSTING MANAGEMENT TABLES
-- Created: 2026-01-01
-- =====================================================

-- 1. Docker Hosting Packages (Tiers)
CREATE TABLE IF NOT EXISTS docker_hosting_packages (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    short_description VARCHAR(255),

    -- Resources
    vcpu_cores INT NOT NULL DEFAULT 1,
    ram_gb INT NOT NULL DEFAULT 2,
    storage_gb INT NOT NULL DEFAULT 20,
    bandwidth_tb INT NOT NULL DEFAULT 2,
    container_limit INT NOT NULL DEFAULT 3,

    -- Features (JSON array of feature strings)
    features JSON,

    -- Pricing
    price_monthly DECIMAL(10,2) NOT NULL DEFAULT 0,
    price_yearly DECIMAL(10,2) DEFAULT NULL,
    setup_fee DECIMAL(10,2) DEFAULT 0,

    -- Display
    is_popular BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    display_order INT DEFAULT 0,
    badge_text VARCHAR(50),

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_active (is_active),
    INDEX idx_display_order (display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Client Docker Assignments
CREATE TABLE IF NOT EXISTS client_docker_assignments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    client_id INT NOT NULL,
    package_id INT NOT NULL,

    -- Environment Link (connects to existing docker_environments table)
    environment_id INT,

    -- Custom Resource Overrides (JSON)
    custom_resources JSON,

    -- Billing
    billing_cycle ENUM('monthly', 'yearly') DEFAULT 'monthly',
    next_billing_date DATE,
    amount DECIMAL(10,2) DEFAULT 0,

    -- Status
    status ENUM('pending', 'provisioning', 'active', 'suspended', 'cancelled', 'deleted') DEFAULT 'pending',
    status_message TEXT,

    -- Usage Tracking
    last_activity_at TIMESTAMP NULL,

    -- Timestamps
    provisioned_at TIMESTAMP NULL,
    expires_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by INT,

    FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (package_id) REFERENCES docker_hosting_packages(id),
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_client (client_id),
    INDEX idx_status (status),
    INDEX idx_package (package_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Docker Usage Logs (for billing and monitoring)
CREATE TABLE IF NOT EXISTS client_docker_usage_logs (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    assignment_id INT NOT NULL,

    -- Resource Metrics
    cpu_usage_percent DECIMAL(5,2) DEFAULT 0,
    memory_usage_mb INT DEFAULT 0,
    storage_usage_mb INT DEFAULT 0,
    bandwidth_usage_mb BIGINT DEFAULT 0,
    container_count INT DEFAULT 0,

    -- Limits (snapshot)
    cpu_limit INT,
    memory_limit_mb INT,
    storage_limit_mb INT,

    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (assignment_id) REFERENCES client_docker_assignments(id) ON DELETE CASCADE,
    INDEX idx_assignment_time (assignment_id, recorded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Docker Activity Logs (Audit Trail)
CREATE TABLE IF NOT EXISTS docker_activity_logs (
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

    FOREIGN KEY (assignment_id) REFERENCES client_docker_assignments(id) ON DELETE CASCADE,
    INDEX idx_assignment (assignment_id),
    INDEX idx_action (action),
    INDEX idx_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- INSERT DEFAULT PACKAGES
-- =====================================================

INSERT INTO docker_hosting_packages (name, slug, description, short_description, vcpu_cores, ram_gb, storage_gb, bandwidth_tb, container_limit, features, price_monthly, price_yearly, is_popular, display_order, badge_text) VALUES
('Starter', 'starter',
'Perfect for small projects and learning Docker. Get started with containerization at an affordable price.',
'3 containers, 2GB RAM, ideal for beginners',
1, 2, 20, 2, 3,
'["3 Docker containers", "Basic monitoring", "Daily backups", "Community support", "99.5% uptime SLA", "Shared resources"]',
5.99, 59.99, FALSE, 1, NULL),

('Developer', 'developer',
'Ideal for developers and small teams. More resources and better support for your growing projects.',
'6 containers, 4GB RAM, CI/CD ready',
2, 4, 50, 4, 6,
'["6 Docker containers", "Advanced monitoring", "Daily backups", "Email support", "CI/CD integration", "99.9% uptime SLA", "Docker Compose support"]',
12.99, 129.99, TRUE, 2, 'Most Popular'),

('Business', 'business',
'For growing businesses that need reliable container hosting with priority support.',
'12 containers, 8GB RAM, priority support',
4, 8, 100, 8, 12,
'["12 Docker containers", "Real-time monitoring", "Hourly backups", "Priority support", "CI/CD integration", "Custom domains", "SSL certificates", "99.95% uptime SLA", "Docker Swarm ready"]',
24.99, 249.99, FALSE, 3, NULL),

('Enterprise', 'enterprise',
'Full-featured container hosting for enterprises with dedicated resources and 24/7 support.',
'25 containers, 16GB RAM, 24/7 support',
8, 16, 200, 16, 25,
'["25 Docker containers", "Real-time monitoring + alerts", "Continuous backups", "24/7 dedicated support", "CI/CD integration", "Custom domains (unlimited)", "SSL certificates", "Private registry", "Load balancing", "99.99% uptime SLA", "Docker Swarm cluster"]',
49.99, 499.99, FALSE, 4, 'Best Value')
ON DUPLICATE KEY UPDATE name = VALUES(name);
