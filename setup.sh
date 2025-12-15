#!/bin/bash

echo "======================================"
echo "Code0.space - Project Setup Script"
echo "======================================"
echo ""

# Create directory structure
echo "Creating directory structure..."
mkdir -p public/css public/js public/images views/partials

# Check if Node.js is installed
if ! command -v node &> /dev/null
then
    echo "Node.js is not installed. Please install Node.js first."
    echo "Download from: https://nodejs.org/"
    exit 1
fi

echo "Node.js version: $(node --version)"
echo ""

# Initialize npm if package.json doesn't exist
if [ ! -f package.json ]; then
    echo "Installing dependencies..."
    npm install express ejs body-parser nodemailer
    npm install --save-dev nodemon
else
    echo "Installing dependencies from package.json..."
    npm install
fi

echo ""
echo "======================================"
echo "Setup Complete!"
echo "======================================"
echo ""
echo "Next steps:"
echo "1. Make sure all view files are in the 'views' folder"
echo "2. Make sure CSS/JS files are in 'public/css' and 'public/js'"
echo "3. Configure email in server.js (search for 'info@code0.space')"
echo "4. Run 'npm start' to start the server"
echo "5. Open http://localhost:3000 in your browser"
echo ""
echo "For development with auto-reload, use: npm run dev"
echo ""
echo "Happy coding! 🚀"
echo ""
