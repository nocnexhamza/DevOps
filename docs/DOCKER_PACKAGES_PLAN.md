# Docker Hosting Packages - Implementation Plan

## Saved for Future Implementation
**Date:** December 26, 2024

---

## Database Schema: `docker_packages`

```sql
CREATE TABLE docker_packages (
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

    -- Pricing
    monthly_price DECIMAL(10,2) NOT NULL,
    yearly_price DECIMAL(10,2),
    setup_fee DECIMAL(10,2) DEFAULT 0,

    -- Features (JSON array)
    features JSON,

    -- Display
    is_popular BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    display_order INT DEFAULT 0,
    badge_text VARCHAR(50),

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

---

## Proposed Packages

| Package | vCPU | RAM | Storage | Bandwidth | Containers | Monthly | Yearly |
|---------|------|-----|---------|-----------|------------|---------|--------|
| **Starter** | 1 | 2 GB | 20 GB | 2 TB | 3 | $5.99 | $59.99 |
| **Developer** | 2 | 4 GB | 50 GB | 4 TB | 6 | $12.99 | $129.99 |
| **Business** | 4 | 8 GB | 100 GB | 8 TB | 12 | $24.99 | $249.99 |
| **Enterprise** | 8 | 16 GB | 200 GB | 16 TB | 25 | $49.99 | $499.99 |

---

## Features per Package

### Starter
- 3 Docker containers
- Basic monitoring
- Daily backups
- Community support
- 99.5% uptime SLA

### Developer
- 6 Docker containers
- Advanced monitoring
- Daily backups
- Email support
- CI/CD integration
- 99.9% uptime SLA

### Business
- 12 Docker containers
- Real-time monitoring
- Hourly backups
- Priority support
- CI/CD integration
- Custom domains
- SSL certificates
- 99.95% uptime SLA

### Enterprise
- 25 Docker containers
- Real-time monitoring + alerts
- Continuous backups
- 24/7 dedicated support
- CI/CD integration
- Custom domains (unlimited)
- SSL certificates
- Private registry
- Load balancing
- 99.99% uptime SLA

---

## Implementation Checklist

- [ ] Create database migration
- [ ] Admin Portal - Package CRUD
- [ ] Admin Portal - Package ordering/sorting
- [ ] Public Website - Pricing page
- [ ] Public Website - Feature comparison table
- [ ] Client Portal - View packages
- [ ] Client Portal - Order/upgrade flow
- [ ] Integration with billing system
- [ ] Integration with environment provisioning

---

## Reference: Hostinger Pricing Structure

| Plan | vCPU | RAM | NVMe Storage | Bandwidth | Price/mo |
|------|------|-----|--------------|-----------|----------|
| KVM 1 | 1 core | 4 GB | 50 GB | 4 TB | $4.99 |
| KVM 2 | 2 cores | 8 GB | 100 GB | 8 TB | $7.49 |
| KVM 4 | 4 cores | 16 GB | 200 GB | 16 TB | $9.99 |
| KVM 8 | 8 cores | 32 GB | 400 GB | 32 TB | $19.99 |

Source: https://www.hostinger.com/pricing/vps-hosting
