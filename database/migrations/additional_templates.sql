-- Additional Deployment Templates
-- Run this to add more deployment templates

INSERT INTO deployment_templates (name, slug, description, category, docker_compose, icon, is_active, is_featured) VALUES

-- Python/Django
('Django Application', 'django', 'Django web application with PostgreSQL database', 'Backend',
'version: "3.8"
services:
  web:
    image: python:3.11-slim
    restart: always
    working_dir: /app
    ports:
      - "${PORT:-8000}:8000"
    environment:
      - DEBUG=${DEBUG:-False}
      - DATABASE_URL=postgres://postgres:${DB_PASSWORD:-postgres}@db:5432/${DB_NAME:-django}
      - SECRET_KEY=${SECRET_KEY:-change-me-in-production}
    volumes:
      - ./app:/app
    command: sh -c "pip install -r requirements.txt && python manage.py migrate && python manage.py runserver 0.0.0.0:8000"
    depends_on:
      - db
  db:
    image: postgres:15-alpine
    restart: always
    environment:
      POSTGRES_DB: ${DB_NAME:-django}
      POSTGRES_PASSWORD: ${DB_PASSWORD:-postgres}
    volumes:
      - postgres_data:/var/lib/postgresql/data
volumes:
  postgres_data:',
'fab fa-python', TRUE, TRUE),

-- React App
('React Application', 'react', 'React.js frontend application with Nginx', 'Frontend',
'version: "3.8"
services:
  app:
    image: node:18-alpine
    working_dir: /app
    volumes:
      - ./app:/app
    command: sh -c "npm install && npm run build"
  nginx:
    image: nginx:alpine
    restart: always
    ports:
      - "${PORT:-80}:80"
    volumes:
      - ./app/build:/usr/share/nginx/html:ro
    depends_on:
      - app',
'fab fa-react', TRUE, TRUE),

-- Vue.js App
('Vue.js Application', 'vuejs', 'Vue.js frontend application with Nginx', 'Frontend',
'version: "3.8"
services:
  app:
    image: node:18-alpine
    working_dir: /app
    volumes:
      - ./app:/app
    command: sh -c "npm install && npm run build"
  nginx:
    image: nginx:alpine
    restart: always
    ports:
      - "${PORT:-80}:80"
    volumes:
      - ./app/dist:/usr/share/nginx/html:ro
    depends_on:
      - app',
'fab fa-vuejs', TRUE, FALSE),

-- Next.js
('Next.js Application', 'nextjs', 'Next.js full-stack React framework', 'Frontend',
'version: "3.8"
services:
  app:
    image: node:18-alpine
    restart: always
    working_dir: /app
    ports:
      - "${PORT:-3000}:3000"
    environment:
      - NODE_ENV=${NODE_ENV:-production}
    volumes:
      - ./app:/app
    command: sh -c "npm install && npm run build && npm start"',
'fab fa-react', TRUE, TRUE),

-- Express.js API
('Express.js API', 'expressjs', 'Express.js REST API with MongoDB', 'Backend',
'version: "3.8"
services:
  api:
    image: node:18-alpine
    restart: always
    working_dir: /app
    ports:
      - "${PORT:-3000}:3000"
    environment:
      - NODE_ENV=${NODE_ENV:-production}
      - MONGODB_URI=mongodb://mongo:27017/${DB_NAME:-express}
    volumes:
      - ./app:/app
    command: sh -c "npm install && npm start"
    depends_on:
      - mongo
  mongo:
    image: mongo:6
    restart: always
    volumes:
      - mongo_data:/data/db
volumes:
  mongo_data:',
'fab fa-node-js', TRUE, FALSE),

-- FastAPI
('FastAPI Application', 'fastapi', 'FastAPI Python backend with PostgreSQL', 'Backend',
'version: "3.8"
services:
  api:
    image: python:3.11-slim
    restart: always
    working_dir: /app
    ports:
      - "${PORT:-8000}:8000"
    environment:
      - DATABASE_URL=postgresql://postgres:${DB_PASSWORD:-postgres}@db:5432/${DB_NAME:-fastapi}
    volumes:
      - ./app:/app
    command: sh -c "pip install -r requirements.txt && uvicorn main:app --host 0.0.0.0 --port 8000"
    depends_on:
      - db
  db:
    image: postgres:15-alpine
    restart: always
    environment:
      POSTGRES_DB: ${DB_NAME:-fastapi}
      POSTGRES_PASSWORD: ${DB_PASSWORD:-postgres}
    volumes:
      - postgres_data:/var/lib/postgresql/data
volumes:
  postgres_data:',
'fab fa-python', TRUE, FALSE),

-- Ghost CMS
('Ghost CMS', 'ghost', 'Ghost publishing platform for blogs', 'CMS',
'version: "3.8"
services:
  ghost:
    image: ghost:5-alpine
    restart: always
    ports:
      - "${PORT:-2368}:2368"
    environment:
      url: ${SITE_URL:-http://localhost:2368}
      database__client: mysql
      database__connection__host: db
      database__connection__user: ghost
      database__connection__password: ${DB_PASSWORD:-ghostpass}
      database__connection__database: ghost
    volumes:
      - ghost_content:/var/lib/ghost/content
    depends_on:
      - db
  db:
    image: mysql:8.0
    restart: always
    environment:
      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD:-rootpass}
      MYSQL_DATABASE: ghost
      MYSQL_USER: ghost
      MYSQL_PASSWORD: ${DB_PASSWORD:-ghostpass}
    volumes:
      - mysql_data:/var/lib/mysql
volumes:
  ghost_content:
  mysql_data:',
'fas fa-ghost', TRUE, FALSE),

