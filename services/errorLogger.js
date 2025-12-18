const fs = require('fs');
const path = require('path');

// Simple structured error logger
// In production you can later swap this for Winston / Pino / Sentry etc.

const LOG_DIR = path.join(__dirname, '..', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'app-errors.log');

// Ensure log directory exists
if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
}

function formatError(err, req) {
    const timestamp = new Date().toISOString();
    const method = req?.method || 'N/A';
    const url = req?.originalUrl || req?.url || 'N/A';
    const ip = req?.ip || req?.socket?.remoteAddress || 'N/A';
    const userAgent = req?.get ? req.get('user-agent') : 'N/A';
    const userId = req?.session?.userId || 'anonymous';

    return [
        '---',
        `time=${timestamp}`,
        `method=${method}`,
        `url=${url}`,
        `ip=${ip}`,
        `userAgent=${userAgent}`,
        `userId=${userId}`,
        `message=${err.message}`,
        `stack=${err.stack}`,
        ''
    ].join('\n');
}

function logError(err, req) {
    try {
        const entry = formatError(err, req);
        fs.appendFile(LOG_FILE, entry, (fsErr) => {
            if (fsErr) {
                console.error('Failed to write error log:', fsErr);
            }
        });
    } catch (e) {
        console.error('Error while logging error:', e);
    }
}

module.exports = {
    logError
};


