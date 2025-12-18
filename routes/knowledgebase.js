const express = require('express');
const router = express.Router();
const knowledgebaseController = require('../controllers/knowledgebaseController');

// Public knowledgebase routes
router.get('/', knowledgebaseController.index);
router.get('/category/:slug', knowledgebaseController.category);
router.get('/search', knowledgebaseController.search);
router.get('/:slug', knowledgebaseController.article);

module.exports = router;

