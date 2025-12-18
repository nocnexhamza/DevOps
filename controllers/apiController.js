const apiController = {
    // Keep-alive endpoint to extend session
    keepAlive: (req, res) => {
        if (req.session) {
            req.session.lastActivity = Date.now();
            req.session.lastAdminActivity = Date.now();
            res.json({ success: true, message: 'Session extended' });
        } else {
            res.status(401).json({ success: false, message: 'No active session' });
        }
    }
};

module.exports = apiController;

