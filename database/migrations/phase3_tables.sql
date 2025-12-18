-- =====================================================
-- Phase 3 Database Migration - Code0.space
-- Payment Gateways & Server Connectivity
-- Run this SQL on your MySQL database
-- =====================================================

-- =====================================================
-- 0. SITE SETTINGS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS site_settings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT,
    setting_type ENUM('text', 'number', 'boolean', 'json', 'email', 'url') DEFAULT 'text',
    setting_group VARCHAR(50) DEFAULT 'general',
    label VARCHAR(100),
    description TEXT,
    is_public BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert default settings
INSERT IGNORE INTO site_settings (setting_key, setting_value, setting_type, setting_group, label, description, is_public) VALUES
-- Company Settings
('company_name', 'Code0.space', 'text', 'company', 'Company Name', 'Your company or business name', true),
('company_email', 'info@code0.space', 'email', 'company', 'Company Email', 'Primary contact email', true),
('support_email', 'support@code0.space', 'email', 'company', 'Support Email', 'Customer support email', true),
('company_phone', '+92 336 5032557', 'text', 'company', 'Phone Number', 'Contact phone number', true),
('company_address', 'Lahore, Pakistan', 'text', 'company', 'Address', 'Business address', true),

-- Email/SMTP Settings
('smtp_host', 'smtp.gmail.com', 'text', 'email', 'SMTP Host', 'SMTP server hostname', false),
('smtp_port', '587', 'number', 'email', 'SMTP Port', 'SMTP server port', false),
('smtp_user', '', 'email', 'email', 'SMTP Username', 'SMTP authentication username', false),
('smtp_password', '', 'text', 'email', 'SMTP Password', 'SMTP authentication password', false),
('smtp_secure', 'tls', 'text', 'email', 'SMTP Security', 'TLS or SSL', false),

-- Payment Method Settings (for public display)
('payment_jazzcash_enabled', 'true', 'boolean', 'payment', 'JazzCash Enabled', 'Enable JazzCash payment option', true),
('payment_jazzcash_name', 'Code0.space', 'text', 'payment', 'JazzCash Account Name', 'Name shown for JazzCash', true),
('payment_jazzcash_number', '0310-5907981', 'text', 'payment', 'JazzCash Number', 'JazzCash account number', true),

('payment_easypaisa_enabled', 'true', 'boolean', 'payment', 'EasyPaisa Enabled', 'Enable EasyPaisa payment option', true),
('payment_easypaisa_name', 'Code0.space', 'text', 'payment', 'EasyPaisa Account Name', 'Name shown for EasyPaisa', true),
('payment_easypaisa_number', '0310-5907981', 'text', 'payment', 'EasyPaisa Number', 'EasyPaisa account number', true),

('payment_bank_enabled', 'true', 'boolean', 'payment', 'Bank Transfer Enabled', 'Enable bank transfer option', true),
('payment_bank_name', 'HBL', 'text', 'payment', 'Bank Name', 'Bank name', true),
('payment_bank_account_title', 'Code0.space', 'text', 'payment', 'Account Title', 'Bank account holder name', true),
('payment_bank_account_number', '', 'text', 'payment', 'Account Number', 'Bank account number', true),
('payment_bank_iban', '', 'text', 'payment', 'IBAN', 'International Bank Account Number', true),

('payment_notes_email', 'info@code0.space', 'email', 'payment', 'Payment Confirmation Email', 'Email to send payment screenshots', true),
('payment_notes_phone', '+92 336 5032557', 'text', 'payment', 'Urgent Payment Phone', 'Phone for urgent payments', true);

