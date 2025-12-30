/**
 * Helm Service
 * Manages Helm repositories, charts, and releases
 */

const db = require('../config/database');
const https = require('https');
const http = require('http');
const yaml = require('js-yaml');

class HelmService {
    // Default public Helm repositories
    static getDefaultRepositories() {
        return [
            { name: 'bitnami', url: 'https://charts.bitnami.com/bitnami', description: 'Bitnami Helm Charts' },
            { name: 'stable', url: 'https://charts.helm.sh/stable', description: 'Helm Stable Charts (Deprecated)' },
            { name: 'prometheus-community', url: 'https://prometheus-community.github.io/helm-charts', description: 'Prometheus Community Charts' },
            { name: 'grafana', url: 'https://grafana.github.io/helm-charts', description: 'Grafana Helm Charts' },
            { name: 'jetstack', url: 'https://charts.jetstack.io', description: 'Jetstack Charts (cert-manager)' },
            { name: 'ingress-nginx', url: 'https://kubernetes.github.io/ingress-nginx', description: 'NGINX Ingress Controller' },
            { name: 'elastic', url: 'https://helm.elastic.co', description: 'Elastic Stack Charts' },
            { name: 'hashicorp', url: 'https://helm.releases.hashicorp.com', description: 'HashiCorp Charts (Vault, Consul)' }
        ];
    }

    // ==================== REPOSITORIES ====================

