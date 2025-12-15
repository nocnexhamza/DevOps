# Code0.space - Modern Node.js DevOps Website

A modern, animated Node.js website for Code0.space DevOps company with stunning animations, gradients, and interactive features.

## Features

- 🎨 Modern gradient design with smooth animations
- 📱 Fully responsive layout
- ⚡ Fast and lightweight
- 🎭 Scroll animations and parallax effects
- 📊 Animated counters
- 📧 Contact form with nodemailer
- 🎯 SEO optimized

## Project Structure

```
project/
├── server.js
├── package.json
├── public/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   └── main.js
│   └── images/
│       └── (add your images here)
└── views/
    ├── partials/
    │   ├── navbar.ejs
    │   └── footer.ejs
    ├── index.ejs
    ├── services.ejs
    ├── about.ejs
    ├── pricing.ejs
    └── contact.ejs
```

## Installation

1. **Install Node.js** (if not already installed)
   - Download from https://nodejs.org/
   - Verify installation: `node --version`

2. **Create project directory**
   ```bash
   mkdir code0-space
   cd code0-space
   ```

3. **Initialize and install dependencies**
   ```bash
   npm init -y
   npm install express ejs body-parser nodemailer
   npm install --save-dev nodemon
   ```

4. **Create folder structure**
   ```bash
   mkdir -p public/css public/js public/images views/partials
   ```

5. **Copy all files** to their respective locations as shown in the project structure

6. **Configure email** (optional)
   - Open `server.js`
   - Update email configuration in the contact form handler
   - Replace with your SMTP settings

## Running the Application

### Development mode (with auto-reload):
```bash
npm run dev
```

### Production mode:
```bash
npm start
```

The application will be available at `http://localhost:3000`

## Customization

### Colors
Edit CSS variables in `public/css/style.css`:
```css
:root {
    --primary: #0066ff;
    --secondary: #00d4ff;
    --dark: #1a1a2e;
    --light: #f8f9fa;
}
```

### Images
Add your images to `public/images/` and reference them in views:
```html
<img src="/images/your-image.jpg" alt="Description">
```

### Email Configuration
In `server.js`, update the nodemailer configuration:
```javascript
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: 'your-email@gmail.com',
        pass: 'your-app-password'
    }
});
```

For Gmail:
1. Enable 2-factor authentication
2. Generate an app password
3. Use the app password in the configuration

## Pages

- **Home** (`/`) - Hero section with stats and features
- **Services** (`/services`) - Detailed service offerings
- **About** (`/about`) - Company information
- **Pricing** (`/pricing`) - Pricing packages
- **Contact** (`/contact`) - Contact form

## Technologies Used

- **Backend**: Node.js, Express.js
- **Template Engine**: EJS
- **Frontend**: Bootstrap 5, Font Awesome
- **Email**: Nodemailer
- **Animations**: Custom CSS animations

## Features Included

### Animations
- Fade-in on scroll
- Slide-in effects
- Floating elements
- Parallax scrolling
- Hover effects
- Counter animations

### Interactive Elements
- Smooth scrolling
- Navbar transparency on scroll
- Form validation
- Success/error notifications
- Responsive mobile menu

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## Performance Tips

1. **Optimize images**: Use compressed images (WebP format recommended)
2. **Enable caching**: Add caching headers in production
3. **Minify assets**: Minify CSS and JS for production
4. **Use CDN**: Bootstrap and Font Awesome are loaded from CDN

## Deployment

### Heroku
```bash
# Add Procfile
echo "web: node server.js" > Procfile

# Deploy
heroku create your-app-name
git push heroku main
```

### DigitalOcean/VPS
```bash
# Install Node.js
# Clone repository
# Install dependencies
npm install --production

# Use PM2 for process management
npm install -g pm2
pm2 start server.js
pm2 save
```

## Environment Variables (Optional)

Create `.env` file:
```
PORT=3000
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
```

Install dotenv:
```bash
npm install dotenv
```

Update server.js to use environment variables.

## Troubleshooting

**Port already in use:**
```bash
# Change PORT in server.js or kill the process
lsof -ti:3000 | xargs kill
```

**Email not sending:**
- Check SMTP credentials
- Enable "Less secure apps" or use app password
- Check firewall settings

**Animations not working:**
- Clear browser cache
- Check browser console for errors
- Ensure JavaScript files are loaded

## License

MIT License - feel free to use for your projects!

## Support

For issues or questions, please open an issue in the repository or contact: info@code0.space

---

**Happy Coding! 🚀**
