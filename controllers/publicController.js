const db = require('../config/database');
const { sendEmail } = require('../services/emailService');

const publicController = {
    // Home page
    home: (req, res) => {
        res.render('index', { pageTitle: 'Home' });
    },

    // Services Overview Page
    servicesOverview: (req, res) => {
        res.render('services-overview', {
            pageTitle: 'Services',
            user: req.session.user || null
        });
    },

    // Products Page
    products: async (req, res) => {
        try {
            // Get all active categories
            const [categories] = await db.query(
                'SELECT * FROM product_categories WHERE status = ? ORDER BY display_order ASC',
                ['active']
            );

            // Get all active products
            const [products] = await db.query(
                `SELECT p.*, c.name as category_name, c.slug as category_slug
                 FROM products p
                 LEFT JOIN product_categories c ON p.category_id = c.id
                 WHERE p.status = ?
                 ORDER BY p.is_featured DESC, p.display_order ASC`,
                ['active']
            );

            // Get category filter from query
            const categoryFilter = req.query.category || 'all';

            res.render('services', {
                pageTitle: 'Products & Services',
                categories,
                products,
                categoryFilter,
                user: req.session.user || null
            });
        } catch (error) {
            console.error('Error loading products:', error);
            res.render('services', {
                pageTitle: 'Products & Services',
                categories: [],
                products: [],
                categoryFilter: 'all',
                user: req.session.user || null
            });
        }
    },

    // Redirect old service URLs to products
    redirectServiceToProduct: (req, res) => {
        res.redirect('/products/' + req.params.slug);
    },

    // Product detail page
    productDetail: async (req, res) => {
        try {
            const [products] = await db.query(
                `SELECT p.*, c.name as category_name, c.slug as category_slug
                 FROM products p
                 LEFT JOIN product_categories c ON p.category_id = c.id
                 WHERE p.slug = ? AND p.status = ?`,
                [req.params.slug, 'active']
            );

            if (products.length === 0) {
                return res.status(404).render('404', { pageTitle: 'Not Found' });
            }

            const product = products[0];

            // Get related products from same category
            const [relatedProducts] = await db.query(
                `SELECT * FROM products
                 WHERE category_id = ? AND id != ? AND status = ?
                 ORDER BY is_featured DESC, display_order ASC LIMIT 3`,
                [product.category_id, product.id, 'active']
            );

            res.render('service-detail', {
                pageTitle: product.name,
                product,
                relatedProducts,
                user: req.session.user || null
            });
        } catch (error) {
            console.error('Error loading product detail:', error);
            res.status(500).render('error', { pageTitle: 'Error', message: 'Unable to load product' });
        }
    },

    // Contact page
    contact: (req, res) => {
        res.render('contact', { pageTitle: 'Contact Us' });
    },

    // Contact form submission
    contactSubmit: async (req, res) => {
        try {
            const { name, email, subject, message } = req.body;

            // Send email
            const emailResult = await sendEmail({
                to: process.env.CONTACT_EMAIL || process.env.SMTP_USER,
                subject: `Contact Form: ${subject}`,
                html: `
                    <h2>New Contact Form Submission</h2>
                    <p><strong>Name:</strong> ${name}</p>
                    <p><strong>Email:</strong> ${email}</p>
                    <p><strong>Subject:</strong> ${subject}</p>
                    <p><strong>Message:</strong></p>
                    <p>${message.replace(/\n/g, '<br>')}</p>
                `
            });

            if (emailResult.success) {
                req.flash('success', 'Thank you for your message! We will get back to you soon.');
            } else {
                req.flash('error', 'Failed to send message. Please try again.');
            }
        } catch (error) {
            console.error('Contact form error:', error);
            req.flash('error', 'An error occurred. Please try again.');
        }
        res.redirect('/contact');
    },

    // About page
    about: (req, res) => {
        res.render('about', { pageTitle: 'About Us' });
    },

    // Pricing page
    pricing: (req, res) => {
        res.render('pricing', { pageTitle: 'Pricing' });
    },

    // Portfolio page
    portfolio: (req, res) => {
        res.render('portfolio', { pageTitle: 'Portfolio' });
    },

    // Careers page
    careers: (req, res) => {
        res.render('careers', { pageTitle: 'Careers' });
    },

    // Terms page
    terms: (req, res) => {
        res.render('terms', { pageTitle: 'Terms of Service' });
    },

    // Privacy page
    privacy: (req, res) => {
        res.render('privacy', { pageTitle: 'Privacy Policy' });
    },

    // Refund page
    refund: (req, res) => {
        res.render('refund', { pageTitle: 'Refund Policy' });
    },

    // Cookies page
    cookies: (req, res) => {
        res.render('cookies', { pageTitle: 'Cookie Policy' });
    },

    // Support page
    support: (req, res) => {
        res.render('support', { pageTitle: 'Support' });
    },

    // Payment methods page
    paymentMethods: async (req, res) => {
        try {
            const [gateways] = await db.query(
                'SELECT * FROM payment_gateways WHERE status = ? ORDER BY display_order ASC',
                ['active']
            );

            res.render('payment-methods', {
                pageTitle: 'Payment Methods',
                gateways
            });
        } catch (error) {
            console.error('Error loading payment methods:', error);
            res.render('payment-methods', {
                pageTitle: 'Payment Methods',
                gateways: []
            });
        }
    },

    // Sitemap
    sitemap: async (req, res) => {
        try {
            // Get all public pages
            const pages = [
                { url: '/', changefreq: 'daily', priority: '1.0' },
                { url: '/services', changefreq: 'weekly', priority: '0.9' },
                { url: '/products', changefreq: 'weekly', priority: '0.9' },
                { url: '/about', changefreq: 'monthly', priority: '0.7' },
                { url: '/contact', changefreq: 'monthly', priority: '0.8' },
                { url: '/pricing', changefreq: 'monthly', priority: '0.8' },
                { url: '/blog', changefreq: 'daily', priority: '0.8' },
                { url: '/knowledgebase', changefreq: 'weekly', priority: '0.8' }
            ];

            // Get blog posts
            const [blogPosts] = await db.query(
                'SELECT slug, updated_at FROM blog_posts WHERE status = ?',
                ['published']
            );

            // Get KB articles
            const [kbArticles] = await db.query(
                'SELECT slug, updated_at FROM kb_articles WHERE status = ?',
                ['published']
            );

            // Get products
            const [products] = await db.query(
                'SELECT slug, updated_at FROM products WHERE status = ?',
                ['active']
            );

            res.set('Content-Type', 'application/xml');
            res.render('sitemap', {
                pages,
                blogPosts,
                kbArticles,
                products
            });
        } catch (error) {
            console.error('Error generating sitemap:', error);
            res.status(500).send('Error generating sitemap');
        }
    }
};

module.exports = publicController;

