-- =====================================================
-- Phase 2 Database Migration - Code0.space
-- Run this SQL on your MySQL database
-- =====================================================

-- =====================================================
-- 1. ADMIN USERS TABLE (must be first - referenced by blog_posts, kb_articles)
-- =====================================================
CREATE TABLE IF NOT EXISTS admin_users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role ENUM('super_admin', 'admin', 'support', 'billing', 'sales', 'technical') DEFAULT 'support',
    status ENUM('active', 'suspended') DEFAULT 'active',
    last_login TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- =====================================================
-- 2. PRODUCT CATEGORIES TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS product_categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    icon VARCHAR(50) DEFAULT 'fa-folder',
    display_order INT DEFAULT 0,
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert default categories (IGNORE for re-runs)
INSERT IGNORE INTO product_categories (name, slug, icon, display_order) VALUES
('Web Development', 'web-development', 'fa-globe', 1),
('Mobile Apps', 'mobile-apps', 'fa-mobile-alt', 2),
('UI/UX Design', 'ui-ux-design', 'fa-paint-brush', 3),
('Cloud Services', 'cloud-services', 'fa-cloud', 4),
('Consulting', 'consulting', 'fa-handshake', 5),
('Maintenance & Support', 'maintenance-support', 'fa-tools', 6);

-- =====================================================
-- 3. PRODUCTS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS products (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    short_description TEXT,
    full_description LONGTEXT,
    category_id INT,
    price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    price_type ENUM('one_time', 'monthly', 'yearly', 'hourly', 'custom', 'quote') DEFAULT 'one_time',
    features JSON,
    image VARCHAR(255),
    status ENUM('active', 'inactive', 'coming_soon') DEFAULT 'active',
    display_order INT DEFAULT 0,
    is_featured BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_products_category (category_id),
    INDEX idx_products_status (status),
    INDEX idx_products_featured (is_featured),
    FOREIGN KEY (category_id) REFERENCES product_categories(id) ON DELETE SET NULL
);

-- Insert sample products (IGNORE for re-runs)
INSERT IGNORE INTO products (name, slug, short_description, category_id, price, price_type, features, is_featured, display_order) VALUES
('Basic Website', 'basic-website', 'Perfect for small businesses and personal portfolios', 1, 499.00, 'one_time', '["5 Pages", "Responsive Design", "Contact Form", "SEO Basics", "1 Month Support"]', TRUE, 1),
('E-Commerce Website', 'ecommerce-website', 'Full-featured online store with payment integration', 1, 1499.00, 'one_time', '["Unlimited Products", "Payment Gateway", "Inventory Management", "Order Tracking", "3 Months Support"]', TRUE, 2),
('iOS App Development', 'ios-app-development', 'Native iOS application for iPhone and iPad', 2, 2999.00, 'one_time', '["Native Swift Code", "App Store Submission", "Push Notifications", "Analytics Integration", "6 Months Support"]', FALSE, 3),
('Android App Development', 'android-app-development', 'Native Android application for all devices', 2, 2499.00, 'one_time', '["Native Kotlin Code", "Play Store Submission", "Push Notifications", "Analytics Integration", "6 Months Support"]', FALSE, 4),
('UI/UX Design Package', 'ui-ux-design-package', 'Complete design system for your digital product', 3, 799.00, 'one_time', '["User Research", "Wireframes", "High-Fidelity Mockups", "Design System", "Prototype"]', TRUE, 5),
('Cloud Hosting - Basic', 'cloud-hosting-basic', 'Reliable cloud hosting for small applications', 4, 29.00, 'monthly', '["2GB RAM", "50GB SSD", "SSL Certificate", "Daily Backups", "24/7 Monitoring"]', FALSE, 6),
('Cloud Hosting - Pro', 'cloud-hosting-pro', 'High-performance hosting for demanding applications', 4, 99.00, 'monthly', '["8GB RAM", "200GB SSD", "SSL Certificate", "Hourly Backups", "24/7 Support", "Load Balancing"]', TRUE, 7),
('Technical Consultation', 'technical-consultation', 'Expert advice for your technical challenges', 5, 150.00, 'hourly', '["Architecture Review", "Code Audit", "Technology Selection", "Best Practices", "Documentation"]', FALSE, 8),
('Monthly Maintenance', 'monthly-maintenance', 'Keep your application running smoothly', 6, 199.00, 'monthly', '["Security Updates", "Bug Fixes", "Performance Monitoring", "Monthly Reports", "Priority Support"]', FALSE, 9);

