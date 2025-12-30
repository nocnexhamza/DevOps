-- K8s Backup & Restore System + Additional Templates
-- Run: mysql -u root -p code0space < database/migrations/k8s_backup_templates.sql

USE code0space_db;

-- =====================================================
-- BACKUP SYSTEM TABLES
-- =====================================================

-- 1. Namespace Backups
CREATE TABLE IF NOT EXISTS client_k8s_backups (
    id INT PRIMARY KEY AUTO_INCREMENT,
    assignment_id INT NOT NULL,

    -- Backup Info
    name VARCHAR(100) NOT NULL,
    description TEXT,
    backup_type ENUM('manual', 'scheduled', 'pre_update') DEFAULT 'manual',

    -- Backup Content
    backup_data LONGTEXT NOT NULL,  -- JSON containing all resources
    resources_count JSON,           -- {"deployments": 3, "services": 2, ...}

    -- Size & Status
    size_bytes BIGINT DEFAULT 0,
    status ENUM('pending', 'completed', 'failed', 'restoring') DEFAULT 'pending',
    error_message TEXT,

    -- Metadata
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NULL,      -- For auto-cleanup

    FOREIGN KEY (assignment_id) REFERENCES client_k8s_assignments(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_assignment (assignment_id),
    INDEX idx_status (status),
    INDEX idx_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Scheduled Backup Configuration
CREATE TABLE IF NOT EXISTS client_k8s_backup_schedules (
    id INT PRIMARY KEY AUTO_INCREMENT,
    assignment_id INT NOT NULL,

    -- Schedule
    schedule_type ENUM('daily', 'weekly', 'monthly') DEFAULT 'daily',
    schedule_time TIME DEFAULT '02:00:00',  -- Default 2 AM
    schedule_day INT DEFAULT NULL,          -- Day of week (0-6) or day of month (1-31)

    -- Retention
    retention_count INT DEFAULT 7,          -- Keep last N backups

    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    last_run TIMESTAMP NULL,
    next_run TIMESTAMP NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_assignment (assignment_id),
    FOREIGN KEY (assignment_id) REFERENCES client_k8s_assignments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Restore History
CREATE TABLE IF NOT EXISTS client_k8s_restore_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    backup_id INT NOT NULL,
    assignment_id INT NOT NULL,

    -- Restore Details
    resources_restored JSON,        -- {"deployments": ["app1", "app2"], ...}
    status ENUM('pending', 'in_progress', 'completed', 'failed') DEFAULT 'pending',
    error_message TEXT,

    -- Metadata
    restored_by INT,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,

    FOREIGN KEY (backup_id) REFERENCES client_k8s_backups(id) ON DELETE CASCADE,
    FOREIGN KEY (assignment_id) REFERENCES client_k8s_assignments(id) ON DELETE CASCADE,
    FOREIGN KEY (restored_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_backup (backup_id),
    INDEX idx_assignment (assignment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- ADDITIONAL APP TEMPLATES
-- =====================================================

-- Redis
INSERT INTO client_k8s_app_templates (name, slug, description, category, icon, yaml_template, variables, min_cpu, min_memory, is_featured) VALUES
('Redis Cache', 'redis', 'High-performance in-memory cache and data store', 'Database', 'fas fa-bolt',
'apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      containers:
      - name: redis
        image: redis:{{VERSION}}
        ports:
        - containerPort: 6379
        args: ["--requirepass", "{{PASSWORD}}"]
        resources:
          requests:
            cpu: "100m"
            memory: "128Mi"
          limits:
            cpu: "500m"
            memory: "256Mi"
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: 6379
    targetPort: 6379
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"redis","required":true},{"name":"VERSION","label":"Redis Version","default":"7-alpine","required":false},{"name":"PASSWORD","label":"Redis Password","default":"redis123","required":true,"type":"password"}]',
'100m', '128Mi', TRUE)
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- PostgreSQL
INSERT INTO client_k8s_app_templates (name, slug, description, category, icon, yaml_template, variables, min_cpu, min_memory, is_featured) VALUES
('PostgreSQL Database', 'postgresql', 'Advanced open-source relational database', 'Database', 'fas fa-database',
'apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: {{APP_NAME}}-pvc
  namespace: {{NAMESPACE}}
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: {{STORAGE_SIZE}}
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      containers:
      - name: postgres
        image: postgres:{{VERSION}}
        env:
        - name: POSTGRES_USER
          value: "{{DB_USER}}"
        - name: POSTGRES_PASSWORD
          value: "{{DB_PASSWORD}}"
        - name: POSTGRES_DB
          value: "{{DB_NAME}}"
        ports:
        - containerPort: 5432
        volumeMounts:
        - name: postgres-data
          mountPath: /var/lib/postgresql/data
        resources:
          requests:
            cpu: "250m"
            memory: "256Mi"
          limits:
            cpu: "1000m"
            memory: "512Mi"
      volumes:
      - name: postgres-data
        persistentVolumeClaim:
          claimName: {{APP_NAME}}-pvc
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: 5432
    targetPort: 5432
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"postgres","required":true},{"name":"VERSION","label":"PostgreSQL Version","default":"15-alpine","required":false},{"name":"DB_USER","label":"Database User","default":"admin","required":true},{"name":"DB_PASSWORD","label":"Database Password","default":"postgres123","required":true,"type":"password"},{"name":"DB_NAME","label":"Database Name","default":"mydb","required":true},{"name":"STORAGE_SIZE","label":"Storage Size","default":"5Gi","required":true}]',
'250m', '256Mi', TRUE)
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- MongoDB
INSERT INTO client_k8s_app_templates (name, slug, description, category, icon, yaml_template, variables, min_cpu, min_memory, is_featured) VALUES
('MongoDB Database', 'mongodb', 'NoSQL document database for modern applications', 'Database', 'fas fa-leaf',
'apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: {{APP_NAME}}-pvc
  namespace: {{NAMESPACE}}
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: {{STORAGE_SIZE}}
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      containers:
      - name: mongodb
        image: mongo:{{VERSION}}
        env:
        - name: MONGO_INITDB_ROOT_USERNAME
          value: "{{MONGO_USER}}"
        - name: MONGO_INITDB_ROOT_PASSWORD
          value: "{{MONGO_PASSWORD}}"
        ports:
        - containerPort: 27017
        volumeMounts:
        - name: mongo-data
          mountPath: /data/db
        resources:
          requests:
            cpu: "250m"
            memory: "256Mi"
          limits:
            cpu: "1000m"
            memory: "512Mi"
      volumes:
      - name: mongo-data
        persistentVolumeClaim:
          claimName: {{APP_NAME}}-pvc
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: 27017
    targetPort: 27017
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"mongodb","required":true},{"name":"VERSION","label":"MongoDB Version","default":"6","required":false},{"name":"MONGO_USER","label":"Root Username","default":"admin","required":true},{"name":"MONGO_PASSWORD","label":"Root Password","default":"mongo123","required":true,"type":"password"},{"name":"STORAGE_SIZE","label":"Storage Size","default":"5Gi","required":true}]',
'250m', '256Mi', TRUE)
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- WordPress
INSERT INTO client_k8s_app_templates (name, slug, description, category, icon, yaml_template, variables, min_cpu, min_memory, is_featured) VALUES
('WordPress', 'wordpress', 'Popular CMS with MySQL database included', 'CMS', 'fab fa-wordpress',
'apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: {{APP_NAME}}-mysql-pvc
  namespace: {{NAMESPACE}}
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: {{DB_STORAGE}}
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: {{APP_NAME}}-wp-pvc
  namespace: {{NAMESPACE}}
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: {{WP_STORAGE}}
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}-mysql
  namespace: {{NAMESPACE}}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: {{APP_NAME}}-mysql
  template:
    metadata:
      labels:
        app: {{APP_NAME}}-mysql
    spec:
      containers:
      - name: mysql
        image: mysql:8.0
        env:
        - name: MYSQL_ROOT_PASSWORD
          value: "{{MYSQL_ROOT_PASSWORD}}"
        - name: MYSQL_DATABASE
          value: "wordpress"
        - name: MYSQL_USER
          value: "wordpress"
        - name: MYSQL_PASSWORD
          value: "{{MYSQL_PASSWORD}}"
        ports:
        - containerPort: 3306
        volumeMounts:
        - name: mysql-data
          mountPath: /var/lib/mysql
        resources:
          requests:
            cpu: "250m"
            memory: "256Mi"
          limits:
            cpu: "500m"
            memory: "512Mi"
      volumes:
      - name: mysql-data
        persistentVolumeClaim:
          claimName: {{APP_NAME}}-mysql-pvc
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-mysql-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}-mysql
  ports:
  - port: 3306
    targetPort: 3306
  type: ClusterIP
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      containers:
      - name: wordpress
        image: wordpress:{{VERSION}}
        env:
        - name: WORDPRESS_DB_HOST
          value: "{{APP_NAME}}-mysql-svc"
        - name: WORDPRESS_DB_USER
          value: "wordpress"
        - name: WORDPRESS_DB_PASSWORD
          value: "{{MYSQL_PASSWORD}}"
        - name: WORDPRESS_DB_NAME
          value: "wordpress"
        ports:
        - containerPort: 80
        volumeMounts:
        - name: wp-content
          mountPath: /var/www/html/wp-content
        resources:
          requests:
            cpu: "200m"
            memory: "256Mi"
          limits:
            cpu: "500m"
            memory: "512Mi"
      volumes:
      - name: wp-content
        persistentVolumeClaim:
          claimName: {{APP_NAME}}-wp-pvc
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: 80
    targetPort: 80
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"wordpress","required":true},{"name":"VERSION","label":"WordPress Version","default":"latest","required":false},{"name":"MYSQL_ROOT_PASSWORD","label":"MySQL Root Password","default":"rootpass123","required":true,"type":"password"},{"name":"MYSQL_PASSWORD","label":"WordPress DB Password","default":"wppass123","required":true,"type":"password"},{"name":"DB_STORAGE","label":"Database Storage","default":"5Gi","required":true},{"name":"WP_STORAGE","label":"WordPress Storage","default":"5Gi","required":true}]',
'500m', '512Mi', TRUE)
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- Python Flask App
INSERT INTO client_k8s_app_templates (name, slug, description, category, icon, yaml_template, variables, min_cpu, min_memory, is_featured) VALUES
('Python Flask App', 'flask', 'Python Flask web application', 'Backend', 'fab fa-python',
'apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: {{REPLICAS}}
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      containers:
      - name: flask
        image: {{IMAGE}}
        ports:
        - containerPort: {{PORT}}
        env:
        - name: FLASK_ENV
          value: "production"
        - name: PORT
          value: "{{PORT}}"
        resources:
          requests:
            cpu: "100m"
            memory: "128Mi"
          limits:
            cpu: "500m"
            memory: "256Mi"
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: {{PORT}}
    targetPort: {{PORT}}
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"flask-app","required":true},{"name":"IMAGE","label":"Docker Image","default":"python:3.11-slim","required":true},{"name":"PORT","label":"Port","default":"5000","required":true},{"name":"REPLICAS","label":"Replicas","default":"1","required":true}]',
'100m', '128Mi', FALSE)
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- RabbitMQ
INSERT INTO client_k8s_app_templates (name, slug, description, category, icon, yaml_template, variables, min_cpu, min_memory, is_featured) VALUES
('RabbitMQ', 'rabbitmq', 'Message broker for distributed systems', 'Messaging', 'fas fa-envelope',
'apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      containers:
      - name: rabbitmq
        image: rabbitmq:{{VERSION}}-management
        env:
        - name: RABBITMQ_DEFAULT_USER
          value: "{{RABBITMQ_USER}}"
        - name: RABBITMQ_DEFAULT_PASS
          value: "{{RABBITMQ_PASS}}"
        ports:
        - containerPort: 5672
          name: amqp
        - containerPort: 15672
          name: management
        resources:
          requests:
            cpu: "200m"
            memory: "256Mi"
          limits:
            cpu: "500m"
            memory: "512Mi"
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: 5672
    targetPort: 5672
    name: amqp
  - port: 15672
    targetPort: 15672
    name: management
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"rabbitmq","required":true},{"name":"VERSION","label":"RabbitMQ Version","default":"3.12","required":false},{"name":"RABBITMQ_USER","label":"Username","default":"admin","required":true},{"name":"RABBITMQ_PASS","label":"Password","default":"rabbit123","required":true,"type":"password"}]',
'200m', '256Mi', FALSE)
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- Elasticsearch
INSERT INTO client_k8s_app_templates (name, slug, description, category, icon, yaml_template, variables, min_cpu, min_memory, is_featured) VALUES
('Elasticsearch', 'elasticsearch', 'Distributed search and analytics engine', 'Search', 'fas fa-search',
'apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: {{APP_NAME}}-pvc
  namespace: {{NAMESPACE}}
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: {{STORAGE_SIZE}}
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      containers:
      - name: elasticsearch
        image: docker.elastic.co/elasticsearch/elasticsearch:{{VERSION}}
        env:
        - name: discovery.type
          value: single-node
        - name: ES_JAVA_OPTS
          value: "-Xms512m -Xmx512m"
        - name: xpack.security.enabled
          value: "false"
        ports:
        - containerPort: 9200
        - containerPort: 9300
        volumeMounts:
        - name: es-data
          mountPath: /usr/share/elasticsearch/data
        resources:
          requests:
            cpu: "500m"
            memory: "1Gi"
          limits:
            cpu: "1000m"
            memory: "2Gi"
      volumes:
      - name: es-data
        persistentVolumeClaim:
          claimName: {{APP_NAME}}-pvc
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: 9200
    targetPort: 9200
    name: http
  - port: 9300
    targetPort: 9300
    name: transport
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"elasticsearch","required":true},{"name":"VERSION","label":"Elasticsearch Version","default":"8.11.0","required":false},{"name":"STORAGE_SIZE","label":"Storage Size","default":"10Gi","required":true}]',
'500m', '1Gi', FALSE)
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- Grafana
INSERT INTO client_k8s_app_templates (name, slug, description, category, icon, yaml_template, variables, min_cpu, min_memory, is_featured) VALUES
('Grafana', 'grafana', 'Metrics visualization and dashboards', 'Monitoring', 'fas fa-chart-line',
'apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: {{APP_NAME}}-pvc
  namespace: {{NAMESPACE}}
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      securityContext:
        fsGroup: 472
      containers:
      - name: grafana
        image: grafana/grafana:{{VERSION}}
        env:
        - name: GF_SECURITY_ADMIN_USER
          value: "{{ADMIN_USER}}"
        - name: GF_SECURITY_ADMIN_PASSWORD
          value: "{{ADMIN_PASSWORD}}"
        ports:
        - containerPort: 3000
        volumeMounts:
        - name: grafana-data
          mountPath: /var/lib/grafana
        resources:
          requests:
            cpu: "100m"
            memory: "128Mi"
          limits:
            cpu: "500m"
            memory: "256Mi"
      volumes:
      - name: grafana-data
        persistentVolumeClaim:
          claimName: {{APP_NAME}}-pvc
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: 3000
    targetPort: 3000
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"grafana","required":true},{"name":"VERSION","label":"Grafana Version","default":"latest","required":false},{"name":"ADMIN_USER","label":"Admin Username","default":"admin","required":true},{"name":"ADMIN_PASSWORD","label":"Admin Password","default":"admin123","required":true,"type":"password"}]',
'100m', '128Mi', FALSE)
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- Minio (S3-compatible storage)
INSERT INTO client_k8s_app_templates (name, slug, description, category, icon, yaml_template, variables, min_cpu, min_memory, is_featured) VALUES
('MinIO Object Storage', 'minio', 'S3-compatible object storage server', 'Storage', 'fas fa-cloud',
'apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: {{APP_NAME}}-pvc
  namespace: {{NAMESPACE}}
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: {{STORAGE_SIZE}}
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      containers:
      - name: minio
        image: minio/minio:{{VERSION}}
        args:
        - server
        - /data
        - --console-address
        - ":9001"
        env:
        - name: MINIO_ROOT_USER
          value: "{{ACCESS_KEY}}"
        - name: MINIO_ROOT_PASSWORD
          value: "{{SECRET_KEY}}"
        ports:
        - containerPort: 9000
          name: api
        - containerPort: 9001
          name: console
        volumeMounts:
        - name: minio-data
          mountPath: /data
        resources:
          requests:
            cpu: "200m"
            memory: "256Mi"
          limits:
            cpu: "500m"
            memory: "512Mi"
      volumes:
      - name: minio-data
        persistentVolumeClaim:
          claimName: {{APP_NAME}}-pvc
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: 9000
    targetPort: 9000
    name: api
  - port: 9001
    targetPort: 9001
    name: console
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"minio","required":true},{"name":"VERSION","label":"MinIO Version","default":"latest","required":false},{"name":"ACCESS_KEY","label":"Access Key","default":"minioadmin","required":true},{"name":"SECRET_KEY","label":"Secret Key","default":"minioadmin123","required":true,"type":"password"},{"name":"STORAGE_SIZE","label":"Storage Size","default":"10Gi","required":true}]',
'200m', '256Mi', FALSE)
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- Apache Kafka
INSERT INTO client_k8s_app_templates (name, slug, description, category, icon, yaml_template, variables, min_cpu, min_memory, is_featured) VALUES
('Apache Kafka', 'kafka', 'Distributed event streaming platform', 'Messaging', 'fas fa-stream',
'apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: {{APP_NAME}}-zk-pvc
  namespace: {{NAMESPACE}}
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: {{APP_NAME}}-pvc
  namespace: {{NAMESPACE}}
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: {{STORAGE_SIZE}}
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}-zookeeper
  namespace: {{NAMESPACE}}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: {{APP_NAME}}-zookeeper
  template:
    metadata:
      labels:
        app: {{APP_NAME}}-zookeeper
    spec:
      containers:
      - name: zookeeper
        image: confluentinc/cp-zookeeper:{{VERSION}}
        env:
        - name: ZOOKEEPER_CLIENT_PORT
          value: "2181"
        - name: ZOOKEEPER_TICK_TIME
          value: "2000"
        ports:
        - containerPort: 2181
        volumeMounts:
        - name: zk-data
          mountPath: /var/lib/zookeeper
        resources:
          requests:
            cpu: "100m"
            memory: "256Mi"
          limits:
            cpu: "500m"
            memory: "512Mi"
      volumes:
      - name: zk-data
        persistentVolumeClaim:
          claimName: {{APP_NAME}}-zk-pvc
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-zookeeper-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}-zookeeper
  ports:
  - port: 2181
    targetPort: 2181
  type: ClusterIP
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      containers:
      - name: kafka
        image: confluentinc/cp-kafka:{{VERSION}}
        env:
        - name: KAFKA_BROKER_ID
          value: "1"
        - name: KAFKA_ZOOKEEPER_CONNECT
          value: "{{APP_NAME}}-zookeeper-svc:2181"
        - name: KAFKA_ADVERTISED_LISTENERS
          value: "PLAINTEXT://{{APP_NAME}}-svc:9092"
        - name: KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR
          value: "1"
        ports:
        - containerPort: 9092
        volumeMounts:
        - name: kafka-data
          mountPath: /var/lib/kafka
        resources:
          requests:
            cpu: "250m"
            memory: "512Mi"
          limits:
            cpu: "1000m"
            memory: "1Gi"
      volumes:
      - name: kafka-data
        persistentVolumeClaim:
          claimName: {{APP_NAME}}-pvc
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: 9092
    targetPort: 9092
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"kafka","required":true},{"name":"VERSION","label":"Confluent Version","default":"7.5.0","required":false},{"name":"STORAGE_SIZE","label":"Kafka Storage","default":"5Gi","required":true}]',
'500m', '768Mi', FALSE)
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- Static Website (Nginx + ConfigMap)
INSERT INTO client_k8s_app_templates (name, slug, description, category, icon, yaml_template, variables, min_cpu, min_memory, is_featured) VALUES
('Static Website', 'static-site', 'Simple static website hosting with Nginx', 'Web', 'fas fa-globe',
'apiVersion: v1
kind: ConfigMap
metadata:
  name: {{APP_NAME}}-html
  namespace: {{NAMESPACE}}
data:
  index.html: |
    <!DOCTYPE html>
    <html>
    <head>
      <title>{{SITE_TITLE}}</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 40px; text-align: center; }
        h1 { color: #333; }
      </style>
    </head>
    <body>
      <h1>Welcome to {{SITE_TITLE}}</h1>
      <p>Your static website is running on Kubernetes!</p>
    </body>
    </html>
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{APP_NAME}}
  namespace: {{NAMESPACE}}
