# Server.js Refactoring Guide

This document explains the modular structure and how to complete the refactoring from the monolithic `server.js`.

## New Structure

```
project/
├── server.js (or server.new.js) - Thin entry point (~200 lines)
├── routes/
│   ├── public.js - Public routes (home, services, products, etc.)
│   ├── cart.js - Shopping cart routes
│   ├── blog.js - Public blog routes
│   ├── knowledgebase.js - Public knowledgebase routes
│   ├── client.js - Client portal routes
│   ├── admin.js - Admin panel routes
│   └── api.js - API routes
├── controllers/
│   ├── publicController.js - Public page controllers
│   ├── cartController.js - Cart operations
│   ├── blogController.js - Blog operations
│   ├── knowledgebaseController.js - KB operations
│   ├── clientController.js - Client portal controllers
│   ├── adminController.js - Admin panel controllers
│   └── apiController.js - API controllers
├── services/
│   ├── emailService.js - Email sending
│   ├── activityLogService.js - Activity logging
│   └── websocketService.js - WebSocket/SSH terminal
└── config/
    ├── database.js - Database connection
    └── upload.js - Multer configuration
```

## Migration Steps

### Step 1: Create Controller Stubs
All controller files have been created with basic structure. You need to extract the route handler logic from `server.js` into the appropriate controllers.

### Step 2: Extract Route Handlers
For each route in `server.js`:
1. Find the route definition (e.g., `app.get('/products', async (req, res) => {...})`)
2. Copy the handler function body
3. Paste it into the corresponding controller method
4. Update the route file to use the controller method

### Step 3: Extract Business Logic
Move reusable business logic into service files:
- Database queries that are reused
- Complex calculations
- External API calls
- Utility functions

### Step 4: Update Imports
Ensure all controllers import necessary dependencies:
- `db` from `../config/database`
- Services from `../services/`
- Middleware from `../middleware/`

### Step 5: Test
1. Backup the original `server.js` as `server.js.bak`
2. Rename `server.new.js` to `server.js`
3. Test each route to ensure functionality is preserved

## Route Mapping

### Public Routes (routes/public.js)
- `/` → `publicController.home`
- `/services` → `publicController.servicesOverview`
- `/products` → `publicController.products`
- `/products/:slug` → `publicController.productDetail`
- `/contact` → `publicController.contact`
- `/about` → `publicController.about`
- `/pricing` → `publicController.pricing`
- `/sitemap.xml` → `publicController.sitemap`

### Cart Routes (routes/cart.js)
- `/cart` → `cartController.viewCart`
- `/cart/add/:productId` → `cartController.addToCart`
- `/cart/update/:productId` → `cartController.updateCart`
- `/cart/remove/:productId` → `cartController.removeFromCart`
- `/checkout` → `cartController.checkout`
- `POST /checkout` → `cartController.processOrder`

### Client Routes (routes/client.js)
- `/client/login` → `clientController.login`
- `/client/dashboard` → `clientController.dashboard`
- `/client/profile` → `clientController.profile`
- `/client/orders` → `clientController.orders`
- `/client/invoices` → `clientController.invoices`
- `/client/projects` → `clientController.projects`
- `/client/tickets` → `clientController.tickets`
- `/client/servers` → `clientController.servers`

### Admin Routes (routes/admin.js)
- `/admin/login` → `adminController.login`
- `/admin/dashboard` → `adminController.dashboard`
- `/admin/clients` → `adminController.clients`
- `/admin/projects` → `adminController.projects`
- `/admin/invoices` → `adminController.invoices`
- `/admin/tickets` → `adminController.tickets`
- `/admin/products` → `adminController.products`
- `/admin/orders` → `adminController.orders`
- `/admin/blog` → `adminController.blog`
- `/admin/knowledgebase` → `adminController.knowledgebase`
- `/admin/settings` → `adminController.settings`
- `/admin/logs` → `adminController.logs`

## Controller Method Signatures

All controller methods should follow this pattern:
```javascript
methodName: async (req, res) => {
    try {
        // Handler logic here
    } catch (error) {
        console.error('Error:', error);
        req.flash('error', 'An error occurred');
        res.redirect('back');
    }
}
```

## Next Steps

1. **Extract Cart Controller** - Copy logic from lines ~320-620 in server.js
2. **Extract Client Controller** - Copy logic from lines ~797-1341 in server.js
3. **Extract Admin Controller** - Copy logic from lines ~1554-4359 in server.js
4. **Extract Blog Controller** - Copy logic from lines ~4359-4517 in server.js
5. **Extract Knowledgebase Controller** - Copy logic from lines ~4517-4767 in server.js

## Testing Checklist

After refactoring, test:
- [ ] Public pages load correctly
- [ ] Cart functionality works
- [ ] Client login and dashboard
- [ ] Admin login and dashboard
- [ ] All CRUD operations
- [ ] File uploads work
- [ ] WebSocket SSH terminal works
- [ ] Error handling works
- [ ] CSRF protection works

## Notes

- Keep the original `server.js` as backup until testing is complete
- All route handlers should maintain the same functionality
- Error handling should be consistent across all controllers
- Use async/await consistently
- Add proper error logging

