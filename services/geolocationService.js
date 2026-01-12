/**
 * IP Geolocation Service
 * Uses ip-api.com (free, no API key required for non-commercial use)
 * Rate limit: 45 requests per minute
 */

const https = require('http'); // ip-api uses http for free tier

class GeolocationService {
    constructor() {
        this.cache = new Map();
        this.cacheTimeout = 24 * 60 * 60 * 1000; // 24 hours
        this.requestQueue = [];
        this.isProcessing = false;
        this.rateLimit = 45; // requests per minute
        this.requestInterval = 60000 / this.rateLimit; // ~1.3 seconds between requests
    }

    /**
     * Clean up old cache entries
     */
    cleanCache() {
        const now = Date.now();
        for (const [ip, data] of this.cache.entries()) {
            if (now - data.timestamp > this.cacheTimeout) {
                this.cache.delete(ip);
            }
        }
    }

    /**
     * Get geolocation data for an IP address
     * @param {string} ipAddress - The IP address to look up
     * @returns {Promise<Object>} Location data
     */
    async getLocation(ipAddress) {
        // Skip private/local IPs
        if (this.isPrivateIP(ipAddress)) {
            return {
                success: false,
                country: null,
                countryCode: null,
                city: null,
                region: null,
                timezone: null,
                isp: null,
                isPrivate: true
            };
        }

        // Check cache first
        const cached = this.cache.get(ipAddress);
        if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
            return cached.data;
        }

        // Fetch from API
        try {
            const data = await this.fetchFromAPI(ipAddress);

            // Cache the result
            this.cache.set(ipAddress, {
                data,
                timestamp: Date.now()
            });

            return data;
        } catch (error) {
            console.error('Geolocation error for IP', ipAddress, ':', error.message);
            return {
                success: false,
                country: null,
                countryCode: null,
                city: null,
                region: null,
                timezone: null,
                isp: null,
                error: error.message
            };
        }
    }

    /**
     * Fetch location from ip-api.com
     */
    fetchFromAPI(ipAddress) {
        return new Promise((resolve, reject) => {
            const url = `http://ip-api.com/json/${ipAddress}?fields=status,message,country,countryCode,region,regionName,city,zip,lat,lon,timezone,isp,org,as,query`;

            const req = https.get(url, (res) => {
                let data = '';

                res.on('data', chunk => {
                    data += chunk;
                });

                res.on('end', () => {
                    try {
                        const json = JSON.parse(data);

                        if (json.status === 'success') {
                            resolve({
                                success: true,
                                country: json.country,
                                countryCode: json.countryCode,
                                city: json.city,
                                region: json.regionName,
                                zip: json.zip,
                                lat: json.lat,
                                lon: json.lon,
                                timezone: json.timezone,
                                isp: json.isp,
                                org: json.org
                            });
                        } else {
                            resolve({
                                success: false,
                                country: null,
                                countryCode: null,
                                city: null,
                                region: null,
                                timezone: null,
                                isp: null,
                                error: json.message || 'Unknown error'
                            });
                        }
                    } catch (e) {
                        reject(new Error('Failed to parse geolocation response'));
                    }
                });
            });

            req.on('error', (e) => {
                reject(e);
            });

            req.setTimeout(5000, () => {
                req.destroy();
                reject(new Error('Geolocation request timeout'));
            });
        });
    }

    /**
     * Check if IP is private/local
     */
    isPrivateIP(ip) {
        if (!ip) return true;

        // Handle IPv6 localhost
        if (ip === '::1' || ip === '::ffff:127.0.0.1') return true;

        // Remove IPv6 prefix if present
        if (ip.startsWith('::ffff:')) {
            ip = ip.substring(7);
        }

        const parts = ip.split('.').map(Number);

        if (parts.length !== 4) return true; // Invalid IPv4

        // Check private ranges
        // 10.0.0.0 - 10.255.255.255
        if (parts[0] === 10) return true;

        // 172.16.0.0 - 172.31.255.255
        if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;

        // 192.168.0.0 - 192.168.255.255
        if (parts[0] === 192 && parts[1] === 168) return true;

        // 127.0.0.0 - 127.255.255.255 (loopback)
        if (parts[0] === 127) return true;

        // 169.254.0.0 - 169.254.255.255 (link-local)
        if (parts[0] === 169 && parts[1] === 254) return true;

        return false;
    }

    /**
     * Batch lookup multiple IPs (respects rate limiting)
     */
    async batchLookup(ipAddresses) {
        const results = {};
        const uniqueIPs = [...new Set(ipAddresses)];

        for (const ip of uniqueIPs) {
            results[ip] = await this.getLocation(ip);
            // Small delay to respect rate limits
            await new Promise(resolve => setTimeout(resolve, this.requestInterval));
        }

        return results;
    }

    /**
     * Update session with geolocation data
     */
    async updateSessionLocation(db, sessionId, ipAddress) {
        const location = await this.getLocation(ipAddress);

        if (location.success) {
            await db.query(`
                UPDATE user_sessions
                SET country = ?, city = ?, timezone = ?
                WHERE id = ?
            `, [location.country, location.city, location.timezone, sessionId]);
        }

        return location;
    }

    /**
     * Get country flag emoji from country code
     */
    getCountryFlag(countryCode) {
        if (!countryCode || countryCode.length !== 2) return '';

        const codePoints = countryCode
            .toUpperCase()
            .split('')
            .map(char => 127397 + char.charCodeAt(0));

        return String.fromCodePoint(...codePoints);
    }

    /**
     * Format location string
     */
    formatLocation(location) {
        if (!location || !location.success) {
            return 'Unknown location';
        }

        const parts = [];
        if (location.city) parts.push(location.city);
        if (location.region && location.region !== location.city) parts.push(location.region);
        if (location.country) parts.push(location.country);

        return parts.join(', ') || 'Unknown location';
    }
}

// Export singleton instance
const geolocationService = new GeolocationService();
module.exports = geolocationService;
