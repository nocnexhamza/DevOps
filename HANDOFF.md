# Project Handoff Document - Code0.space

## Project Overview
A Node.js/Express web application with client portal and admin panel for Code0.space.

## Tech Stack
- **Backend**: Node.js, Express.js
- **Database**: MySQL (AWS RDS in production)
- **Templating**: EJS
- **Frontend**: Bootstrap 5.3.3, Font Awesome 6.4.0
- **Security**: CSRF protection, bcrypt password hashing, session-based auth
- **Production**: AWS EC2 + RDS, PM2 process manager

## Completed Work

### Client Portal (Fully Functional)
- `/` - Homepage
- `/about` - About page
- `/services` - Services page
- `/contact` - Contact page with form
- `/login` - Client login
- `/register` - Client registration
- `/dashboard` - Client dashboard
- `/profile` - Profile management
- `/invoices` - View invoices
- `/projects` - View projects
- `/tickets` - Support tickets
- `/tickets/new` - Create new ticket

### Admin Panel (Fully Functional)
- `/admin/login` - Admin login
- `/admin/dashboard` - Admin dashboard with stats
- `/admin/clients` - Client management (list, view, edit, delete)
- `/admin/projects` - Project management (list, new, view, edit)
- `/admin/invoices` - Invoice management (list, new)
- `/admin/tickets` - Ticket management (list, view, reply)
- `/admin/payments` - Payments list
- `/admin/services` - Services list
- `/admin/documents` - Documents list
- `/admin/users` - Staff users management (list, add new)
- `/admin/settings` - System settings
- `/admin/logs` - Activity logs

## Database Tables (Existing)
- `users` - Client accounts
- `admin_users` - Admin/staff accounts
- `projects` - Client projects
- `invoices` - Invoices (columns: id, user_id, project_id, invoice_number, total, due_date, status, created_at)
- `support_tickets` - Support tickets
- `ticket_replies` - Ticket responses
- `activity_logs` - User activity tracking
- `payments` - Payment records
- `services` - Services offered
- `documents` - Client documents
- `settings` - System settings
- `notifications` - User notifications

## Key Files
- `/home/hamza/Desktop/project/server.js` - Main Express server with all routes
- `/home/hamza/Desktop/project/config/database.js` - MySQL connection
- `/home/hamza/Desktop/project/views/` - All EJS templates
  - `views/client/` - Client portal views
  - `views/admin/` - Admin panel views
  - `views/admin/partials/admin-sidebar.ejs` - Reusable admin sidebar

## Authentication
- **Client Auth**: Session-based, middleware `isAuthenticated`
- **Admin Auth**: Separate session, middleware `isAdminAuthenticated`

## AWS Production Setup
- **EC2**: Ubuntu server at `/var/www/html`
- **RDS**: MySQL database `code0space_db`
- **PM2**: Process manager for Node.js
- **Fix Required**: Add `app.set('trust proxy', 1)` in server.js for X-Forwarded-For header

---

# PHASE 2 - NEW FEATURES TO IMPLEMENT

## 1. Theme & Appearance Settings (Admin GUI)

### Database Table: `site_settings`
```sql
CREATE TABLE site_settings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT,
    setting_type ENUM('text', 'color', 'image', 'boolean', 'json') DEFAULT 'text',
    category VARCHAR(50) DEFAULT 'general',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Default values
INSERT INTO site_settings (setting_key, setting_value, setting_type, category) VALUES
('site_name', 'Code0.space', 'text', 'general'),
('site_logo', '/images/logo.png', 'image', 'general'),
('site_favicon', '/images/favicon.ico', 'image', 'general'),
('primary_color', '#1a1a2e', 'color', 'theme'),
('secondary_color', '#16213e', 'color', 'theme'),
('accent_color', '#0f3460', 'color', 'theme'),
('highlight_color', '#e94560', 'color', 'theme'),
('company_email', 'info@code0.space', 'text', 'contact'),
('company_phone', '+1234567890', 'text', 'contact'),
('company_address', '123 Tech Street', 'text', 'contact'),
('footer_text', '© 2025 Code0.space. All rights reserved.', 'text', 'general'),
('social_facebook', '', 'text', 'social'),
('social_twitter', '', 'text', 'social'),
('social_linkedin', '', 'text', 'social'),
('social_github', '', 'text', 'social');
```

### Admin Routes
- `GET /admin/appearance` - Theme settings page
- `POST /admin/appearance` - Save theme settings
- `POST /admin/appearance/logo` - Upload logo (multer)
- `GET /admin/appearance/preview` - Live preview

### Features
- Color picker for theme colors (primary, secondary, accent, highlight)
- Logo upload with preview
- Favicon upload
- Company information (name, email, phone, address)
- Social media links
- Footer text customization
- Live preview before saving

---

## 2. Products & Services Management (Admin CRUD)

