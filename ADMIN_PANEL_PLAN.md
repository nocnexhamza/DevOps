# Admin Panel Development Plan
## Code0.space - Support Team & Admin Management System

---

## Overview
Develop a comprehensive admin panel for the support team to manage all clients, services, projects, invoices, tickets, and system settings.

---

## Phase 1: Admin Authentication & Layout

### 1.1 Admin Login System
- Separate admin login page (`/admin/login`)
- Admin session management with role verification
- Password reset functionality for admins
- Activity logging for admin actions

### 1.2 Admin Layout & Dashboard
- **Location:** `views/admin/`
- Admin sidebar with navigation
- Admin dashboard with key metrics:
  - Total clients count
  - Active projects count
  - Pending invoices amount
  - Open support tickets
  - Revenue overview (monthly/yearly)
  - Recent activity feed

---

## Phase 2: Client Management

### 2.1 Clients List (`/admin/clients`)
- Paginated list of all clients
- Search by name, email, company
- Filter by status (active, suspended, pending)
- Sort by registration date, name, etc.
- Quick actions: View, Edit, Suspend, Delete

### 2.2 Client Details (`/admin/clients/:id`)
- Full client profile view
- Client's projects list
- Client's invoices history
- Client's support tickets
- Client's services
- Activity log for this client
- Edit client details
- Impersonate client (login as client)

### 2.3 Add New Client (`/admin/clients/new`)
- Manual client registration form
- Send welcome email option

---

## Phase 3: Project Management

### 3.1 Projects List (`/admin/projects`)
- All projects across all clients
- Filter by status, client, date range
- Search functionality
- Bulk status update

### 3.2 Project Details (`/admin/projects/:id`)
- View/Edit project details
- Update project status
- Update progress percentage
- Add project notes/updates
- Assign team members
- Upload project files
- Generate invoice from project

### 3.3 Create Project (`/admin/projects/new`)
- Create project for any client
- Set milestones and deadlines
- Set budget and pricing

---

## Phase 4: Invoice Management

### 4.1 Invoices List (`/admin/invoices`)
- All invoices with filters
- Filter by status (paid, unpaid, overdue)
- Filter by client, date range
- Bulk actions (send reminders, mark paid)

### 4.2 Invoice Details (`/admin/invoices/:id`)
- View full invoice
- Edit invoice items
- Add/remove line items
- Apply discounts
- Mark as paid
- Send invoice email
- Download PDF

### 4.3 Create Invoice (`/admin/invoices/new`)
- Create invoice for any client
- Add multiple line items
- Set due date
- Apply tax rates
- Preview before sending

---

## Phase 5: Support Ticket Management

### 5.1 Tickets List (`/admin/tickets`)
- All tickets with real-time status
- Filter by status, priority, department
- Assign tickets to team members
- Bulk close/update tickets

### 5.2 Ticket Details (`/admin/tickets/:id`)
- Full conversation view
- Reply to ticket
- Change status/priority
- Assign/reassign ticket
- Internal notes (not visible to client)
- Merge tickets
- Close with resolution

### 5.3 Canned Responses
- Create pre-defined responses
- Quick insert in ticket replies

---

## Phase 6: Services Management

### 6.1 Services Catalog (`/admin/services/catalog`)
- Define available services
- Set pricing tiers
- Enable/disable services

### 6.2 Client Services (`/admin/services`)
- All active client services
- Filter by service type, status
- Suspend/activate services
- Renewal management

### 6.3 Service Details (`/admin/services/:id`)
- View/edit service details
- Change service plan
- Process renewals
- Generate invoices

---

## Phase 7: Document Management

### 7.1 Documents List (`/admin/documents`)
- All uploaded documents
- Filter by client, type
- Upload new documents

### 7.2 Upload Documents
- Upload for specific client
- Categorize documents
- Set visibility (client can download or not)

---

## Phase 8: Payments & Financial

### 8.1 Payments List (`/admin/payments`)
- All payment transactions
- Filter by status, method, date
- Export to CSV/Excel

### 8.2 Record Payment
- Manual payment entry
- Link to invoice
- Multiple payment methods

### 8.3 Financial Reports
- Revenue reports
- Outstanding invoices
- Payment method breakdown
- Monthly/yearly summaries

---

## Phase 9: System Settings

### 9.1 General Settings (`/admin/settings`)
- Company information
- Contact details
- Logo upload
- Email templates

### 9.2 Email Settings
- SMTP configuration
- Email templates for:
  - Welcome email
  - Invoice notifications
  - Ticket updates
  - Payment confirmations

### 9.3 User & Role Management (`/admin/users`)

#### Staff Management
- Add/edit/remove staff members
- Assign departments and roles
- Set individual permissions
- Enable/disable accounts

#### Departments
- **Sales** - Access to clients, quotes, lead management
- **Billing** - Access to invoices, payments, financial reports
- **Support** - Access to tickets, client communication
- **Technical** - Access to projects, services, technical docs
- **Admin** - Full access to all modules

#### Permission Levels per Department
| Module | Sales | Billing | Support | Technical | Admin |
|--------|-------|---------|---------|-----------|-------|
| Clients | View/Edit | View | View | View | Full |
| Projects | View | View | View | Full | Full |
| Invoices | View | Full | View | View | Full |
| Payments | No | Full | No | No | Full |
| Tickets | View | View | Full | View | Full |
| Services | View | View | View | Full | Full |
| Documents | View | View | View | Full | Full |
| Reports | Sales Only | Financial | Tickets | Projects | Full |
| Settings | No | No | No | No | Full |
| Users | No | No | No | No | Full |

