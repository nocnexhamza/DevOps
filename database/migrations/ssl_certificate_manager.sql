-- SSL Certificate Manager Migration
-- Tracks and manages SSL certificates with auto-renewal support

-- SSL Certificates Table
CREATE TABLE IF NOT EXISTS ssl_certificates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    domain_id INT NULL,

    -- Certificate identification
    name VARCHAR(255) NOT NULL,
    common_name VARCHAR(255) NOT NULL,
    san_domains JSON NULL,  -- Subject Alternative Names

    -- Certificate type
    cert_type ENUM('lets_encrypt', 'custom', 'self_signed', 'wildcard') DEFAULT 'lets_encrypt',
    issuer VARCHAR(255) NULL,
    issuer_organization VARCHAR(255) NULL,

    -- Certificate data (encrypted in production)
    certificate TEXT NULL,
    private_key TEXT NULL,
    ca_bundle TEXT NULL,
    csr TEXT NULL,

    -- Validity
    valid_from TIMESTAMP NULL,
    valid_to TIMESTAMP NULL,
    serial_number VARCHAR(255) NULL,
    fingerprint VARCHAR(255) NULL,

    -- Auto-renewal
    auto_renew TINYINT(1) DEFAULT 1,
    renew_before_days INT DEFAULT 30,
    last_renewal_attempt TIMESTAMP NULL,
    renewal_error TEXT NULL,

    -- Challenge configuration (for Let's Encrypt)
    challenge_type ENUM('http-01', 'dns-01', 'tls-alpn-01') DEFAULT 'http-01',
    acme_account_id VARCHAR(255) NULL,

    -- Status
    status ENUM('pending', 'active', 'expired', 'revoked', 'error', 'renewing') DEFAULT 'pending',
    is_installed TINYINT(1) DEFAULT 0,

    -- Installation targets
    installed_on JSON NULL,  -- List of servers/services where installed

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    -- Indexes
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (domain_id) REFERENCES domains(id) ON DELETE SET NULL,
    INDEX idx_user_certs (user_id, status),
    INDEX idx_expiry (valid_to),
    INDEX idx_domain (domain_id),
    INDEX idx_auto_renew (auto_renew, valid_to)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Certificate Renewal Log
CREATE TABLE IF NOT EXISTS ssl_renewal_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    certificate_id INT NOT NULL,
    action ENUM('issued', 'renewed', 'revoked', 'installed', 'error') NOT NULL,
    old_serial VARCHAR(255) NULL,
    new_serial VARCHAR(255) NULL,
    old_expiry TIMESTAMP NULL,
    new_expiry TIMESTAMP NULL,
    error_message TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (certificate_id) REFERENCES ssl_certificates(id) ON DELETE CASCADE,
    INDEX idx_cert_log (certificate_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ACME Accounts (for Let's Encrypt)
CREATE TABLE IF NOT EXISTS acme_accounts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    email VARCHAR(255) NOT NULL,
    provider ENUM('lets_encrypt', 'lets_encrypt_staging', 'zerossl', 'buypass') DEFAULT 'lets_encrypt',
    account_url VARCHAR(500) NULL,
    private_key TEXT NULL,
    status ENUM('pending', 'registered', 'deactivated') DEFAULT 'pending',
    tos_agreed TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_acme (user_id, provider)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Pending Challenges
CREATE TABLE IF NOT EXISTS acme_challenges (
    id INT AUTO_INCREMENT PRIMARY KEY,
    certificate_id INT NOT NULL,
    domain VARCHAR(255) NOT NULL,
    challenge_type ENUM('http-01', 'dns-01', 'tls-alpn-01') NOT NULL,
    token VARCHAR(500) NOT NULL,
    key_authorization VARCHAR(500) NOT NULL,
    status ENUM('pending', 'processing', 'valid', 'invalid') DEFAULT 'pending',
    error_message TEXT NULL,
    expires_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (certificate_id) REFERENCES ssl_certificates(id) ON DELETE CASCADE,
    INDEX idx_cert_challenges (certificate_id, status),
    INDEX idx_token (token)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SELECT 'SSL Certificate Manager Migration Complete' as status;