-- =====================================================
-- 1. PAYMENT GATEWAYS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS payment_gateways (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(50) UNIQUE NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    logo VARCHAR(255),
    gateway_type ENUM('jazzcash', 'easypaisa', 'bank_transfer', 'stripe', 'paypal', 'other') NOT NULL,
    credentials JSON,
    settings JSON,
    instructions TEXT,
    is_active BOOLEAN DEFAULT FALSE,
    is_test_mode BOOLEAN DEFAULT TRUE,
    display_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert default payment gateways (ready for configuration)
INSERT IGNORE INTO payment_gateways (name, slug, display_name, description, gateway_type, credentials, settings, instructions, display_order) VALUES
('JazzCash', 'jazzcash', 'JazzCash', 'Pay via JazzCash mobile wallet', 'jazzcash',
'{"merchant_id": "", "password": "", "integrity_salt": "", "api_url": "https://sandbox.jazzcash.com.pk/ApplicationAPI/API/Payment/DoTransaction", "return_url": ""}',
'{"min_amount": 10, "max_amount": 50000, "currency": "PKR"}',
'1. Click Pay with JazzCash\n2. Enter your JazzCash mobile number\n3. Enter your MPIN to confirm\n4. You will receive confirmation SMS', 1),

('EasyPaisa', 'easypaisa', 'EasyPaisa', 'Pay via EasyPaisa mobile wallet', 'easypaisa',
'{"store_id": "", "store_password": "", "account_number": "", "api_url": "https://easypaystg.easypaisa.com.pk/easypay-service/rest/v4/initiate-ma-transaction", "return_url": ""}',
'{"min_amount": 10, "max_amount": 50000, "currency": "PKR"}',
'1. Click Pay with EasyPaisa\n2. Enter your EasyPaisa mobile number\n3. Approve payment from your EasyPaisa app\n4. You will receive confirmation SMS', 2),

('Bank Transfer', 'bank_transfer', 'Bank Transfer', 'Direct bank transfer to our account', 'bank_transfer',
'{"bank_name": "", "account_title": "", "account_number": "", "iban": "", "branch_code": "", "swift_code": ""}',
'{"min_amount": 100, "max_amount": 1000000, "currency": "PKR", "requires_approval": true}',
'1. Transfer the amount to the bank account shown\n2. Upload your payment receipt/screenshot\n3. We will verify and confirm within 24 hours', 3);

-- =====================================================
-- 2. PAYMENT TRANSACTIONS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS payment_transactions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    transaction_id VARCHAR(100) UNIQUE NOT NULL,
    user_id INT NOT NULL,
    order_id INT,
    invoice_id INT,
    gateway_id INT NOT NULL,
    gateway_slug VARCHAR(50) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'PKR',
    status ENUM('pending', 'processing', 'completed', 'failed', 'refunded', 'cancelled') DEFAULT 'pending',
    payment_method VARCHAR(50),
    gateway_response JSON,
    gateway_transaction_id VARCHAR(255),
    payer_mobile VARCHAR(20),
    payer_email VARCHAR(255),
    payer_name VARCHAR(100),
    receipt_url VARCHAR(255),
    admin_notes TEXT,
    verified_by INT,
    verified_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_transactions_user (user_id),
    INDEX idx_transactions_order (order_id),
    INDEX idx_transactions_invoice (invoice_id),
    INDEX idx_transactions_status (status),
    INDEX idx_transactions_gateway (gateway_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL,
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE SET NULL,
    FOREIGN KEY (gateway_id) REFERENCES payment_gateways(id) ON DELETE RESTRICT,
    FOREIGN KEY (verified_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- =====================================================
-- 3. CLIENT SERVER CREDENTIALS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS client_servers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    server_type ENUM('vps', 'dedicated', 'shared', 'cloud', 'other') DEFAULT 'vps',
    hostname VARCHAR(255) NOT NULL,
    ip_address VARCHAR(45),
    port INT DEFAULT 22,
    username VARCHAR(100),
    password_encrypted TEXT,
    ssh_key TEXT,
    auth_method ENUM('password', 'ssh_key') DEFAULT 'password',
    os_type VARCHAR(50),
    status ENUM('active', 'inactive', 'suspended') DEFAULT 'active',
    last_connected_at TIMESTAMP NULL,
    connection_count INT DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_servers_user (user_id),
    INDEX idx_servers_status (status),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- =====================================================
-- 4. SERVER CONNECTION LOGS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS server_connection_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    server_id INT NOT NULL,
    user_id INT NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    status ENUM('connected', 'disconnected', 'failed') NOT NULL,
    duration_seconds INT DEFAULT 0,
    error_message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_conn_logs_server (server_id),
    INDEX idx_conn_logs_user (user_id),
    FOREIGN KEY (server_id) REFERENCES client_servers(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- =====================================================
-- 5. ADD PAYMENT FIELDS TO ORDERS TABLE
-- =====================================================
-- Note: These ALTER statements may fail if columns already exist - that's OK
-- Run each separately or ignore errors for existing columns

-- Check and add payment_status column
SET @exist_payment_status := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'payment_status');
SET @sql_payment_status := IF(@exist_payment_status = 0,
    'ALTER TABLE orders ADD COLUMN payment_status ENUM(''unpaid'', ''partial'', ''paid'', ''refunded'') DEFAULT ''unpaid'' AFTER status',
    'SELECT 1');
PREPARE stmt FROM @sql_payment_status;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Check and add payment_gateway column
SET @exist_payment_gateway := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'payment_gateway');
SET @sql_payment_gateway := IF(@exist_payment_gateway = 0,
    'ALTER TABLE orders ADD COLUMN payment_gateway VARCHAR(50) AFTER payment_status',
    'SELECT 1');
PREPARE stmt FROM @sql_payment_gateway;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Check and add payment_transaction_id column
SET @exist_payment_txn := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'payment_transaction_id');
SET @sql_payment_txn := IF(@exist_payment_txn = 0,
    'ALTER TABLE orders ADD COLUMN payment_transaction_id VARCHAR(100) AFTER payment_gateway',
    'SELECT 1');
PREPARE stmt FROM @sql_payment_txn;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- =====================================================
-- 6. UPDATE KB CATEGORIES WITH DEVOPS CONTENT
-- =====================================================

-- Update existing categories to DevOps-focused content
UPDATE kb_categories SET
    name = 'Getting Started',
    description = 'New to Code0.space? Start here!',
    icon = 'fa-rocket'
WHERE slug = 'getting-started';

UPDATE kb_categories SET
    name = 'CI/CD Pipelines',
    description = 'Automate your deployment workflows',
    icon = 'fa-code-branch'
WHERE slug = 'account-billing';

UPDATE kb_categories SET
    name = 'Containerization',
    description = 'Docker and Kubernetes guides',
    icon = 'fa-docker'
WHERE slug = 'projects';

UPDATE kb_categories SET
    name = 'Cloud Infrastructure',
    description = 'AWS, Azure, and GCP documentation',
    icon = 'fa-cloud'
WHERE slug = 'invoices-payments';

UPDATE kb_categories SET
    name = 'Monitoring & Logging',
    description = 'Track and analyze your systems',
    icon = 'fa-chart-line'
WHERE slug = 'technical-support';

UPDATE kb_categories SET
    name = 'Security',
    description = 'Secure your infrastructure',
    icon = 'fa-shield-alt'
WHERE slug = 'faqs';

-- Insert new DevOps-focused categories (if they don't exist)
INSERT IGNORE INTO kb_categories (name, slug, icon, display_order, description, status) VALUES
('CI/CD Pipelines', 'cicd-pipelines', 'fa-code-branch', 2, 'Automate your deployment workflows', 'active'),
('Containerization', 'containerization', 'fa-docker', 3, 'Docker and Kubernetes guides', 'active'),
('Cloud Infrastructure', 'cloud-infrastructure', 'fa-cloud', 4, 'AWS, Azure, and GCP documentation', 'active'),
('Monitoring & Logging', 'monitoring-logging', 'fa-chart-line', 5, 'Track and analyze your systems', 'active'),
('Security', 'security', 'fa-shield-alt', 6, 'Secure your infrastructure', 'active');

-- =====================================================
-- 7. ADD SAMPLE KB ARTICLES
-- =====================================================

INSERT IGNORE INTO kb_articles (title, slug, content, category_id, status, display_order) VALUES
('Quick Start Guide', 'quick-start-guide',
'<h2>Welcome to Code0.space</h2>
<p>This guide will help you get started with our DevOps services.</p>
<h3>Step 1: Create Your Account</h3>
<p>Sign up for an account to access all our services and manage your projects.</p>
<h3>Step 2: Choose Your Service</h3>
<p>Browse our products and services to find the right solution for your needs.</p>
<h3>Step 3: Place Your Order</h3>
<p>Add items to your cart and complete checkout. Our team will contact you within 24 hours.</p>
<h3>Step 4: Track Progress</h3>
<p>Use your client dashboard to monitor project status and communicate with our team.</p>',
(SELECT id FROM kb_categories WHERE slug = 'getting-started' LIMIT 1), 'published', 1),

('Account Setup', 'account-setup',
'<h2>Setting Up Your Account</h2>
<p>Learn how to configure your Code0.space account for optimal experience.</p>
<h3>Profile Settings</h3>
<p>Update your personal information, contact details, and notification preferences.</p>
<h3>Security Settings</h3>
<p>Enable two-factor authentication and manage your login sessions.</p>
<h3>Billing Information</h3>
<p>Add payment methods and view your billing history.</p>',
(SELECT id FROM kb_categories WHERE slug = 'getting-started' LIMIT 1), 'published', 2),

('Jenkins Setup Guide', 'jenkins-setup',
'<h2>Setting Up Jenkins for CI/CD</h2>
<p>A comprehensive guide to setting up Jenkins for your projects.</p>
<h3>Prerequisites</h3>
<ul>
<li>Java 11 or higher</li>
<li>2GB RAM minimum</li>
<li>10GB disk space</li>
</ul>
<h3>Installation Steps</h3>
<p>Follow our step-by-step guide to install and configure Jenkins on your server.</p>
<h3>Best Practices</h3>
<p>Learn about pipeline best practices, security configurations, and plugin management.</p>',
(SELECT id FROM kb_categories WHERE slug IN ('cicd-pipelines', 'account-billing') LIMIT 1), 'published', 1),

('GitHub Actions Tutorial', 'github-actions-tutorial',
'<h2>CI/CD with GitHub Actions</h2>
<p>Learn how to automate your workflows using GitHub Actions.</p>
<h3>Creating Your First Workflow</h3>
<p>Create a .github/workflows directory and add your workflow YAML files.</p>
<h3>Common Workflow Examples</h3>
<ul>
<li>Build and test on push</li>
<li>Deploy to production on release</li>
<li>Scheduled tasks</li>
</ul>',
(SELECT id FROM kb_categories WHERE slug IN ('cicd-pipelines', 'account-billing') LIMIT 1), 'published', 2),

('Docker Basics', 'docker-basics',
'<h2>Getting Started with Docker</h2>
<p>Learn the fundamentals of containerization with Docker.</p>
<h3>Key Concepts</h3>
<ul>
<li>Images vs Containers</li>
<li>Dockerfile basics</li>
<li>Docker Compose</li>
</ul>
<h3>Common Commands</h3>
<pre>docker build -t myapp .
docker run -p 8080:80 myapp
docker-compose up -d</pre>',
(SELECT id FROM kb_categories WHERE slug IN ('containerization', 'projects') LIMIT 1), 'published', 1),

('Kubernetes Setup', 'kubernetes-setup',
'<h2>Kubernetes Cluster Setup</h2>
<p>Deploy and manage your applications with Kubernetes.</p>
<h3>Cluster Options</h3>
<ul>
<li>Managed: EKS, GKE, AKS</li>
<li>Self-hosted: kubeadm, k3s</li>
<li>Local: minikube, kind</li>
</ul>
<h3>Core Components</h3>
<p>Understanding Pods, Services, Deployments, and ConfigMaps.</p>',
(SELECT id FROM kb_categories WHERE slug IN ('containerization', 'projects') LIMIT 1), 'published', 2),

('AWS Configuration Guide', 'aws-configuration',
'<h2>AWS Infrastructure Setup</h2>
<p>Configure your AWS environment for production workloads.</p>
<h3>Essential Services</h3>
<ul>
<li>EC2 - Virtual servers</li>
<li>RDS - Managed databases</li>
<li>S3 - Object storage</li>
<li>CloudFront - CDN</li>
</ul>
<h3>Security Best Practices</h3>
<p>IAM policies, security groups, and VPC configuration.</p>',
(SELECT id FROM kb_categories WHERE slug IN ('cloud-infrastructure', 'invoices-payments') LIMIT 1), 'published', 1),

('Terraform Infrastructure as Code', 'terraform-guide',
'<h2>Infrastructure as Code with Terraform</h2>
<p>Manage your cloud infrastructure with Terraform.</p>
<h3>Getting Started</h3>
<pre>terraform init
terraform plan
terraform apply</pre>
<h3>Best Practices</h3>
<ul>
<li>Use modules for reusability</li>
<li>Store state remotely</li>
<li>Version control your configs</li>
</ul>',
(SELECT id FROM kb_categories WHERE slug IN ('cloud-infrastructure', 'invoices-payments') LIMIT 1), 'published', 2),

('Prometheus & Grafana Setup', 'prometheus-grafana-setup',
'<h2>Monitoring with Prometheus & Grafana</h2>
<p>Set up comprehensive monitoring for your infrastructure.</p>
<h3>Prometheus</h3>
<p>Collect and store metrics from your applications and servers.</p>
<h3>Grafana</h3>
<p>Create beautiful dashboards to visualize your metrics.</p>
<h3>Alert Configuration</h3>
<p>Set up alerting rules to notify you of issues.</p>',
(SELECT id FROM kb_categories WHERE slug IN ('monitoring-logging', 'technical-support') LIMIT 1), 'published', 1),

('Security Best Practices', 'security-best-practices',
'<h2>DevOps Security Best Practices</h2>
<p>Secure your infrastructure and applications.</p>
<h3>Infrastructure Security</h3>
<ul>
<li>Firewall configuration</li>
<li>Network segmentation</li>
<li>Regular updates and patches</li>
</ul>
<h3>Application Security</h3>
<ul>
<li>SSL/TLS configuration</li>
<li>Secret management</li>
<li>Vulnerability scanning</li>
</ul>',
(SELECT id FROM kb_categories WHERE slug IN ('security', 'faqs') LIMIT 1), 'published', 1);

-- =====================================================
-- 8. SAMPLE BLOG POSTS
-- =====================================================

INSERT IGNORE INTO blog_posts (title, slug, excerpt, content, category_id, status, featured_image, meta_title, meta_description, views) VALUES
('Getting Started with Docker: A Complete Beginner Guide', 'getting-started-with-docker',
'Learn the fundamentals of Docker containerization and how it can revolutionize your development workflow.',
'<h2>What is Docker?</h2>
<p>Docker is an open-source platform that automates the deployment, scaling, and management of applications using containerization technology. Containers allow you to package an application with all of its dependencies into a standardized unit for software development.</p>

<h3>Why Use Docker?</h3>
<ul>
<li><strong>Consistency:</strong> Docker ensures that your application runs the same way in development, testing, and production environments.</li>
<li><strong>Isolation:</strong> Each container runs in isolation, preventing conflicts between applications.</li>
<li><strong>Efficiency:</strong> Containers are lightweight and share the host OS kernel, making them more efficient than traditional VMs.</li>
<li><strong>Portability:</strong> Docker containers can run on any system that supports Docker.</li>
</ul>

<h3>Installing Docker</h3>
<p>To install Docker on Ubuntu, run the following commands:</p>
<pre><code class="language-bash">sudo apt update
sudo apt install docker.io
sudo systemctl start docker
sudo systemctl enable docker</code></pre>

<h3>Your First Docker Container</h3>
<p>Let''s run a simple Hello World container:</p>
<pre><code class="language-bash">docker run hello-world</code></pre>

<h3>Creating a Dockerfile</h3>
<p>A Dockerfile is a text file that contains instructions for building a Docker image:</p>
<pre><code class="language-dockerfile">FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3000
CMD ["npm", "start"]</code></pre>

<h3>Conclusion</h3>
<p>Docker is an essential tool for modern DevOps practices. Start experimenting with containers today and see how they can improve your development workflow!</p>',
(SELECT id FROM blog_categories WHERE slug = 'cloud-devops' LIMIT 1), 'published', '/images/blog/docker-guide.jpg', 'Docker Beginner Guide - Learn Containerization', 'Complete guide to getting started with Docker containerization for beginners.', 156),

('CI/CD Best Practices for Modern Development Teams', 'cicd-best-practices',
'Discover the essential CI/CD practices that will help your team deliver software faster and more reliably.',
'<h2>Introduction to CI/CD</h2>
<p>Continuous Integration (CI) and Continuous Deployment (CD) are practices that enable development teams to deliver code changes more frequently and reliably. In this post, we''ll explore the best practices that leading teams follow.</p>

<h3>1. Automate Everything</h3>
<p>The foundation of CI/CD is automation. Every step from code commit to production deployment should be automated:</p>
<ul>
<li>Automated builds</li>
<li>Automated testing (unit, integration, e2e)</li>
<li>Automated security scans</li>
<li>Automated deployments</li>
</ul>

<h3>2. Commit Code Frequently</h3>
<p>Smaller, more frequent commits are easier to review, test, and deploy. Aim for at least one commit per day per developer.</p>

<h3>3. Maintain a Single Source Repository</h3>
<p>Keep all your code in a version control system like Git. Use branching strategies like GitFlow or trunk-based development.</p>

<h3>4. Build Once, Deploy Many</h3>
<p>Build your artifact once and promote the same artifact through all environments (dev, staging, production).</p>

<h3>5. Keep the Build Fast</h3>
<p>A fast feedback loop is crucial. Aim for builds under 10 minutes. Use parallel testing and caching to speed things up.</p>

<h3>Popular CI/CD Tools</h3>
<ul>
<li><strong>Jenkins:</strong> Open-source automation server</li>
<li><strong>GitHub Actions:</strong> Native CI/CD for GitHub</li>
<li><strong>GitLab CI:</strong> Built into GitLab</li>
<li><strong>CircleCI:</strong> Cloud-native CI/CD platform</li>
<li><strong>AWS CodePipeline:</strong> AWS native CI/CD service</li>
</ul>

<h3>Conclusion</h3>
<p>Implementing these CI/CD best practices will help your team deliver better software faster. Start with the basics and gradually improve your pipeline.</p>',
(SELECT id FROM blog_categories WHERE slug = 'cloud-devops' LIMIT 1), 'published', '/images/blog/cicd-practices.jpg', 'CI/CD Best Practices Guide', 'Essential CI/CD practices for modern development teams to deliver software faster.', 234),

('Kubernetes vs Docker Swarm: Which Should You Choose?', 'kubernetes-vs-docker-swarm',
'A comprehensive comparison of Kubernetes and Docker Swarm to help you choose the right container orchestration platform.',
'<h2>Container Orchestration Overview</h2>
<p>As containerized applications grow, you need a way to manage, scale, and maintain them. This is where container orchestration comes in. The two most popular options are Kubernetes and Docker Swarm.</p>

<h3>Docker Swarm</h3>
<p>Docker Swarm is Docker''s native clustering and orchestration solution. It''s built into Docker and is known for its simplicity.</p>

<h4>Pros:</h4>
<ul>
<li>Easy to set up and use</li>
<li>Native Docker integration</li>
<li>Lightweight and fast</li>
<li>Uses standard Docker API</li>
</ul>

<h4>Cons:</h4>
<ul>
<li>Limited functionality compared to Kubernetes</li>
<li>Smaller community</li>
<li>Less enterprise adoption</li>
</ul>

<h3>Kubernetes</h3>
<p>Kubernetes (K8s) is an open-source container orchestration platform originally developed by Google. It''s the industry standard for container orchestration.</p>

<h4>Pros:</h4>
<ul>
<li>Highly scalable and flexible</li>
<li>Large community and ecosystem</li>
<li>Self-healing capabilities</li>
<li>Advanced scheduling and load balancing</li>
<li>Extensive features (secrets, config maps, RBAC)</li>
</ul>

<h4>Cons:</h4>
<ul>
<li>Steeper learning curve</li>
<li>More complex setup</li>
<li>Higher resource overhead</li>
</ul>

<h3>When to Choose What?</h3>
<p><strong>Choose Docker Swarm if:</strong></p>
<ul>
<li>You need a simple solution quickly</li>
<li>Your team is already familiar with Docker</li>
<li>You have smaller scale deployments</li>
</ul>

<p><strong>Choose Kubernetes if:</strong></p>
<ul>
<li>You need advanced orchestration features</li>
<li>You''re running large-scale production workloads</li>
<li>You need multi-cloud support</li>
</ul>

<h3>Conclusion</h3>
<p>Both platforms have their place. For most production environments, Kubernetes is the recommended choice due to its flexibility and ecosystem support.</p>',
(SELECT id FROM blog_categories WHERE slug = 'cloud-devops' LIMIT 1), 'published', '/images/blog/k8s-vs-swarm.jpg', 'Kubernetes vs Docker Swarm Comparison', 'Compare Kubernetes and Docker Swarm to choose the right container orchestration platform.', 189),

('AWS Cost Optimization: 10 Tips to Reduce Your Cloud Bill', 'aws-cost-optimization-tips',
'Practical strategies to optimize your AWS spending without compromising performance or reliability.',
'<h2>Why AWS Cost Optimization Matters</h2>
<p>Cloud costs can quickly spiral out of control if not managed properly. Here are 10 proven strategies to keep your AWS bill under control.</p>

<h3>1. Right-Size Your Instances</h3>
<p>Many organizations over-provision their EC2 instances. Use AWS Cost Explorer and Compute Optimizer to identify underutilized instances and resize them.</p>

<h3>2. Use Reserved Instances</h3>
<p>For predictable workloads, Reserved Instances can save up to 72% compared to On-Demand pricing. Consider 1-year or 3-year commitments.</p>

<h3>3. Leverage Spot Instances</h3>
<p>Spot Instances offer up to 90% savings for fault-tolerant and flexible workloads. Great for batch processing, CI/CD, and testing.</p>

<h3>4. Implement Auto Scaling</h3>
<p>Configure Auto Scaling groups to scale resources based on demand. Don''t pay for capacity you don''t need.</p>

<h3>5. Clean Up Unused Resources</h3>
<ul>
<li>Delete unattached EBS volumes</li>
<li>Remove unused Elastic IPs</li>
<li>Delete old snapshots</li>
<li>Terminate unused EC2 instances</li>
</ul>

<h3>6. Use S3 Lifecycle Policies</h3>
<p>Move infrequently accessed data to cheaper storage classes like S3 Glacier. Set up automatic transitions based on age.</p>

<h3>7. Optimize Data Transfer</h3>
<p>Data transfer costs can add up. Use CloudFront for content delivery and VPC endpoints for AWS service access.</p>

<h3>8. Monitor with Cost Allocation Tags</h3>
<p>Tag all resources and use Cost Allocation Tags to track spending by project, team, or environment.</p>

<h3>9. Use AWS Savings Plans</h3>
<p>Savings Plans offer flexible pricing with savings up to 66% in exchange for a commitment to a consistent amount of usage.</p>

<h3>10. Set Up Billing Alerts</h3>
<p>Create CloudWatch billing alerts to notify you when spending exceeds thresholds. Prevent surprise bills!</p>

<h3>Conclusion</h3>
<p>Implementing these strategies can significantly reduce your AWS bill. Start with the quick wins and work towards more advanced optimizations.</p>',
(SELECT id FROM blog_categories WHERE slug = 'news' LIMIT 1), 'published', '/images/blog/aws-cost.jpg', 'AWS Cost Optimization Tips', '10 practical strategies to reduce your AWS cloud bill without compromising performance.', 312),

('Infrastructure as Code: Getting Started with Terraform', 'infrastructure-as-code-terraform',
'Learn how to manage your cloud infrastructure using Terraform and embrace the Infrastructure as Code paradigm.',
'<h2>What is Infrastructure as Code?</h2>
<p>Infrastructure as Code (IaC) is the practice of managing and provisioning infrastructure through machine-readable configuration files rather than manual processes. Terraform is one of the most popular IaC tools available today.</p>

<h3>Why Terraform?</h3>
<ul>
<li><strong>Cloud Agnostic:</strong> Works with AWS, Azure, GCP, and many more</li>
<li><strong>Declarative:</strong> Describe what you want, not how to create it</li>
<li><strong>State Management:</strong> Tracks the current state of your infrastructure</li>
<li><strong>Plan Before Apply:</strong> Preview changes before applying them</li>
</ul>

<h3>Installing Terraform</h3>
<pre><code class="language-bash"># On Ubuntu/Debian
wget -O- https://apt.releases.hashicorp.com/gpg | sudo gpg --dearmor -o /usr/share/keyrings/hashicorp-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/hashicorp-archive-keyring.gpg] https://apt.releases.hashicorp.com $(lsb_release -cs) main" | sudo tee /etc/apt/sources.list.d/hashicorp.list
sudo apt update && sudo apt install terraform</code></pre>

<h3>Your First Terraform Configuration</h3>
<p>Create a file named <code>main.tf</code>:</p>
<pre><code class="language-hcl">provider "aws" {
  region = "us-east-1"
}

resource "aws_instance" "web" {
  ami           = "ami-0c55b159cbfafe1f0"
  instance_type = "t2.micro"

  tags = {
    Name = "HelloWorld"
  }
}</code></pre>

<h3>Terraform Workflow</h3>
<ol>
<li><strong>terraform init:</strong> Initialize the working directory</li>
<li><strong>terraform plan:</strong> Preview the changes</li>
<li><strong>terraform apply:</strong> Apply the changes</li>
<li><strong>terraform destroy:</strong> Tear down the infrastructure</li>
</ol>

<h3>Best Practices</h3>
<ul>
<li>Use remote state storage (S3 + DynamoDB for AWS)</li>
<li>Organize code into modules</li>
<li>Use variables for flexibility</li>
<li>Version control your Terraform files</li>
<li>Use workspaces for different environments</li>
</ul>

<h3>Conclusion</h3>
<p>Terraform is a powerful tool that makes infrastructure management reproducible and version-controlled. Start small and gradually adopt more advanced features.</p>',
(SELECT id FROM blog_categories WHERE slug = 'tutorials' LIMIT 1), 'published', '/images/blog/terraform.jpg', 'Terraform IaC Guide', 'Getting started with Terraform for Infrastructure as Code management.', 267),

('Securing Your DevOps Pipeline: A Complete Guide', 'securing-devops-pipeline',
'Essential security practices to protect your CI/CD pipeline and ensure secure software delivery.',
'<h2>The Importance of DevSecOps</h2>
<p>Security should be integrated into every stage of the software development lifecycle. DevSecOps brings security practices into the DevOps workflow.</p>

<h3>1. Secure Your Source Code</h3>
<ul>
<li>Enable branch protection rules</li>
<li>Require code reviews before merging</li>
<li>Use signed commits</li>
<li>Never commit secrets to the repository</li>
</ul>

<h3>2. Secret Management</h3>
<p>Never hardcode secrets in your code or configuration files. Use dedicated secret management solutions:</p>
<ul>
<li>HashiCorp Vault</li>
<li>AWS Secrets Manager</li>
<li>Azure Key Vault</li>
<li>GitHub Secrets (for Actions)</li>
</ul>

<h3>3. Dependency Scanning</h3>
<p>Regularly scan your dependencies for vulnerabilities:</p>
<pre><code class="language-bash"># For Node.js
npm audit

# For Python
pip-audit

# For containers
trivy image your-image:tag</code></pre>

<h3>4. Container Security</h3>
<ul>
<li>Use minimal base images (Alpine, distroless)</li>
<li>Run containers as non-root</li>
<li>Scan images for vulnerabilities</li>
<li>Sign and verify images</li>
</ul>

<h3>5. Pipeline Security</h3>
<ul>
<li>Limit pipeline permissions (least privilege)</li>
<li>Use ephemeral build agents</li>
<li>Audit pipeline configurations</li>
<li>Separate production deployments</li>
</ul>

<h3>6. Infrastructure Security</h3>
<ul>
<li>Use Infrastructure as Code for consistency</li>
<li>Implement network segmentation</li>
<li>Enable logging and monitoring</li>
<li>Regular security assessments</li>
</ul>

<h3>Security Tools to Consider</h3>
<ul>
<li><strong>SAST:</strong> SonarQube, Checkmarx</li>
<li><strong>DAST:</strong> OWASP ZAP, Burp Suite</li>
<li><strong>Container Scanning:</strong> Trivy, Clair</li>
<li><strong>Secret Detection:</strong> git-secrets, TruffleHog</li>
</ul>

<h3>Conclusion</h3>
<p>Security is everyone''s responsibility. By integrating security into your DevOps pipeline, you can catch vulnerabilities early and deliver secure software.</p>',
(SELECT id FROM blog_categories WHERE slug = 'news' LIMIT 1), 'published', '/images/blog/devsecops.jpg', 'DevSecOps Pipeline Security Guide', 'Essential security practices to protect your CI/CD pipeline and software delivery.', 198);

-- =====================================================
-- USER TABLE EXTENSIONS (for improved client edit form)
-- =====================================================

-- Add new columns to users table if they don't exist
ALTER TABLE users ADD COLUMN IF NOT EXISTS tax_id VARCHAR(50) DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS website VARCHAR(255) DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS industry VARCHAR(50) DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS state VARCHAR(100) DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS postal_code VARCHAR(20) DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS timezone VARCHAR(50) DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_notes TEXT DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS login_count INT DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT FALSE;

-- =====================================================
-- END OF PHASE 3 MIGRATION
-- =====================================================
