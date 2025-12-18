const db = require('../config/database');

// NOTE: This is a placeholder. Extract the actual logic from server.js lines ~4359-4517

const blogController = {
    // Blog index
    index: async (req, res) => {
        try {
            const { search, tag } = req.query;
            let whereClause = "WHERE bp.status = 'published'";
            let params = [];

            if (search) {
                whereClause += " AND (bp.title LIKE ? OR bp.content LIKE ?)";
                params.push(`%${search}%`, `%${search}%`);
            }

            const [posts] = await db.query(`
                SELECT bp.*, bc.name as category_name, bc.slug as category_slug
                FROM blog_posts bp
                LEFT JOIN blog_categories bc ON bp.category_id = bc.id
                ${whereClause}
                ORDER BY bp.published_at DESC
            `, params);

            // Filter by tag if provided
            let filteredPosts = posts;
            if (tag) {
                filteredPosts = posts.filter(post => {
                    if (!post.tags) return false;
                    const tagsArray = typeof post.tags === 'string' ? JSON.parse(post.tags) : post.tags;
                    return tagsArray.includes(tag);
                });
            }

            const [categories] = await db.query(`
                SELECT bc.*, COUNT(bp.id) as post_count
                FROM blog_categories bc
                LEFT JOIN blog_posts bp ON bc.id = bp.category_id AND bp.status = 'published'
                GROUP BY bc.id
                ORDER BY bc.name
            `);

            // Get unique tags from all posts
            const allTags = new Set();
            posts.forEach(post => {
                if (post.tags) {
                    const tagsArray = typeof post.tags === 'string' ? JSON.parse(post.tags) : post.tags;
                    tagsArray.forEach(t => allTags.add(t));
                }
            });

            const [seoRows] = await db.query("SELECT * FROM seo_settings WHERE page_key = 'blog'");
            const seo = seoRows[0] || {};

            res.render('blog/index', {
                pageTitle: 'Blog',
                posts: filteredPosts,
                categories,
                tags: Array.from(allTags).slice(0, 15),
                category: null,
                search,
                seo
            });
        } catch (error) {
            console.error('Error loading blog:', error);
            res.status(500).send('Error loading blog');
        }
    },

    // Blog category
    category: async (req, res) => {
        try {
            const [categoryRows] = await db.query('SELECT * FROM blog_categories WHERE slug = ?', [req.params.slug]);
            if (categoryRows.length === 0) {
                return res.status(404).send('Category not found');
            }
            const category = categoryRows[0];

            const [posts] = await db.query(`
                SELECT bp.*, bc.name as category_name, bc.slug as category_slug
                FROM blog_posts bp
                LEFT JOIN blog_categories bc ON bp.category_id = bc.id
                WHERE bp.status = 'published' AND bp.category_id = ?
                ORDER BY bp.published_at DESC
            `, [category.id]);

            const [categories] = await db.query(`
                SELECT bc.*, COUNT(bp.id) as post_count
                FROM blog_categories bc
                LEFT JOIN blog_posts bp ON bc.id = bp.category_id AND bp.status = 'published'
                GROUP BY bc.id
                ORDER BY bc.name
            `);

            const allTags = new Set();
            posts.forEach(post => {
                if (post.tags) {
                    const tagsArray = typeof post.tags === 'string' ? JSON.parse(post.tags) : post.tags;
                    tagsArray.forEach(t => allTags.add(t));
                }
            });

            res.render('blog/index', {
                pageTitle: category.name + ' - Blog',
                posts,
                categories,
                tags: Array.from(allTags).slice(0, 15),
                category,
                search: null,
                seo: { meta_title: category.name + ' - Blog - Code0.space', meta_description: category.description }
            });
        } catch (error) {
            console.error('Error loading category:', error);
            res.status(500).send('Error loading category');
        }
    },

    // Single blog post
    post: async (req, res) => {
        try {
            const [posts] = await db.query(`
                SELECT bp.*, bc.name as category_name, bc.slug as category_slug, au.full_name as author_name
                FROM blog_posts bp
                LEFT JOIN blog_categories bc ON bp.category_id = bc.id
                LEFT JOIN admin_users au ON bp.author_id = au.id
                WHERE bp.slug = ? AND bp.status = 'published'
            `, [req.params.slug]);

            if (posts.length === 0) {
                return res.status(404).send('Post not found');
            }

            const post = posts[0];

            // Increment views
            await db.query('UPDATE blog_posts SET views = views + 1 WHERE id = ?', [post.id]);

            // Get related posts
            const [relatedPosts] = await db.query(`
                SELECT id, title, slug, featured_image, published_at, created_at
                FROM blog_posts
                WHERE status = 'published' AND id != ? AND category_id = ?
                ORDER BY published_at DESC
                LIMIT 3
            `, [post.id, post.category_id]);

            const [categories] = await db.query('SELECT * FROM blog_categories ORDER BY name');

            res.render('blog/post', {
                pageTitle: post.title,
                post,
                relatedPosts,
                categories
            });
        } catch (error) {
            console.error('Error loading post:', error);
            res.status(500).send('Error loading post');
        }
    }
};

module.exports = blogController;

