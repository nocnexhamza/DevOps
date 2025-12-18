const db = require('../config/database');

// Public Knowledgebase controller (extracted from legacy server.js)

const knowledgebaseController = {
    // KB index (home)
    index: async (req, res) => {
        try {
            const { search } = req.query;
            let searchResults = null;

            if (search) {
                const [results] = await db.query(
                    `SELECT ka.*, kc.name as category_name
                     FROM kb_articles ka
                     LEFT JOIN kb_categories kc ON ka.category_id = kc.id
                     WHERE ka.status = 'published' AND (ka.title LIKE ? OR ka.content LIKE ?)
                     ORDER BY ka.views DESC`,
                    [`%${search}%`, `%${search}%`]
                );
                searchResults = results;
            }

            const [categories] = await db.query(
                `SELECT kc.*, COUNT(ka.id) as article_count
                 FROM kb_categories kc
                 LEFT JOIN kb_articles ka ON kc.id = ka.category_id AND ka.status = 'published'
                 WHERE kc.status = 'active'
                 GROUP BY kc.id
                 ORDER BY kc.display_order, kc.name`
            );

            const [popularArticles] = await db.query(
                `SELECT ka.*, kc.name as category_name
                 FROM kb_articles ka
                 LEFT JOIN kb_categories kc ON ka.category_id = kc.id
                 WHERE ka.status = 'published'
                 ORDER BY ka.views DESC
                 LIMIT 5`
            );

            const [seoRows] = await db.query(
                "SELECT * FROM seo_settings WHERE page_key = 'knowledgebase'"
            );
            const seo = seoRows[0] || {};

            res.render('knowledgebase/index', {
                pageTitle: 'Help Center',
                categories,
                popularArticles,
                searchResults,
                search,
                seo
            });
        } catch (error) {
            console.error('Error loading knowledgebase:', error);
            res.status(500).send('Error loading knowledgebase');
        }
    },

    // KB category
    category: async (req, res) => {
        try {
            const [categoryRows] = await db.query(
                "SELECT * FROM kb_categories WHERE slug = ? AND status = 'active'",
                [req.params.slug]
            );
            if (categoryRows.length === 0) {
                return res.status(404).send('Category not found');
            }
            const category = categoryRows[0];

            const [articles] = await db.query(
                `SELECT * FROM kb_articles
                 WHERE status = 'published' AND category_id = ?
                 ORDER BY display_order, title`,
                [category.id]
            );

            const [categories] = await db.query(
                `SELECT kc.*, COUNT(ka.id) as article_count
                 FROM kb_categories kc
                 LEFT JOIN kb_articles ka ON kc.id = ka.category_id AND ka.status = 'published'
                 WHERE kc.status = 'active'
                 GROUP BY kc.id
                 ORDER BY kc.display_order, kc.name`
            );

            res.render('knowledgebase/category', {
                pageTitle: category.name + ' - Help Center',
                category,
                articles,
                categories
            });
        } catch (error) {
            console.error('Error loading category:', error);
            res.status(500).send('Error loading category');
        }
    },

    // KB search (handled by index with ?search=, keep for compatibility)
    search: async (req, res) => {
        // Delegate to index so /knowledgebase?search= works,
        // and /knowledgebase/search can simply reuse same logic.
        return knowledgebaseController.index(req, res);
    },

    // Single KB article
    article: async (req, res) => {
        try {
            // Prevent numeric slug being misused
            if (req.params.slug.match(/^\d+$/)) {
                return res.status(404).send('Article not found');
            }

            const [articles] = await db.query(
                `SELECT ka.*, kc.name as category_name, kc.slug as category_slug, kc.icon as category_icon
                 FROM kb_articles ka
                 LEFT JOIN kb_categories kc ON ka.category_id = kc.id
                 WHERE ka.slug = ? AND ka.status = 'published'`,
                [req.params.slug]
            );

            if (articles.length === 0) {
                return res.status(404).send('Article not found');
            }

            const article = articles[0];

            // Increment views
            await db.query('UPDATE kb_articles SET views = views + 1 WHERE id = ?', [article.id]);

            // Get related articles
            const [relatedArticles] = await db.query(
                `SELECT id, title, slug
                 FROM kb_articles
                 WHERE status = 'published' AND id != ? AND category_id = ?
                 ORDER BY display_order, title`,
                [article.id, article.category_id]
            );

            res.render('knowledgebase/article', {
                pageTitle: article.title + ' - Help Center',
                article,
                relatedArticles
            });
        } catch (error) {
            console.error('Error loading article:', error);
            res.status(500).send('Error loading article');
        }
    }
};

module.exports = knowledgebaseController;


