const express = require('express');
const router = express.Router();
const apiController = require('../controllers/apiController');

// Keep-alive endpoint to extend session
router.get('/keep-alive', apiController.keepAlive);

module.exports = router;

