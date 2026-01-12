-- Domain Management Migration
-- Manages domains, DNS records, and domain linking

-- Domains Table
CREATE TABLE IF NOT EXISTS domains (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    domain_name VARCHAR(255) NOT NULL,

    -- Domain status
    status ENUM('pending', 'active', 'verified', 'expired', 'suspended') DEFAULT 'pending',
    verification_method ENUM('dns_txt', 'dns_cname', 'file', 'meta_tag') DEFAULT 'dns_txt',
    verification_token VARCHAR(255),
    verified_at TIMESTAMP NULL,

    -- SSL/TLS
    ssl_enabled TINYINT(1) DEFAULT 0,
    ssl_certificate TEXT NULL,
    ssl_private_key TEXT NULL,
    ssl_expires_at TIMESTAMP NULL,
    ssl_auto_renew TINYINT(1) DEFAULT 1,

    -- DNS Provider (for API integration)
    dns_provider ENUM('manual', 'cloudflare', 'route53', 'digitalocean', 'godaddy', 'namecheap') DEFAULT 'manual',
    dns_api_key VARCHAR(500) NULL,
    dns_zone_id VARCHAR(255) NULL,

    -- Linking
    linked_to_type ENUM('project', 'server', 'container', 'environment') NULL,
    linked_to_id INT NULL,

    -- Metadata
    registrar VARCHAR(255) NULL,
    registration_date DATE NULL,
    expiry_date DATE NULL,
    auto_renew_domain TINYINT(1) DEFAULT 0,

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    -- Indexes
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY idx_domain_name (domain_name),
    INDEX idx_user_domains (user_id, status),
    INDEX idx_expiry (expiry_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- DNS Records Table
CREATE TABLE IF NOT EXISTS dns_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    domain_id INT NOT NULL,

    -- Record details
    record_type ENUM('A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV', 'CAA', 'PTR') NOT NULL,
    name VARCHAR(255) NOT NULL,
    content VARCHAR(1000) NOT NULL,
    ttl INT DEFAULT 3600,
    priority INT NULL,  -- For MX records

    -- Status
    is_active TINYINT(1) DEFAULT 1,
    is_managed TINYINT(1) DEFAULT 0,  -- Managed by system vs user-created

    -- For provider sync
    provider_record_id VARCHAR(255) NULL,
    last_synced_at TIMESTAMP NULL,
    sync_error TEXT NULL,

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (domain_id) REFERENCES domains(id) ON DELETE CASCADE,
    INDEX idx_domain_records (domain_id, record_type),
    INDEX idx_record_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Domain Verification Log
CREATE TABLE IF NOT EXISTS domain_verification_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    domain_id INT NOT NULL,
    verification_type VARCHAR(50) NOT NULL,
    status ENUM('pending', 'success', 'failed') NOT NULL,
    details TEXT NULL,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (domain_id) REFERENCES domains(id) ON DELETE CASCADE,
    INDEX idx_domain_verification (domain_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- SSL Certificate Log
CREATE TABLE IF NOT EXISTS ssl_certificate_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    domain_id INT NOT NULL,
    action ENUM('issued', 'renewed', 'revoked', 'expired', 'error') NOT NULL,
    issuer VARCHAR(255),
    serial_number VARCHAR(255),
    valid_from TIMESTAMP NULL,
    valid_to TIMESTAMP NULL,
    error_message TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (domain_id) REFERENCES domains(id) ON DELETE CASCADE,
    INDEX idx_domain_ssl (domain_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SELECT 'Domain Management Migration Complete' as status;