spec:
  replicas: {{REPLICAS}}
  selector:
    matchLabels:
      app: {{APP_NAME}}
  template:
    metadata:
      labels:
        app: {{APP_NAME}}
    spec:
      containers:
      - name: nginx
        image: nginx:alpine
        ports:
        - containerPort: 80
        volumeMounts:
        - name: html
          mountPath: /usr/share/nginx/html
        resources:
          requests:
            cpu: "50m"
            memory: "64Mi"
          limits:
            cpu: "200m"
            memory: "128Mi"
      volumes:
      - name: html
        configMap:
          name: {{APP_NAME}}-html
---
apiVersion: v1
kind: Service
metadata:
  name: {{APP_NAME}}-svc
  namespace: {{NAMESPACE}}
spec:
  selector:
    app: {{APP_NAME}}
  ports:
  - port: 80
    targetPort: 80
  type: ClusterIP',
'[{"name":"APP_NAME","label":"Application Name","default":"my-website","required":true},{"name":"SITE_TITLE","label":"Site Title","default":"My Website","required":true},{"name":"REPLICAS","label":"Replicas","default":"2","required":false}]',
'50m', '64Mi', TRUE)
ON DUPLICATE KEY UPDATE description = VALUES(description);

SELECT 'Backup tables and additional templates created successfully!' as result;