-- Strapi CMS
('Strapi CMS', 'strapi', 'Strapi headless CMS with PostgreSQL', 'CMS',
'version: "3.8"
services:
  strapi:
    image: strapi/strapi:latest
    restart: always
    ports:
      - "${PORT:-1337}:1337"
    environment:
      DATABASE_CLIENT: postgres
      DATABASE_HOST: db
      DATABASE_PORT: 5432
      DATABASE_NAME: ${DB_NAME:-strapi}
      DATABASE_USERNAME: ${DB_USER:-strapi}
      DATABASE_PASSWORD: ${DB_PASSWORD:-strapi}
    volumes:
      - strapi_data:/srv/app
    depends_on:
      - db
  db:
    image: postgres:15-alpine
    restart: always
    environment:
      POSTGRES_DB: ${DB_NAME:-strapi}
      POSTGRES_USER: ${DB_USER:-strapi}
      POSTGRES_PASSWORD: ${DB_PASSWORD:-strapi}
    volumes:
      - postgres_data:/var/lib/postgresql/data
volumes:
  strapi_data:
  postgres_data:',
'fas fa-feather', TRUE, FALSE),

-- MinIO Storage
('MinIO Object Storage', 'minio', 'S3-compatible object storage', 'Storage',
'version: "3.8"
services:
  minio:
    image: minio/minio:latest
    restart: always
    ports:
      - "${API_PORT:-9000}:9000"
      - "${CONSOLE_PORT:-9001}:9001"
    environment:
      MINIO_ROOT_USER: ${MINIO_USER:-minioadmin}
      MINIO_ROOT_PASSWORD: ${MINIO_PASSWORD:-minioadmin}
    volumes:
      - minio_data:/data
    command: server /data --console-address ":9001"
volumes:
  minio_data:',
'fas fa-box', TRUE, FALSE),

-- RabbitMQ
('RabbitMQ', 'rabbitmq', 'Message broker for microservices', 'Message Queue',
'version: "3.8"
services:
  rabbitmq:
    image: rabbitmq:3-management-alpine
    restart: always
    ports:
      - "${AMQP_PORT:-5672}:5672"
      - "${MANAGEMENT_PORT:-15672}:15672"
    environment:
      RABBITMQ_DEFAULT_USER: ${RABBITMQ_USER:-admin}
      RABBITMQ_DEFAULT_PASS: ${RABBITMQ_PASSWORD:-admin}
    volumes:
      - rabbitmq_data:/var/lib/rabbitmq
volumes:
  rabbitmq_data:',
'fas fa-envelope', TRUE, FALSE),

-- Elasticsearch
('Elasticsearch', 'elasticsearch', 'Search and analytics engine', 'Database',
'version: "3.8"
services:
  elasticsearch:
    image: elasticsearch:8.11.0
    restart: always
    ports:
      - "${PORT:-9200}:9200"
    environment:
      - discovery.type=single-node
      - xpack.security.enabled=false
      - "ES_JAVA_OPTS=-Xms512m -Xmx512m"
    volumes:
      - es_data:/usr/share/elasticsearch/data
volumes:
  es_data:',
'fas fa-search', TRUE, FALSE),

-- Grafana
('Grafana Dashboard', 'grafana', 'Observability and monitoring dashboard', 'Monitoring',
'version: "3.8"
services:
  grafana:
    image: grafana/grafana:latest
    restart: always
    ports:
      - "${PORT:-3000}:3000"
    environment:
      - GF_SECURITY_ADMIN_USER=${ADMIN_USER:-admin}
      - GF_SECURITY_ADMIN_PASSWORD=${ADMIN_PASSWORD:-admin}
    volumes:
      - grafana_data:/var/lib/grafana
volumes:
  grafana_data:',
'fas fa-chart-bar', TRUE, FALSE),

-- Prometheus
('Prometheus', 'prometheus', 'Metrics collection and monitoring', 'Monitoring',
'version: "3.8"
services:
  prometheus:
    image: prom/prometheus:latest
    restart: always
    ports:
      - "${PORT:-9090}:9090"
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus_data:/prometheus
    command:
      - "--config.file=/etc/prometheus/prometheus.yml"
      - "--storage.tsdb.path=/prometheus"
volumes:
  prometheus_data:',
'fas fa-fire', TRUE, FALSE),

-- Jenkins
('Jenkins CI/CD', 'jenkins', 'Automation server for CI/CD pipelines', 'DevOps',
'version: "3.8"
services:
  jenkins:
    image: jenkins/jenkins:lts
    restart: always
    ports:
      - "${HTTP_PORT:-8080}:8080"
      - "${AGENT_PORT:-50000}:50000"
    volumes:
      - jenkins_home:/var/jenkins_home
volumes:
  jenkins_home:',
'fab fa-jenkins', TRUE, FALSE),

-- Gitea
('Gitea Git Server', 'gitea', 'Lightweight self-hosted Git service', 'DevOps',
'version: "3.8"
services:
  gitea:
    image: gitea/gitea:latest
    restart: always
    ports:
      - "${HTTP_PORT:-3000}:3000"
      - "${SSH_PORT:-222}:22"
    environment:
      - USER_UID=1000
      - USER_GID=1000
    volumes:
      - gitea_data:/data
volumes:
  gitea_data:',
'fab fa-git-alt', TRUE, FALSE)

ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);
