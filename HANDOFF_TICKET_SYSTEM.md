# Ticket System Integration - Handoff

## Overview
Implement a ticket system integrated with email accounts for different departments.

## Status: COMPLETE (UI Ready - Email Config Pending)

## What's Built

### Ticket System
- Full ticket management with email integration
- Department routing (support, sales, info)
- Ticket list with status filters (open, in progress, awaiting reply, resolved, closed)
- Ticket view with message thread
- Reply to tickets (sends email to customer)
- Internal notes (not sent to customer)
- Assign tickets to staff
- Change priority/status

### Email Settings UI (NEW)
- Admin panel UI for configuring SMTP/IMAP settings
- Provider presets (Zoho, Gmail, Outlook, Yahoo)
- Test connection buttons for both SMTP and IMAP
- Settings stored in database (not .env)
- Located at: `/admin/email-settings`

## Admin Panel Routes

| Route | Description |
|-------|-------------|
| `/admin/tickets` | Ticket list |
| `/admin/tickets/:id` | View ticket |
| `/admin/tickets/departments` | Manage departments |
| `/admin/tickets/fetch-emails` | Fetch emails from IMAP |
| `/admin/email-settings` | Configure SMTP/IMAP |

## Files Created

```
Database Migrations:
- database/migrations/tickets_system.sql
- database/migrations/email_settings.sql

Controllers:
- controllers/admin/ticketsController.js
- controllers/admin/emailSettingsController.js

Services:
- services/imapService.js (IMAP email fetching)

Views:
- views/admin/tickets/index.ejs
- views/admin/tickets/view.ejs
- views/admin/tickets/departments.ejs
- views/admin/email-settings/index.ejs

Modified:
- routes/admin.js (ticket + email settings routes)
- services/emailService.js (Zoho SSL support)
- views/admin/partials/admin-sidebar.ejs (added links)
```

## NPM Packages
```bash
npm install imap mailparser
```

## How to Configure Email (When Ready)

1. Login to admin panel
2. Go to **System > Email Settings** (sidebar)
3. Select your email provider (Zoho, Gmail, Outlook, etc.)
4. Enter credentials:
   - SMTP: For sending emails
   - IMAP: For receiving/fetching emails
5. Click **Test SMTP Connection** and **Test IMAP Connection**
6. Save settings

### Provider Notes
- **Gmail**: Enable 2FA, generate App Password
- **Zoho**: Enable IMAP access + generate App Password
- **Outlook**: Enable App Passwords in security settings

## How Email Tickets Work

1. Customer sends email to `support@yourdomain.com`
2. Admin clicks "Fetch Emails" or cron job runs
3. Email is converted to a ticket
4. Admin replies from ticket view
5. Customer receives email reply
6. Customer replies to email
7. Reply is added to ticket thread (matched by ticket number in subject)

## Next Steps

1. Choose/setup email hosting provider
2. Configure via `/admin/email-settings`
3. Test connection
4. Send test email to configured address
5. Click "Fetch Emails" to import
6. Reply to test ticket

---
*Created: 2025-12-25*
*Last Updated: 2025-12-26*
