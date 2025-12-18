const express = require('express');
const router = express.Router();
const blogController = require('../controllers/blogController');

// Public blog routes
router.get('/', blogController.index);
router.get('/category/:slug', blogController.category);
router.get('/:slug', blogController.post);

module.exports = router;