#### Permission Actions
- **View** - Read-only access
- **Create** - Can add new records
- **Edit** - Can modify existing records
- **Delete** - Can remove records
- **Full** - All actions including sensitive operations

### 9.4 Activity Logs (`/admin/logs`)
- View all system activity
- Filter by user, action type
- Export logs

---

## Database Tables Required

```sql
-- Admin users table (if not using existing users table with role)
CREATE TABLE admin_users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('super_admin', 'admin', 'support') DEFAULT 'support',
    status ENUM('active', 'inactive') DEFAULT 'active',
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Canned responses for tickets
CREATE TABLE canned_responses (
    id INT PRIMARY KEY AUTO_INCREMENT,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    department VARCHAR(100),
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Ticket internal notes
CREATE TABLE ticket_notes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    ticket_id INT NOT NULL,
    admin_id INT NOT NULL,
    note TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ticket_id) REFERENCES support_tickets(id)
);

-- Service catalog
CREATE TABLE service_catalog (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price DECIMAL(10,2),
    billing_cycle ENUM('monthly', 'quarterly', 'yearly', 'one-time'),
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- System settings
CREATE TABLE system_settings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Notifications table
CREATE TABLE notifications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT,
    type VARCHAR(50),
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);
```

---

## File Structure

```
views/
├── admin/
│   ├── partials/
│   │   ├── admin-sidebar.ejs
│   │   ├── admin-header.ejs
│   │   └── admin-footer.ejs
│   ├── login.ejs
│   ├── dashboard.ejs
│   ├── clients/
│   │   ├── index.ejs (list)
│   │   ├── view.ejs (details)
│   │   ├── edit.ejs
│   │   └── new.ejs
│   ├── projects/
│   │   ├── index.ejs
│   │   ├── view.ejs
│   │   ├── edit.ejs
│   │   └── new.ejs
│   ├── invoices/
│   │   ├── index.ejs
│   │   ├── view.ejs
│   │   ├── edit.ejs
│   │   └── new.ejs
│   ├── tickets/
│   │   ├── index.ejs
│   │   └── view.ejs
│   ├── services/
│   │   ├── index.ejs
│   │   ├── catalog.ejs
│   │   └── view.ejs
│   ├── payments/
│   │   ├── index.ejs
│   │   └── new.ejs
│   ├── documents/
│   │   └── index.ejs
│   ├── users/
│   │   ├── index.ejs
│   │   └── new.ejs
│   ├── settings/
│   │   ├── general.ejs
│   │   ├── email.ejs
│   │   └── logs.ejs
│   └── reports/
│       └── index.ejs
```

---

## Routes Structure

```javascript
// Admin Authentication
GET  /admin/login
POST /admin/login
GET  /admin/logout

// Dashboard
GET  /admin/dashboard

// Clients
GET  /admin/clients
GET  /admin/clients/new
POST /admin/clients/new
GET  /admin/clients/:id
GET  /admin/clients/:id/edit
POST /admin/clients/:id/update
POST /admin/clients/:id/suspend
POST /admin/clients/:id/delete

// Projects
GET  /admin/projects
GET  /admin/projects/new
POST /admin/projects/new
GET  /admin/projects/:id
POST /admin/projects/:id/update
POST /admin/projects/:id/status

// Invoices
GET  /admin/invoices
GET  /admin/invoices/new
POST /admin/invoices/new
GET  /admin/invoices/:id
POST /admin/invoices/:id/update
POST /admin/invoices/:id/send
POST /admin/invoices/:id/mark-paid

// Tickets
GET  /admin/tickets
GET  /admin/tickets/:id
POST /admin/tickets/:id/reply
POST /admin/tickets/:id/status
POST /admin/tickets/:id/assign

// Services
GET  /admin/services
GET  /admin/services/catalog
GET  /admin/services/:id
POST /admin/services/:id/update

// Payments
GET  /admin/payments
GET  /admin/payments/new
POST /admin/payments/new

// Documents
GET  /admin/documents
POST /admin/documents/upload

// Settings
GET  /admin/settings
POST /admin/settings/update
GET  /admin/settings/email
GET  /admin/settings/logs

// Users (Admin Management)
GET  /admin/users
GET  /admin/users/new
POST /admin/users/new
POST /admin/users/:id/update

// Reports
GET  /admin/reports
GET  /admin/reports/revenue
GET  /admin/reports/clients
```

---

## Implementation Priority

### High Priority (Phase 1-3)
1. Admin login & authentication
2. Admin dashboard
3. Client management
4. Project management

### Medium Priority (Phase 4-6)
5. Invoice management
6. Support ticket management
7. Services management

### Lower Priority (Phase 7-9)
8. Document management
9. Payment tracking
10. System settings
11. Reports & analytics

---

## Security Considerations

1. **Authentication**
   - Secure password hashing (bcrypt)
   - Session-based authentication
   - CSRF protection on all forms
   - Rate limiting on login attempts

2. **Authorization**
   - Role-based access control
   - Middleware to verify admin role
   - Audit logging for sensitive actions

3. **Data Protection**
   - Input validation
   - SQL injection prevention (parameterized queries)
   - XSS prevention

---

## Next Steps

When ready to implement:
1. Start with Phase 1 (Admin Auth & Layout)
2. Create admin sidebar and dashboard
3. Implement client management
4. Continue with remaining phases

**Estimated Development:**
- Phase 1-3: Core functionality
- Phase 4-6: Essential features
- Phase 7-9: Advanced features

---

*Plan created: December 2024*
*Project: Code0.space Admin Panel*