    /**
     * Get all configured repositories
     */
    static async getRepositories() {
        try {
            const [rows] = await db.query(`
                SELECT * FROM helm_repositories ORDER BY name
            `);
            return { success: true, data: rows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Add a new repository
     */
    static async addRepository(name, url, description = '', username = null, password = null) {
        try {
            // Validate URL by fetching index.yaml
            const validation = await this.validateRepository(url);
            if (!validation.success) {
                return { success: false, error: validation.error };
            }

            const [result] = await db.query(`
                INSERT INTO helm_repositories (name, url, description, username, password, status, chart_count)
                VALUES (?, ?, ?, ?, ?, 'active', ?)
                ON DUPLICATE KEY UPDATE url = ?, description = ?, status = 'active', updated_at = NOW()
            `, [name, url, description, username, password, validation.chartCount, url, description]);

            return { success: true, id: result.insertId, chartCount: validation.chartCount };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Validate a repository URL by fetching index.yaml
     */
    static async validateRepository(url) {
        try {
            const indexUrl = url.endsWith('/') ? `${url}index.yaml` : `${url}/index.yaml`;
            const indexData = await this.fetchUrl(indexUrl);

            if (!indexData) {
                return { success: false, error: 'Failed to fetch repository index' };
            }

            const index = yaml.load(indexData);
            const chartCount = index.entries ? Object.keys(index.entries).length : 0;

            return { success: true, chartCount };
        } catch (error) {
            return { success: false, error: 'Invalid repository: ' + error.message };
        }
    }

    /**
     * Update repository (refresh charts)
     */
    static async updateRepository(repoId) {
        try {
            const [repos] = await db.query('SELECT * FROM helm_repositories WHERE id = ?', [repoId]);
            if (repos.length === 0) {
                return { success: false, error: 'Repository not found' };
            }

            const repo = repos[0];
            const indexUrl = repo.url.endsWith('/') ? `${repo.url}index.yaml` : `${repo.url}/index.yaml`;
            const indexData = await this.fetchUrl(indexUrl);

            if (!indexData) {
                await db.query('UPDATE helm_repositories SET status = ?, last_error = ? WHERE id = ?',
                    ['error', 'Failed to fetch index', repoId]);
                return { success: false, error: 'Failed to fetch repository index' };
            }

            const index = yaml.load(indexData);
            const chartCount = index.entries ? Object.keys(index.entries).length : 0;

            // Store charts in database
            await this.syncCharts(repoId, repo.name, index.entries || {});

            await db.query(`
                UPDATE helm_repositories
                SET chart_count = ?, last_synced = NOW(), status = 'active', last_error = NULL
                WHERE id = ?
            `, [chartCount, repoId]);

            return { success: true, chartCount };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Delete a repository
     */
    static async deleteRepository(repoId) {
        try {
            // Delete associated charts first
            await db.query('DELETE FROM helm_charts WHERE repository_id = ?', [repoId]);
            await db.query('DELETE FROM helm_repositories WHERE id = ?', [repoId]);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== CHARTS ====================

    /**
     * Sync charts from repository index
     */
    static async syncCharts(repoId, repoName, entries) {
        try {
            // Clear existing charts for this repo
            await db.query('DELETE FROM helm_charts WHERE repository_id = ?', [repoId]);

            const charts = [];
            for (const [chartName, versions] of Object.entries(entries)) {
                if (versions && versions.length > 0) {
                    const latest = versions[0]; // First version is usually the latest
                    charts.push({
                        repository_id: repoId,
                        repository_name: repoName,
                        name: chartName,
                        version: latest.version,
                        app_version: latest.appVersion || '',
                        description: latest.description || '',
                        icon: latest.icon || null,
                        home: latest.home || null,
                        keywords: JSON.stringify(latest.keywords || []),
                        maintainers: JSON.stringify(latest.maintainers || []),
                        sources: JSON.stringify(latest.sources || []),
                        all_versions: JSON.stringify(versions.map(v => v.version))
                    });
                }
            }

            // Batch insert
            if (charts.length > 0) {
                const values = charts.map(c => [
                    c.repository_id, c.repository_name, c.name, c.version,
                    c.app_version, c.description, c.icon, c.home,
                    c.keywords, c.maintainers, c.sources, c.all_versions
                ]);

                await db.query(`
                    INSERT INTO helm_charts
                    (repository_id, repository_name, name, version, app_version, description, icon, home, keywords, maintainers, sources, all_versions)
                    VALUES ?
                `, [values]);
            }

            return { success: true, count: charts.length };
        } catch (error) {
            console.error('Sync charts error:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Get all charts
     */
    static async getCharts(filters = {}) {
        try {
            let query = 'SELECT * FROM helm_charts WHERE 1=1';
            const params = [];

            if (filters.repository_id) {
                query += ' AND repository_id = ?';
                params.push(filters.repository_id);
            }
            if (filters.search) {
                query += ' AND (name LIKE ? OR description LIKE ?)';
                params.push(`%${filters.search}%`, `%${filters.search}%`);
            }
            if (filters.category) {
                query += ' AND keywords LIKE ?';
                params.push(`%"${filters.category}"%`);
            }

            query += ' ORDER BY name LIMIT 100';

            const [rows] = await db.query(query, params);
            return { success: true, data: rows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get chart details
     */
    static async getChartDetails(chartId) {
        try {
            const [rows] = await db.query('SELECT * FROM helm_charts WHERE id = ?', [chartId]);
            if (rows.length === 0) {
                return { success: false, error: 'Chart not found' };
            }

            const chart = rows[0];
            chart.keywords = JSON.parse(chart.keywords || '[]');
            chart.maintainers = JSON.parse(chart.maintainers || '[]');
            chart.sources = JSON.parse(chart.sources || '[]');
            chart.all_versions = JSON.parse(chart.all_versions || '[]');

            return { success: true, data: chart };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Search charts
     */
    static async searchCharts(query) {
        try {
            const [rows] = await db.query(`
                SELECT * FROM helm_charts
                WHERE name LIKE ? OR description LIKE ?
                ORDER BY name
                LIMIT 50
            `, [`%${query}%`, `%${query}%`]);
            return { success: true, data: rows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== RELEASES ====================

    /**
     * Get all releases
     */
    static async getReleases(clusterId = null) {
        try {
            let query = `
                SELECT hr.*, hc.icon as chart_icon, skc.name as cluster_name
                FROM helm_releases hr
                LEFT JOIN helm_charts hc ON hr.chart_name = hc.name
                LEFT JOIN selfhosted_k8s_clusters skc ON hr.cluster_id = skc.id
                WHERE 1=1
            `;
            const params = [];

            if (clusterId) {
                query += ' AND hr.cluster_id = ?';
                params.push(clusterId);
            }

            query += ' ORDER BY hr.updated_at DESC';

            const [rows] = await db.query(query, params);
            return { success: true, data: rows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Create a release record (install chart)
     */
    static async createRelease(data) {
        try {
            const [result] = await db.query(`
                INSERT INTO helm_releases
                (cluster_id, name, namespace, chart_name, chart_version, values_yaml, status)
                VALUES (?, ?, ?, ?, ?, ?, 'pending')
            `, [
                data.clusterId,
                data.releaseName,
                data.namespace || 'default',
                data.chartName,
                data.chartVersion,
                data.valuesYaml || ''
            ]);

            return { success: true, id: result.insertId };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Update release status
     */
    static async updateReleaseStatus(releaseId, status, revision = null, statusMessage = null) {
        try {
            const updates = ['status = ?', 'updated_at = NOW()'];
            const params = [status];

            if (revision !== null) {
                updates.push('revision = ?');
                params.push(revision);
            }
            if (statusMessage !== null) {
                updates.push('status_message = ?');
                params.push(statusMessage);
            }

            params.push(releaseId);

            await db.query(`UPDATE helm_releases SET ${updates.join(', ')} WHERE id = ?`, params);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Delete release
     */
    static async deleteRelease(releaseId) {
        try {
            await db.query('DELETE FROM helm_releases WHERE id = ?', [releaseId]);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== UTILITIES ====================

    /**
     * Fetch URL content
     */
    static fetchUrl(url) {
        return new Promise((resolve, reject) => {
            const protocol = url.startsWith('https') ? https : http;

            const req = protocol.get(url, { timeout: 30000 }, (res) => {
                if (res.statusCode === 301 || res.statusCode === 302) {
                    // Follow redirect
                    this.fetchUrl(res.headers.location).then(resolve).catch(reject);
                    return;
                }

                if (res.statusCode !== 200) {
                    resolve(null);
                    return;
                }

                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => resolve(data));
            });

            req.on('error', () => resolve(null));
            req.on('timeout', () => {
                req.destroy();
                resolve(null);
            });
        });
    }

    /**
     * Get popular chart categories
     */
    static getCategories() {
        return [
            { id: 'database', name: 'Databases', icon: 'fas fa-database', color: 'primary' },
            { id: 'monitoring', name: 'Monitoring', icon: 'fas fa-chart-line', color: 'success' },
            { id: 'networking', name: 'Networking', icon: 'fas fa-network-wired', color: 'warning' },
            { id: 'security', name: 'Security', icon: 'fas fa-shield-alt', color: 'danger' },
            { id: 'ci-cd', name: 'CI/CD', icon: 'fas fa-cogs', color: 'info' },
            { id: 'storage', name: 'Storage', icon: 'fas fa-hdd', color: 'secondary' }
        ];
    }
}

module.exports = HelmService;