### Database Table: `products`
```sql
CREATE TABLE products (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    short_description TEXT,
    full_description LONGTEXT,
    category_id INT,
    price DECIMAL(10,2) NOT NULL,
    price_type ENUM('one_time', 'monthly', 'yearly', 'hourly', 'custom') DEFAULT 'one_time',
    features JSON,  -- ["Feature 1", "Feature 2", "Feature 3"]
    image VARCHAR(255),
    status ENUM('active', 'inactive', 'coming_soon') DEFAULT 'active',
    display_order INT DEFAULT 0,
    is_featured BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES product_categories(id)
);

CREATE TABLE product_categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    icon VARCHAR(50),  -- FontAwesome icon class
    display_order INT DEFAULT 0,
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Sample categories
INSERT INTO product_categories (name, slug, icon) VALUES
('Web Development', 'web-development', 'fa-globe'),
('Mobile Apps', 'mobile-apps', 'fa-mobile-alt'),
('UI/UX Design', 'ui-ux-design', 'fa-paint-brush'),
('Cloud Services', 'cloud-services', 'fa-cloud'),
('Consulting', 'consulting', 'fa-handshake'),
('Maintenance', 'maintenance', 'fa-tools');
```

### Admin Routes
- `GET /admin/products` - List all products
- `GET /admin/products/new` - New product form
- `POST /admin/products/new` - Create product
- `GET /admin/products/:id/edit` - Edit product form
- `POST /admin/products/:id/edit` - Update product
- `POST /admin/products/:id/delete` - Delete product
- `GET /admin/product-categories` - List categories
- `POST /admin/product-categories` - CRUD categories

### Features
- Product listing with search/filter
- Rich text editor for descriptions (TinyMCE or Quill)
- Image upload for products
- Category management
- Pricing options (one-time, monthly, yearly, hourly)
- Feature list builder (JSON array)
- Drag & drop reordering
- Featured products toggle
- Status management (active/inactive/coming soon)

---

## 3. Blog System (Admin CMS)