-- =====================================================
-- 4. SHOPPING CART TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS cart (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT DEFAULT 1,
    custom_requirements TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_cart_user (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    UNIQUE KEY unique_cart_item (user_id, product_id)
);

-- =====================================================
-- 5. ORDERS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS orders (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    user_id INT NOT NULL,
    status ENUM('pending', 'confirmed', 'in_progress', 'completed', 'cancelled') DEFAULT 'pending',
    subtotal DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    tax DECIMAL(10,2) DEFAULT 0.00,
    discount DECIMAL(10,2) DEFAULT 0.00,
    total DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    notes TEXT,
    admin_notes TEXT,
    invoice_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_orders_user (user_id),
    INDEX idx_orders_status (status),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE SET NULL
);

-- =====================================================
-- 6. ORDER ITEMS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS order_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_id INT NOT NULL,
    product_id INT,
    product_name VARCHAR(255) NOT NULL,
    product_description TEXT,
    quantity INT DEFAULT 1,
    unit_price DECIMAL(10,2) NOT NULL,
    total_price DECIMAL(10,2) NOT NULL,
    custom_requirements TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_order_items_order (order_id),
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

-- =====================================================
-- 7. SITE SETTINGS TABLE (Theme & Appearance)
-- =====================================================
CREATE TABLE IF NOT EXISTS site_settings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT,
    setting_type ENUM('text', 'color', 'image', 'boolean', 'json', 'number') DEFAULT 'text',
    category VARCHAR(50) DEFAULT 'general',
    label VARCHAR(100),
    description TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert default site settings (IGNORE for re-runs)
INSERT IGNORE INTO site_settings (setting_key, setting_value, setting_type, category, label, description) VALUES
-- General Settings
('site_name', 'Code0.space', 'text', 'general', 'Site Name', 'The name of your website'),
('site_tagline', 'Professional Web Development Services', 'text', 'general', 'Tagline', 'A short description of your business'),
('site_logo', '/images/logo.png', 'image', 'general', 'Logo', 'Main logo displayed in header'),
('site_favicon', '/images/favicon.ico', 'image', 'general', 'Favicon', 'Browser tab icon'),
('footer_text', '© 2025 Code0.space. All rights reserved.', 'text', 'general', 'Footer Text', 'Copyright text in footer'),

-- Theme Colors
('primary_color', '#1a1a2e', 'color', 'theme', 'Primary Color', 'Main brand color'),
('secondary_color', '#16213e', 'color', 'theme', 'Secondary Color', 'Secondary brand color'),
('accent_color', '#0f3460', 'color', 'theme', 'Accent Color', 'Accent highlights'),
('highlight_color', '#e94560', 'color', 'theme', 'Highlight Color', 'Call-to-action color'),

-- Contact Information
('company_email', 'info@code0.space', 'text', 'contact', 'Company Email', 'Main contact email'),
('support_email', 'support@code0.space', 'text', 'contact', 'Support Email', 'Support contact email'),
('company_phone', '+1 234 567 8900', 'text', 'contact', 'Phone Number', 'Contact phone number'),
('company_address', '123 Tech Street, Silicon Valley, CA 94000', 'text', 'contact', 'Address', 'Physical address'),

-- Social Media
('social_facebook', '', 'text', 'social', 'Facebook URL', 'Facebook page link'),
('social_twitter', '', 'text', 'social', 'Twitter URL', 'Twitter profile link'),
('social_linkedin', '', 'text', 'social', 'LinkedIn URL', 'LinkedIn company page'),
('social_instagram', '', 'text', 'social', 'Instagram URL', 'Instagram profile link'),
('social_github', '', 'text', 'social', 'GitHub URL', 'GitHub organization link'),

-- Business Settings
('tax_rate', '0', 'number', 'business', 'Tax Rate (%)', 'Default tax rate for orders'),
('currency', 'USD', 'text', 'business', 'Currency', 'Default currency code'),
('currency_symbol', '$', 'text', 'business', 'Currency Symbol', 'Currency display symbol');

-- =====================================================
-- 8. SEO SETTINGS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS seo_settings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    page_key VARCHAR(100) UNIQUE NOT NULL,
    meta_title VARCHAR(255),
    meta_description TEXT,
    meta_keywords TEXT,
    og_title VARCHAR(255),
    og_description TEXT,
    og_image VARCHAR(255),
    twitter_card VARCHAR(50) DEFAULT 'summary_large_image',
    canonical_url VARCHAR(255),
    no_index BOOLEAN DEFAULT FALSE,
    no_follow BOOLEAN DEFAULT FALSE,
    structured_data JSON,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert default SEO settings (IGNORE for re-runs)
INSERT IGNORE INTO seo_settings (page_key, meta_title, meta_description) VALUES
('home', 'Code0.space - Professional Web Development Services', 'Expert web development, mobile apps, and cloud solutions. Transform your business with cutting-edge technology.'),
('services', 'Our Services - Code0.space', 'Explore our comprehensive range of web development, mobile app, UI/UX design, and cloud services.'),
('about', 'About Us - Code0.space', 'Learn about our team of expert developers and designers dedicated to delivering exceptional digital solutions.'),
('contact', 'Contact Us - Code0.space', 'Get in touch with our team for your next project. Free consultation available.'),
('blog', 'Blog - Code0.space', 'Latest insights, tutorials, and news about web development and technology.'),
('knowledgebase', 'Help Center - Code0.space', 'Find answers to common questions and learn how to use our services.');

-- =====================================================
-- 9. BLOG CATEGORIES TABLE (must be before blog_posts)
-- =====================================================
CREATE TABLE IF NOT EXISTS blog_categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default blog categories (IGNORE for re-runs)
INSERT IGNORE INTO blog_categories (name, slug, description) VALUES
('Web Development', 'web-development', 'Articles about web development technologies and best practices'),
('Mobile Development', 'mobile-development', 'iOS, Android, and cross-platform mobile development'),
('Design', 'design', 'UI/UX design tips, trends, and inspiration'),
('Cloud & DevOps', 'cloud-devops', 'Cloud computing, deployment, and infrastructure'),
('Business', 'business', 'Business strategies and entrepreneurship'),
('Tutorials', 'tutorials', 'Step-by-step guides and how-to articles');

-- =====================================================
-- 10. BLOG POSTS TABLE (after admin_users and blog_categories)
-- =====================================================
CREATE TABLE IF NOT EXISTS blog_posts (
    id INT PRIMARY KEY AUTO_INCREMENT,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    excerpt TEXT,
    content LONGTEXT,
    featured_image VARCHAR(255),
    author_id INT,
    category_id INT,
    tags JSON,
    status ENUM('draft', 'published', 'scheduled') DEFAULT 'draft',
    published_at TIMESTAMP NULL,
    views INT DEFAULT 0,
    meta_title VARCHAR(255),
    meta_description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_blog_posts_status (status),
    INDEX idx_blog_posts_category (category_id),
    FOREIGN KEY (author_id) REFERENCES admin_users(id) ON DELETE SET NULL,
    FOREIGN KEY (category_id) REFERENCES blog_categories(id) ON DELETE SET NULL
);

-- =====================================================
-- 11. KNOWLEDGEBASE CATEGORIES TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS kb_categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    icon VARCHAR(50) DEFAULT 'fa-folder',
    display_order INT DEFAULT 0,
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default KB categories (IGNORE for re-runs)
INSERT IGNORE INTO kb_categories (name, slug, icon, display_order, description) VALUES
('Getting Started', 'getting-started', 'fa-rocket', 1, 'New to Code0.space? Start here!'),
('Account & Billing', 'account-billing', 'fa-user-circle', 2, 'Manage your account and billing information'),
('Projects', 'projects', 'fa-project-diagram', 3, 'Learn how to manage your projects'),
('Invoices & Payments', 'invoices-payments', 'fa-file-invoice-dollar', 4, 'Understanding invoices and payment methods'),
('Technical Support', 'technical-support', 'fa-headset', 5, 'Technical help and troubleshooting'),
('FAQs', 'faqs', 'fa-question-circle', 6, 'Frequently asked questions');

-- =====================================================
-- 12. KNOWLEDGEBASE ARTICLES TABLE (after admin_users and kb_categories)
-- =====================================================
CREATE TABLE IF NOT EXISTS kb_articles (
    id INT PRIMARY KEY AUTO_INCREMENT,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    content LONGTEXT,
    category_id INT,
    author_id INT,
    status ENUM('draft', 'published') DEFAULT 'draft',
    views INT DEFAULT 0,
    helpful_yes INT DEFAULT 0,
    helpful_no INT DEFAULT 0,
    display_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_kb_articles_category (category_id),
    INDEX idx_kb_articles_status (status),
    FOREIGN KEY (category_id) REFERENCES kb_categories(id) ON DELETE SET NULL,
    FOREIGN KEY (author_id) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- =====================================================
-- 13. EMAIL TEMPLATES TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS email_templates (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    subject VARCHAR(255) NOT NULL,
    body LONGTEXT,
    variables JSON,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert default email templates (IGNORE for re-runs)
INSERT IGNORE INTO email_templates (name, slug, subject, body, variables) VALUES
('Welcome Email', 'welcome', 'Welcome to Code0.space, {{name}}!',
'<h1>Welcome to Code0.space!</h1><p>Hi {{name}},</p><p>Thank you for creating an account with us. We''re excited to have you on board!</p><p>You can now:</p><ul><li>Browse our services</li><li>Place orders</li><li>Track your projects</li><li>Submit support tickets</li></ul><p>If you have any questions, feel free to contact us.</p><p>Best regards,<br>The Code0.space Team</p>',
'["{{name}}", "{{email}}"]'),

('Order Confirmation', 'order-confirmation', 'Order #{{order_number}} Confirmed - Code0.space',
'<h1>Order Confirmed!</h1><p>Hi {{name}},</p><p>Your order #{{order_number}} has been confirmed.</p><p><strong>Order Total:</strong> {{total}}</p><p>We will begin processing your order shortly. You can track the status in your dashboard.</p><p>Thank you for choosing Code0.space!</p>',
'["{{name}}", "{{order_number}}", "{{total}}"]'),

('Invoice Created', 'invoice-created', 'Invoice #{{invoice_number}} - Code0.space',
'<h1>New Invoice</h1><p>Hi {{name}},</p><p>A new invoice has been generated for your account.</p><p><strong>Invoice Number:</strong> {{invoice_number}}<br><strong>Amount:</strong> {{amount}}<br><strong>Due Date:</strong> {{due_date}}</p><p>Please log in to your dashboard to view and pay this invoice.</p>',
'["{{name}}", "{{invoice_number}}", "{{amount}}", "{{due_date}}"]'),

('Ticket Reply', 'ticket-reply', 'Reply to Ticket #{{ticket_id}} - Code0.space',
'<h1>New Reply to Your Ticket</h1><p>Hi {{name}},</p><p>There is a new reply to your support ticket #{{ticket_id}}.</p><p><strong>Message:</strong></p><p>{{message}}</p><p>Please log in to your dashboard to view the full conversation and respond.</p>',
'["{{name}}", "{{ticket_id}}", "{{message}}"]'),

('Password Reset', 'password-reset', 'Reset Your Password - Code0.space',
'<h1>Password Reset Request</h1><p>Hi {{name}},</p><p>We received a request to reset your password. Click the link below to create a new password:</p><p><a href="{{reset_link}}">Reset Password</a></p><p>This link will expire in 1 hour.</p><p>If you didn''t request this, please ignore this email.</p>',
'["{{name}}", "{{reset_link}}"]'),

('Order Status Update', 'order-status', 'Order #{{order_number}} Status Update - Code0.space',
'<h1>Order Status Updated</h1><p>Hi {{name}},</p><p>Your order #{{order_number}} status has been updated to: <strong>{{status}}</strong></p><p>Log in to your dashboard for more details.</p>',
'["{{name}}", "{{order_number}}", "{{status}}"]');

-- =====================================================
-- END OF MIGRATION
-- =====================================================
