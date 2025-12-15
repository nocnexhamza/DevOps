// Authentication middleware
const isAuthenticated = (req, res, next) => {
    if (req.session && req.session.userId) {
        return next();
    }
    req.flash('error', 'Please login to access this page');
    res.redirect('/client/login');
};

// Check if user is admin
const isAdmin = (req, res, next) => {
    if (req.session && req.session.userId && req.session.role === 'admin') {
        return next();
    }
    req.flash('error', 'Access denied. Admin only.');
    res.redirect('/client/dashboard');
};

// Check if user is client
const isClient = (req, res, next) => {
    if (req.session && req.session.userId && req.session.role === 'client') {
        return next();
    }
    req.flash('error', 'Access denied.');
    res.redirect('/client/login');
};

// Redirect if already logged in
const redirectIfAuthenticated = (req, res, next) => {
    if (req.session && req.session.userId) {
        return res.redirect('/client/dashboard');
    }
    next();
};

module.exports = {
    isAuthenticated,
    isAdmin,
    isClient,
    redirectIfAuthenticated
};