### Database Tables
```sql
CREATE TABLE blog_posts (
    id INT PRIMARY KEY AUTO_INCREMENT,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    excerpt TEXT,
    content LONGTEXT,
    featured_image VARCHAR(255),
    author_id INT,
    category_id INT,
    tags JSON,  -- ["tag1", "tag2"]
    status ENUM('draft', 'published', 'scheduled') DEFAULT 'draft',
    published_at TIMESTAMP NULL,
    views INT DEFAULT 0,
    meta_title VARCHAR(255),
    meta_description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (author_id) REFERENCES admin_users(id),
    FOREIGN KEY (category_id) REFERENCES blog_categories(id)
);

CREATE TABLE blog_categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Admin Routes
- `GET /admin/blog` - List all posts
- `GET /admin/blog/new` - New post form
- `POST /admin/blog/new` - Create post
- `GET /admin/blog/:id/edit` - Edit post
- `POST /admin/blog/:id/edit` - Update post
- `POST /admin/blog/:id/delete` - Delete post
- `GET /admin/blog/categories` - Manage categories

### Public Routes
- `GET /blog` - Blog listing page
- `GET /blog/:slug` - Single post page
- `GET /blog/category/:slug` - Posts by category

### Features
- Rich text editor (TinyMCE/Quill)
- Featured image upload
- Categories and tags
- SEO fields (meta title, description)
- Draft/Published/Scheduled status
- View counter
- Related posts
- Social sharing buttons

---

## 4. Knowledgebase System

### Database Tables
```sql
CREATE TABLE kb_categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    icon VARCHAR(50),
    display_order INT DEFAULT 0,
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE kb_articles (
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
    FOREIGN KEY (category_id) REFERENCES kb_categories(id),
    FOREIGN KEY (author_id) REFERENCES admin_users(id)
);
```

### Admin Routes
- `GET /admin/knowledgebase` - List articles
- `GET /admin/knowledgebase/new` - New article
- `POST /admin/knowledgebase/new` - Create article
- `GET /admin/knowledgebase/:id/edit` - Edit article
- `GET /admin/knowledgebase/categories` - Manage categories

### Public Routes
- `GET /knowledgebase` - KB homepage with categories
- `GET /knowledgebase/:category` - Articles in category
- `GET /knowledgebase/:category/:slug` - Single article
- `GET /knowledgebase/search` - Search articles

### Features
- Category-based organization
- Search functionality
- "Was this helpful?" voting
- View counter
- Related articles
- Print-friendly view

---

## 5. Client Self-Service Ordering System

### Database Tables
```sql
CREATE TABLE orders (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    user_id INT NOT NULL,
    status ENUM('pending', 'confirmed', 'in_progress', 'completed', 'cancelled') DEFAULT 'pending',
    subtotal DECIMAL(10,2) NOT NULL,
    tax DECIMAL(10,2) DEFAULT 0,
    discount DECIMAL(10,2) DEFAULT 0,
    total DECIMAL(10,2) NOT NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE order_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    product_name VARCHAR(255),  -- Snapshot at time of order
    quantity INT DEFAULT 1,
    unit_price DECIMAL(10,2) NOT NULL,
    total_price DECIMAL(10,2) NOT NULL,
    custom_requirements TEXT,  -- Client's specific requirements
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE TABLE cart (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT DEFAULT 1,
    custom_requirements TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
);
```

### Client Routes
- `GET /services` - Browse all products/services (public)
- `GET /services/:category` - Browse by category (public)
- `GET /services/:slug` - Single service details (public)
- `POST /cart/add` - Add to cart (authenticated)
- `GET /cart` - View cart (authenticated)
- `POST /cart/update` - Update cart quantities
- `POST /cart/remove` - Remove from cart
- `GET /checkout` - Checkout page
- `POST /checkout` - Place order (creates order + invoice)
- `GET /orders` - My orders list
- `GET /orders/:id` - Order details

### Admin Routes
- `GET /admin/orders` - List all orders
- `GET /admin/orders/:id` - Order details
- `POST /admin/orders/:id/status` - Update order status
- `POST /admin/orders/:id/invoice` - Generate invoice from order

### Client Workflow
1. Client browses `/services` page
2. Clicks on a service to see details
3. Adds to cart with optional custom requirements
4. Goes to cart, reviews items
5. Proceeds to checkout
6. Order created → Invoice auto-generated → Admin notified
7. Admin reviews and processes order

### Features
- Service catalog with categories
- Shopping cart functionality
- Custom requirements field per item
- Auto-invoice generation on checkout
- Order status tracking
- Email notifications (order placed, status update)

---

## 6. Additional Admin Enhancements

### Dashboard Widgets
- Recent orders widget
- Popular services widget
- Revenue chart (daily/weekly/monthly)
- Client growth chart

### Email Templates (Admin Editable)
```sql
CREATE TABLE email_templates (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    subject VARCHAR(255) NOT NULL,
    body LONGTEXT,
    variables JSON,  -- Available placeholders
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Default templates
INSERT INTO email_templates (name, slug, subject, variables) VALUES
('Welcome Email', 'welcome', 'Welcome to Code0.space!', '["{{name}}", "{{email}}"]'),
('Order Confirmation', 'order-confirmation', 'Order #{{order_number}} Confirmed', '["{{name}}", "{{order_number}}", "{{total}}"]'),
('Invoice Created', 'invoice-created', 'New Invoice #{{invoice_number}}', '["{{name}}", "{{invoice_number}}", "{{amount}}", "{{due_date}}"]'),
('Ticket Reply', 'ticket-reply', 'Reply to Ticket #{{ticket_id}}', '["{{name}}", "{{ticket_id}}", "{{message}}"]'),
('Password Reset', 'password-reset', 'Reset Your Password', '["{{name}}", "{{reset_link}}"]');
```

### Admin Routes for Email Templates
- `GET /admin/email-templates` - List templates
- `GET /admin/email-templates/:id/edit` - Edit template
- `POST /admin/email-templates/:id/edit` - Save template
- `POST /admin/email-templates/:id/test` - Send test email

---

## Implementation Priority

### Phase 2A (Core)
1. Products & Services Management
2. Client Service Ordering System
3. Theme & Appearance Settings

### Phase 2B (Content)
4. Blog System
5. Knowledgebase System

### Phase 2C (Polish)
6. Email Templates
7. Dashboard Enhancements
8. Reports & Analytics

---

## AWS Production Notes

### Current Setup
- EC2 Instance: `/var/www/html`
- RDS MySQL: `code0space.cm5uqasu6gvm.us-east-1.rds.amazonaws.com`
- PM2 Process: `code0.space`

### Required Fixes
1. Add to server.js after `const app = express();`:
   ```javascript
   app.set('trust proxy', 1);
   ```

2. For file uploads (logos, images), configure:
   - Install multer: `npm install multer`
   - Create uploads directory: `mkdir -p public/uploads`
   - Consider S3 for production file storage

### Deployment Commands
```bash
cd /var/www/html
git pull origin main
npm install
pm2 restart all --update-env
pm2 flush  # Clear old logs
```

---

## File Upload Setup (For Phase 2)

### Install Dependencies
```bash
npm install multer sharp  # Image processing
```

### Multer Configuration
```javascript
const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'public/uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const allowed = /jpeg|jpg|png|gif|webp/;
        const ext = allowed.test(path.extname(file.originalname).toLowerCase());
        const mime = allowed.test(file.mimetype);
        if (ext && mime) cb(null, true);
        else cb(new Error('Only images allowed'));
    }
});
```

---

## Summary

**Completed**: Full client portal + admin panel with clients, projects, invoices, tickets, payments, services, documents, users, settings, logs management.

**Next Phase**:
- Admin GUI for theme/appearance customization
- Products & Services CRUD with categories
- Blog CMS system
- Knowledgebase system
- Client self-service ordering (browse services → add to cart → checkout → auto-invoice)
- Email template management

All features will be manageable through the admin UI without code changes.
