# Project Context & Handoff

## Project Overview
Node.js/Express web application with client portal, authentication, and business services.

## Tech Stack
- **Backend**: Express.js, Node.js
- **Database**: MySQL2
- **Template Engine**: EJS
- **Authentication**: express-session, passport (likely), bcryptjs
- **Email**: Nodemailer
- **File Upload**: Multer
- **Validation**: express-validator, validator

## Project Structure
```
├── server.js              # Main application entry point
├── config/
│   ├── database.js        # MySQL connection config
│   └── test-database.js   # Database testing utilities
├── middleware/
│   └── auth.js            # Authentication middleware
├── views/                 # EJS templates
│   ├── client/            # Client portal views
│   │   ├── dashboard.ejs
│   │   ├── login.ejs
│   │   ├── register.ejs
│   │   ├── tickets.ejs
│   │   └── ...
│   ├── partials/          # Reusable components
│   └── ...                # Public pages
└── public/                # Static assets
    ├── css/
    ├── js/
    └── images/
```

## Key Features
1. **Client Portal** with authentication
2. **Ticket System** (support/help desk)
3. **Document Management**
4. **Invoice System**
5. **Project Management**
6. **Service Offerings**
7. **Blog/Content Pages**

## Database Schema
(Add your table structures here as you discover them)

## Current State
- Basic Express server setup complete
- EJS views structured for client portal
- Authentication middleware in place
- MySQL database connection configured

## Next Steps
(Update this with what you're currently working on)

## Known Issues
(List any bugs or problems)

## Environment Variables
Required in `.env`:
- DB_HOST
- DB_USER
- DB_PASSWORD
- DB_NAME
- SESSION_SECRET
- EMAIL_* (for nodemailer)
