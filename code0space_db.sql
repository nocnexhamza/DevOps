-- MySQL dump 10.13  Distrib 8.0.44, for Linux (x86_64)
--
-- Host: localhost    Database: code0space_db
-- ------------------------------------------------------
-- Server version	8.0.44-0ubuntu0.24.04.1

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `activity_logs`
--

DROP TABLE IF EXISTS `activity_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `activity_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `action` varchar(255) NOT NULL,
  `description` text,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_created_at` (`created_at`),
  CONSTRAINT `activity_logs_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=28 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `activity_logs`
--

LOCK TABLES `activity_logs` WRITE;
/*!40000 ALTER TABLE `activity_logs` DISABLE KEYS */;
INSERT INTO `activity_logs` VALUES (1,2,'register','New user registered','::ffff:127.0.0.1',NULL,'2025-12-14 18:55:39'),(2,2,'login','User logged in','::ffff:127.0.0.1',NULL,'2025-12-14 18:55:43'),(3,2,'login','User logged in','::ffff:127.0.0.1',NULL,'2025-12-14 19:49:16'),(4,2,'login','User logged in','::ffff:127.0.0.1',NULL,'2025-12-14 19:50:14'),(5,2,'login','User logged in','::ffff:127.0.0.1',NULL,'2025-12-14 19:51:01'),(6,2,'login','User logged in','::1',NULL,'2025-12-14 19:51:30'),(7,2,'login','User logged in','::1',NULL,'2025-12-14 20:02:35'),(8,2,'login','User logged in','::ffff:127.0.0.1',NULL,'2025-12-14 20:08:36'),(9,2,'login','User logged in','::ffff:127.0.0.1',NULL,'2025-12-15 12:48:35'),(10,2,'login','User logged in',NULL,NULL,'2025-12-16 08:04:53'),(11,2,'login','User logged in',NULL,NULL,'2025-12-16 08:06:14'),(12,2,'login','User logged in',NULL,NULL,'2025-12-16 08:10:57'),(13,2,'login','User logged in',NULL,NULL,'2025-12-16 08:15:50'),(14,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-16 12:04:32'),(15,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-16 19:47:48'),(16,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-16 20:29:22'),(17,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 00:03:27'),(18,2,'login','User logged in',NULL,NULL,'2025-12-17 00:06:00'),(19,2,'login','User logged in',NULL,NULL,'2025-12-17 00:20:01'),(20,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 07:13:29'),(21,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 07:35:56'),(22,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 10:22:36'),(23,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 12:45:42'),(24,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 13:02:38'),(25,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 18:52:34'),(26,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 18:59:13'),(27,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 19:20:04');
/*!40000 ALTER TABLE `activity_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `admin_users`
--

DROP TABLE IF EXISTS `admin_users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin_users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `email` varchar(255) NOT NULL,
  `password` varchar(255) NOT NULL,
  `full_name` varchar(100) NOT NULL,
  `role` enum('super_admin','admin','support','billing','sales','technical') DEFAULT 'support',
  `status` enum('active','suspended') DEFAULT 'active',
  `last_login` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `admin_users`
--

LOCK TABLES `admin_users` WRITE;
/*!40000 ALTER TABLE `admin_users` DISABLE KEYS */;
/*!40000 ALTER TABLE `admin_users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `blog_categories`
--

DROP TABLE IF EXISTS `blog_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `blog_categories` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `slug` varchar(100) NOT NULL,
  `description` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `blog_categories`
--

LOCK TABLES `blog_categories` WRITE;
/*!40000 ALTER TABLE `blog_categories` DISABLE KEYS */;
INSERT INTO `blog_categories` VALUES (1,'Web Development','web-development','Articles about web development technologies and best practices','2025-12-16 23:57:42'),(2,'Mobile Development','mobile-development','iOS, Android, and cross-platform mobile development','2025-12-16 23:57:42'),(3,'Design','design','UI/UX design tips, trends, and inspiration','2025-12-16 23:57:42'),(4,'Cloud & DevOps','cloud-devops','Cloud computing, deployment, and infrastructure','2025-12-16 23:57:42'),(5,'Business','business','Business strategies and entrepreneurship','2025-12-16 23:57:42'),(6,'Tutorials','tutorials','Step-by-step guides and how-to articles','2025-12-16 23:57:42');
/*!40000 ALTER TABLE `blog_categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `blog_posts`
--

DROP TABLE IF EXISTS `blog_posts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `blog_posts` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `excerpt` text,
  `content` longtext,
  `featured_image` varchar(255) DEFAULT NULL,
  `author_id` int DEFAULT NULL,
  `category_id` int DEFAULT NULL,
  `tags` json DEFAULT NULL,
  `status` enum('draft','published','scheduled') DEFAULT 'draft',
  `published_at` timestamp NULL DEFAULT NULL,
  `views` int DEFAULT '0',
  `meta_title` varchar(255) DEFAULT NULL,
  `meta_description` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  KEY `author_id` (`author_id`),
  KEY `category_id` (`category_id`),
  CONSTRAINT `blog_posts_ibfk_1` FOREIGN KEY (`author_id`) REFERENCES `admin_users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `blog_posts_ibfk_2` FOREIGN KEY (`category_id`) REFERENCES `blog_categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `blog_posts`
--

LOCK TABLES `blog_posts` WRITE;
/*!40000 ALTER TABLE `blog_posts` DISABLE KEYS */;
/*!40000 ALTER TABLE `blog_posts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cart`
--

DROP TABLE IF EXISTS `cart`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cart` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `product_id` int NOT NULL,
  `quantity` int DEFAULT '1',
  `custom_requirements` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_cart_item` (`user_id`,`product_id`),
  KEY `product_id` (`product_id`),
  CONSTRAINT `cart_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `cart_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cart`
--

LOCK TABLES `cart` WRITE;
/*!40000 ALTER TABLE `cart` DISABLE KEYS */;
/*!40000 ALTER TABLE `cart` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_servers`
--

DROP TABLE IF EXISTS `client_servers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_servers` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` text,
  `server_type` enum('vps','dedicated','shared','cloud','other') DEFAULT 'vps',
  `hostname` varchar(255) NOT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `port` int DEFAULT '22',
  `username` varchar(100) DEFAULT NULL,
  `password_encrypted` text,
  `ssh_key` text,
  `auth_method` enum('password','ssh_key') DEFAULT 'password',
  `os_type` varchar(50) DEFAULT NULL,
  `status` enum('active','inactive','suspended') DEFAULT 'active',
  `last_connected_at` timestamp NULL DEFAULT NULL,
  `connection_count` int DEFAULT '0',
  `notes` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_servers_user` (`user_id`),
  KEY `idx_servers_status` (`status`),
  CONSTRAINT `client_servers_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_servers`
--

LOCK TABLES `client_servers` WRITE;
/*!40000 ALTER TABLE `client_servers` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_servers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `documents`
--

DROP TABLE IF EXISTS `documents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `documents` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `project_id` int DEFAULT NULL,
  `document_type` enum('invoice','contract','report','proposal','other') NOT NULL,
  `file_name` varchar(255) NOT NULL,
  `file_path` varchar(255) NOT NULL,
  `file_size` int DEFAULT NULL,
  `description` text,
  `uploaded_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `project_id` (`project_id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_document_type` (`document_type`),
  CONSTRAINT `documents_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `documents_ibfk_2` FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `documents`
--

LOCK TABLES `documents` WRITE;
/*!40000 ALTER TABLE `documents` DISABLE KEYS */;
/*!40000 ALTER TABLE `documents` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `email_templates`
--

DROP TABLE IF EXISTS `email_templates`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `email_templates` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `slug` varchar(100) NOT NULL,
  `subject` varchar(255) NOT NULL,
  `body` longtext,
  `variables` json DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `email_templates`
--

LOCK TABLES `email_templates` WRITE;
/*!40000 ALTER TABLE `email_templates` DISABLE KEYS */;
INSERT INTO `email_templates` VALUES (1,'Welcome Email','welcome','Welcome to Code0.space, {{name}}!','<h1>Welcome to Code0.space!</h1><p>Hi {{name}},</p><p>Thank you for creating an account with us. We\'re excited to have you on board!</p><p>You can now:</p><ul><li>Browse our services</li><li>Place orders</li><li>Track your projects</li><li>Submit support tickets</li></ul><p>If you have any questions, feel free to contact us.</p><p>Best regards,<br>The Code0.space Team</p>','[\"{{name}}\", \"{{email}}\"]',1,'2025-12-16 23:57:42','2025-12-16 23:57:42'),(2,'Order Confirmation','order-confirmation','Order #{{order_number}} Confirmed - Code0.space','<h1>Order Confirmed!</h1><p>Hi {{name}},</p><p>Your order #{{order_number}} has been confirmed.</p><p><strong>Order Total:</strong> {{total}}</p><p>We will begin processing your order shortly. You can track the status in your dashboard.</p><p>Thank you for choosing Code0.space!</p>','[\"{{name}}\", \"{{order_number}}\", \"{{total}}\"]',1,'2025-12-16 23:57:42','2025-12-16 23:57:42'),(3,'Invoice Created','invoice-created','Invoice #{{invoice_number}} - Code0.space','<h1>New Invoice</h1><p>Hi {{name}},</p><p>A new invoice has been generated for your account.</p><p><strong>Invoice Number:</strong> {{invoice_number}}<br><strong>Amount:</strong> {{amount}}<br><strong>Due Date:</strong> {{due_date}}</p><p>Please log in to your dashboard to view and pay this invoice.</p>','[\"{{name}}\", \"{{invoice_number}}\", \"{{amount}}\", \"{{due_date}}\"]',1,'2025-12-16 23:57:42','2025-12-16 23:57:42'),(4,'Ticket Reply','ticket-reply','Reply to Ticket #{{ticket_id}} - Code0.space','<h1>New Reply to Your Ticket</h1><p>Hi {{name}},</p><p>There is a new reply to your support ticket #{{ticket_id}}.</p><p><strong>Message:</strong></p><p>{{message}}</p><p>Please log in to your dashboard to view the full conversation and respond.</p>','[\"{{name}}\", \"{{ticket_id}}\", \"{{message}}\"]',1,'2025-12-16 23:57:42','2025-12-16 23:57:42'),(5,'Password Reset','password-reset','Reset Your Password - Code0.space','<h1>Password Reset Request</h1><p>Hi {{name}},</p><p>We received a request to reset your password. Click the link below to create a new password:</p><p><a href=\"{{reset_link}}\">Reset Password</a></p><p>This link will expire in 1 hour.</p><p>If you didn\'t request this, please ignore this email.</p>','[\"{{name}}\", \"{{reset_link}}\"]',1,'2025-12-16 23:57:42','2025-12-16 23:57:42'),(6,'Order Status Update','order-status','Order #{{order_number}} Status Update - Code0.space','<h1>Order Status Updated</h1><p>Hi {{name}},</p><p>Your order #{{order_number}} status has been updated to: <strong>{{status}}</strong></p><p>Log in to your dashboard for more details.</p>','[\"{{name}}\", \"{{order_number}}\", \"{{status}}\"]',1,'2025-12-16 23:57:42','2025-12-16 23:57:42');
/*!40000 ALTER TABLE `email_templates` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `invoices`
--

DROP TABLE IF EXISTS `invoices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `invoices` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `project_id` int DEFAULT NULL,
  `invoice_number` varchar(50) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `tax` decimal(10,2) DEFAULT '0.00',
  `total` decimal(10,2) NOT NULL,
  `status` enum('unpaid','paid','overdue','cancelled') DEFAULT 'unpaid',
  `due_date` date NOT NULL,
  `paid_date` date DEFAULT NULL,
  `payment_method` enum('JazzCash','EasyPaisa','Bank Transfer','PayPal','Other') DEFAULT NULL,
  `description` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `invoice_number` (`invoice_number`),
  KEY `project_id` (`project_id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_invoice_number` (`invoice_number`),
  KEY `idx_status` (`status`),
  CONSTRAINT `invoices_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `invoices_ibfk_2` FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `invoices`
--

LOCK TABLES `invoices` WRITE;
/*!40000 ALTER TABLE `invoices` DISABLE KEYS */;
/*!40000 ALTER TABLE `invoices` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `kb_articles`
--

DROP TABLE IF EXISTS `kb_articles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kb_articles` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `content` longtext,
  `category_id` int DEFAULT NULL,
  `author_id` int DEFAULT NULL,
  `status` enum('draft','published') DEFAULT 'draft',
  `views` int DEFAULT '0',
  `helpful_yes` int DEFAULT '0',
  `helpful_no` int DEFAULT '0',
  `display_order` int DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  KEY `category_id` (`category_id`),
  KEY `author_id` (`author_id`),
  CONSTRAINT `kb_articles_ibfk_1` FOREIGN KEY (`category_id`) REFERENCES `kb_categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `kb_articles_ibfk_2` FOREIGN KEY (`author_id`) REFERENCES `admin_users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `kb_articles`
--

LOCK TABLES `kb_articles` WRITE;
/*!40000 ALTER TABLE `kb_articles` DISABLE KEYS */;
INSERT INTO `kb_articles` VALUES (1,'Quick Start Guide','quick-start-guide','<h2>Welcome to Code0.space</h2>\r\n<p>This guide will help you get started with our DevOps services.</p>\r\n<h3>Step 1: Create Your Account</h3>\r\n<p>Sign up for an account to access all our services and manage your projects.</p>\r\n<h3>Step 2: Choose Your Service</h3>\r\n<p>Browse our products and services to find the right solution for your needs.</p>\r\n<h3>Step 3: Place Your Order</h3>\r\n<p>Add items to your cart and complete checkout. Our team will contact you within 24 hours.</p>\r\n<h3>Step 4: Track Progress</h3>\r\n<p>Use your client dashboard to monitor project status and communicate with our team.</p>',1,NULL,'published',1,0,0,1,'2025-12-17 12:45:02','2025-12-17 19:26:13'),(2,'Account Setup','account-setup','<h2>Setting Up Your Account</h2>\n<p>Learn how to configure your Code0.space account for optimal experience.</p>\n<h3>Profile Settings</h3>\n<p>Update your personal information, contact details, and notification preferences.</p>\n<h3>Security Settings</h3>\n<p>Enable two-factor authentication and manage your login sessions.</p>\n<h3>Billing Information</h3>\n<p>Add payment methods and view your billing history.</p>',1,NULL,'published',1,0,0,2,'2025-12-17 12:45:02','2025-12-17 12:51:15'),(3,'Jenkins Setup Guide','jenkins-setup','<h2>Setting Up Jenkins for CI/CD</h2>\n<p>A comprehensive guide to setting up Jenkins for your projects.</p>\n<h3>Prerequisites</h3>\n<ul>\n<li>Java 11 or higher</li>\n<li>2GB RAM minimum</li>\n<li>10GB disk space</li>\n</ul>\n<h3>Installation Steps</h3>\n<p>Follow our step-by-step guide to install and configure Jenkins on your server.</p>\n<h3>Best Practices</h3>\n<p>Learn about pipeline best practices, security configurations, and plugin management.</p>',2,NULL,'published',1,0,0,1,'2025-12-17 12:45:02','2025-12-17 12:49:23'),(4,'GitHub Actions Tutorial','github-actions-tutorial','<h2>CI/CD with GitHub Actions</h2>\n<p>Learn how to automate your workflows using GitHub Actions.</p>\n<h3>Creating Your First Workflow</h3>\n<p>Create a .github/workflows directory and add your workflow YAML files.</p>\n<h3>Common Workflow Examples</h3>\n<ul>\n<li>Build and test on push</li>\n<li>Deploy to production on release</li>\n<li>Scheduled tasks</li>\n</ul>',2,NULL,'published',0,0,0,2,'2025-12-17 12:45:02','2025-12-17 12:45:02'),(5,'Docker Basics','docker-basics','<h2>Getting Started with Docker</h2>\n<p>Learn the fundamentals of containerization with Docker.</p>\n<h3>Key Concepts</h3>\n<ul>\n<li>Images vs Containers</li>\n<li>Dockerfile basics</li>\n<li>Docker Compose</li>\n</ul>\n<h3>Common Commands</h3>\n<pre>docker build -t myapp .\ndocker run -p 8080:80 myapp\ndocker-compose up -d</pre>',15,NULL,'published',0,0,0,1,'2025-12-17 12:45:02','2025-12-17 12:45:02'),(6,'Kubernetes Setup','kubernetes-setup','<h2>Kubernetes Cluster Setup</h2>\n<p>Deploy and manage your applications with Kubernetes.</p>\n<h3>Cluster Options</h3>\n<ul>\n<li>Managed: EKS, GKE, AKS</li>\n<li>Self-hosted: kubeadm, k3s</li>\n<li>Local: minikube, kind</li>\n</ul>\n<h3>Core Components</h3>\n<p>Understanding Pods, Services, Deployments, and ConfigMaps.</p>',15,NULL,'published',0,0,0,2,'2025-12-17 12:45:02','2025-12-17 12:45:02'),(7,'AWS Configuration Guide','aws-configuration','<h2>AWS Infrastructure Setup</h2>\n<p>Configure your AWS environment for production workloads.</p>\n<h3>Essential Services</h3>\n<ul>\n<li>EC2 - Virtual servers</li>\n<li>RDS - Managed databases</li>\n<li>S3 - Object storage</li>\n<li>CloudFront - CDN</li>\n</ul>\n<h3>Security Best Practices</h3>\n<p>IAM policies, security groups, and VPC configuration.</p>',16,NULL,'published',0,0,0,1,'2025-12-17 12:45:02','2025-12-17 12:45:02'),(8,'Terraform Infrastructure as Code','terraform-guide','<h2>Infrastructure as Code with Terraform</h2>\n<p>Manage your cloud infrastructure with Terraform.</p>\n<h3>Getting Started</h3>\n<pre>terraform init\nterraform plan\nterraform apply</pre>\n<h3>Best Practices</h3>\n<ul>\n<li>Use modules for reusability</li>\n<li>Store state remotely</li>\n<li>Version control your configs</li>\n</ul>',16,NULL,'published',0,0,0,2,'2025-12-17 12:45:02','2025-12-17 12:45:02'),(9,'Prometheus & Grafana Setup','prometheus-grafana-setup','<h2>Monitoring with Prometheus & Grafana</h2>\n<p>Set up comprehensive monitoring for your infrastructure.</p>\n<h3>Prometheus</h3>\n<p>Collect and store metrics from your applications and servers.</p>\n<h3>Grafana</h3>\n<p>Create beautiful dashboards to visualize your metrics.</p>\n<h3>Alert Configuration</h3>\n<p>Set up alerting rules to notify you of issues.</p>',17,NULL,'published',0,0,0,1,'2025-12-17 12:45:02','2025-12-17 12:45:02'),(10,'Security Best Practices','security-best-practices','<h2>DevOps Security Best Practices</h2>\n<p>Secure your infrastructure and applications.</p>\n<h3>Infrastructure Security</h3>\n<ul>\n<li>Firewall configuration</li>\n<li>Network segmentation</li>\n<li>Regular updates and patches</li>\n</ul>\n<h3>Application Security</h3>\n<ul>\n<li>SSL/TLS configuration</li>\n<li>Secret management</li>\n<li>Vulnerability scanning</li>\n</ul>',6,NULL,'published',0,0,0,1,'2025-12-17 12:45:02','2025-12-17 12:45:02');
/*!40000 ALTER TABLE `kb_articles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `kb_categories`
--

DROP TABLE IF EXISTS `kb_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kb_categories` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `slug` varchar(100) NOT NULL,
  `description` text,
  `icon` varchar(50) DEFAULT 'fa-folder',
  `display_order` int DEFAULT '0',
  `status` enum('active','inactive') DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`)
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `kb_categories`
--

LOCK TABLES `kb_categories` WRITE;
/*!40000 ALTER TABLE `kb_categories` DISABLE KEYS */;
INSERT INTO `kb_categories` VALUES (1,'Getting Started','getting-started','New to Code0.space? Start here!','fa-rocket',1,'active','2025-12-16 23:57:42'),(2,'CI/CD Pipelines','account-billing','Automate your deployment workflows','fa-code-branch',2,'active','2025-12-16 23:57:42'),(3,'Containerization','projects','Docker and Kubernetes guides','fa-docker',3,'active','2025-12-16 23:57:42'),(4,'Cloud Infrastructure','invoices-payments','AWS, Azure, and GCP documentation','fa-cloud',4,'active','2025-12-16 23:57:42'),(5,'Monitoring & Logging','technical-support','Track and analyze your systems','fa-chart-line',5,'active','2025-12-16 23:57:42'),(6,'Security','faqs','Secure your infrastructure','fa-shield-alt',6,'active','2025-12-16 23:57:42'),(14,'CI/CD Pipelines','cicd-pipelines','Automate your deployment workflows','fa-code-branch',2,'active','2025-12-17 12:45:02'),(15,'Containerization','containerization','Docker and Kubernetes guides','fa-docker',3,'active','2025-12-17 12:45:02'),(16,'Cloud Infrastructure','cloud-infrastructure','AWS, Azure, and GCP documentation','fa-cloud',4,'active','2025-12-17 12:45:02'),(17,'Monitoring & Logging','monitoring-logging','Track and analyze your systems','fa-chart-line',5,'active','2025-12-17 12:45:02'),(18,'Security','security','Secure your infrastructure','fa-shield-alt',6,'active','2025-12-17 12:45:02');
/*!40000 ALTER TABLE `kb_categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `title` varchar(255) NOT NULL,
  `message` text NOT NULL,
  `type` enum('info','success','warning','error') DEFAULT 'info',
  `is_read` tinyint(1) DEFAULT '0',
  `link` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_is_read` (`is_read`),
  CONSTRAINT `notifications_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notifications`
--

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_items`
--

DROP TABLE IF EXISTS `order_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_items` (
  `id` int NOT NULL AUTO_INCREMENT,
  `order_id` int NOT NULL,
  `product_id` int DEFAULT NULL,
  `product_name` varchar(255) NOT NULL,
  `product_description` text,
  `quantity` int DEFAULT '1',
  `unit_price` decimal(10,2) NOT NULL,
  `total_price` decimal(10,2) NOT NULL,
  `custom_requirements` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `order_id` (`order_id`),
  KEY `product_id` (`product_id`),
  CONSTRAINT `order_items_ibfk_1` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `order_items_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_items`
--

LOCK TABLES `order_items` WRITE;
/*!40000 ALTER TABLE `order_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `orders`
--

DROP TABLE IF EXISTS `orders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `orders` (
  `id` int NOT NULL AUTO_INCREMENT,
  `order_number` varchar(50) NOT NULL,
  `user_id` int NOT NULL,
  `status` enum('pending','confirmed','in_progress','completed','cancelled') DEFAULT 'pending',
  `payment_status` enum('unpaid','partial','paid','refunded') DEFAULT 'unpaid',
  `payment_gateway` varchar(50) DEFAULT NULL,
  `payment_transaction_id` varchar(100) DEFAULT NULL,
  `subtotal` decimal(10,2) NOT NULL DEFAULT '0.00',
  `tax` decimal(10,2) DEFAULT '0.00',
  `discount` decimal(10,2) DEFAULT '0.00',
  `total` decimal(10,2) NOT NULL DEFAULT '0.00',
  `notes` text,
  `admin_notes` text,
  `invoice_id` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `order_number` (`order_number`),
  KEY `user_id` (`user_id`),
  KEY `invoice_id` (`invoice_id`),
  CONSTRAINT `orders_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `orders_ibfk_2` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `orders`
--

LOCK TABLES `orders` WRITE;
/*!40000 ALTER TABLE `orders` DISABLE KEYS */;
/*!40000 ALTER TABLE `orders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payment_gateways`
--

DROP TABLE IF EXISTS `payment_gateways`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_gateways` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `slug` varchar(50) NOT NULL,
  `display_name` varchar(100) NOT NULL,
  `description` text,
  `logo` varchar(255) DEFAULT NULL,
  `gateway_type` enum('jazzcash','easypaisa','bank_transfer','stripe','paypal','other') NOT NULL,
  `credentials` json DEFAULT NULL,
  `settings` json DEFAULT NULL,
  `instructions` text,
  `is_active` tinyint(1) DEFAULT '0',
  `is_test_mode` tinyint(1) DEFAULT '1',
  `display_order` int DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payment_gateways`
--

LOCK TABLES `payment_gateways` WRITE;
/*!40000 ALTER TABLE `payment_gateways` DISABLE KEYS */;
INSERT INTO `payment_gateways` VALUES (1,'JazzCash','jazzcash','JazzCash','Pay via JazzCash mobile wallet',NULL,'jazzcash','{\"api_url\": \"https://sandbox.jazzcash.com.pk/ApplicationAPI/API/Payment/DoTransaction\", \"password\": \"\", \"return_url\": \"\", \"merchant_id\": \"\", \"integrity_salt\": \"\"}','{\"currency\": \"PKR\", \"max_amount\": 50000, \"min_amount\": 10}','1. Click Pay with JazzCash\n2. Enter your JazzCash mobile number\n3. Enter your MPIN to confirm\n4. You will receive confirmation SMS',0,1,1,'2025-12-17 12:43:36','2025-12-17 12:43:36'),(2,'EasyPaisa','easypaisa','EasyPaisa','Pay via EasyPaisa mobile wallet',NULL,'easypaisa','{\"api_url\": \"https://easypaystg.easypaisa.com.pk/easypay-service/rest/v4/initiate-ma-transaction\", \"store_id\": \"\", \"return_url\": \"\", \"account_number\": \"\", \"store_password\": \"\"}','{\"currency\": \"PKR\", \"max_amount\": 50000, \"min_amount\": 10}','1. Click Pay with EasyPaisa\n2. Enter your EasyPaisa mobile number\n3. Approve payment from your EasyPaisa app\n4. You will receive confirmation SMS',0,1,2,'2025-12-17 12:43:36','2025-12-17 12:43:36'),(3,'Bank Transfer','bank_transfer','Bank Transfer','Direct bank transfer to our account',NULL,'bank_transfer','{\"iban\": \"\", \"bank_name\": \"\", \"swift_code\": \"\", \"branch_code\": \"\", \"account_title\": \"\", \"account_number\": \"\"}','{\"currency\": \"PKR\", \"max_amount\": 1000000, \"min_amount\": 100, \"requires_approval\": true}','1. Transfer the amount to the bank account shown\n2. Upload your payment receipt/screenshot\n3. We will verify and confirm within 24 hours',0,1,3,'2025-12-17 12:43:36','2025-12-17 12:43:36');
/*!40000 ALTER TABLE `payment_gateways` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payment_transactions`
--

DROP TABLE IF EXISTS `payment_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_transactions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `transaction_id` varchar(100) NOT NULL,
  `user_id` int NOT NULL,
  `order_id` int DEFAULT NULL,
  `invoice_id` int DEFAULT NULL,
  `gateway_id` int NOT NULL,
  `gateway_slug` varchar(50) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `currency` varchar(10) DEFAULT 'PKR',
  `status` enum('pending','processing','completed','failed','refunded','cancelled') DEFAULT 'pending',
  `payment_method` varchar(50) DEFAULT NULL,
  `gateway_response` json DEFAULT NULL,
  `gateway_transaction_id` varchar(255) DEFAULT NULL,
  `payer_mobile` varchar(20) DEFAULT NULL,
  `payer_email` varchar(255) DEFAULT NULL,
  `payer_name` varchar(100) DEFAULT NULL,
  `receipt_url` varchar(255) DEFAULT NULL,
  `admin_notes` text,
  `verified_by` int DEFAULT NULL,
  `verified_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `transaction_id` (`transaction_id`),
  KEY `idx_transactions_user` (`user_id`),
  KEY `idx_transactions_order` (`order_id`),
  KEY `idx_transactions_invoice` (`invoice_id`),
  KEY `idx_transactions_status` (`status`),
  KEY `idx_transactions_gateway` (`gateway_id`),
  KEY `verified_by` (`verified_by`),
  CONSTRAINT `payment_transactions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `payment_transactions_ibfk_2` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE SET NULL,
  CONSTRAINT `payment_transactions_ibfk_3` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE SET NULL,
  CONSTRAINT `payment_transactions_ibfk_4` FOREIGN KEY (`gateway_id`) REFERENCES `payment_gateways` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `payment_transactions_ibfk_5` FOREIGN KEY (`verified_by`) REFERENCES `admin_users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payment_transactions`
--

LOCK TABLES `payment_transactions` WRITE;
/*!40000 ALTER TABLE `payment_transactions` DISABLE KEYS */;
/*!40000 ALTER TABLE `payment_transactions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payments`
--

DROP TABLE IF EXISTS `payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `invoice_id` int NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `payment_method` enum('JazzCash','EasyPaisa','Bank Transfer','PayPal','Other') NOT NULL,
  `transaction_id` varchar(255) DEFAULT NULL,
  `payment_date` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `status` enum('pending','completed','failed','refunded') DEFAULT 'completed',
  `notes` text,
  `receipt_path` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_invoice_id` (`invoice_id`),
  CONSTRAINT `payments_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `payments_ibfk_2` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payments`
--

LOCK TABLES `payments` WRITE;
/*!40000 ALTER TABLE `payments` DISABLE KEYS */;
/*!40000 ALTER TABLE `payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_categories`
--

DROP TABLE IF EXISTS `product_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_categories` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `slug` varchar(100) NOT NULL,
  `description` text,
  `icon` varchar(50) DEFAULT 'fa-folder',
  `display_order` int DEFAULT '0',
  `status` enum('active','inactive') DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`)
) ENGINE=InnoDB AUTO_INCREMENT=32 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_categories`
--

LOCK TABLES `product_categories` WRITE;
/*!40000 ALTER TABLE `product_categories` DISABLE KEYS */;
INSERT INTO `product_categories` VALUES (1,'Web Development','web-development',NULL,'fa-globe',1,'active','2025-12-16 23:48:26','2025-12-16 23:48:26'),(2,'Mobile Apps','mobile-apps',NULL,'fa-mobile-alt',2,'active','2025-12-16 23:48:26','2025-12-16 23:48:26'),(3,'UI/UX Design','ui-ux-design',NULL,'fa-paint-brush',3,'active','2025-12-16 23:48:26','2025-12-16 23:48:26'),(4,'Cloud Services','cloud-services',NULL,'fa-cloud',4,'active','2025-12-16 23:48:26','2025-12-16 23:48:26'),(5,'Consulting','consulting',NULL,'fa-handshake',5,'active','2025-12-16 23:48:26','2025-12-16 23:48:26'),(6,'Maintenance & Support','maintenance-support',NULL,'fa-tools',6,'active','2025-12-16 23:48:26','2025-12-16 23:48:26');
/*!40000 ALTER TABLE `product_categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `products`
--

DROP TABLE IF EXISTS `products`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `products` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `short_description` text,
  `full_description` longtext,
  `category_id` int DEFAULT NULL,
  `price` decimal(10,2) NOT NULL DEFAULT '0.00',
  `price_type` enum('one_time','monthly','yearly','hourly','custom','quote') DEFAULT 'one_time',
  `features` json DEFAULT NULL,
  `image` varchar(255) DEFAULT NULL,
  `status` enum('active','inactive','coming_soon') DEFAULT 'active',
  `display_order` int DEFAULT '0',
  `is_featured` tinyint(1) DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  KEY `category_id` (`category_id`),
  CONSTRAINT `products_ibfk_1` FOREIGN KEY (`category_id`) REFERENCES `product_categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=29 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `products`
--

LOCK TABLES `products` WRITE;
/*!40000 ALTER TABLE `products` DISABLE KEYS */;
INSERT INTO `products` VALUES (1,'Basic Website','basic-website','Perfect for small businesses and personal portfolios',NULL,1,499.00,'one_time','[\"5 Pages\", \"Responsive Design\", \"Contact Form\", \"SEO Basics\", \"1 Month Support\"]',NULL,'active',1,1,'2025-12-16 23:48:26','2025-12-16 23:48:26'),(2,'E-Commerce Website','ecommerce-website','Full-featured online store with payment integration',NULL,1,1499.00,'one_time','[\"Unlimited Products\", \"Payment Gateway\", \"Inventory Management\", \"Order Tracking\", \"3 Months Support\"]',NULL,'active',2,1,'2025-12-16 23:48:26','2025-12-16 23:48:26'),(3,'iOS App Development','ios-app-development','Native iOS application for iPhone and iPad',NULL,2,2999.00,'one_time','[\"Native Swift Code\", \"App Store Submission\", \"Push Notifications\", \"Analytics Integration\", \"6 Months Support\"]',NULL,'active',3,0,'2025-12-16 23:48:26','2025-12-16 23:48:26'),(4,'Android App Development','android-app-development','Native Android application for all devices',NULL,2,2499.00,'one_time','[\"Native Kotlin Code\", \"Play Store Submission\", \"Push Notifications\", \"Analytics Integration\", \"6 Months Support\"]',NULL,'active',4,0,'2025-12-16 23:48:26','2025-12-16 23:48:26'),(5,'UI/UX Design Package','ui-ux-design-package','Complete design system for your digital product',NULL,3,799.00,'one_time','[\"User Research\", \"Wireframes\", \"High-Fidelity Mockups\", \"Design System\", \"Prototype\"]',NULL,'active',5,1,'2025-12-16 23:48:26','2025-12-16 23:48:26'),(6,'Cloud Hosting - Basic','cloud-hosting-basic','Reliable cloud hosting for small applications',NULL,4,29.00,'monthly','[\"2GB RAM\", \"50GB SSD\", \"SSL Certificate\", \"Daily Backups\", \"24/7 Monitoring\"]',NULL,'active',6,0,'2025-12-16 23:48:26','2025-12-16 23:48:26'),(7,'Cloud Hosting - Pro','cloud-hosting-pro','High-performance hosting for demanding applications',NULL,4,99.00,'monthly','[\"8GB RAM\", \"200GB SSD\", \"SSL Certificate\", \"Hourly Backups\", \"24/7 Support\", \"Load Balancing\"]',NULL,'active',7,1,'2025-12-16 23:48:26','2025-12-16 23:48:26'),(8,'Technical Consultation','technical-consultation','Expert advice for your technical challenges',NULL,5,150.00,'hourly','[\"Architecture Review\", \"Code Audit\", \"Technology Selection\", \"Best Practices\", \"Documentation\"]',NULL,'active',8,0,'2025-12-16 23:48:26','2025-12-16 23:48:26'),(9,'Monthly Maintenance','monthly-maintenance','Keep your application running smoothly',NULL,6,199.00,'monthly','[\"Security Updates\", \"Bug Fixes\", \"Performance Monitoring\", \"Monthly Reports\", \"Priority Support\"]',NULL,'active',9,0,'2025-12-16 23:48:26','2025-12-16 23:48:26');
/*!40000 ALTER TABLE `products` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `projects`
--

DROP TABLE IF EXISTS `projects`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `projects` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `project_name` varchar(255) NOT NULL,
  `project_type` enum('CI/CD','Cloud Migration','Kubernetes','Monitoring','Security','Custom') NOT NULL,
  `description` text,
  `status` enum('pending','in_progress','completed','cancelled','on_hold') DEFAULT 'pending',
  `start_date` date DEFAULT NULL,
  `end_date` date DEFAULT NULL,
  `budget` decimal(10,2) DEFAULT NULL,
  `actual_cost` decimal(10,2) DEFAULT NULL,
  `priority` enum('low','medium','high','urgent') DEFAULT 'medium',
  `progress` int DEFAULT '0',
  `assigned_to` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_status` (`status`),
  CONSTRAINT `projects_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `projects`
--

LOCK TABLES `projects` WRITE;
/*!40000 ALTER TABLE `projects` DISABLE KEYS */;
/*!40000 ALTER TABLE `projects` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `seo_settings`
--

DROP TABLE IF EXISTS `seo_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_settings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `page_key` varchar(100) NOT NULL,
  `meta_title` varchar(255) DEFAULT NULL,
  `meta_description` text,
  `meta_keywords` text,
  `og_title` varchar(255) DEFAULT NULL,
  `og_description` text,
  `og_image` varchar(255) DEFAULT NULL,
  `twitter_card` varchar(50) DEFAULT 'summary_large_image',
  `canonical_url` varchar(255) DEFAULT NULL,
  `no_index` tinyint(1) DEFAULT '0',
  `no_follow` tinyint(1) DEFAULT '0',
  `structured_data` json DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `page_key` (`page_key`)
) ENGINE=InnoDB AUTO_INCREMENT=20 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `seo_settings`
--

LOCK TABLES `seo_settings` WRITE;
/*!40000 ALTER TABLE `seo_settings` DISABLE KEYS */;
INSERT INTO `seo_settings` VALUES (1,'home','Code0.space - Professional Web Development Services','Expert web development, mobile apps, and cloud solutions. Transform your business with cutting-edge technology.',NULL,NULL,NULL,NULL,'summary_large_image',NULL,0,0,NULL,'2025-12-16 23:48:26'),(2,'services','Our Services - Code0.space','Explore our comprehensive range of web development, mobile app, UI/UX design, and cloud services.',NULL,NULL,NULL,NULL,'summary_large_image',NULL,0,0,NULL,'2025-12-16 23:48:26'),(3,'about','About Us - Code0.space','Learn about our team of expert developers and designers dedicated to delivering exceptional digital solutions.',NULL,NULL,NULL,NULL,'summary_large_image',NULL,0,0,NULL,'2025-12-16 23:48:26'),(4,'contact','Contact Us - Code0.space','Get in touch with our team for your next project. Free consultation available.',NULL,NULL,NULL,NULL,'summary_large_image',NULL,0,0,NULL,'2025-12-16 23:48:26'),(5,'blog','Blog - Code0.space','Latest insights, tutorials, and news about web development and technology.',NULL,NULL,NULL,NULL,'summary_large_image',NULL,0,0,NULL,'2025-12-16 23:48:26'),(6,'knowledgebase','Help Center - Code0.space','Find answers to common questions and learn how to use our services.',NULL,NULL,NULL,NULL,'summary_large_image',NULL,0,0,NULL,'2025-12-16 23:48:26');
/*!40000 ALTER TABLE `seo_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `server_connection_logs`
--

DROP TABLE IF EXISTS `server_connection_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `server_connection_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `server_id` int NOT NULL,
  `user_id` int NOT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text,
  `status` enum('connected','disconnected','failed') NOT NULL,
  `duration_seconds` int DEFAULT '0',
  `error_message` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_conn_logs_server` (`server_id`),
  KEY `idx_conn_logs_user` (`user_id`),
  CONSTRAINT `server_connection_logs_ibfk_1` FOREIGN KEY (`server_id`) REFERENCES `client_servers` (`id`) ON DELETE CASCADE,
  CONSTRAINT `server_connection_logs_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `server_connection_logs`
--

LOCK TABLES `server_connection_logs` WRITE;
/*!40000 ALTER TABLE `server_connection_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `server_connection_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `services`
--

DROP TABLE IF EXISTS `services`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `services` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `service_name` varchar(255) NOT NULL,
  `service_type` enum('Basic','Standard','Premium','Addon','Custom') NOT NULL,
  `status` enum('active','suspended','cancelled','expired') DEFAULT 'active',
  `price` decimal(10,2) NOT NULL,
  `billing_cycle` enum('one_time','monthly','quarterly','yearly') DEFAULT 'monthly',
  `start_date` date NOT NULL,
  `end_date` date DEFAULT NULL,
  `renewal_date` date DEFAULT NULL,
  `auto_renew` tinyint(1) DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_status` (`status`),
  CONSTRAINT `services_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `services`
--

LOCK TABLES `services` WRITE;
/*!40000 ALTER TABLE `services` DISABLE KEYS */;
/*!40000 ALTER TABLE `services` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `settings`
--

DROP TABLE IF EXISTS `settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `settings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `setting_key` varchar(100) NOT NULL,
  `setting_value` text,
  `description` text,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `setting_key` (`setting_key`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `settings`
--

LOCK TABLES `settings` WRITE;
/*!40000 ALTER TABLE `settings` DISABLE KEYS */;
INSERT INTO `settings` VALUES (1,'site_name','Code0.space','Website name','2025-12-14 17:59:02'),(2,'support_email','info@code0.space','Support email address','2025-12-14 17:59:02'),(3,'support_phone','+92 336 5032557','Support phone number','2025-12-14 17:59:02'),(4,'currency','PKR','Default currency','2025-12-14 17:59:02'),(5,'tax_rate','0','Tax rate percentage','2025-12-14 17:59:02');
/*!40000 ALTER TABLE `settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `site_settings`
--

DROP TABLE IF EXISTS `site_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `site_settings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `setting_key` varchar(100) NOT NULL,
  `setting_value` text,
  `setting_type` enum('text','number','boolean','json','email','url') DEFAULT 'text',
  `setting_group` varchar(50) DEFAULT 'general',
  `label` varchar(100) DEFAULT NULL,
  `is_public` tinyint(1) DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `setting_key` (`setting_key`)
) ENGINE=InnoDB AUTO_INCREMENT=33 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `site_settings`
--

LOCK TABLES `site_settings` WRITE;
/*!40000 ALTER TABLE `site_settings` DISABLE KEYS */;
INSERT INTO `site_settings` VALUES (1,'company_name','Code0.space','text','company',NULL,1,'2025-12-17 18:58:52','2025-12-17 19:20:20'),(2,'company_email','info@code0.space','text','company',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(3,'support_email','support@code0.space','text','company',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(4,'company_phone','+92 336 5032557','text','company',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(5,'company_address','Lahore, Pakistan','text','company',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(6,'smtp_host','smtp.gmail.com','text','email',NULL,0,'2025-12-17 18:58:52','2025-12-17 19:20:28'),(7,'smtp_port','587','text','email',NULL,0,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(8,'payment_jazzcash_enabled','true','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(9,'payment_jazzcash_name','Code0.space','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(10,'payment_jazzcash_number','0310-1234567','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:59:58'),(11,'payment_easypaisa_enabled','true','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(12,'payment_easypaisa_name','Code0.space','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(13,'payment_easypaisa_number','0310-1234567','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:59:58'),(14,'payment_bank_enabled','false','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(15,'payment_bank_name','','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(16,'payment_bank_account_title','','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(17,'payment_bank_account_number','','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(18,'payment_bank_iban','','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(19,'payment_notes_email','info@code0.space','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(20,'payment_notes_phone','+92 336 1234567','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:59:58');
/*!40000 ALTER TABLE `site_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `support_tickets`
--

DROP TABLE IF EXISTS `support_tickets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `support_tickets` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `project_id` int DEFAULT NULL,
  `ticket_number` varchar(50) NOT NULL,
  `subject` varchar(255) NOT NULL,
  `description` text NOT NULL,
  `priority` enum('low','medium','high','urgent') DEFAULT 'medium',
  `status` enum('open','in_progress','resolved','closed') DEFAULT 'open',
  `category` enum('technical','billing','general','feature_request') DEFAULT 'general',
  `assigned_to` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `resolved_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ticket_number` (`ticket_number`),
  KEY `project_id` (`project_id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_ticket_number` (`ticket_number`),
  KEY `idx_status` (`status`),
  CONSTRAINT `support_tickets_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `support_tickets_ibfk_2` FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `support_tickets`
--

LOCK TABLES `support_tickets` WRITE;
/*!40000 ALTER TABLE `support_tickets` DISABLE KEYS */;
/*!40000 ALTER TABLE `support_tickets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `ticket_replies`
--

DROP TABLE IF EXISTS `ticket_replies`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ticket_replies` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ticket_id` int NOT NULL,
  `user_id` int DEFAULT NULL,
  `message` text NOT NULL,
  `is_staff` tinyint(1) DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  KEY `idx_ticket_id` (`ticket_id`),
  CONSTRAINT `ticket_replies_ibfk_1` FOREIGN KEY (`ticket_id`) REFERENCES `support_tickets` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ticket_replies_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ticket_replies`
--

LOCK TABLES `ticket_replies` WRITE;
/*!40000 ALTER TABLE `ticket_replies` DISABLE KEYS */;
/*!40000 ALTER TABLE `ticket_replies` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `email` varchar(255) NOT NULL,
  `password` varchar(255) NOT NULL,
  `full_name` varchar(255) NOT NULL,
  `company_name` varchar(255) DEFAULT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `address` text,
  `city` varchar(100) DEFAULT NULL,
  `country` varchar(100) DEFAULT NULL,
  `status` enum('active','suspended','inactive') DEFAULT 'active',
  `role` enum('client','admin') DEFAULT 'client',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `last_login` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  KEY `idx_email` (`email`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'admin@code0.space','$2b$10$UkI0WScNBGWvFvXG/uPGzOAdQiu.SpshLObKO4soR7/DXlKe7.3i6','Admin User',NULL,NULL,NULL,NULL,NULL,'active','admin','2025-12-14 17:59:00','2025-12-16 12:04:12',NULL),(2,'hamza@gmail.com','$2b$10$YqRF9AjSoZsWQOXPs0/3q.t0xP3DtSjlwP0prRU7vergvrUdCg652','Hamza','','03101234567',NULL,NULL,NULL,'active','client','2025-12-14 18:55:39','2025-12-17 13:17:29','2025-12-15 12:48:35');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping events for database 'code0space_db'
--

--
-- Dumping routines for database 'code0space_db'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2025-12-18  0:46:47
