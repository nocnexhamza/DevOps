-- =============================================
-- Docker Resource Stats Migration
-- Stores historical container resource usage
-- =============================================

-- Historical resource stats for charts
CREATE TABLE IF NOT EXISTS docker_resource_stats (
    id INT PRIMARY KEY AUTO_INCREMENT,
    assignment_id INT NOT NULL,
    container_id VARCHAR(100),
    container_name VARCHAR(255),
    cpu_percent DECIMAL(5,2) DEFAULT 0,
    memory_percent DECIMAL(5,2) DEFAULT 0,
    memory_used_mb DECIMAL(10,2) DEFAULT 0,
    memory_limit_mb DECIMAL(10,2) DEFAULT 0,
    network_rx_mb DECIMAL(10,2) DEFAULT 0,
    network_tx_mb DECIMAL(10,2) DEFAULT 0,
    block_read_mb DECIMAL(10,2) DEFAULT 0,
    block_write_mb DECIMAL(10,2) DEFAULT 0,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_assignment (assignment_id),
    INDEX idx_recorded (recorded_at),
    INDEX idx_assignment_date (assignment_id, recorded_at)
);

-- Add is_official column to deployment_templates if needed
-- Run this separately if it fails (column may already exist):
ALTER TABLE deployment_templates ADD COLUMN is_official BOOLEAN DEFAULT FALSE;

-- Insert default deployment templates
INSERT IGNORE INTO deployment_templates (name, description, icon, category, docker_compose, is_active, is_official) VALUES
('WordPress', 'Popular CMS for websites and blogs', 'fab fa-wordpress', 'CMS', 'version: "3.8"\nservices:\n  wordpress:\n    image: wordpress:latest\n    ports:\n      - "8080:80"\n    environment:\n      WORDPRESS_DB_HOST: db\n      WORDPRESS_DB_USER: ${DB_USER}\n      WORDPRESS_DB_PASSWORD: ${DB_PASSWORD}\n      WORDPRESS_DB_NAME: wordpress\n    volumes:\n      - wordpress_data:/var/www/html\n  db:\n    image: mysql:5.7\n    environment:\n      MYSQL_DATABASE: wordpress\n      MYSQL_USER: ${DB_USER}\n      MYSQL_PASSWORD: ${DB_PASSWORD}\n      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD}\n    volumes:\n      - db_data:/var/lib/mysql\nvolumes:\n  wordpress_data:\n  db_data:', TRUE, TRUE),

('Nginx', 'High-performance web server', 'fas fa-server', 'Web Server', 'version: "3.8"\nservices:\n  nginx:\n    image: nginx:alpine\n    ports:\n      - "80:80"\n      - "443:443"\n    volumes:\n      - ./html:/usr/share/nginx/html\n      - ./nginx.conf:/etc/nginx/nginx.conf', TRUE, TRUE),

('MySQL', 'Popular relational database', 'fas fa-database', 'Database', 'version: "3.8"\nservices:\n  mysql:\n    image: mysql:8.0\n    ports:\n      - "3306:3306"\n    environment:\n      MYSQL_ROOT_PASSWORD: ${ROOT_PASSWORD}\n      MYSQL_DATABASE: ${DATABASE_NAME}\n    volumes:\n      - mysql_data:/var/lib/mysql\nvolumes:\n  mysql_data:', TRUE, TRUE),

('PostgreSQL', 'Advanced open-source database', 'fas fa-database', 'Database', 'version: "3.8"\nservices:\n  postgres:\n    image: postgres:15\n    ports:\n      - "5432:5432"\n    environment:\n      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}\n      POSTGRES_DB: ${DATABASE_NAME}\n    volumes:\n      - postgres_data:/var/lib/postgresql/data\nvolumes:\n  postgres_data:', TRUE, TRUE),

('Redis', 'In-memory data store', 'fas fa-bolt', 'Cache', 'version: "3.8"\nservices:\n  redis:\n    image: redis:alpine\n    ports:\n      - "6379:6379"\n    command: redis-server --appendonly yes\n    volumes:\n      - redis_data:/data\nvolumes:\n  redis_data:', TRUE, TRUE),

('MongoDB', 'NoSQL document database', 'fas fa-leaf', 'Database', 'version: "3.8"\nservices:\n  mongo:\n    image: mongo:6\n    ports:\n      - "27017:27017"\n    environment:\n      MONGO_INITDB_ROOT_USERNAME: ${MONGO_USER}\n      MONGO_INITDB_ROOT_PASSWORD: ${MONGO_PASSWORD}\n    volumes:\n      - mongo_data:/data/db\nvolumes:\n  mongo_data:', TRUE, TRUE),

('Node.js App', 'Node.js application template', 'fab fa-node-js', 'Runtime', 'version: "3.8"\nservices:\n  app:\n    image: node:18-alpine\n    working_dir: /app\n    ports:\n      - "3000:3000"\n    environment:\n      NODE_ENV: production\n    volumes:\n      - ./app:/app\n    command: npm start', TRUE, TRUE),

('Portainer Agent', 'Docker management agent', 'fab fa-docker', 'Management', 'version: "3.8"\nservices:\n  agent:\n    image: portainer/agent:latest\n    ports:\n      - "9001:9001"\n    volumes:\n      - /var/run/docker.sock:/var/run/docker.sock\n      - /var/lib/docker/volumes:/var/lib/docker/volumes', TRUE, TRUE),

('Adminer', 'Database management UI', 'fas fa-table', 'Management', 'version: "3.8"\nservices:\n  adminer:\n    image: adminer:latest\n    ports:\n      - "8081:8080"\n    environment:\n      ADMINER_DEFAULT_SERVER: db', TRUE, TRUE),

('Ghost Blog', 'Professional publishing platform', 'fas fa-ghost', 'CMS', 'version: "3.8"\nservices:\n  ghost:\n    image: ghost:5-alpine\n    ports:\n      - "2368:2368"\n    environment:\n      url: ${SITE_URL}\n      database__client: sqlite3\n    volumes:\n      - ghost_data:/var/lib/ghost/content\nvolumes:\n  ghost_data:', TRUE, TRUE);
