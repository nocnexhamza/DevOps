-- MySQL dump 10.13  Distrib 8.0.44, for Linux (x86_64)
--
-- Host: localhost    Database: code0space_db
-- ------------------------------------------------------
-- Server version	8.0.44-0ubuntu0.24.04.2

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
) ENGINE=InnoDB AUTO_INCREMENT=330 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `activity_logs`
--

LOCK TABLES `activity_logs` WRITE;
/*!40000 ALTER TABLE `activity_logs` DISABLE KEYS */;
INSERT INTO `activity_logs` VALUES (1,2,'register','New user registered','::ffff:127.0.0.1',NULL,'2025-12-14 18:55:39'),(2,2,'login','User logged in','::ffff:127.0.0.1',NULL,'2025-12-14 18:55:43'),(3,2,'login','User logged in','::ffff:127.0.0.1',NULL,'2025-12-14 19:49:16'),(4,2,'login','User logged in','::ffff:127.0.0.1',NULL,'2025-12-14 19:50:14'),(5,2,'login','User logged in','::ffff:127.0.0.1',NULL,'2025-12-14 19:51:01'),(6,2,'login','User logged in','::1',NULL,'2025-12-14 19:51:30'),(7,2,'login','User logged in','::1',NULL,'2025-12-14 20:02:35'),(8,2,'login','User logged in','::ffff:127.0.0.1',NULL,'2025-12-14 20:08:36'),(9,2,'login','User logged in','::ffff:127.0.0.1',NULL,'2025-12-15 12:48:35'),(10,2,'login','User logged in',NULL,NULL,'2025-12-16 08:04:53'),(11,2,'login','User logged in',NULL,NULL,'2025-12-16 08:06:14'),(12,2,'login','User logged in',NULL,NULL,'2025-12-16 08:10:57'),(13,2,'login','User logged in',NULL,NULL,'2025-12-16 08:15:50'),(14,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-16 12:04:32'),(15,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-16 19:47:48'),(16,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-16 20:29:22'),(17,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 00:03:27'),(18,2,'login','User logged in',NULL,NULL,'2025-12-17 00:06:00'),(19,2,'login','User logged in',NULL,NULL,'2025-12-17 00:20:01'),(20,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 07:13:29'),(21,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 07:35:56'),(22,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 10:22:36'),(23,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 12:45:42'),(24,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 13:02:38'),(25,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 18:52:34'),(26,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 18:59:13'),(27,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-17 19:20:04'),(28,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-18 04:50:45'),(29,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-18 04:59:30'),(30,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-18 05:30:53'),(31,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 05:45:39'),(32,1,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 05:50:56'),(33,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 05:51:04'),(34,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 05:51:23'),(35,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 07:59:05'),(36,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 07:59:25'),(37,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 08:11:14'),(38,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 08:11:40'),(39,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 08:20:47'),(40,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 08:21:52'),(41,1,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 09:35:34'),(42,1,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 10:44:58'),(43,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 11:07:25'),(44,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-18 14:06:45'),(45,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-18 14:45:33'),(46,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-18 18:09:32'),(47,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-18 18:44:48'),(48,1,'admin_login','Admin logged in',NULL,NULL,'2025-12-18 19:28:18'),(49,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 19:32:37'),(50,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 19:54:59'),(51,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 20:03:28'),(52,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 20:03:54'),(53,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 20:11:39'),(54,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 20:13:37'),(55,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 20:14:17'),(56,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 20:14:20'),(57,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 20:14:20'),(58,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 20:20:29'),(59,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 20:23:48'),(60,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-18 20:26:06'),(61,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-22 20:00:48'),(62,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-22 20:11:54'),(63,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-22 20:16:48'),(64,1,'client_create','Client ali@gmail.com created','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-22 20:18:07'),(65,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-22 20:30:06'),(66,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-22 20:30:30'),(67,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-22 20:39:47'),(68,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-22 20:46:47'),(69,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-22 20:52:36'),(70,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 04:15:26'),(71,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 04:43:18'),(72,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 10:57:59'),(73,2,'admin_impersonate','Admin logged in as client hamza@gmail.com','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 10:58:25'),(74,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 11:12:46'),(75,2,'admin_impersonate','Admin logged in as client hamza@gmail.com','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 11:13:12'),(76,1,'admin_return_from_client','Admin returned from client session','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 11:15:00'),(77,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 11:29:16'),(79,1,'admin_return_from_client','Admin returned from client session','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 11:46:53'),(80,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 16:00:15'),(81,1,'order_placed','Order ORD-1766506452297 placed - Total: $3996','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 16:14:12'),(82,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 16:20:09'),(83,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 16:25:43'),(84,2,'order_placed','Order ORD-1766507162686 placed - Total: $2797','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 16:26:02'),(85,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-23 16:31:36'),(86,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 09:51:40'),(87,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 09:57:39'),(90,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 10:04:28'),(91,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 10:09:19'),(92,1,'config_change','Created environment: test','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 10:15:58'),(93,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 10:21:42'),(94,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 17:57:05'),(95,1,'config_change','Updated environment: test','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 18:09:28'),(96,1,'config_change','Updated environment: test','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 18:11:32'),(97,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 18:12:04'),(98,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 18:13:33'),(99,1,'config_change','Updated environment: test','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 18:13:59'),(100,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 18:25:07'),(101,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 18:26:23'),(103,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 18:45:09'),(104,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 18:48:53'),(105,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-24 18:49:22'),(106,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 09:35:49'),(107,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 09:48:21'),(108,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 09:49:29'),(109,1,'order_status_update','Order #11 status updated to cancelled','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 09:50:47'),(110,1,'order_status_update','Order #10 status updated to cancelled','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 09:50:54'),(111,1,'order_status_update','Order #9 status updated to cancelled','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 09:51:03'),(112,1,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 09:53:55'),(113,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 09:54:09'),(114,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 10:02:46'),(115,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 10:03:41'),(116,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 10:03:41'),(117,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 10:03:41'),(118,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 10:03:42'),(119,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 10:03:42'),(120,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 10:03:42'),(121,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 10:06:26'),(122,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 10:08:26'),(123,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 10:17:22'),(124,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 10:23:18'),(125,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 10:34:05'),(126,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 10:34:58'),(127,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 11:00:48'),(128,1,'server_create','Server \"Testing phase\" created for client #2','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 11:01:35'),(129,1,'server_create','Server \"Testing phase\" created for client #2','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 11:05:01'),(130,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 15:19:52'),(131,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 15:21:16'),(132,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 15:27:30'),(133,1,'server_delete','Server \"Testing phase\" deleted','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 15:27:45'),(134,1,'server_delete','Server \"Testing phase\" deleted','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 15:27:47'),(135,1,'server_create','Server \"Testing phase\" created for client #2','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 15:30:27'),(136,1,'server_create','Server Testing phase added','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 15:31:59'),(137,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 15:55:54'),(138,1,'server_delete','Server deleted','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 15:56:03'),(139,1,'server_delete','Server \"Testing phase\" deleted','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 15:56:09'),(140,1,'server_create','Server \"Testing phase\" created for client #2','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 15:56:45'),(141,1,'server_create','Server Test added','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 15:57:26'),(142,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 16:12:02'),(143,1,'server_delete','Server \"Test\" deleted','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 16:15:15'),(144,1,'server_create','Server \"Testing phase\" created for client #2','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 16:15:48'),(145,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 16:27:49'),(146,1,'server_create','Server test2 added','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 16:29:12'),(147,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 16:40:22'),(148,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 16:53:33'),(149,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 16:54:35'),(150,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-25 16:58:26'),(151,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 05:04:05'),(152,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 05:16:48'),(153,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 05:25:17'),(154,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 05:32:14'),(155,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 05:39:51'),(156,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 05:41:00'),(157,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 05:42:41'),(158,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 05:56:20'),(159,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 06:12:09'),(160,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 07:30:47'),(161,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 07:31:15'),(162,1,'server_delete','Server \"Testing phase\" deleted','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 07:32:21'),(163,1,'server_delete','Server \"Testing phase\" deleted','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 07:32:22'),(164,1,'server_status','Server #8 status changed to inactive','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 07:32:29'),(165,1,'server_status','Server #8 status changed to active','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 07:32:59'),(166,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 09:08:09'),(167,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 09:09:10'),(168,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 09:11:07'),(169,1,'config_change','Updated environment: test','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 09:11:55'),(170,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 09:43:54'),(171,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 09:44:19'),(172,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 09:44:19'),(173,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 09:44:19'),(174,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 09:44:19'),(175,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 09:44:20'),(176,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 09:44:20'),(177,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 09:55:50'),(178,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 18:04:55'),(179,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 18:27:45'),(180,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-26 18:53:05'),(181,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 02:08:40'),(182,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 02:17:37'),(183,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 02:34:37'),(184,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 03:02:25'),(185,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 03:05:39'),(186,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 03:07:27'),(187,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 03:23:01'),(188,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 08:06:08'),(189,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 08:12:31'),(190,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 08:16:54'),(191,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 08:32:07'),(192,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 08:45:34'),(193,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 10:00:55'),(194,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 13:02:39'),(195,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 13:05:08'),(196,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 13:05:24'),(197,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 13:07:03'),(198,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 13:12:13'),(199,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 13:20:47'),(200,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 13:21:18'),(201,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 13:27:27'),(202,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 13:28:27'),(203,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 13:30:46'),(204,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 17:41:39'),(205,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 17:45:49'),(206,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 18:10:02'),(207,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 19:14:22'),(208,1,'client_delete','Client deleted','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 19:24:56'),(209,2,'admin_impersonate','Admin logged in as client hamza@gmail.com','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 19:37:51'),(210,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 19:39:31'),(211,1,'config_change','Updated environment: test','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 19:39:57'),(212,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-27 19:41:33'),(213,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-28 06:12:07'),(214,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-28 06:18:26'),(215,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-28 06:31:26'),(216,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-28 06:32:00'),(217,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-28 06:35:12'),(218,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2025-12-28 06:36:35'),(219,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 11:40:18'),(220,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 11:41:00'),(221,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 11:41:34'),(222,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 11:44:42'),(223,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 11:45:05'),(224,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 11:45:05'),(225,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 11:45:05'),(226,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 11:45:05'),(227,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 11:45:05'),(228,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 11:45:05'),(229,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 12:12:27'),(230,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 12:12:44'),(231,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 12:52:40'),(232,2,'deploy','template deployment: laravel-application-973508 created','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 12:53:46'),(233,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 18:34:26'),(234,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 18:35:09'),(235,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 18:50:25'),(236,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36','2026-01-01 18:51:31'),(237,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-01 19:07:07'),(238,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36','2026-01-01 19:11:39'),(239,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-02 05:35:07'),(240,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-02 10:23:00'),(241,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-02 10:23:16'),(242,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-02 10:23:17'),(243,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-02 10:23:17'),(244,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-02 10:23:17'),(245,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-02 10:23:17'),(246,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-02 10:23:17'),(247,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:26:42'),(248,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:27:31'),(249,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:27:31'),(250,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:27:31'),(251,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:27:31'),(252,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:27:31'),(253,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:27:31'),(254,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:49:55'),(255,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:50:06'),(256,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:50:06'),(257,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:50:06'),(258,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:50:06'),(259,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:50:06'),(260,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:50:06'),(261,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:53:58'),(262,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:54:09'),(263,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:54:09'),(264,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:54:09'),(265,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:54:09'),(266,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:54:09'),(267,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 10:54:09'),(268,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 11:30:39'),(269,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 18:36:15'),(270,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 18:41:14'),(271,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 18:45:58'),(272,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 18:46:11'),(273,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 18:46:11'),(274,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 18:46:11'),(275,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 18:46:11'),(276,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 18:46:11'),(277,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 18:46:11'),(278,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:20:44'),(279,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:20:54'),(280,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:20:54'),(281,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:20:54'),(282,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:20:54'),(283,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:20:54'),(284,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:20:54'),(285,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:33:52'),(286,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:47:23'),(287,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:47:23'),(288,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:47:23'),(289,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:47:23'),(290,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:47:23'),(291,1,'settings_update','Settings updated','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:47:23'),(292,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:47:42'),(293,1,'config_change','Updated portainer configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:59:23'),(294,1,'config_change','Updated portainer configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 19:59:28'),(295,1,'config_change','Updated portainer configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:00:08'),(296,1,'config_change','Updated portainer configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:04:27'),(297,1,'config_change','Updated portainer configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:04:52'),(298,1,'config_change','Updated portainer configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:10:58'),(299,1,'config_change','Updated portainer configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:11:02'),(300,1,'config_change','Updated environment: test','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:15:22'),(301,1,'config_change','Updated portainer configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:18:28'),(302,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:18:58'),(303,1,'config_change','Updated portainer configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:20:04'),(304,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:24:13'),(305,1,'config_change','Updated portainer configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:24:24'),(306,1,'config_change','Updated grafana configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:40:55'),(307,1,'config_change','Updated grafana configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:41:34'),(308,1,'config_change','Updated prometheus configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:46:11'),(309,1,'config_change','Updated portainer configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 21:02:58'),(310,1,'config_change','Updated grafana configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 21:03:01'),(311,1,'config_change','Updated prometheus configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 21:03:04'),(312,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 21:04:03'),(313,1,'config_change','Updated prometheus configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 21:07:31'),(314,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 21:07:58'),(315,1,'config_change','Updated portainer configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 21:09:57'),(316,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 21:10:51'),(317,1,'config_change','Updated portainer configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 21:11:33'),(318,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 21:12:00'),(319,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 22:02:05'),(320,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 22:16:57'),(321,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 22:26:59'),(322,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 22:39:02'),(323,1,'config_change','Updated portainer configuration','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 22:39:08'),(324,2,'login','User logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 22:41:47'),(325,2,'deploy','template deployment: wordpress-143177 created','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 22:42:29'),(326,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 22:43:14'),(327,1,'config_change','Updated environment: test','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 22:43:55'),(328,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-04 06:21:20'),(329,1,'admin_login','Admin logged in','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-04 06:27:11');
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
-- Table structure for table `aws_credentials`
--

DROP TABLE IF EXISTS `aws_credentials`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `aws_credentials` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `description` text,
  `access_key_id_encrypted` text NOT NULL,
  `secret_access_key_encrypted` text NOT NULL,
  `default_region` varchar(50) DEFAULT 'us-east-1',
  `is_active` tinyint(1) DEFAULT '1',
  `is_default` tinyint(1) DEFAULT '0',
  `status` enum('valid','invalid','expired','unchecked') DEFAULT 'unchecked',
  `last_validated` timestamp NULL DEFAULT NULL,
  `error_message` text,
  `iam_user_arn` varchar(255) DEFAULT NULL,
  `iam_user_name` varchar(100) DEFAULT NULL,
  `account_id` varchar(20) DEFAULT NULL,
  `created_by` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_credential_name` (`name`),
  KEY `idx_status` (`status`),
  KEY `idx_default` (`is_default`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `aws_credentials`
--

LOCK TABLES `aws_credentials` WRITE;
/*!40000 ALTER TABLE `aws_credentials` DISABLE KEYS */;
/*!40000 ALTER TABLE `aws_credentials` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `aws_regions`
--

DROP TABLE IF EXISTS `aws_regions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `aws_regions` (
  `code` varchar(20) NOT NULL,
  `name` varchar(100) NOT NULL,
  `is_enabled` tinyint(1) DEFAULT '1',
  PRIMARY KEY (`code`),
  KEY `idx_enabled` (`is_enabled`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `aws_regions`
--

LOCK TABLES `aws_regions` WRITE;
/*!40000 ALTER TABLE `aws_regions` DISABLE KEYS */;
INSERT INTO `aws_regions` VALUES ('af-south-1','Africa (Cape Town)',1),('ap-northeast-1','Asia Pacific (Tokyo)',1),('ap-northeast-2','Asia Pacific (Seoul)',1),('ap-northeast-3','Asia Pacific (Osaka)',1),('ap-south-1','Asia Pacific (Mumbai)',1),('ap-southeast-1','Asia Pacific (Singapore)',1),('ap-southeast-2','Asia Pacific (Sydney)',1),('ca-central-1','Canada (Central)',1),('eu-central-1','EU (Frankfurt)',1),('eu-north-1','EU (Stockholm)',1),('eu-west-1','EU (Ireland)',1),('eu-west-2','EU (London)',1),('eu-west-3','EU (Paris)',1),('me-south-1','Middle East (Bahrain)',1),('sa-east-1','South America (São Paulo)',1),('us-east-1','US East (N. Virginia)',1),('us-east-2','US East (Ohio)',1),('us-west-1','US West (N. California)',1),('us-west-2','US West (Oregon)',1);
/*!40000 ALTER TABLE `aws_regions` ENABLE KEYS */;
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
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
-- Table structure for table `client_containers`
--

DROP TABLE IF EXISTS `client_containers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_containers` (
  `id` int NOT NULL AUTO_INCREMENT,
  `environment_id` int NOT NULL,
  `container_id` varchar(64) NOT NULL,
  `container_name` varchar(255) NOT NULL,
  `image` varchar(255) DEFAULT NULL,
  `image_tag` varchar(100) DEFAULT NULL,
  `status` enum('running','stopped','paused','restarting','exited','dead','created') DEFAULT 'created',
  `ports` json DEFAULT NULL,
  `environment_vars` json DEFAULT NULL,
  `labels` json DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `started_at` datetime DEFAULT NULL,
  `last_status_check` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_container` (`environment_id`,`container_id`),
  KEY `idx_container_status` (`status`),
  KEY `idx_container_env` (`environment_id`),
  CONSTRAINT `client_containers_ibfk_1` FOREIGN KEY (`environment_id`) REFERENCES `client_environments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_containers`
--

LOCK TABLES `client_containers` WRITE;
/*!40000 ALTER TABLE `client_containers` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_containers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_deployments`
--

DROP TABLE IF EXISTS `client_deployments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_deployments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `environment_id` int NOT NULL,
  `template_id` int DEFAULT NULL,
  `deployment_name` varchar(100) NOT NULL,
  `stack_id` int DEFAULT NULL,
  `docker_compose` longtext,
  `environment_variables` json DEFAULT NULL,
  `status` enum('pending','deploying','running','failed','stopped','removed','updating') DEFAULT 'pending',
  `deployed_by` int DEFAULT NULL,
  `error_message` text,
  `started_at` datetime DEFAULT NULL,
  `completed_at` datetime DEFAULT NULL,
  `stopped_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `template_id` (`template_id`),
  KEY `deployed_by` (`deployed_by`),
  KEY `idx_deployment_env` (`environment_id`),
  KEY `idx_deployment_status` (`status`),
  CONSTRAINT `client_deployments_ibfk_1` FOREIGN KEY (`environment_id`) REFERENCES `client_environments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `client_deployments_ibfk_2` FOREIGN KEY (`template_id`) REFERENCES `deployment_templates` (`id`) ON DELETE SET NULL,
  CONSTRAINT `client_deployments_ibfk_3` FOREIGN KEY (`deployed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_deployments`
--

LOCK TABLES `client_deployments` WRITE;
/*!40000 ALTER TABLE `client_deployments` DISABLE KEYS */;
INSERT INTO `client_deployments` VALUES (1,1,8,'laravel-application-973508',NULL,'version: \"3.8\"\nservices:\n  app:\n    image: php:8.2-fpm\n    restart: always\n    volumes:\n      - ./src:/var/www/html\n    depends_on:\n      - db\n  nginx:\n    image: nginx:alpine\n    restart: always\n    ports:\n      - \"${PORT:-80}:80\"\n    volumes:\n      - ./src:/var/www/html\n      - ./nginx.conf:/etc/nginx/conf.d/default.conf\n    depends_on:\n      - app\n  db:\n    image: mysql:8.0\n    restart: always\n    environment:\n      MYSQL_DATABASE: ${DB_NAME:-laravel}\n      MYSQL_USER: ${DB_USER:-laravel}\n      MYSQL_PASSWORD: ${DB_PASSWORD:-password}\n      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD:-rootpassword}\n    volumes:\n      - db_data:/var/lib/mysql\nvolumes:\n  db_data:','{\"MYSQL_PASSWORD\": \"admin@123#\"}','pending',2,NULL,'2026-01-01 17:53:45',NULL,NULL,'2026-01-01 12:53:45','2026-01-01 12:53:45'),(2,1,8,'mikj',NULL,'version: \"3.8\"\r\nservices:\r\n  app:\r\n    image: php:8.2-fpm\r\n    restart: always\r\n    volumes:\r\n      - ./src:/var/www/html\r\n    depends_on:\r\n      - db\r\n  nginx:\r\n    image: nginx:alpine\r\n    restart: always\r\n    ports:\r\n      - \"${PORT:-80}:80\"\r\n    volumes:\r\n      - ./src:/var/www/html\r\n      - ./nginx.conf:/etc/nginx/conf.d/default.conf\r\n    depends_on:\r\n      - app\r\n  db:\r\n    image: mysql:8.0\r\n    restart: always\r\n    environment:\r\n      MYSQL_DATABASE: ${DB_NAME:-laravel}\r\n      MYSQL_USER: ${DB_USER:-laravel}\r\n      MYSQL_PASSWORD: ${DB_PASSWORD:-password}\r\n      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD:-rootpassword}\r\n    volumes:\r\n      - db_data:/var/lib/mysql\r\nvolumes:\r\n  db_data:','{}','pending',1,NULL,NULL,NULL,NULL,'2026-01-02 05:37:14','2026-01-02 05:37:14'),(3,1,NULL,'promethus',NULL,'version: \'3.8\'\r\n\r\nservices:\r\n  # Prometheus - Metrics Collection\r\n  prometheus:\r\n    image: prom/prometheus:latest\r\n    container_name: prometheus\r\n    restart: unless-stopped\r\n    ports:\r\n      - \"9090:9090\"\r\n    volumes:\r\n      - ./prometheus/prometheus.yml:/etc/prometheus/prometheus.yml\r\n      - prometheus_data:/prometheus\r\n    command:\r\n      - \'--config.file=/etc/prometheus/prometheus.yml\'\r\n      - \'--storage.tsdb.path=/prometheus\'\r\n      - \'--web.console.libraries=/etc/prometheus/console_libraries\'\r\n      - \'--web.console.templates=/etc/prometheus/consoles\'\r\n      - \'--storage.tsdb.retention.time=200h\'\r\n      - \'--web.enable-lifecycle\'\r\n    networks:\r\n      - monitoring\r\n\r\n  # Grafana - Visualization Dashboard\r\n  grafana:\r\n    image: grafana/grafana:latest\r\n    container_name: grafana\r\n    restart: unless-stopped\r\n    ports:\r\n      - \"3001:3000\"\r\n    environment:\r\n      - GF_SECURITY_ADMIN_USER=admin\r\n      - GF_SECURITY_ADMIN_PASSWORD=admin123\r\n      - GF_INSTALL_PLUGINS=grafana-piechart-panel\r\n    volumes:\r\n      - grafana_data:/var/lib/grafana\r\n      - ./grafana/provisioning:/etc/grafana/provisioning\r\n    networks:\r\n      - monitoring\r\n\r\n  # Node Exporter - Host Metrics\r\n  node-exporter:\r\n    image: prom/node-exporter:latest\r\n    container_name: node-exporter\r\n    restart: unless-stopped\r\n    ports:\r\n      - \"9100:9100\"\r\n    volumes:\r\n      - /proc:/host/proc:ro\r\n      - /sys:/host/sys:ro\r\n      - /:/rootfs:ro\r\n    command:\r\n      - \'--path.procfs=/host/proc\'\r\n      - \'--path.rootfs=/rootfs\'\r\n      - \'--path.sysfs=/host/sys\'\r\n      - \'--collector.filesystem.mount-points-exclude=^/(sys|proc|dev|host|etc)($$|/)\'\r\n    networks:\r\n      - monitoring\r\n\r\n  # cAdvisor - Container Metrics\r\n  cadvisor:\r\n    image: gcr.io/cadvisor/cadvisor:latest\r\n    container_name: cadvisor\r\n    restart: unless-stopped\r\n    ports:\r\n      - \"8080:8080\"\r\n    volumes:\r\n      - /:/rootfs:ro\r\n      - /var/run:/var/run:ro\r\n      - /sys:/sys:ro\r\n      - /var/lib/docker/:/var/lib/docker:ro\r\n      - /dev/disk/:/dev/disk:ro\r\n    networks:\r\n      - monitoring\r\n\r\nvolumes:\r\n  prometheus_data:\r\n  grafana_data:\r\n\r\nnetworks:\r\n  monitoring:\r\n    driver: bridge','{}','pending',1,NULL,NULL,NULL,NULL,'2026-01-03 20:14:51','2026-01-03 20:14:51'),(4,1,39,'wordpress-143177',NULL,'version: \"3.8\"\nservices:\n  wordpress:\n    image: wordpress:latest\n    ports:\n      - \"8080:80\"\n    environment:\n      WORDPRESS_DB_HOST: db\n      WORDPRESS_DB_USER: ${DB_USER}\n      WORDPRESS_DB_PASSWORD: ${DB_PASSWORD}\n      WORDPRESS_DB_NAME: wordpress\n    volumes:\n      - wordpress_data:/var/www/html\n  db:\n    image: mysql:5.7\n    environment:\n      MYSQL_DATABASE: wordpress\n      MYSQL_USER: ${DB_USER}\n      MYSQL_PASSWORD: ${DB_PASSWORD}\n      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD}\n    volumes:\n      - db_data:/var/lib/mysql\nvolumes:\n  wordpress_data:\n  db_data:','{}','pending',2,NULL,'2026-01-04 03:42:29',NULL,NULL,'2026-01-03 22:42:29','2026-01-03 22:42:29');
/*!40000 ALTER TABLE `client_deployments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_docker_assignments`
--

DROP TABLE IF EXISTS `client_docker_assignments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_docker_assignments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `client_id` int NOT NULL,
  `package_id` int NOT NULL,
  `environment_id` int DEFAULT NULL,
  `custom_resources` json DEFAULT NULL,
  `billing_cycle` enum('monthly','yearly') COLLATE utf8mb4_unicode_ci DEFAULT 'monthly',
  `next_billing_date` date DEFAULT NULL,
  `amount` decimal(10,2) DEFAULT '0.00',
  `status` enum('pending','provisioning','active','suspended','cancelled','deleted') COLLATE utf8mb4_unicode_ci DEFAULT 'pending',
  `status_message` text COLLATE utf8mb4_unicode_ci,
  `last_activity_at` timestamp NULL DEFAULT NULL,
  `provisioned_at` timestamp NULL DEFAULT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `created_by` (`created_by`),
  KEY `idx_client` (`client_id`),
  KEY `idx_status` (`status`),
  KEY `idx_package` (`package_id`),
  CONSTRAINT `client_docker_assignments_ibfk_1` FOREIGN KEY (`client_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `client_docker_assignments_ibfk_2` FOREIGN KEY (`package_id`) REFERENCES `docker_hosting_packages` (`id`),
  CONSTRAINT `client_docker_assignments_ibfk_3` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_docker_assignments`
--

LOCK TABLES `client_docker_assignments` WRITE;
/*!40000 ALTER TABLE `client_docker_assignments` DISABLE KEYS */;
INSERT INTO `client_docker_assignments` VALUES (1,2,1,NULL,NULL,'monthly','2026-02-01',5.99,'deleted','Cancelled by admin',NULL,'2026-01-01 18:50:30',NULL,'2026-01-01 18:44:47','2026-01-02 10:25:44',1);
/*!40000 ALTER TABLE `client_docker_assignments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_docker_usage_logs`
--

DROP TABLE IF EXISTS `client_docker_usage_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_docker_usage_logs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `assignment_id` int NOT NULL,
  `cpu_usage_percent` decimal(5,2) DEFAULT '0.00',
  `memory_usage_mb` int DEFAULT '0',
  `storage_usage_mb` int DEFAULT '0',
  `bandwidth_usage_mb` bigint DEFAULT '0',
  `container_count` int DEFAULT '0',
  `cpu_limit` int DEFAULT NULL,
  `memory_limit_mb` int DEFAULT NULL,
  `storage_limit_mb` int DEFAULT NULL,
  `recorded_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_assignment_time` (`assignment_id`,`recorded_at`),
  CONSTRAINT `client_docker_usage_logs_ibfk_1` FOREIGN KEY (`assignment_id`) REFERENCES `client_docker_assignments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_docker_usage_logs`
--

LOCK TABLES `client_docker_usage_logs` WRITE;
/*!40000 ALTER TABLE `client_docker_usage_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_docker_usage_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_environments`
--

DROP TABLE IF EXISTS `client_environments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_environments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `client_id` int NOT NULL,
  `environment_name` varchar(100) NOT NULL,
  `environment_type` enum('development','staging','production') DEFAULT 'development',
  `portainer_endpoint_id` int DEFAULT NULL,
  `portainer_user_id` int DEFAULT NULL,
  `portainer_team_id` int DEFAULT NULL,
  `portainer_stack_ids` json DEFAULT NULL,
  `grafana_org_id` int DEFAULT NULL,
  `grafana_user_id` int DEFAULT NULL,
  `grafana_folder_uid` varchar(50) DEFAULT NULL,
  `cpu_limit` varchar(20) DEFAULT '2',
  `memory_limit` varchar(20) DEFAULT '2G',
  `storage_limit` varchar(20) DEFAULT '10G',
  `container_limit` int DEFAULT '10',
  `status` enum('active','suspended','pending','deleted') DEFAULT 'pending',
  `notes` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_client_env` (`client_id`,`environment_name`),
  KEY `idx_client_env_status` (`status`),
  KEY `idx_client_env_client` (`client_id`),
  CONSTRAINT `client_environments_ibfk_1` FOREIGN KEY (`client_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_environments`
--

LOCK TABLES `client_environments` WRITE;
/*!40000 ALTER TABLE `client_environments` DISABLE KEYS */;
INSERT INTO `client_environments` VALUES (1,2,'test','development',1,NULL,NULL,NULL,NULL,NULL,NULL,'2','6G','100G',10,'active','','2025-12-24 10:15:58','2026-01-03 22:43:55');
/*!40000 ALTER TABLE `client_environments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_k8s_app_templates`
--

DROP TABLE IF EXISTS `client_k8s_app_templates`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_k8s_app_templates` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `slug` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `category` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `icon` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'fas fa-cube',
  `yaml_template` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `variables` json DEFAULT NULL,
  `min_cpu` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `min_memory` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `min_storage` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tier_restrictions` json DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `is_featured` tinyint(1) DEFAULT '0',
  `usage_count` int DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  KEY `idx_category` (`category`),
  KEY `idx_active` (`is_active`)
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_k8s_app_templates`
--

LOCK TABLES `client_k8s_app_templates` WRITE;
/*!40000 ALTER TABLE `client_k8s_app_templates` DISABLE KEYS */;
INSERT INTO `client_k8s_app_templates` VALUES (1,'Nginx Web Server','nginx','Simple Nginx web server deployment','Web','fas fa-server','apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: {{REPLICAS}}\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}\n    spec:\n      containers:\n      - name: nginx\n        image: nginx:{{VERSION}}\n        ports:\n        - containerPort: 80\n        resources:\n          requests:\n            cpu: \"100m\"\n            memory: \"128Mi\"\n          limits:\n            cpu: \"500m\"\n            memory: \"256Mi\"\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}\n  ports:\n  - port: 80\n    targetPort: 80\n  type: ClusterIP','[{\"name\": \"APP_NAME\", \"label\": \"Application Name\", \"default\": \"nginx-app\", \"required\": true}, {\"name\": \"REPLICAS\", \"label\": \"Replicas\", \"default\": \"1\", \"required\": true}, {\"name\": \"VERSION\", \"label\": \"Nginx Version\", \"default\": \"latest\", \"required\": false}]','100m','128Mi',NULL,NULL,1,1,0,'2025-12-27 13:01:05','2025-12-27 13:01:05'),(2,'Node.js Application','nodejs','Node.js application with environment variables','Backend','fab fa-node-js','apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: {{REPLICAS}}\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}\n    spec:\n      containers:\n      - name: nodejs\n        image: {{IMAGE}}\n        ports:\n        - containerPort: {{PORT}}\n        env:\n        - name: NODE_ENV\n          value: \"production\"\n        - name: PORT\n          value: \"{{PORT}}\"\n        resources:\n          requests:\n            cpu: \"200m\"\n            memory: \"256Mi\"\n          limits:\n            cpu: \"1000m\"\n            memory: \"512Mi\"\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}\n  ports:\n  - port: {{PORT}}\n    targetPort: {{PORT}}\n  type: ClusterIP','[{\"name\": \"APP_NAME\", \"label\": \"Application Name\", \"default\": \"nodejs-app\", \"required\": true}, {\"name\": \"IMAGE\", \"label\": \"Docker Image\", \"default\": \"node:18-alpine\", \"required\": true}, {\"name\": \"PORT\", \"label\": \"Port\", \"default\": \"3000\", \"required\": true}, {\"name\": \"REPLICAS\", \"label\": \"Replicas\", \"default\": \"1\", \"required\": true}]','200m','256Mi',NULL,NULL,1,1,0,'2025-12-27 13:01:05','2025-12-27 13:01:05'),(3,'MySQL Database','mysql','MySQL database with persistent storage','Database','fas fa-database','apiVersion: v1\nkind: PersistentVolumeClaim\nmetadata:\n  name: {{APP_NAME}}-pvc\n  namespace: {{NAMESPACE}}\nspec:\n  accessModes:\n  - ReadWriteOnce\n  resources:\n    requests:\n      storage: {{STORAGE_SIZE}}\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}\n    spec:\n      containers:\n      - name: mysql\n        image: mysql:{{VERSION}}\n        env:\n        - name: MYSQL_ROOT_PASSWORD\n          value: \"{{ROOT_PASSWORD}}\"\n        - name: MYSQL_DATABASE\n          value: \"{{DATABASE_NAME}}\"\n        ports:\n        - containerPort: 3306\n        volumeMounts:\n        - name: mysql-data\n          mountPath: /var/lib/mysql\n        resources:\n          requests:\n            cpu: \"500m\"\n            memory: \"512Mi\"\n          limits:\n            cpu: \"1000m\"\n            memory: \"1Gi\"\n      volumes:\n      - name: mysql-data\n        persistentVolumeClaim:\n          claimName: {{APP_NAME}}-pvc\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}\n  ports:\n  - port: 3306\n    targetPort: 3306\n  type: ClusterIP','[{\"name\": \"APP_NAME\", \"label\": \"Application Name\", \"default\": \"mysql\", \"required\": true}, {\"name\": \"VERSION\", \"label\": \"MySQL Version\", \"default\": \"8.0\", \"required\": true}, {\"name\": \"ROOT_PASSWORD\", \"type\": \"password\", \"label\": \"Root Password\", \"default\": \"\", \"required\": true}, {\"name\": \"DATABASE_NAME\", \"label\": \"Database Name\", \"default\": \"mydb\", \"required\": true}, {\"name\": \"STORAGE_SIZE\", \"label\": \"Storage Size\", \"default\": \"5Gi\", \"required\": true}]','500m','512Mi',NULL,NULL,1,1,0,'2025-12-27 13:01:05','2025-12-27 13:01:05'),(4,'Redis Cache','redis','High-performance in-memory cache and data store','Cache','fas fa-memory','apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}\n    spec:\n      containers:\n      - name: redis\n        image: redis:{{VERSION}}\n        ports:\n        - containerPort: 6379\n        resources:\n          requests:\n            cpu: \"100m\"\n            memory: \"128Mi\"\n          limits:\n            cpu: \"500m\"\n            memory: \"256Mi\"\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}\n  ports:\n  - port: 6379\n    targetPort: 6379\n  type: ClusterIP','[{\"name\": \"APP_NAME\", \"label\": \"Application Name\", \"default\": \"redis\", \"required\": true}, {\"name\": \"VERSION\", \"label\": \"Redis Version\", \"default\": \"7-alpine\", \"required\": false}]','100m','128Mi',NULL,NULL,1,0,0,'2025-12-27 13:01:05','2025-12-27 19:13:04'),(6,'PostgreSQL Database','postgresql','Advanced open-source relational database','Database','fas fa-database','apiVersion: v1\nkind: PersistentVolumeClaim\nmetadata:\n  name: {{APP_NAME}}-pvc\n  namespace: {{NAMESPACE}}\nspec:\n  accessModes:\n  - ReadWriteOnce\n  resources:\n    requests:\n      storage: {{STORAGE_SIZE}}\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}\n    spec:\n      containers:\n      - name: postgres\n        image: postgres:{{VERSION}}\n        env:\n        - name: POSTGRES_USER\n          value: \"{{DB_USER}}\"\n        - name: POSTGRES_PASSWORD\n          value: \"{{DB_PASSWORD}}\"\n        - name: POSTGRES_DB\n          value: \"{{DB_NAME}}\"\n        ports:\n        - containerPort: 5432\n        volumeMounts:\n        - name: postgres-data\n          mountPath: /var/lib/postgresql/data\n        resources:\n          requests:\n            cpu: \"250m\"\n            memory: \"256Mi\"\n          limits:\n            cpu: \"1000m\"\n            memory: \"512Mi\"\n      volumes:\n      - name: postgres-data\n        persistentVolumeClaim:\n          claimName: {{APP_NAME}}-pvc\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}\n  ports:\n  - port: 5432\n    targetPort: 5432\n  type: ClusterIP','[{\"name\": \"APP_NAME\", \"label\": \"Application Name\", \"default\": \"postgres\", \"required\": true}, {\"name\": \"VERSION\", \"label\": \"PostgreSQL Version\", \"default\": \"15-alpine\", \"required\": false}, {\"name\": \"DB_USER\", \"label\": \"Database User\", \"default\": \"admin\", \"required\": true}, {\"name\": \"DB_PASSWORD\", \"type\": \"password\", \"label\": \"Database Password\", \"default\": \"postgres123\", \"required\": true}, {\"name\": \"DB_NAME\", \"label\": \"Database Name\", \"default\": \"mydb\", \"required\": true}, {\"name\": \"STORAGE_SIZE\", \"label\": \"Storage Size\", \"default\": \"5Gi\", \"required\": true}]','250m','256Mi',NULL,NULL,1,1,0,'2025-12-27 19:13:04','2025-12-27 19:13:04'),(7,'MongoDB Database','mongodb','NoSQL document database for modern applications','Database','fas fa-leaf','apiVersion: v1\nkind: PersistentVolumeClaim\nmetadata:\n  name: {{APP_NAME}}-pvc\n  namespace: {{NAMESPACE}}\nspec:\n  accessModes:\n  - ReadWriteOnce\n  resources:\n    requests:\n      storage: {{STORAGE_SIZE}}\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}\n    spec:\n      containers:\n      - name: mongodb\n        image: mongo:{{VERSION}}\n        env:\n        - name: MONGO_INITDB_ROOT_USERNAME\n          value: \"{{MONGO_USER}}\"\n        - name: MONGO_INITDB_ROOT_PASSWORD\n          value: \"{{MONGO_PASSWORD}}\"\n        ports:\n        - containerPort: 27017\n        volumeMounts:\n        - name: mongo-data\n          mountPath: /data/db\n        resources:\n          requests:\n            cpu: \"250m\"\n            memory: \"256Mi\"\n          limits:\n            cpu: \"1000m\"\n            memory: \"512Mi\"\n      volumes:\n      - name: mongo-data\n        persistentVolumeClaim:\n          claimName: {{APP_NAME}}-pvc\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}\n  ports:\n  - port: 27017\n    targetPort: 27017\n  type: ClusterIP','[{\"name\": \"APP_NAME\", \"label\": \"Application Name\", \"default\": \"mongodb\", \"required\": true}, {\"name\": \"VERSION\", \"label\": \"MongoDB Version\", \"default\": \"6\", \"required\": false}, {\"name\": \"MONGO_USER\", \"label\": \"Root Username\", \"default\": \"admin\", \"required\": true}, {\"name\": \"MONGO_PASSWORD\", \"type\": \"password\", \"label\": \"Root Password\", \"default\": \"mongo123\", \"required\": true}, {\"name\": \"STORAGE_SIZE\", \"label\": \"Storage Size\", \"default\": \"5Gi\", \"required\": true}]','250m','256Mi',NULL,NULL,1,1,0,'2025-12-27 19:13:04','2025-12-27 19:13:04'),(8,'WordPress','wordpress','Popular CMS with MySQL database included','CMS','fab fa-wordpress','apiVersion: v1\nkind: PersistentVolumeClaim\nmetadata:\n  name: {{APP_NAME}}-mysql-pvc\n  namespace: {{NAMESPACE}}\nspec:\n  accessModes:\n  - ReadWriteOnce\n  resources:\n    requests:\n      storage: {{DB_STORAGE}}\n---\napiVersion: v1\nkind: PersistentVolumeClaim\nmetadata:\n  name: {{APP_NAME}}-wp-pvc\n  namespace: {{NAMESPACE}}\nspec:\n  accessModes:\n  - ReadWriteOnce\n  resources:\n    requests:\n      storage: {{WP_STORAGE}}\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}-mysql\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}-mysql\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}-mysql\n    spec:\n      containers:\n      - name: mysql\n        image: mysql:8.0\n        env:\n        - name: MYSQL_ROOT_PASSWORD\n          value: \"{{MYSQL_ROOT_PASSWORD}}\"\n        - name: MYSQL_DATABASE\n          value: \"wordpress\"\n        - name: MYSQL_USER\n          value: \"wordpress\"\n        - name: MYSQL_PASSWORD\n          value: \"{{MYSQL_PASSWORD}}\"\n        ports:\n        - containerPort: 3306\n        volumeMounts:\n        - name: mysql-data\n          mountPath: /var/lib/mysql\n        resources:\n          requests:\n            cpu: \"250m\"\n            memory: \"256Mi\"\n          limits:\n            cpu: \"500m\"\n            memory: \"512Mi\"\n      volumes:\n      - name: mysql-data\n        persistentVolumeClaim:\n          claimName: {{APP_NAME}}-mysql-pvc\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-mysql-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}-mysql\n  ports:\n  - port: 3306\n    targetPort: 3306\n  type: ClusterIP\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}\n    spec:\n      containers:\n      - name: wordpress\n        image: wordpress:{{VERSION}}\n        env:\n        - name: WORDPRESS_DB_HOST\n          value: \"{{APP_NAME}}-mysql-svc\"\n        - name: WORDPRESS_DB_USER\n          value: \"wordpress\"\n        - name: WORDPRESS_DB_PASSWORD\n          value: \"{{MYSQL_PASSWORD}}\"\n        - name: WORDPRESS_DB_NAME\n          value: \"wordpress\"\n        ports:\n        - containerPort: 80\n        volumeMounts:\n        - name: wp-content\n          mountPath: /var/www/html/wp-content\n        resources:\n          requests:\n            cpu: \"200m\"\n            memory: \"256Mi\"\n          limits:\n            cpu: \"500m\"\n            memory: \"512Mi\"\n      volumes:\n      - name: wp-content\n        persistentVolumeClaim:\n          claimName: {{APP_NAME}}-wp-pvc\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}\n  ports:\n  - port: 80\n    targetPort: 80\n  type: ClusterIP','[{\"name\": \"APP_NAME\", \"label\": \"Application Name\", \"default\": \"wordpress\", \"required\": true}, {\"name\": \"VERSION\", \"label\": \"WordPress Version\", \"default\": \"latest\", \"required\": false}, {\"name\": \"MYSQL_ROOT_PASSWORD\", \"type\": \"password\", \"label\": \"MySQL Root Password\", \"default\": \"rootpass123\", \"required\": true}, {\"name\": \"MYSQL_PASSWORD\", \"type\": \"password\", \"label\": \"WordPress DB Password\", \"default\": \"wppass123\", \"required\": true}, {\"name\": \"DB_STORAGE\", \"label\": \"Database Storage\", \"default\": \"5Gi\", \"required\": true}, {\"name\": \"WP_STORAGE\", \"label\": \"WordPress Storage\", \"default\": \"5Gi\", \"required\": true}]','500m','512Mi',NULL,NULL,1,1,0,'2025-12-27 19:13:04','2025-12-27 19:13:04'),(9,'Python Flask App','flask','Python Flask web application','Backend','fab fa-python','apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: {{REPLICAS}}\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}\n    spec:\n      containers:\n      - name: flask\n        image: {{IMAGE}}\n        ports:\n        - containerPort: {{PORT}}\n        env:\n        - name: FLASK_ENV\n          value: \"production\"\n        - name: PORT\n          value: \"{{PORT}}\"\n        resources:\n          requests:\n            cpu: \"100m\"\n            memory: \"128Mi\"\n          limits:\n            cpu: \"500m\"\n            memory: \"256Mi\"\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}\n  ports:\n  - port: {{PORT}}\n    targetPort: {{PORT}}\n  type: ClusterIP','[{\"name\": \"APP_NAME\", \"label\": \"Application Name\", \"default\": \"flask-app\", \"required\": true}, {\"name\": \"IMAGE\", \"label\": \"Docker Image\", \"default\": \"python:3.11-slim\", \"required\": true}, {\"name\": \"PORT\", \"label\": \"Port\", \"default\": \"5000\", \"required\": true}, {\"name\": \"REPLICAS\", \"label\": \"Replicas\", \"default\": \"1\", \"required\": true}]','100m','128Mi',NULL,NULL,1,0,0,'2025-12-27 19:13:04','2025-12-27 19:13:04'),(10,'RabbitMQ','rabbitmq','Message broker for distributed systems','Messaging','fas fa-envelope','apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}\n    spec:\n      containers:\n      - name: rabbitmq\n        image: rabbitmq:{{VERSION}}-management\n        env:\n        - name: RABBITMQ_DEFAULT_USER\n          value: \"{{RABBITMQ_USER}}\"\n        - name: RABBITMQ_DEFAULT_PASS\n          value: \"{{RABBITMQ_PASS}}\"\n        ports:\n        - containerPort: 5672\n          name: amqp\n        - containerPort: 15672\n          name: management\n        resources:\n          requests:\n            cpu: \"200m\"\n            memory: \"256Mi\"\n          limits:\n            cpu: \"500m\"\n            memory: \"512Mi\"\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}\n  ports:\n  - port: 5672\n    targetPort: 5672\n    name: amqp\n  - port: 15672\n    targetPort: 15672\n    name: management\n  type: ClusterIP','[{\"name\": \"APP_NAME\", \"label\": \"Application Name\", \"default\": \"rabbitmq\", \"required\": true}, {\"name\": \"VERSION\", \"label\": \"RabbitMQ Version\", \"default\": \"3.12\", \"required\": false}, {\"name\": \"RABBITMQ_USER\", \"label\": \"Username\", \"default\": \"admin\", \"required\": true}, {\"name\": \"RABBITMQ_PASS\", \"type\": \"password\", \"label\": \"Password\", \"default\": \"rabbit123\", \"required\": true}]','200m','256Mi',NULL,NULL,1,0,0,'2025-12-27 19:13:04','2025-12-27 19:13:04'),(11,'Elasticsearch','elasticsearch','Distributed search and analytics engine','Search','fas fa-search','apiVersion: v1\nkind: PersistentVolumeClaim\nmetadata:\n  name: {{APP_NAME}}-pvc\n  namespace: {{NAMESPACE}}\nspec:\n  accessModes:\n  - ReadWriteOnce\n  resources:\n    requests:\n      storage: {{STORAGE_SIZE}}\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}\n    spec:\n      containers:\n      - name: elasticsearch\n        image: docker.elastic.co/elasticsearch/elasticsearch:{{VERSION}}\n        env:\n        - name: discovery.type\n          value: single-node\n        - name: ES_JAVA_OPTS\n          value: \"-Xms512m -Xmx512m\"\n        - name: xpack.security.enabled\n          value: \"false\"\n        ports:\n        - containerPort: 9200\n        - containerPort: 9300\n        volumeMounts:\n        - name: es-data\n          mountPath: /usr/share/elasticsearch/data\n        resources:\n          requests:\n            cpu: \"500m\"\n            memory: \"1Gi\"\n          limits:\n            cpu: \"1000m\"\n            memory: \"2Gi\"\n      volumes:\n      - name: es-data\n        persistentVolumeClaim:\n          claimName: {{APP_NAME}}-pvc\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}\n  ports:\n  - port: 9200\n    targetPort: 9200\n    name: http\n  - port: 9300\n    targetPort: 9300\n    name: transport\n  type: ClusterIP','[{\"name\": \"APP_NAME\", \"label\": \"Application Name\", \"default\": \"elasticsearch\", \"required\": true}, {\"name\": \"VERSION\", \"label\": \"Elasticsearch Version\", \"default\": \"8.11.0\", \"required\": false}, {\"name\": \"STORAGE_SIZE\", \"label\": \"Storage Size\", \"default\": \"10Gi\", \"required\": true}]','500m','1Gi',NULL,NULL,1,0,0,'2025-12-27 19:13:04','2025-12-27 19:13:04'),(12,'Grafana','grafana','Metrics visualization and dashboards','Monitoring','fas fa-chart-line','apiVersion: v1\nkind: PersistentVolumeClaim\nmetadata:\n  name: {{APP_NAME}}-pvc\n  namespace: {{NAMESPACE}}\nspec:\n  accessModes:\n  - ReadWriteOnce\n  resources:\n    requests:\n      storage: 1Gi\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}\n    spec:\n      securityContext:\n        fsGroup: 472\n      containers:\n      - name: grafana\n        image: grafana/grafana:{{VERSION}}\n        env:\n        - name: GF_SECURITY_ADMIN_USER\n          value: \"{{ADMIN_USER}}\"\n        - name: GF_SECURITY_ADMIN_PASSWORD\n          value: \"{{ADMIN_PASSWORD}}\"\n        ports:\n        - containerPort: 3000\n        volumeMounts:\n        - name: grafana-data\n          mountPath: /var/lib/grafana\n        resources:\n          requests:\n            cpu: \"100m\"\n            memory: \"128Mi\"\n          limits:\n            cpu: \"500m\"\n            memory: \"256Mi\"\n      volumes:\n      - name: grafana-data\n        persistentVolumeClaim:\n          claimName: {{APP_NAME}}-pvc\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}\n  ports:\n  - port: 3000\n    targetPort: 3000\n  type: ClusterIP','[{\"name\": \"APP_NAME\", \"label\": \"Application Name\", \"default\": \"grafana\", \"required\": true}, {\"name\": \"VERSION\", \"label\": \"Grafana Version\", \"default\": \"latest\", \"required\": false}, {\"name\": \"ADMIN_USER\", \"label\": \"Admin Username\", \"default\": \"admin\", \"required\": true}, {\"name\": \"ADMIN_PASSWORD\", \"type\": \"password\", \"label\": \"Admin Password\", \"default\": \"admin123\", \"required\": true}]','100m','128Mi',NULL,NULL,1,0,0,'2025-12-27 19:13:04','2025-12-27 19:13:04'),(13,'MinIO Object Storage','minio','S3-compatible object storage server','Storage','fas fa-cloud','apiVersion: v1\nkind: PersistentVolumeClaim\nmetadata:\n  name: {{APP_NAME}}-pvc\n  namespace: {{NAMESPACE}}\nspec:\n  accessModes:\n  - ReadWriteOnce\n  resources:\n    requests:\n      storage: {{STORAGE_SIZE}}\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}\n    spec:\n      containers:\n      - name: minio\n        image: minio/minio:{{VERSION}}\n        args:\n        - server\n        - /data\n        - --console-address\n        - \":9001\"\n        env:\n        - name: MINIO_ROOT_USER\n          value: \"{{ACCESS_KEY}}\"\n        - name: MINIO_ROOT_PASSWORD\n          value: \"{{SECRET_KEY}}\"\n        ports:\n        - containerPort: 9000\n          name: api\n        - containerPort: 9001\n          name: console\n        volumeMounts:\n        - name: minio-data\n          mountPath: /data\n        resources:\n          requests:\n            cpu: \"200m\"\n            memory: \"256Mi\"\n          limits:\n            cpu: \"500m\"\n            memory: \"512Mi\"\n      volumes:\n      - name: minio-data\n        persistentVolumeClaim:\n          claimName: {{APP_NAME}}-pvc\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}\n  ports:\n  - port: 9000\n    targetPort: 9000\n    name: api\n  - port: 9001\n    targetPort: 9001\n    name: console\n  type: ClusterIP','[{\"name\": \"APP_NAME\", \"label\": \"Application Name\", \"default\": \"minio\", \"required\": true}, {\"name\": \"VERSION\", \"label\": \"MinIO Version\", \"default\": \"latest\", \"required\": false}, {\"name\": \"ACCESS_KEY\", \"label\": \"Access Key\", \"default\": \"minioadmin\", \"required\": true}, {\"name\": \"SECRET_KEY\", \"type\": \"password\", \"label\": \"Secret Key\", \"default\": \"minioadmin123\", \"required\": true}, {\"name\": \"STORAGE_SIZE\", \"label\": \"Storage Size\", \"default\": \"10Gi\", \"required\": true}]','200m','256Mi',NULL,NULL,1,0,0,'2025-12-27 19:13:04','2025-12-27 19:13:04'),(14,'Apache Kafka','kafka','Distributed event streaming platform','Messaging','fas fa-stream','apiVersion: v1\nkind: PersistentVolumeClaim\nmetadata:\n  name: {{APP_NAME}}-zk-pvc\n  namespace: {{NAMESPACE}}\nspec:\n  accessModes:\n  - ReadWriteOnce\n  resources:\n    requests:\n      storage: 1Gi\n---\napiVersion: v1\nkind: PersistentVolumeClaim\nmetadata:\n  name: {{APP_NAME}}-pvc\n  namespace: {{NAMESPACE}}\nspec:\n  accessModes:\n  - ReadWriteOnce\n  resources:\n    requests:\n      storage: {{STORAGE_SIZE}}\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}-zookeeper\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}-zookeeper\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}-zookeeper\n    spec:\n      containers:\n      - name: zookeeper\n        image: confluentinc/cp-zookeeper:{{VERSION}}\n        env:\n        - name: ZOOKEEPER_CLIENT_PORT\n          value: \"2181\"\n        - name: ZOOKEEPER_TICK_TIME\n          value: \"2000\"\n        ports:\n        - containerPort: 2181\n        volumeMounts:\n        - name: zk-data\n          mountPath: /var/lib/zookeeper\n        resources:\n          requests:\n            cpu: \"100m\"\n            memory: \"256Mi\"\n          limits:\n            cpu: \"500m\"\n            memory: \"512Mi\"\n      volumes:\n      - name: zk-data\n        persistentVolumeClaim:\n          claimName: {{APP_NAME}}-zk-pvc\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-zookeeper-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}-zookeeper\n  ports:\n  - port: 2181\n    targetPort: 2181\n  type: ClusterIP\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}\n    spec:\n      containers:\n      - name: kafka\n        image: confluentinc/cp-kafka:{{VERSION}}\n        env:\n        - name: KAFKA_BROKER_ID\n          value: \"1\"\n        - name: KAFKA_ZOOKEEPER_CONNECT\n          value: \"{{APP_NAME}}-zookeeper-svc:2181\"\n        - name: KAFKA_ADVERTISED_LISTENERS\n          value: \"PLAINTEXT://{{APP_NAME}}-svc:9092\"\n        - name: KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR\n          value: \"1\"\n        ports:\n        - containerPort: 9092\n        volumeMounts:\n        - name: kafka-data\n          mountPath: /var/lib/kafka\n        resources:\n          requests:\n            cpu: \"250m\"\n            memory: \"512Mi\"\n          limits:\n            cpu: \"1000m\"\n            memory: \"1Gi\"\n      volumes:\n      - name: kafka-data\n        persistentVolumeClaim:\n          claimName: {{APP_NAME}}-pvc\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}\n  ports:\n  - port: 9092\n    targetPort: 9092\n  type: ClusterIP','[{\"name\": \"APP_NAME\", \"label\": \"Application Name\", \"default\": \"kafka\", \"required\": true}, {\"name\": \"VERSION\", \"label\": \"Confluent Version\", \"default\": \"7.5.0\", \"required\": false}, {\"name\": \"STORAGE_SIZE\", \"label\": \"Kafka Storage\", \"default\": \"5Gi\", \"required\": true}]','500m','768Mi',NULL,NULL,1,0,0,'2025-12-27 19:13:04','2025-12-27 19:13:04'),(15,'Static Website','static-site','Simple static website hosting with Nginx','Web','fas fa-globe','apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: {{APP_NAME}}-html\n  namespace: {{NAMESPACE}}\ndata:\n  index.html: |\n    <!DOCTYPE html>\n    <html>\n    <head>\n      <title>{{SITE_TITLE}}</title>\n      <style>\n        body { font-family: Arial, sans-serif; margin: 40px; text-align: center; }\n        h1 { color: #333; }\n      </style>\n    </head>\n    <body>\n      <h1>Welcome to {{SITE_TITLE}}</h1>\n      <p>Your static website is running on Kubernetes!</p>\n    </body>\n    </html>\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{APP_NAME}}\n  namespace: {{NAMESPACE}}\nspec:\n  replicas: {{REPLICAS}}\n  selector:\n    matchLabels:\n      app: {{APP_NAME}}\n  template:\n    metadata:\n      labels:\n        app: {{APP_NAME}}\n    spec:\n      containers:\n      - name: nginx\n        image: nginx:alpine\n        ports:\n        - containerPort: 80\n        volumeMounts:\n        - name: html\n          mountPath: /usr/share/nginx/html\n        resources:\n          requests:\n            cpu: \"50m\"\n            memory: \"64Mi\"\n          limits:\n            cpu: \"200m\"\n            memory: \"128Mi\"\n      volumes:\n      - name: html\n        configMap:\n          name: {{APP_NAME}}-html\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{APP_NAME}}-svc\n  namespace: {{NAMESPACE}}\nspec:\n  selector:\n    app: {{APP_NAME}}\n  ports:\n  - port: 80\n    targetPort: 80\n  type: ClusterIP','[{\"name\": \"APP_NAME\", \"label\": \"Application Name\", \"default\": \"my-website\", \"required\": true}, {\"name\": \"SITE_TITLE\", \"label\": \"Site Title\", \"default\": \"My Website\", \"required\": true}, {\"name\": \"REPLICAS\", \"label\": \"Replicas\", \"default\": \"2\", \"required\": false}]','50m','64Mi',NULL,NULL,1,1,0,'2025-12-27 19:13:04','2025-12-27 19:13:04');
/*!40000 ALTER TABLE `client_k8s_app_templates` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_k8s_assignments`
--

DROP TABLE IF EXISTS `client_k8s_assignments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_k8s_assignments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `client_id` int NOT NULL,
  `tier_id` int NOT NULL,
  `assignment_type` enum('shared_namespace','dedicated_cluster') COLLATE utf8mb4_unicode_ci NOT NULL,
  `cluster_id` int DEFAULT NULL,
  `namespace_name` varchar(253) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `dedicated_cluster_id` int DEFAULT NULL,
  `custom_quotas` json DEFAULT NULL,
  `service_account_name` varchar(253) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `service_account_token_encrypted` text COLLATE utf8mb4_unicode_ci,
  `role_type` enum('namespace_admin','namespace_developer','namespace_viewer') COLLATE utf8mb4_unicode_ci DEFAULT 'namespace_admin',
  `kubeconfig_encrypted` text COLLATE utf8mb4_unicode_ci,
  `oauth_enabled` tinyint(1) DEFAULT '0',
  `oauth_provider` enum('google','github','azure_ad') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `oauth_token_encrypted` text COLLATE utf8mb4_unicode_ci,
  `oauth_refresh_token_encrypted` text COLLATE utf8mb4_unicode_ci,
  `oauth_token_expires_at` timestamp NULL DEFAULT NULL,
  `status` enum('pending','provisioning','active','suspended','deleted') COLLATE utf8mb4_unicode_ci DEFAULT 'pending',
  `status_message` text COLLATE utf8mb4_unicode_ci,
  `last_activity_at` timestamp NULL DEFAULT NULL,
  `provisioned_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_client_namespace` (`cluster_id`,`namespace_name`),
  KEY `tier_id` (`tier_id`),
  KEY `dedicated_cluster_id` (`dedicated_cluster_id`),
  KEY `idx_client` (`client_id`),
  KEY `idx_status` (`status`),
  KEY `idx_type` (`assignment_type`),
  CONSTRAINT `client_k8s_assignments_ibfk_1` FOREIGN KEY (`client_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `client_k8s_assignments_ibfk_2` FOREIGN KEY (`tier_id`) REFERENCES `k8s_hosting_tiers` (`id`),
  CONSTRAINT `client_k8s_assignments_ibfk_3` FOREIGN KEY (`cluster_id`) REFERENCES `selfhosted_k8s_clusters` (`id`) ON DELETE SET NULL,
  CONSTRAINT `client_k8s_assignments_ibfk_4` FOREIGN KEY (`dedicated_cluster_id`) REFERENCES `selfhosted_k8s_clusters` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_k8s_assignments`
--

LOCK TABLES `client_k8s_assignments` WRITE;
/*!40000 ALTER TABLE `client_k8s_assignments` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_k8s_assignments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_k8s_backup_schedules`
--

DROP TABLE IF EXISTS `client_k8s_backup_schedules`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_k8s_backup_schedules` (
  `id` int NOT NULL AUTO_INCREMENT,
  `assignment_id` int NOT NULL,
  `schedule_type` enum('daily','weekly','monthly') COLLATE utf8mb4_unicode_ci DEFAULT 'daily',
  `schedule_time` time DEFAULT '02:00:00',
  `schedule_day` int DEFAULT NULL,
  `retention_count` int DEFAULT '7',
  `is_active` tinyint(1) DEFAULT '1',
  `last_run` timestamp NULL DEFAULT NULL,
  `next_run` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_assignment` (`assignment_id`),
  CONSTRAINT `client_k8s_backup_schedules_ibfk_1` FOREIGN KEY (`assignment_id`) REFERENCES `client_k8s_assignments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_k8s_backup_schedules`
--

LOCK TABLES `client_k8s_backup_schedules` WRITE;
/*!40000 ALTER TABLE `client_k8s_backup_schedules` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_k8s_backup_schedules` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_k8s_backups`
--

DROP TABLE IF EXISTS `client_k8s_backups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_k8s_backups` (
  `id` int NOT NULL AUTO_INCREMENT,
  `assignment_id` int NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `backup_type` enum('manual','scheduled','pre_update') COLLATE utf8mb4_unicode_ci DEFAULT 'manual',
  `backup_data` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `resources_count` json DEFAULT NULL,
  `size_bytes` bigint DEFAULT '0',
  `status` enum('pending','completed','failed','restoring') COLLATE utf8mb4_unicode_ci DEFAULT 'pending',
  `error_message` text COLLATE utf8mb4_unicode_ci,
  `created_by` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `created_by` (`created_by`),
  KEY `idx_assignment` (`assignment_id`),
  KEY `idx_status` (`status`),
  KEY `idx_created` (`created_at`),
  CONSTRAINT `client_k8s_backups_ibfk_1` FOREIGN KEY (`assignment_id`) REFERENCES `client_k8s_assignments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `client_k8s_backups_ibfk_2` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_k8s_backups`
--

LOCK TABLES `client_k8s_backups` WRITE;
/*!40000 ALTER TABLE `client_k8s_backups` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_k8s_backups` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_k8s_deployments`
--

DROP TABLE IF EXISTS `client_k8s_deployments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_k8s_deployments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `assignment_id` int NOT NULL,
  `deployment_name` varchar(253) COLLATE utf8mb4_unicode_ci NOT NULL,
  `deployment_type` enum('template','yaml','helm') COLLATE utf8mb4_unicode_ci DEFAULT 'yaml',
  `template_id` int DEFAULT NULL,
  `yaml_content` longtext COLLATE utf8mb4_unicode_ci,
  `applied_variables` json DEFAULT NULL,
  `status` enum('pending','applying','running','failed','deleted') COLLATE utf8mb4_unicode_ci DEFAULT 'pending',
  `error_message` text COLLATE utf8mb4_unicode_ci,
  `resources_created` json DEFAULT NULL,
  `deployed_by` int DEFAULT NULL,
  `deployed_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `template_id` (`template_id`),
  KEY `deployed_by` (`deployed_by`),
  KEY `idx_assignment` (`assignment_id`),
  KEY `idx_status` (`status`),
  CONSTRAINT `client_k8s_deployments_ibfk_1` FOREIGN KEY (`assignment_id`) REFERENCES `client_k8s_assignments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `client_k8s_deployments_ibfk_2` FOREIGN KEY (`template_id`) REFERENCES `client_k8s_app_templates` (`id`) ON DELETE SET NULL,
  CONSTRAINT `client_k8s_deployments_ibfk_3` FOREIGN KEY (`deployed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_k8s_deployments`
--

LOCK TABLES `client_k8s_deployments` WRITE;
/*!40000 ALTER TABLE `client_k8s_deployments` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_k8s_deployments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_k8s_restore_logs`
--

DROP TABLE IF EXISTS `client_k8s_restore_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_k8s_restore_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `backup_id` int NOT NULL,
  `assignment_id` int NOT NULL,
  `resources_restored` json DEFAULT NULL,
  `status` enum('pending','in_progress','completed','failed') COLLATE utf8mb4_unicode_ci DEFAULT 'pending',
  `error_message` text COLLATE utf8mb4_unicode_ci,
  `restored_by` int DEFAULT NULL,
  `started_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `completed_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `restored_by` (`restored_by`),
  KEY `idx_backup` (`backup_id`),
  KEY `idx_assignment` (`assignment_id`),
  CONSTRAINT `client_k8s_restore_logs_ibfk_1` FOREIGN KEY (`backup_id`) REFERENCES `client_k8s_backups` (`id`) ON DELETE CASCADE,
  CONSTRAINT `client_k8s_restore_logs_ibfk_2` FOREIGN KEY (`assignment_id`) REFERENCES `client_k8s_assignments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `client_k8s_restore_logs_ibfk_3` FOREIGN KEY (`restored_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_k8s_restore_logs`
--

LOCK TABLES `client_k8s_restore_logs` WRITE;
/*!40000 ALTER TABLE `client_k8s_restore_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_k8s_restore_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_k8s_usage_logs`
--

DROP TABLE IF EXISTS `client_k8s_usage_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_k8s_usage_logs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `assignment_id` int NOT NULL,
  `cpu_usage_millicores` int DEFAULT '0',
  `memory_usage_bytes` bigint DEFAULT '0',
  `storage_usage_bytes` bigint DEFAULT '0',
  `pod_count` int DEFAULT '0',
  `service_count` int DEFAULT '0',
  `cpu_limit_millicores` int DEFAULT NULL,
  `memory_limit_bytes` bigint DEFAULT NULL,
  `storage_limit_bytes` bigint DEFAULT NULL,
  `cpu_percent` decimal(5,2) DEFAULT '0.00',
  `memory_percent` decimal(5,2) DEFAULT '0.00',
  `storage_percent` decimal(5,2) DEFAULT '0.00',
  `recorded_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_assignment_time` (`assignment_id`,`recorded_at`),
  CONSTRAINT `client_k8s_usage_logs_ibfk_1` FOREIGN KEY (`assignment_id`) REFERENCES `client_k8s_assignments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_k8s_usage_logs`
--

LOCK TABLES `client_k8s_usage_logs` WRITE;
/*!40000 ALTER TABLE `client_k8s_usage_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_k8s_usage_logs` ENABLE KEYS */;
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
  `health_status` enum('online','offline','degraded','unknown') DEFAULT 'unknown',
  `last_health_check` timestamp NULL DEFAULT NULL,
  `avg_response_time` int DEFAULT NULL COMMENT 'Average response time in ms',
  `uptime_percentage` decimal(5,2) DEFAULT NULL,
  `health_check_enabled` tinyint(1) DEFAULT '1',
  `health_check_interval` int DEFAULT '5' COMMENT 'Check interval in minutes',
  PRIMARY KEY (`id`),
  KEY `idx_servers_user` (`user_id`),
  KEY `idx_servers_status` (`status`),
  CONSTRAINT `client_servers_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_servers`
--

LOCK TABLES `client_servers` WRITE;
/*!40000 ALTER TABLE `client_servers` DISABLE KEYS */;
INSERT INTO `client_servers` VALUES (8,1,'test2',NULL,'cloud','18.212.211.203','18.212.211.203',22,'ubuntu','2379cfc705b33e29eb212212bd1510e1ff09d52b26c5eb6798a5681959310c3d',NULL,'password','Ubuntu','active','2026-01-03 18:47:00',2,NULL,'2025-12-25 16:29:12','2026-01-04 07:42:08','online','2026-01-04 07:42:08',439,NULL,1,5);
/*!40000 ALTER TABLE `client_servers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `container_registries`
--

DROP TABLE IF EXISTS `container_registries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `container_registries` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `type` enum('dockerhub','harbor','gcr','ecr','acr','gitlab','ghcr','custom') NOT NULL DEFAULT 'dockerhub',
  `url` varchar(500) DEFAULT NULL,
  `username` varchar(255) DEFAULT NULL,
  `password_encrypted` text,
  `access_token` text,
  `dockerhub_namespace` varchar(255) DEFAULT NULL,
  `harbor_project` varchar(255) DEFAULT NULL,
  `aws_region` varchar(50) DEFAULT NULL,
  `aws_account_id` varchar(50) DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `is_default` tinyint(1) DEFAULT '0',
  `status` enum('connected','disconnected','error') DEFAULT 'disconnected',
  `last_check` timestamp NULL DEFAULT NULL,
  `error_message` text,
  `repositories_count` int DEFAULT '0',
  `images_count` int DEFAULT '0',
  `total_size_bytes` bigint DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_registry` (`type`,`url`,`username`),
  KEY `idx_type` (`type`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `container_registries`
--

LOCK TABLES `container_registries` WRITE;
/*!40000 ALTER TABLE `container_registries` DISABLE KEYS */;
/*!40000 ALTER TABLE `container_registries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `departments`
--

DROP TABLE IF EXISTS `departments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `departments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `slug` varchar(100) NOT NULL,
  `email` varchar(255) NOT NULL,
  `description` text,
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `imap_host` varchar(255) DEFAULT NULL,
  `imap_port` int DEFAULT '993',
  `imap_secure` tinyint(1) DEFAULT '1',
  `smtp_host` varchar(255) DEFAULT NULL,
  `smtp_port` int DEFAULT '465',
  `smtp_secure` tinyint(1) DEFAULT '1',
  `email_password` varchar(500) DEFAULT NULL COMMENT 'Encrypted password',
  `auto_fetch` tinyint(1) DEFAULT '0',
  `fetch_interval` int DEFAULT '5' COMMENT 'Fetch interval in minutes',
  `last_fetch` timestamp NULL DEFAULT NULL,
  `email_signature` text,
  `ticket_count` int DEFAULT '0',
  `open_ticket_count` int DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `departments`
--

LOCK TABLES `departments` WRITE;
/*!40000 ALTER TABLE `departments` DISABLE KEYS */;
INSERT INTO `departments` VALUES (1,'Support','support','support@code0.space','Technical support and general inquiries',1,'2025-12-25 17:45:40','2025-12-25 17:45:40',NULL,993,1,NULL,465,1,NULL,0,5,NULL,NULL,0,0),(2,'Sales','sales','sales@code0.space','Sales inquiries and quotes',1,'2025-12-25 17:45:40','2025-12-25 17:45:40',NULL,993,1,NULL,465,1,NULL,0,5,NULL,NULL,0,0),(3,'Info','info','info@code0.space','General information requests',1,'2025-12-25 17:45:40','2025-12-25 17:45:40',NULL,993,1,NULL,465,1,NULL,0,5,NULL,NULL,0,0);
/*!40000 ALTER TABLE `departments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `deployment_templates`
--

DROP TABLE IF EXISTS `deployment_templates`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `deployment_templates` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `slug` varchar(100) NOT NULL,
  `description` text,
  `category` varchar(50) DEFAULT NULL,
  `docker_compose` longtext NOT NULL,
  `environment_variables` json DEFAULT NULL,
  `required_resources` json DEFAULT NULL,
  `icon` varchar(50) DEFAULT 'fas fa-cube',
  `documentation_url` varchar(255) DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `is_featured` tinyint(1) DEFAULT '0',
  `usage_count` int DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` timestamp NULL DEFAULT NULL,
  `deleted_by` int DEFAULT NULL,
  `is_official` tinyint(1) DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_template_slug` (`slug`),
  KEY `idx_template_category` (`category`),
  KEY `idx_template_active` (`is_active`),
  KEY `idx_template_deleted` (`deleted_at`)
) ENGINE=InnoDB AUTO_INCREMENT=49 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `deployment_templates`
--

LOCK TABLES `deployment_templates` WRITE;
/*!40000 ALTER TABLE `deployment_templates` DISABLE KEYS */;
INSERT INTO `deployment_templates` VALUES (1,'WordPress','wordpress','WordPress CMS with MySQL database','CMS','version: \"3.8\"\nservices:\n  wordpress:\n    image: wordpress:latest\n    restart: always\n    ports:\n      - \"${PORT:-8080}:80\"\n    environment:\n      WORDPRESS_DB_HOST: db\n      WORDPRESS_DB_USER: wordpress\n      WORDPRESS_DB_PASSWORD: ${DB_PASSWORD:-wordpress}\n      WORDPRESS_DB_NAME: wordpress\n    volumes:\n      - wordpress_data:/var/www/html\n    depends_on:\n      - db\n  db:\n    image: mysql:5.7\n    restart: always\n    environment:\n      MYSQL_DATABASE: wordpress\n      MYSQL_USER: wordpress\n      MYSQL_PASSWORD: ${DB_PASSWORD:-wordpress}\n      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD:-rootpassword}\n    volumes:\n      - db_data:/var/lib/mysql\nvolumes:\n  wordpress_data:\n  db_data:',NULL,NULL,'fab fa-wordpress',NULL,1,1,0,'2025-12-24 09:56:09','2025-12-24 09:56:09',NULL,NULL,0),(2,'Node.js Application','nodejs','Node.js application with PM2 process manager','Backend','version: \"3.8\"\nservices:\n  app:\n    image: node:18-alpine\n    restart: always\n    working_dir: /app\n    ports:\n      - \"${PORT:-3000}:3000\"\n    environment:\n      NODE_ENV: ${NODE_ENV:-production}\n    volumes:\n      - ./app:/app\n    command: sh -c \"npm install && npm start\"',NULL,NULL,'fab fa-node-js',NULL,1,1,0,'2025-12-24 09:56:09','2025-12-24 09:56:09',NULL,NULL,0),(3,'MySQL Database','mysql','Standalone MySQL 8.0 database server','Database','version: \"3.8\"\nservices:\n  mysql:\n    image: mysql:8.0\n    restart: always\n    ports:\n      - \"${PORT:-3306}:3306\"\n    environment:\n      MYSQL_ROOT_PASSWORD: ${ROOT_PASSWORD:-rootpassword}\n      MYSQL_DATABASE: ${DB_NAME:-mydb}\n      MYSQL_USER: ${DB_USER:-user}\n      MYSQL_PASSWORD: ${DB_PASSWORD:-password}\n    volumes:\n      - mysql_data:/var/lib/mysql\n    command: --default-authentication-plugin=mysql_native_password\nvolumes:\n  mysql_data:',NULL,NULL,'fas fa-database',NULL,1,0,0,'2025-12-24 09:56:09','2025-12-24 09:56:09',NULL,NULL,0),(4,'PostgreSQL Database','postgresql','PostgreSQL 15 database server','Database','version: \"3.8\"\nservices:\n  postgres:\n    image: postgres:15-alpine\n    restart: always\n    ports:\n      - \"${PORT:-5432}:5432\"\n    environment:\n      POSTGRES_DB: ${DB_NAME:-mydb}\n      POSTGRES_USER: ${DB_USER:-postgres}\n      POSTGRES_PASSWORD: ${DB_PASSWORD:-password}\n    volumes:\n      - postgres_data:/var/lib/postgresql/data\nvolumes:\n  postgres_data:',NULL,NULL,'fas fa-database',NULL,1,0,0,'2025-12-24 09:56:09','2025-12-24 09:56:09',NULL,NULL,0),(5,'Redis Cache','redis','Redis in-memory cache and message broker','Cache','version: \"3.8\"\nservices:\n  redis:\n    image: redis:7-alpine\n    restart: always\n    ports:\n      - \"${PORT:-6379}:6379\"\n    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD:-}\n    volumes:\n      - redis_data:/data\nvolumes:\n  redis_data:',NULL,NULL,'fas fa-bolt',NULL,1,0,0,'2025-12-24 09:56:09','2025-12-24 09:56:09',NULL,NULL,0),(6,'Nginx Web Server','nginx','Nginx web server and reverse proxy','Web Server','version: \"3.8\"\nservices:\n  nginx:\n    image: nginx:alpine\n    restart: always\n    ports:\n      - \"${HTTP_PORT:-80}:80\"\n      - \"${HTTPS_PORT:-443}:443\"\n    volumes:\n      - ./html:/usr/share/nginx/html:ro\n      - ./nginx.conf:/etc/nginx/nginx.conf:ro\n      - ./certs:/etc/nginx/certs:ro',NULL,NULL,'fas fa-server',NULL,1,0,0,'2025-12-24 09:56:09','2025-12-24 09:56:09',NULL,NULL,0),(7,'MongoDB','mongodb','MongoDB NoSQL database','Database','version: \"3.8\"\nservices:\n  mongodb:\n    image: mongo:6\n    restart: always\n    ports:\n      - \"${PORT:-27017}:27017\"\n    environment:\n      MONGO_INITDB_ROOT_USERNAME: ${MONGO_USER:-admin}\n      MONGO_INITDB_ROOT_PASSWORD: ${MONGO_PASSWORD:-password}\n    volumes:\n      - mongodb_data:/data/db\nvolumes:\n  mongodb_data:',NULL,NULL,'fas fa-leaf',NULL,1,0,0,'2025-12-24 09:56:09','2025-12-24 09:56:09',NULL,NULL,0),(8,'Laravel Application','laravel','Laravel PHP application with Nginx and MySQL','Backend','version: \"3.8\"\nservices:\n  app:\n    image: php:8.2-fpm\n    restart: always\n    volumes:\n      - ./src:/var/www/html\n    depends_on:\n      - db\n  nginx:\n    image: nginx:alpine\n    restart: always\n    ports:\n      - \"${PORT:-80}:80\"\n    volumes:\n      - ./src:/var/www/html\n      - ./nginx.conf:/etc/nginx/conf.d/default.conf\n    depends_on:\n      - app\n  db:\n    image: mysql:8.0\n    restart: always\n    environment:\n      MYSQL_DATABASE: ${DB_NAME:-laravel}\n      MYSQL_USER: ${DB_USER:-laravel}\n      MYSQL_PASSWORD: ${DB_PASSWORD:-password}\n      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD:-rootpassword}\n    volumes:\n      - db_data:/var/lib/mysql\nvolumes:\n  db_data:',NULL,NULL,'fab fa-laravel',NULL,1,1,1,'2025-12-24 09:56:09','2026-01-01 12:53:45',NULL,NULL,0),(10,'React Application','react','React.js frontend application with Nginx','Frontend','version: \"3.8\"\nservices:\n  app:\n    image: node:18-alpine\n    working_dir: /app\n    volumes:\n      - ./app:/app\n    command: sh -c \"npm install && npm run build\"\n  nginx:\n    image: nginx:alpine\n    restart: always\n    ports:\n      - \"${PORT:-80}:80\"\n    volumes:\n      - ./app/build:/usr/share/nginx/html:ro\n    depends_on:\n      - app',NULL,NULL,'fab fa-react',NULL,1,1,0,'2025-12-24 10:17:33','2025-12-24 10:17:33',NULL,NULL,0),(11,'Vue.js Application','vuejs','Vue.js frontend application with Nginx','Frontend','version: \"3.8\"\nservices:\n  app:\n    image: node:18-alpine\n    working_dir: /app\n    volumes:\n      - ./app:/app\n    command: sh -c \"npm install && npm run build\"\n  nginx:\n    image: nginx:alpine\n    restart: always\n    ports:\n      - \"${PORT:-80}:80\"\n    volumes:\n      - ./app/dist:/usr/share/nginx/html:ro\n    depends_on:\n      - app',NULL,NULL,'fab fa-vuejs',NULL,1,0,0,'2025-12-24 10:17:33','2025-12-24 10:17:33',NULL,NULL,0),(12,'Next.js Application','nextjs','Next.js full-stack React framework','Frontend','version: \"3.8\"\nservices:\n  app:\n    image: node:18-alpine\n    restart: always\n    working_dir: /app\n    ports:\n      - \"${PORT:-3000}:3000\"\n    environment:\n      - NODE_ENV=${NODE_ENV:-production}\n    volumes:\n      - ./app:/app\n    command: sh -c \"npm install && npm run build && npm start\"',NULL,NULL,'fab fa-react',NULL,1,1,0,'2025-12-24 10:17:33','2025-12-24 10:17:33',NULL,NULL,0),(13,'Express.js API','expressjs','Express.js REST API with MongoDB','Backend','version: \"3.8\"\nservices:\n  api:\n    image: node:18-alpine\n    restart: always\n    working_dir: /app\n    ports:\n      - \"${PORT:-3000}:3000\"\n    environment:\n      - NODE_ENV=${NODE_ENV:-production}\n      - MONGODB_URI=mongodb://mongo:27017/${DB_NAME:-express}\n    volumes:\n      - ./app:/app\n    command: sh -c \"npm install && npm start\"\n    depends_on:\n      - mongo\n  mongo:\n    image: mongo:6\n    restart: always\n    volumes:\n      - mongo_data:/data/db\nvolumes:\n  mongo_data:',NULL,NULL,'fab fa-node-js',NULL,1,0,0,'2025-12-24 10:17:33','2025-12-24 10:17:33',NULL,NULL,0),(14,'FastAPI Application','fastapi','FastAPI Python backend with PostgreSQL','Backend','version: \"3.8\"\nservices:\n  api:\n    image: python:3.11-slim\n    restart: always\n    working_dir: /app\n    ports:\n      - \"${PORT:-8000}:8000\"\n    environment:\n      - DATABASE_URL=postgresql://postgres:${DB_PASSWORD:-postgres}@db:5432/${DB_NAME:-fastapi}\n    volumes:\n      - ./app:/app\n    command: sh -c \"pip install -r requirements.txt && uvicorn main:app --host 0.0.0.0 --port 8000\"\n    depends_on:\n      - db\n  db:\n    image: postgres:15-alpine\n    restart: always\n    environment:\n      POSTGRES_DB: ${DB_NAME:-fastapi}\n      POSTGRES_PASSWORD: ${DB_PASSWORD:-postgres}\n    volumes:\n      - postgres_data:/var/lib/postgresql/data\nvolumes:\n  postgres_data:',NULL,NULL,'fab fa-python',NULL,1,0,0,'2025-12-24 10:17:33','2025-12-24 10:17:33',NULL,NULL,0),(15,'Ghost CMS','ghost','Ghost publishing platform for blogs','CMS','version: \"3.8\"\nservices:\n  ghost:\n    image: ghost:5-alpine\n    restart: always\n    ports:\n      - \"${PORT:-2368}:2368\"\n    environment:\n      url: ${SITE_URL:-http://localhost:2368}\n      database__client: mysql\n      database__connection__host: db\n      database__connection__user: ghost\n      database__connection__password: ${DB_PASSWORD:-ghostpass}\n      database__connection__database: ghost\n    volumes:\n      - ghost_content:/var/lib/ghost/content\n    depends_on:\n      - db\n  db:\n    image: mysql:8.0\n    restart: always\n    environment:\n      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD:-rootpass}\n      MYSQL_DATABASE: ghost\n      MYSQL_USER: ghost\n      MYSQL_PASSWORD: ${DB_PASSWORD:-ghostpass}\n    volumes:\n      - mysql_data:/var/lib/mysql\nvolumes:\n  ghost_content:\n  mysql_data:',NULL,NULL,'fas fa-ghost',NULL,1,0,0,'2025-12-24 10:17:33','2025-12-24 10:17:33',NULL,NULL,0),(16,'Strapi CMS','strapi','Strapi headless CMS with PostgreSQL','CMS','version: \"3.8\"\nservices:\n  strapi:\n    image: strapi/strapi:latest\n    restart: always\n    ports:\n      - \"${PORT:-1337}:1337\"\n    environment:\n      DATABASE_CLIENT: postgres\n      DATABASE_HOST: db\n      DATABASE_PORT: 5432\n      DATABASE_NAME: ${DB_NAME:-strapi}\n      DATABASE_USERNAME: ${DB_USER:-strapi}\n      DATABASE_PASSWORD: ${DB_PASSWORD:-strapi}\n    volumes:\n      - strapi_data:/srv/app\n    depends_on:\n      - db\n  db:\n    image: postgres:15-alpine\n    restart: always\n    environment:\n      POSTGRES_DB: ${DB_NAME:-strapi}\n      POSTGRES_USER: ${DB_USER:-strapi}\n      POSTGRES_PASSWORD: ${DB_PASSWORD:-strapi}\n    volumes:\n      - postgres_data:/var/lib/postgresql/data\nvolumes:\n  strapi_data:\n  postgres_data:',NULL,NULL,'fas fa-feather',NULL,1,0,0,'2025-12-24 10:17:33','2025-12-24 10:17:33',NULL,NULL,0),(17,'MinIO Object Storage','minio','S3-compatible object storage','Storage','version: \"3.8\"\nservices:\n  minio:\n    image: minio/minio:latest\n    restart: always\n    ports:\n      - \"${API_PORT:-9000}:9000\"\n      - \"${CONSOLE_PORT:-9001}:9001\"\n    environment:\n      MINIO_ROOT_USER: ${MINIO_USER:-minioadmin}\n      MINIO_ROOT_PASSWORD: ${MINIO_PASSWORD:-minioadmin}\n    volumes:\n      - minio_data:/data\n    command: server /data --console-address \":9001\"\nvolumes:\n  minio_data:',NULL,NULL,'fas fa-box',NULL,1,0,0,'2025-12-24 10:17:33','2025-12-24 10:17:33',NULL,NULL,0),(18,'RabbitMQ','rabbitmq','Message broker for microservices','Message Queue','version: \"3.8\"\nservices:\n  rabbitmq:\n    image: rabbitmq:3-management-alpine\n    restart: always\n    ports:\n      - \"${AMQP_PORT:-5672}:5672\"\n      - \"${MANAGEMENT_PORT:-15672}:15672\"\n    environment:\n      RABBITMQ_DEFAULT_USER: ${RABBITMQ_USER:-admin}\n      RABBITMQ_DEFAULT_PASS: ${RABBITMQ_PASSWORD:-admin}\n    volumes:\n      - rabbitmq_data:/var/lib/rabbitmq\nvolumes:\n  rabbitmq_data:',NULL,NULL,'fas fa-envelope',NULL,1,0,0,'2025-12-24 10:17:33','2025-12-24 10:17:33',NULL,NULL,0),(19,'Elasticsearch','elasticsearch','Search and analytics engine','Database','version: \"3.8\"\nservices:\n  elasticsearch:\n    image: elasticsearch:8.11.0\n    restart: always\n    ports:\n      - \"${PORT:-9200}:9200\"\n    environment:\n      - discovery.type=single-node\n      - xpack.security.enabled=false\n      - \"ES_JAVA_OPTS=-Xms512m -Xmx512m\"\n    volumes:\n      - es_data:/usr/share/elasticsearch/data\nvolumes:\n  es_data:',NULL,NULL,'fas fa-search',NULL,1,0,0,'2025-12-24 10:17:33','2025-12-24 10:17:33',NULL,NULL,0),(20,'Grafana Dashboard','grafana','Observability and monitoring dashboard','Monitoring','version: \"3.8\"\nservices:\n  grafana:\n    image: grafana/grafana:latest\n    restart: always\n    ports:\n      - \"${PORT:-3000}:3000\"\n    environment:\n      - GF_SECURITY_ADMIN_USER=${ADMIN_USER:-admin}\n      - GF_SECURITY_ADMIN_PASSWORD=${ADMIN_PASSWORD:-admin}\n    volumes:\n      - grafana_data:/var/lib/grafana\nvolumes:\n  grafana_data:',NULL,NULL,'fas fa-chart-bar',NULL,1,0,0,'2025-12-24 10:17:33','2025-12-24 10:17:33',NULL,NULL,0),(21,'Prometheus','prometheus','Metrics collection and monitoring','Monitoring','version: \"3.8\"\nservices:\n  prometheus:\n    image: prom/prometheus:latest\n    restart: always\n    ports:\n      - \"${PORT:-9090}:9090\"\n    volumes:\n      - ./prometheus.yml:/etc/prometheus/prometheus.yml\n      - prometheus_data:/prometheus\n    command:\n      - \"--config.file=/etc/prometheus/prometheus.yml\"\n      - \"--storage.tsdb.path=/prometheus\"\nvolumes:\n  prometheus_data:',NULL,NULL,'fas fa-fire',NULL,1,0,0,'2025-12-24 10:17:33','2025-12-24 10:17:33',NULL,NULL,0),(22,'Jenkins CI/CD','jenkins','Automation server for CI/CD pipelines','DevOps','version: \"3.8\"\nservices:\n  jenkins:\n    image: jenkins/jenkins:lts\n    restart: always\n    ports:\n      - \"${HTTP_PORT:-8080}:8080\"\n      - \"${AGENT_PORT:-50000}:50000\"\n    volumes:\n      - jenkins_home:/var/jenkins_home\nvolumes:\n  jenkins_home:',NULL,NULL,'fab fa-jenkins',NULL,1,0,0,'2025-12-24 10:17:33','2025-12-24 10:17:33',NULL,NULL,0),(23,'Gitea Git Server','gitea','Lightweight self-hosted Git service','DevOps','version: \"3.8\"\nservices:\n  gitea:\n    image: gitea/gitea:latest\n    restart: always\n    ports:\n      - \"${HTTP_PORT:-3000}:3000\"\n      - \"${SSH_PORT:-222}:22\"\n    environment:\n      - USER_UID=1000\n      - USER_GID=1000\n    volumes:\n      - gitea_data:/data\nvolumes:\n  gitea_data:',NULL,NULL,'fab fa-git-alt',NULL,1,0,0,'2025-12-24 10:17:33','2025-12-24 10:17:33',NULL,NULL,0),(39,'WordPress','','Popular CMS for websites and blogs','CMS','version: \"3.8\"\nservices:\n  wordpress:\n    image: wordpress:latest\n    ports:\n      - \"8080:80\"\n    environment:\n      WORDPRESS_DB_HOST: db\n      WORDPRESS_DB_USER: ${DB_USER}\n      WORDPRESS_DB_PASSWORD: ${DB_PASSWORD}\n      WORDPRESS_DB_NAME: wordpress\n    volumes:\n      - wordpress_data:/var/www/html\n  db:\n    image: mysql:5.7\n    environment:\n      MYSQL_DATABASE: wordpress\n      MYSQL_USER: ${DB_USER}\n      MYSQL_PASSWORD: ${DB_PASSWORD}\n      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD}\n    volumes:\n      - db_data:/var/lib/mysql\nvolumes:\n  wordpress_data:\n  db_data:',NULL,NULL,'fab fa-wordpress',NULL,1,0,1,'2026-01-03 18:08:41','2026-01-03 22:42:29',NULL,NULL,1);
/*!40000 ALTER TABLE `deployment_templates` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `docker_activity_logs`
--

DROP TABLE IF EXISTS `docker_activity_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `docker_activity_logs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `assignment_id` int NOT NULL,
  `user_id` int DEFAULT NULL,
  `action` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `resource_type` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resource_name` varchar(253) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `request_data` json DEFAULT NULL,
  `response_status` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `error_message` text COLLATE utf8mb4_unicode_ci,
  `ip_address` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_agent` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_assignment` (`assignment_id`),
  KEY `idx_action` (`action`),
  KEY `idx_created` (`created_at`),
  CONSTRAINT `docker_activity_logs_ibfk_1` FOREIGN KEY (`assignment_id`) REFERENCES `client_docker_assignments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `docker_activity_logs`
--

LOCK TABLES `docker_activity_logs` WRITE;
/*!40000 ALTER TABLE `docker_activity_logs` DISABLE KEYS */;
INSERT INTO `docker_activity_logs` VALUES (1,1,1,'provision','environment',NULL,NULL,'success',NULL,NULL,NULL,'2026-01-01 18:50:30'),(2,1,1,'delete','assignment',NULL,NULL,'success',NULL,NULL,NULL,'2026-01-02 10:25:44');
/*!40000 ALTER TABLE `docker_activity_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `docker_hosting_packages`
--

DROP TABLE IF EXISTS `docker_hosting_packages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `docker_hosting_packages` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `slug` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `short_description` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `vcpu_cores` int NOT NULL DEFAULT '1',
  `ram_gb` int NOT NULL DEFAULT '2',
  `storage_gb` int NOT NULL DEFAULT '20',
  `bandwidth_tb` int NOT NULL DEFAULT '2',
  `container_limit` int NOT NULL DEFAULT '3',
  `features` json DEFAULT NULL,
  `price_monthly` decimal(10,2) NOT NULL DEFAULT '0.00',
  `price_yearly` decimal(10,2) DEFAULT NULL,
  `setup_fee` decimal(10,2) DEFAULT '0.00',
  `is_popular` tinyint(1) DEFAULT '0',
  `is_active` tinyint(1) DEFAULT '1',
  `display_order` int DEFAULT '0',
  `badge_text` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  KEY `idx_active` (`is_active`),
  KEY `idx_display_order` (`display_order`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `docker_hosting_packages`
--

LOCK TABLES `docker_hosting_packages` WRITE;
/*!40000 ALTER TABLE `docker_hosting_packages` DISABLE KEYS */;
INSERT INTO `docker_hosting_packages` VALUES (1,'Starter','starter','Perfect for small projects and learning Docker. Get started with containerization at an affordable price.','3 containers, 2GB RAM, ideal for beginners',1,2,20,2,3,'[\"3 Docker containers\", \"Basic monitoring\", \"Daily backups\", \"Community support\", \"99.5% uptime SLA\", \"Shared resources\"]',5.99,59.99,0.00,0,1,1,NULL,'2026-01-01 11:36:58','2026-01-01 11:36:58'),(2,'Developer','developer','Ideal for developers and small teams. More resources and better support for your growing projects.','6 containers, 4GB RAM, CI/CD ready',2,4,50,4,6,'[\"6 Docker containers\", \"Advanced monitoring\", \"Daily backups\", \"Email support\", \"CI/CD integration\", \"99.9% uptime SLA\", \"Docker Compose support\"]',12.99,129.99,0.00,1,1,2,'Most Popular','2026-01-01 11:36:58','2026-01-01 11:36:58'),(3,'Business','business','For growing businesses that need reliable container hosting with priority support.','12 containers, 8GB RAM, priority support',4,8,100,8,12,'[\"12 Docker containers\", \"Real-time monitoring\", \"Hourly backups\", \"Priority support\", \"CI/CD integration\", \"Custom domains\", \"SSL certificates\", \"99.95% uptime SLA\", \"Docker Swarm ready\"]',24.99,249.99,0.00,0,1,3,NULL,'2026-01-01 11:36:58','2026-01-01 11:36:58'),(4,'Enterprise','enterprise','Full-featured container hosting for enterprises with dedicated resources and 24/7 support.','25 containers, 16GB RAM, 24/7 support',8,16,200,16,25,'[\"25 Docker containers\", \"Real-time monitoring + alerts\", \"Continuous backups\", \"24/7 dedicated support\", \"CI/CD integration\", \"Custom domains (unlimited)\", \"SSL certificates\", \"Private registry\", \"Load balancing\", \"99.99% uptime SLA\", \"Docker Swarm cluster\"]',49.99,499.99,0.00,0,1,4,'Best Value','2026-01-01 11:36:58','2026-01-01 11:36:58');
/*!40000 ALTER TABLE `docker_hosting_packages` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `docker_resource_stats`
--

DROP TABLE IF EXISTS `docker_resource_stats`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `docker_resource_stats` (
  `id` int NOT NULL AUTO_INCREMENT,
  `assignment_id` int NOT NULL,
  `container_id` varchar(100) DEFAULT NULL,
  `container_name` varchar(255) DEFAULT NULL,
  `cpu_percent` decimal(5,2) DEFAULT '0.00',
  `memory_percent` decimal(5,2) DEFAULT '0.00',
  `memory_used_mb` decimal(10,2) DEFAULT '0.00',
  `memory_limit_mb` decimal(10,2) DEFAULT '0.00',
  `network_rx_mb` decimal(10,2) DEFAULT '0.00',
  `network_tx_mb` decimal(10,2) DEFAULT '0.00',
  `block_read_mb` decimal(10,2) DEFAULT '0.00',
  `block_write_mb` decimal(10,2) DEFAULT '0.00',
  `recorded_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_assignment` (`assignment_id`),
  KEY `idx_recorded` (`recorded_at`),
  KEY `idx_assignment_date` (`assignment_id`,`recorded_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `docker_resource_stats`
--

LOCK TABLES `docker_resource_stats` WRITE;
/*!40000 ALTER TABLE `docker_resource_stats` DISABLE KEYS */;
/*!40000 ALTER TABLE `docker_resource_stats` ENABLE KEYS */;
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
-- Table structure for table `ec2_instance_types`
--

DROP TABLE IF EXISTS `ec2_instance_types`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ec2_instance_types` (
  `instance_type` varchar(50) NOT NULL,
  `category` varchar(50) DEFAULT NULL,
  `vcpu` int DEFAULT NULL,
  `memory_gb` decimal(10,2) DEFAULT NULL,
  `network_performance` varchar(50) DEFAULT NULL,
  `is_recommended` tinyint(1) DEFAULT '0',
  PRIMARY KEY (`instance_type`),
  KEY `idx_category` (`category`),
  KEY `idx_recommended` (`is_recommended`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ec2_instance_types`
--

LOCK TABLES `ec2_instance_types` WRITE;
/*!40000 ALTER TABLE `ec2_instance_types` DISABLE KEYS */;
INSERT INTO `ec2_instance_types` VALUES ('c5.2xlarge','Compute Optimized',8,16.00,'Up to 10 Gbps',0),('c5.large','Compute Optimized',2,4.00,'Up to 10 Gbps',0),('c5.xlarge','Compute Optimized',4,8.00,'Up to 10 Gbps',0),('m5.2xlarge','General Purpose',8,32.00,'Up to 10 Gbps',0),('m5.4xlarge','General Purpose',16,64.00,'Up to 10 Gbps',0),('m5.large','General Purpose',2,8.00,'Up to 10 Gbps',1),('m5.xlarge','General Purpose',4,16.00,'Up to 10 Gbps',1),('r5.2xlarge','Memory Optimized',8,64.00,'Up to 10 Gbps',0),('r5.large','Memory Optimized',2,16.00,'Up to 10 Gbps',0),('r5.xlarge','Memory Optimized',4,32.00,'Up to 10 Gbps',0),('t3.2xlarge','General Purpose',8,32.00,'Moderate',0),('t3.large','General Purpose',2,8.00,'Low to Moderate',1),('t3.medium','General Purpose',2,4.00,'Low to Moderate',1),('t3.micro','General Purpose',2,1.00,'Low to Moderate',0),('t3.small','General Purpose',2,2.00,'Low to Moderate',0),('t3.xlarge','General Purpose',4,16.00,'Moderate',0);
/*!40000 ALTER TABLE `ec2_instance_types` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `eks_activity_log`
--

DROP TABLE IF EXISTS `eks_activity_log`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `eks_activity_log` (
  `id` int NOT NULL AUTO_INCREMENT,
  `aws_credential_id` int DEFAULT NULL,
  `eks_cluster_id` int DEFAULT NULL,
  `action` varchar(100) NOT NULL,
  `resource_type` varchar(50) DEFAULT NULL,
  `resource_name` varchar(100) DEFAULT NULL,
  `status` enum('started','completed','failed') DEFAULT 'started',
  `request_params` json DEFAULT NULL,
  `response_data` json DEFAULT NULL,
  `error_message` text,
  `performed_by` int DEFAULT NULL,
  `started_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `completed_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_cluster` (`eks_cluster_id`),
  KEY `idx_action` (`action`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `eks_activity_log`
--

LOCK TABLES `eks_activity_log` WRITE;
/*!40000 ALTER TABLE `eks_activity_log` DISABLE KEYS */;
/*!40000 ALTER TABLE `eks_activity_log` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `eks_addons`
--

DROP TABLE IF EXISTS `eks_addons`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `eks_addons` (
  `id` int NOT NULL AUTO_INCREMENT,
  `eks_cluster_id` int NOT NULL,
  `addon_name` varchar(100) NOT NULL,
  `addon_version` varchar(50) DEFAULT NULL,
  `status` enum('CREATING','ACTIVE','CREATE_FAILED','UPDATING','DELETING','DELETE_FAILED','DEGRADED') DEFAULT 'CREATING',
  `service_account_role_arn` varchar(255) DEFAULT NULL,
  `configuration_values` text,
  `resolve_conflicts` varchar(20) DEFAULT 'OVERWRITE',
  `health_issues` json DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_addon` (`eks_cluster_id`,`addon_name`),
  KEY `idx_status` (`status`),
  CONSTRAINT `eks_addons_ibfk_1` FOREIGN KEY (`eks_cluster_id`) REFERENCES `eks_clusters` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `eks_addons`
--

LOCK TABLES `eks_addons` WRITE;
/*!40000 ALTER TABLE `eks_addons` DISABLE KEYS */;
/*!40000 ALTER TABLE `eks_addons` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `eks_clusters`
--

DROP TABLE IF EXISTS `eks_clusters`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `eks_clusters` (
  `id` int NOT NULL AUTO_INCREMENT,
  `aws_credential_id` int NOT NULL,
  `cluster_name` varchar(100) NOT NULL,
  `cluster_arn` varchar(255) DEFAULT NULL,
  `region` varchar(50) NOT NULL,
  `kubernetes_version` varchar(20) DEFAULT NULL,
  `platform_version` varchar(50) DEFAULT NULL,
  `status` enum('CREATING','ACTIVE','DELETING','FAILED','UPDATING','PENDING') DEFAULT 'PENDING',
  `vpc_id` varchar(50) DEFAULT NULL,
  `subnet_ids` json DEFAULT NULL,
  `security_group_ids` json DEFAULT NULL,
  `cluster_security_group_id` varchar(50) DEFAULT NULL,
  `endpoint` varchar(500) DEFAULT NULL,
  `endpoint_public_access` tinyint(1) DEFAULT '1',
  `endpoint_private_access` tinyint(1) DEFAULT '0',
  `public_access_cidrs` json DEFAULT NULL,
  `certificate_authority` text,
  `oidc_issuer` varchar(500) DEFAULT NULL,
  `logging_enabled` tinyint(1) DEFAULT '0',
  `logging_types` json DEFAULT NULL,
  `encryption_config` json DEFAULT NULL,
  `role_arn` varchar(255) DEFAULT NULL,
  `tags` json DEFAULT NULL,
  `managed_by_panel` tinyint(1) DEFAULT '1',
  `created_at_aws` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_cluster` (`aws_credential_id`,`cluster_name`,`region`),
  KEY `idx_status` (`status`),
  KEY `idx_region` (`region`),
  CONSTRAINT `eks_clusters_ibfk_1` FOREIGN KEY (`aws_credential_id`) REFERENCES `aws_credentials` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `eks_clusters`
--

LOCK TABLES `eks_clusters` WRITE;
/*!40000 ALTER TABLE `eks_clusters` DISABLE KEYS */;
/*!40000 ALTER TABLE `eks_clusters` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `eks_fargate_profiles`
--

DROP TABLE IF EXISTS `eks_fargate_profiles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `eks_fargate_profiles` (
  `id` int NOT NULL AUTO_INCREMENT,
  `eks_cluster_id` int NOT NULL,
  `profile_name` varchar(100) NOT NULL,
  `profile_arn` varchar(255) DEFAULT NULL,
  `status` enum('CREATING','ACTIVE','DELETING','CREATE_FAILED','DELETE_FAILED') DEFAULT 'CREATING',
  `pod_execution_role_arn` varchar(255) DEFAULT NULL,
  `subnet_ids` json DEFAULT NULL,
  `selectors` json DEFAULT NULL,
  `tags` json DEFAULT NULL,
  `created_at_aws` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_profile` (`eks_cluster_id`,`profile_name`),
  KEY `idx_status` (`status`),
  CONSTRAINT `eks_fargate_profiles_ibfk_1` FOREIGN KEY (`eks_cluster_id`) REFERENCES `eks_clusters` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `eks_fargate_profiles`
--

LOCK TABLES `eks_fargate_profiles` WRITE;
/*!40000 ALTER TABLE `eks_fargate_profiles` DISABLE KEYS */;
/*!40000 ALTER TABLE `eks_fargate_profiles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `eks_kubernetes_versions`
--

DROP TABLE IF EXISTS `eks_kubernetes_versions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `eks_kubernetes_versions` (
  `version` varchar(10) NOT NULL,
  `is_default` tinyint(1) DEFAULT '0',
  `is_deprecated` tinyint(1) DEFAULT '0',
  `end_of_support` date DEFAULT NULL,
  PRIMARY KEY (`version`),
  KEY `idx_default` (`is_default`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `eks_kubernetes_versions`
--

LOCK TABLES `eks_kubernetes_versions` WRITE;
/*!40000 ALTER TABLE `eks_kubernetes_versions` DISABLE KEYS */;
INSERT INTO `eks_kubernetes_versions` VALUES ('1.27',0,1,NULL),('1.28',0,0,NULL),('1.29',0,0,NULL),('1.30',1,0,NULL),('1.31',0,0,NULL);
/*!40000 ALTER TABLE `eks_kubernetes_versions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `eks_node_groups`
--

DROP TABLE IF EXISTS `eks_node_groups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `eks_node_groups` (
  `id` int NOT NULL AUTO_INCREMENT,
  `eks_cluster_id` int NOT NULL,
  `nodegroup_name` varchar(100) NOT NULL,
  `nodegroup_arn` varchar(255) DEFAULT NULL,
  `status` enum('CREATING','ACTIVE','UPDATING','DELETING','CREATE_FAILED','DELETE_FAILED','DEGRADED') DEFAULT 'CREATING',
  `desired_size` int DEFAULT '2',
  `min_size` int DEFAULT '1',
  `max_size` int DEFAULT '5',
  `instance_types` json DEFAULT NULL,
  `capacity_type` enum('ON_DEMAND','SPOT') DEFAULT 'ON_DEMAND',
  `disk_size` int DEFAULT '20',
  `ami_type` varchar(50) DEFAULT 'AL2_x86_64',
  `subnet_ids` json DEFAULT NULL,
  `remote_access_sg` varchar(50) DEFAULT NULL,
  `node_role_arn` varchar(255) DEFAULT NULL,
  `labels` json DEFAULT NULL,
  `taints` json DEFAULT NULL,
  `launch_template_id` varchar(50) DEFAULT NULL,
  `launch_template_version` varchar(20) DEFAULT NULL,
  `tags` json DEFAULT NULL,
  `health_issues` json DEFAULT NULL,
  `created_at_aws` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_nodegroup` (`eks_cluster_id`,`nodegroup_name`),
  KEY `idx_status` (`status`),
  CONSTRAINT `eks_node_groups_ibfk_1` FOREIGN KEY (`eks_cluster_id`) REFERENCES `eks_clusters` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `eks_node_groups`
--

LOCK TABLES `eks_node_groups` WRITE;
/*!40000 ALTER TABLE `eks_node_groups` DISABLE KEYS */;
/*!40000 ALTER TABLE `eks_node_groups` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `email_fetch_log`
--

DROP TABLE IF EXISTS `email_fetch_log`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `email_fetch_log` (
  `id` int NOT NULL AUTO_INCREMENT,
  `email_account` varchar(255) NOT NULL,
  `email_uid` int NOT NULL,
  `email_message_id` varchar(500) DEFAULT NULL,
  `processed_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `status` enum('processed','failed','skipped') DEFAULT 'processed',
  `error_message` text,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_email` (`email_account`,`email_uid`),
  KEY `idx_message_id` (`email_message_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `email_fetch_log`
--

LOCK TABLES `email_fetch_log` WRITE;
/*!40000 ALTER TABLE `email_fetch_log` DISABLE KEYS */;
/*!40000 ALTER TABLE `email_fetch_log` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `email_settings`
--

DROP TABLE IF EXISTS `email_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `email_settings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `setting_key` varchar(100) NOT NULL,
  `setting_value` text,
  `setting_type` enum('text','password','number','boolean') DEFAULT 'text',
  `description` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `setting_key` (`setting_key`)
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `email_settings`
--

LOCK TABLES `email_settings` WRITE;
/*!40000 ALTER TABLE `email_settings` DISABLE KEYS */;
INSERT INTO `email_settings` VALUES (1,'smtp_enabled','false','boolean','Enable SMTP for sending emails','2025-12-26 04:58:54','2025-12-26 04:58:54'),(2,'smtp_host','','text','SMTP server hostname','2025-12-26 04:58:54','2025-12-26 04:58:54'),(3,'smtp_port','465','number','SMTP server port','2025-12-26 04:58:54','2025-12-26 04:58:54'),(4,'smtp_secure','true','boolean','Use SSL/TLS for SMTP','2025-12-26 04:58:54','2025-12-26 04:58:54'),(5,'smtp_user','','text','SMTP username/email','2025-12-26 04:58:54','2025-12-26 04:58:54'),(6,'smtp_pass','','password','SMTP password or app password','2025-12-26 04:58:54','2025-12-26 04:58:54'),(7,'smtp_from_email','','text','Default from email address','2025-12-26 04:58:54','2025-12-26 04:58:54'),(8,'smtp_from_name','Code0.space Support','text','Default from name','2025-12-26 04:58:54','2025-12-26 04:58:54'),(9,'imap_enabled','false','boolean','Enable IMAP for fetching emails','2025-12-26 04:58:54','2025-12-26 04:58:54'),(10,'imap_host','','text','IMAP server hostname','2025-12-26 04:58:54','2025-12-26 04:58:54'),(11,'imap_port','993','number','IMAP server port','2025-12-26 04:58:54','2025-12-26 04:58:54'),(12,'imap_secure','true','boolean','Use SSL/TLS for IMAP','2025-12-26 04:58:54','2025-12-26 04:58:54'),(13,'imap_user','','text','IMAP username/email','2025-12-26 04:58:54','2025-12-26 04:58:54'),(14,'imap_pass','','password','IMAP password or app password','2025-12-26 04:58:54','2025-12-26 04:58:54'),(15,'imap_mailbox','INBOX','text','Mailbox to fetch from','2025-12-26 04:58:54','2025-12-26 04:58:54'),(16,'imap_fetch_interval','5','number','Fetch interval in minutes (0 = manual only)','2025-12-26 04:58:54','2025-12-26 04:58:54'),(17,'email_provider','custom','text','Email provider preset (zoho, gmail, outlook, custom)','2025-12-26 04:58:54','2025-12-26 04:58:54');
/*!40000 ALTER TABLE `email_settings` ENABLE KEYS */;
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
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
-- Table structure for table `gitops_applications`
--

DROP TABLE IF EXISTS `gitops_applications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `gitops_applications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `repository_id` int NOT NULL,
  `cluster_id` int NOT NULL,
  `namespace` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT 'default',
  `path` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Path to manifests in repo',
  `sync_policy` enum('manual','auto') COLLATE utf8mb4_unicode_ci DEFAULT 'manual',
  `prune` tinyint(1) DEFAULT '0' COMMENT 'Auto-delete resources not in git',
  `self_heal` tinyint(1) DEFAULT '0' COMMENT 'Auto-revert manual changes',
  `target_revision` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT 'HEAD',
  `status` enum('synced','out-of-sync','syncing','error','unknown') COLLATE utf8mb4_unicode_ci DEFAULT 'unknown',
  `health_status` enum('healthy','degraded','progressing','suspended','missing','unknown') COLLATE utf8mb4_unicode_ci DEFAULT 'unknown',
  `sync_status_message` text COLLATE utf8mb4_unicode_ci,
  `last_synced_revision` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resources_count` int DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_repository` (`repository_id`),
  KEY `idx_cluster` (`cluster_id`),
  KEY `idx_status` (`status`),
  CONSTRAINT `gitops_applications_ibfk_1` FOREIGN KEY (`repository_id`) REFERENCES `gitops_repositories` (`id`) ON DELETE CASCADE,
  CONSTRAINT `gitops_applications_ibfk_2` FOREIGN KEY (`cluster_id`) REFERENCES `selfhosted_k8s_clusters` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `gitops_applications`
--

LOCK TABLES `gitops_applications` WRITE;
/*!40000 ALTER TABLE `gitops_applications` DISABLE KEYS */;
/*!40000 ALTER TABLE `gitops_applications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `gitops_repositories`
--

DROP TABLE IF EXISTS `gitops_repositories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `gitops_repositories` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `provider` enum('github','gitlab','bitbucket','azure-devops','custom') COLLATE utf8mb4_unicode_ci NOT NULL,
  `url` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `branch` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT 'main',
  `path` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT '/',
  `auth_type` enum('token','ssh','oauth','none') COLLATE utf8mb4_unicode_ci DEFAULT 'token',
  `auth_token` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ssh_key` text COLLATE utf8mb4_unicode_ci,
  `webhook_secret` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `webhook_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` enum('connected','error','syncing','pending') COLLATE utf8mb4_unicode_ci DEFAULT 'pending',
  `last_commit_sha` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `last_commit_message` text COLLATE utf8mb4_unicode_ci,
  `last_commit_author` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `last_synced` timestamp NULL DEFAULT NULL,
  `last_error` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_name` (`name`),
  KEY `idx_provider` (`provider`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `gitops_repositories`
--

LOCK TABLES `gitops_repositories` WRITE;
/*!40000 ALTER TABLE `gitops_repositories` DISABLE KEYS */;
/*!40000 ALTER TABLE `gitops_repositories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `gitops_sync_history`
--

DROP TABLE IF EXISTS `gitops_sync_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `gitops_sync_history` (
  `id` int NOT NULL AUTO_INCREMENT,
  `application_id` int NOT NULL,
  `revision` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `commit_message` text COLLATE utf8mb4_unicode_ci,
  `commit_author` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` enum('succeeded','failed','running','cancelled') COLLATE utf8mb4_unicode_ci NOT NULL,
  `started_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `finished_at` timestamp NULL DEFAULT NULL,
  `duration_seconds` int DEFAULT NULL,
  `resources_created` int DEFAULT '0',
  `resources_updated` int DEFAULT '0',
  `resources_deleted` int DEFAULT '0',
  `error_message` text COLLATE utf8mb4_unicode_ci,
  `manifests_applied` text COLLATE utf8mb4_unicode_ci COMMENT 'JSON list of applied manifests',
  PRIMARY KEY (`id`),
  KEY `idx_application` (`application_id`),
  KEY `idx_status` (`status`),
  KEY `idx_started` (`started_at`),
  CONSTRAINT `gitops_sync_history_ibfk_1` FOREIGN KEY (`application_id`) REFERENCES `gitops_applications` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `gitops_sync_history`
--

LOCK TABLES `gitops_sync_history` WRITE;
/*!40000 ALTER TABLE `gitops_sync_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `gitops_sync_history` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `gitops_webhooks`
--

DROP TABLE IF EXISTS `gitops_webhooks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `gitops_webhooks` (
  `id` int NOT NULL AUTO_INCREMENT,
  `repository_id` int NOT NULL,
  `event_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `payload` json DEFAULT NULL,
  `signature` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `verified` tinyint(1) DEFAULT '0',
  `processed` tinyint(1) DEFAULT '0',
  `processing_result` text COLLATE utf8mb4_unicode_ci,
  `received_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `processed_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_repository` (`repository_id`),
  KEY `idx_event` (`event_type`),
  KEY `idx_processed` (`processed`),
  CONSTRAINT `gitops_webhooks_ibfk_1` FOREIGN KEY (`repository_id`) REFERENCES `gitops_repositories` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `gitops_webhooks`
--

LOCK TABLES `gitops_webhooks` WRITE;
/*!40000 ALTER TABLE `gitops_webhooks` DISABLE KEYS */;
/*!40000 ALTER TABLE `gitops_webhooks` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `helm_charts`
--

DROP TABLE IF EXISTS `helm_charts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `helm_charts` (
  `id` int NOT NULL AUTO_INCREMENT,
  `repository_id` int NOT NULL,
  `repository_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `version` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `app_version` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `icon` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `home` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `keywords` json DEFAULT NULL,
  `maintainers` json DEFAULT NULL,
  `sources` json DEFAULT NULL,
  `all_versions` json DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_repository` (`repository_id`),
  KEY `idx_name` (`name`),
  KEY `idx_search` (`name`,`description`(100)),
  CONSTRAINT `helm_charts_ibfk_1` FOREIGN KEY (`repository_id`) REFERENCES `helm_repositories` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `helm_charts`
--

LOCK TABLES `helm_charts` WRITE;
/*!40000 ALTER TABLE `helm_charts` DISABLE KEYS */;
/*!40000 ALTER TABLE `helm_charts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `helm_release_history`
--

DROP TABLE IF EXISTS `helm_release_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `helm_release_history` (
  `id` int NOT NULL AUTO_INCREMENT,
  `release_id` int NOT NULL,
  `revision` int NOT NULL,
  `chart_version` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `values_yaml` text COLLATE utf8mb4_unicode_ci,
  `status` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_release` (`release_id`),
  KEY `idx_revision` (`revision`),
  CONSTRAINT `helm_release_history_ibfk_1` FOREIGN KEY (`release_id`) REFERENCES `helm_releases` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `helm_release_history`
--

LOCK TABLES `helm_release_history` WRITE;
/*!40000 ALTER TABLE `helm_release_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `helm_release_history` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `helm_releases`
--

DROP TABLE IF EXISTS `helm_releases`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `helm_releases` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cluster_id` int NOT NULL,
  `namespace` varchar(253) NOT NULL,
  `name` varchar(253) NOT NULL,
  `chart_name` varchar(255) DEFAULT NULL,
  `chart_version` varchar(50) DEFAULT NULL,
  `app_version` varchar(50) DEFAULT NULL,
  `repository_id` int DEFAULT NULL,
  `revision` int DEFAULT '1',
  `status` enum('deployed','failed','pending','uninstalling','superseded') DEFAULT 'pending',
  `values_yaml` longtext,
  `first_deployed` timestamp NULL DEFAULT NULL,
  `last_deployed` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_release` (`cluster_id`,`namespace`,`name`),
  KEY `repository_id` (`repository_id`),
  CONSTRAINT `helm_releases_ibfk_1` FOREIGN KEY (`cluster_id`) REFERENCES `kube_clusters` (`id`) ON DELETE CASCADE,
  CONSTRAINT `helm_releases_ibfk_2` FOREIGN KEY (`repository_id`) REFERENCES `helm_repositories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `helm_releases`
--

LOCK TABLES `helm_releases` WRITE;
/*!40000 ALTER TABLE `helm_releases` DISABLE KEYS */;
/*!40000 ALTER TABLE `helm_releases` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `helm_repositories`
--

DROP TABLE IF EXISTS `helm_repositories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `helm_repositories` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `url` varchar(500) NOT NULL,
  `description` text,
  `username` varchar(255) DEFAULT NULL,
  `password_encrypted` text,
  `is_active` tinyint(1) DEFAULT '1',
  `last_sync` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `helm_repositories`
--

LOCK TABLES `helm_repositories` WRITE;
/*!40000 ALTER TABLE `helm_repositories` DISABLE KEYS */;
INSERT INTO `helm_repositories` VALUES (1,'bitnami','https://charts.bitnami.com/bitnami','Bitnami Helm Charts',NULL,NULL,1,NULL,'2025-12-26 09:53:29','2025-12-26 09:53:29'),(2,'stable','https://charts.helm.sh/stable','Helm Stable Charts (deprecated)',NULL,NULL,1,NULL,'2025-12-26 09:53:29','2025-12-26 09:53:29'),(3,'ingress-nginx','https://kubernetes.github.io/ingress-nginx','Ingress NGINX Controller',NULL,NULL,1,NULL,'2025-12-26 09:53:29','2025-12-26 09:53:29'),(4,'jetstack','https://charts.jetstack.io','Cert-Manager and other Jetstack charts',NULL,NULL,1,NULL,'2025-12-26 09:53:29','2025-12-26 09:53:29'),(5,'prometheus-community','https://prometheus-community.github.io/helm-charts','Prometheus Community Charts',NULL,NULL,1,NULL,'2025-12-26 09:53:29','2025-12-26 09:53:29'),(6,'grafana','https://grafana.github.io/helm-charts','Grafana Helm Charts',NULL,NULL,1,NULL,'2025-12-26 09:53:29','2025-12-26 09:53:29');
/*!40000 ALTER TABLE `helm_repositories` ENABLE KEYS */;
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
  `total` decimal(10,2) GENERATED ALWAYS AS ((`amount` + ifnull(`tax`,0))) STORED,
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
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `invoices`
--

LOCK TABLES `invoices` WRITE;
/*!40000 ALTER TABLE `invoices` DISABLE KEYS */;
INSERT INTO `invoices` (`id`, `user_id`, `project_id`, `invoice_number`, `amount`, `tax`, `status`, `due_date`, `paid_date`, `payment_method`, `description`, `created_at`, `updated_at`) VALUES (1,1,NULL,'INV-1766505657010',1998.00,0.00,'unpaid','2025-12-30',NULL,NULL,NULL,'2025-12-23 16:13:47','2025-12-23 16:13:47'),(2,1,NULL,'INV-1766506452313',3996.00,0.00,'unpaid','2025-12-30',NULL,NULL,NULL,'2025-12-23 16:14:12','2025-12-23 16:14:12'),(3,2,NULL,'INV-1766507162707',2797.00,0.00,'unpaid','2025-12-30',NULL,NULL,NULL,'2025-12-23 16:26:02','2025-12-23 16:26:02');
/*!40000 ALTER TABLE `invoices` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_activity_logs`
--

DROP TABLE IF EXISTS `k8s_activity_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_activity_logs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `assignment_id` int NOT NULL,
  `user_id` int DEFAULT NULL,
  `action` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `resource_type` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resource_name` varchar(253) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `request_data` json DEFAULT NULL,
  `response_status` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `error_message` text COLLATE utf8mb4_unicode_ci,
  `ip_address` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_agent` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_assignment` (`assignment_id`),
  KEY `idx_action` (`action`),
  KEY `idx_created` (`created_at`),
  CONSTRAINT `k8s_activity_logs_ibfk_1` FOREIGN KEY (`assignment_id`) REFERENCES `client_k8s_assignments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_activity_logs`
--

LOCK TABLES `k8s_activity_logs` WRITE;
/*!40000 ALTER TABLE `k8s_activity_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_activity_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_approval_requests`
--

DROP TABLE IF EXISTS `k8s_approval_requests`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_approval_requests` (
  `id` int NOT NULL AUTO_INCREMENT,
  `workflow_id` int NOT NULL,
  `session_id` int DEFAULT NULL,
  `operation_type` varchar(100) NOT NULL,
  `operation_details` json NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text,
  `urgency` enum('low','normal','high','critical') DEFAULT 'normal',
  `status` enum('pending','approved','rejected','expired','cancelled') DEFAULT 'pending',
  `requested_by` int NOT NULL,
  `expires_at` datetime DEFAULT NULL,
  `resolved_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `workflow_id` (`workflow_id`),
  KEY `session_id` (`session_id`),
  KEY `idx_status` (`status`),
  KEY `idx_requester` (`requested_by`),
  KEY `idx_expires` (`expires_at`),
  CONSTRAINT `k8s_approval_requests_ibfk_1` FOREIGN KEY (`workflow_id`) REFERENCES `k8s_approval_workflows` (`id`) ON DELETE CASCADE,
  CONSTRAINT `k8s_approval_requests_ibfk_2` FOREIGN KEY (`session_id`) REFERENCES `k8s_warroom_sessions` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_approval_requests`
--

LOCK TABLES `k8s_approval_requests` WRITE;
/*!40000 ALTER TABLE `k8s_approval_requests` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_approval_requests` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_approval_responses`
--

DROP TABLE IF EXISTS `k8s_approval_responses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_approval_responses` (
  `id` int NOT NULL AUTO_INCREMENT,
  `request_id` int NOT NULL,
  `approver_id` int NOT NULL,
  `decision` enum('approved','rejected') NOT NULL,
  `comments` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_response` (`request_id`,`approver_id`),
  CONSTRAINT `k8s_approval_responses_ibfk_1` FOREIGN KEY (`request_id`) REFERENCES `k8s_approval_requests` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_approval_responses`
--

LOCK TABLES `k8s_approval_responses` WRITE;
/*!40000 ALTER TABLE `k8s_approval_responses` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_approval_responses` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_approval_workflows`
--

DROP TABLE IF EXISTS `k8s_approval_workflows`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_approval_workflows` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `description` text,
  `operation_type` varchar(100) NOT NULL,
  `approval_chain` json DEFAULT NULL,
  `min_approvals` int DEFAULT '1',
  `require_all` tinyint(1) DEFAULT '0',
  `timeout_hours` int DEFAULT '24',
  `auto_reject_on_timeout` tinyint(1) DEFAULT '0',
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_operation_active` (`operation_type`,`is_active`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_approval_workflows`
--

LOCK TABLES `k8s_approval_workflows` WRITE;
/*!40000 ALTER TABLE `k8s_approval_workflows` DISABLE KEYS */;
INSERT INTO `k8s_approval_workflows` VALUES (1,'Migration Start Approval','Requires approval before starting a migration','migration_start','[\"admin\"]',1,0,24,0,1,'2026-01-03 10:24:55','2026-01-03 10:24:55'),(2,'Production Rollback','Emergency rollback requires quick approval','rollback','[\"admin\"]',1,0,1,0,1,'2026-01-03 10:24:55','2026-01-03 10:24:55'),(3,'Production Deployment','Production deployments need sign-off','production_deploy','[\"admin\"]',1,0,12,0,1,'2026-01-03 10:24:55','2026-01-03 10:24:55'),(4,'Maintenance Window Extension','Extend scheduled maintenance window','maintenance_extend','[\"admin\"]',1,0,2,0,1,'2026-01-03 10:24:55','2026-01-03 10:24:55'),(5,'Database Migration','Database schema changes require approval','database_migration','[\"admin\"]',2,0,24,0,1,'2026-01-03 10:24:55','2026-01-03 10:24:55'),(6,'Critical Config Change','Changes to critical configurations','critical_config','[\"admin\"]',1,0,4,0,1,'2026-01-03 10:24:55','2026-01-03 10:24:55');
/*!40000 ALTER TABLE `k8s_approval_workflows` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_checklist_templates`
--

DROP TABLE IF EXISTS `k8s_checklist_templates`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_checklist_templates` (
  `id` int NOT NULL AUTO_INCREMENT,
  `phase` varchar(50) NOT NULL,
  `task_order` int DEFAULT '0',
  `task_title` varchar(255) NOT NULL,
  `task_description` text,
  `is_required` tinyint(1) DEFAULT '1',
  `category` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_checklist_templates`
--

LOCK TABLES `k8s_checklist_templates` WRITE;
/*!40000 ALTER TABLE `k8s_checklist_templates` DISABLE KEYS */;
INSERT INTO `k8s_checklist_templates` VALUES (1,'pre_migration',1,'Document current architecture','Create diagrams and documentation of existing setup',1,'Documentation','2026-01-03 10:48:17'),(2,'pre_migration',2,'Inventory all workloads','List all deployments, services, and configurations',1,'Inventory','2026-01-03 10:48:17'),(3,'pre_migration',3,'Identify dependencies','Map all internal and external dependencies',1,'Analysis','2026-01-03 10:48:17'),(4,'pre_migration',4,'Review resource quotas','Verify target cluster has sufficient resources',1,'Planning','2026-01-03 10:48:17'),(5,'pre_migration',5,'Backup all configurations','Export YAML manifests and secrets',1,'Backup','2026-01-03 10:48:17'),(6,'pre_migration',6,'Test rollback procedure','Verify rollback process works',1,'Testing','2026-01-03 10:48:17'),(7,'pre_migration',7,'Notify stakeholders','Send migration notification to all teams',1,'Communication','2026-01-03 10:48:17'),(8,'cutover',1,'Stop traffic to source','Redirect or stop incoming traffic',1,'Traffic','2026-01-03 10:48:17'),(9,'cutover',2,'Final data sync','Sync any remaining data',1,'Data','2026-01-03 10:48:17'),(10,'cutover',3,'Deploy to target cluster','Apply manifests to target',1,'Deployment','2026-01-03 10:48:17'),(11,'cutover',4,'Verify deployments healthy','Check all pods are running',1,'Verification','2026-01-03 10:48:17'),(12,'cutover',5,'Update DNS/routing','Point traffic to new cluster',1,'Traffic','2026-01-03 10:48:17'),(13,'cutover',6,'Smoke tests','Run basic functionality tests',1,'Testing','2026-01-03 10:48:17'),(14,'hypercare',1,'Monitor error rates','Watch for increased errors',1,'Monitoring','2026-01-03 10:48:17'),(15,'hypercare',2,'Check performance metrics','Compare latency and throughput',1,'Monitoring','2026-01-03 10:48:17'),(16,'hypercare',3,'Verify integrations','Test all external integrations',1,'Testing','2026-01-03 10:48:17'),(17,'hypercare',4,'Review logs for issues','Check application logs',1,'Monitoring','2026-01-03 10:48:17'),(18,'hypercare',5,'Get stakeholder sign-off','Confirm migration success',1,'Approval','2026-01-03 10:48:17');
/*!40000 ALTER TABLE `k8s_checklist_templates` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_cicd_integrations`
--

DROP TABLE IF EXISTS `k8s_cicd_integrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_cicd_integrations` (
  `id` int NOT NULL AUTO_INCREMENT,
  `client_id` int DEFAULT NULL,
  `provider` enum('gitlab','jenkins','github_actions','azure_devops','bitbucket') NOT NULL,
  `name` varchar(255) NOT NULL,
  `description` text,
  `api_url` varchar(500) DEFAULT NULL,
  `credentials_encrypted` text,
  `webhook_secret` varchar(255) DEFAULT NULL,
  `repo_url` varchar(500) DEFAULT NULL,
  `branch_pattern` varchar(255) DEFAULT 'main',
  `target_cluster_id` int DEFAULT NULL,
  `target_namespace` varchar(255) DEFAULT NULL,
  `auto_deploy` tinyint(1) DEFAULT '0',
  `is_enabled` tinyint(1) DEFAULT '1',
  `last_sync_at` datetime DEFAULT NULL,
  `created_by` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_client_id` (`client_id`),
  KEY `idx_target_cluster` (`target_cluster_id`),
  KEY `idx_created_by` (`created_by`),
  KEY `idx_provider` (`provider`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_cicd_integrations`
--

LOCK TABLES `k8s_cicd_integrations` WRITE;
/*!40000 ALTER TABLE `k8s_cicd_integrations` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_cicd_integrations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_cluster_health`
--

DROP TABLE IF EXISTS `k8s_cluster_health`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_cluster_health` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cluster_id` int NOT NULL,
  `environment_id` int DEFAULT NULL,
  `health_status` enum('healthy','degraded','critical','unknown') DEFAULT 'unknown',
  `node_count` int DEFAULT '0',
  `node_ready` int DEFAULT '0',
  `pod_total` int DEFAULT '0',
  `pod_running` int DEFAULT '0',
  `pod_pending` int DEFAULT '0',
  `pod_failed` int DEFAULT '0',
  `cpu_usage_percent` decimal(5,2) DEFAULT NULL,
  `memory_usage_percent` decimal(5,2) DEFAULT NULL,
  `storage_usage_percent` decimal(5,2) DEFAULT NULL,
  `alerts_count` int DEFAULT '0',
  `critical_alerts` int DEFAULT '0',
  `events_last_hour` int DEFAULT '0',
  `metadata` json DEFAULT NULL,
  `checked_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cluster_time` (`cluster_id`,`checked_at`),
  KEY `idx_health` (`health_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_cluster_health`
--

LOCK TABLES `k8s_cluster_health` WRITE;
/*!40000 ALTER TABLE `k8s_cluster_health` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_cluster_health` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_clusters`
--

DROP TABLE IF EXISTS `k8s_clusters`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_clusters` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `description` text,
  `cluster_type` enum('development','staging','production','dr') DEFAULT 'development',
  `provider` enum('aws_eks','gcp_gke','azure_aks','self_hosted','rancher','other') DEFAULT 'self_hosted',
  `api_endpoint` varchar(500) DEFAULT NULL,
  `kubeconfig_encrypted` text,
  `version` varchar(50) DEFAULT NULL,
  `region` varchar(100) DEFAULT NULL,
  `node_count` int DEFAULT '0',
  `status` enum('active','inactive','maintenance','error') DEFAULT 'active',
  `health_status` enum('healthy','degraded','critical','unknown') DEFAULT 'unknown',
  `last_health_check` datetime DEFAULT NULL,
  `metadata` json DEFAULT NULL,
  `created_by` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_status` (`status`),
  KEY `idx_provider` (`provider`),
  KEY `idx_type` (`cluster_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_clusters`
--

LOCK TABLES `k8s_clusters` WRITE;
/*!40000 ALTER TABLE `k8s_clusters` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_clusters` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_deployment_triggers`
--

DROP TABLE IF EXISTS `k8s_deployment_triggers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_deployment_triggers` (
  `id` int NOT NULL AUTO_INCREMENT,
  `integration_id` int NOT NULL,
  `event_id` int DEFAULT NULL,
  `cluster_id` int NOT NULL,
  `namespace` varchar(255) NOT NULL,
  `deployment_name` varchar(255) NOT NULL,
  `image_tag` varchar(255) DEFAULT NULL,
  `trigger_type` enum('automatic','manual','rollback') DEFAULT 'automatic',
  `status` enum('pending','in_progress','success','failed','rolled_back') DEFAULT 'pending',
  `triggered_by` int DEFAULT NULL,
  `triggered_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `completed_at` datetime DEFAULT NULL,
  `rollback_to` varchar(255) DEFAULT NULL,
  `notes` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `integration_id` (`integration_id`),
  KEY `event_id` (`event_id`),
  KEY `idx_cluster_id` (`cluster_id`),
  KEY `idx_triggered_by` (`triggered_by`),
  KEY `idx_cluster_namespace` (`cluster_id`,`namespace`),
  CONSTRAINT `k8s_deployment_triggers_ibfk_1` FOREIGN KEY (`integration_id`) REFERENCES `k8s_cicd_integrations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `k8s_deployment_triggers_ibfk_2` FOREIGN KEY (`event_id`) REFERENCES `k8s_pipeline_events` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_deployment_triggers`
--

LOCK TABLES `k8s_deployment_triggers` WRITE;
/*!40000 ALTER TABLE `k8s_deployment_triggers` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_deployment_triggers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_event_stream`
--

DROP TABLE IF EXISTS `k8s_event_stream`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_event_stream` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cluster_id` int DEFAULT NULL,
  `session_id` int DEFAULT NULL,
  `event_type` varchar(100) NOT NULL,
  `severity` enum('info','warning','error','critical') DEFAULT 'info',
  `source` varchar(100) DEFAULT NULL,
  `source_name` varchar(255) DEFAULT NULL,
  `namespace` varchar(255) DEFAULT NULL,
  `message` text NOT NULL,
  `metadata` json DEFAULT NULL,
  `is_read` tinyint(1) DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cluster_time` (`cluster_id`,`created_at`),
  KEY `idx_session` (`session_id`),
  KEY `idx_severity` (`severity`),
  KEY `idx_unread` (`is_read`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_event_stream`
--

LOCK TABLES `k8s_event_stream` WRITE;
/*!40000 ALTER TABLE `k8s_event_stream` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_event_stream` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_hosting_tiers`
--

DROP TABLE IF EXISTS `k8s_hosting_tiers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_hosting_tiers` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `slug` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `tier_type` enum('shared','dedicated') COLLATE utf8mb4_unicode_ci NOT NULL,
  `cpu_limit` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '1',
  `memory_limit` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '1Gi',
  `storage_limit` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '10Gi',
  `pod_limit` int DEFAULT '10',
  `service_limit` int DEFAULT '5',
  `configmap_limit` int DEFAULT '10',
  `secret_limit` int DEFAULT '10',
  `pvc_limit` int DEFAULT '5',
  `ingress_enabled` tinyint(1) DEFAULT '1',
  `loadbalancer_enabled` tinyint(1) DEFAULT '0',
  `nodeport_enabled` tinyint(1) DEFAULT '0',
  `kubectl_access` tinyint(1) DEFAULT '0',
  `web_terminal` tinyint(1) DEFAULT '1',
  `log_streaming` tinyint(1) DEFAULT '1',
  `metrics_access` tinyint(1) DEFAULT '1',
  `price_monthly` decimal(10,2) DEFAULT '0.00',
  `price_yearly` decimal(10,2) DEFAULT '0.00',
  `is_active` tinyint(1) DEFAULT '1',
  `is_featured` tinyint(1) DEFAULT '0',
  `display_order` int DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  KEY `idx_tier_type` (`tier_type`),
  KEY `idx_active` (`is_active`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_hosting_tiers`
--

LOCK TABLES `k8s_hosting_tiers` WRITE;
/*!40000 ALTER TABLE `k8s_hosting_tiers` DISABLE KEYS */;
INSERT INTO `k8s_hosting_tiers` VALUES (1,'Starter','starter',NULL,'shared','1','1Gi','10Gi',5,3,10,10,5,1,0,0,0,1,1,1,29.00,0.00,1,0,1,'2025-12-27 13:01:05','2025-12-27 13:01:05'),(2,'Pro','pro',NULL,'shared','2','4Gi','50Gi',20,10,10,10,5,1,0,0,0,1,1,1,99.00,0.00,1,1,2,'2025-12-27 13:01:05','2025-12-27 13:01:05'),(3,'Enterprise','enterprise',NULL,'shared','4','8Gi','100Gi',50,25,10,10,5,1,0,0,1,1,1,1,249.00,0.00,1,0,3,'2025-12-27 13:01:05','2025-12-27 13:01:05'),(4,'Dedicated Starter','dedicated-starter',NULL,'dedicated','8','16Gi','200Gi',100,50,10,10,5,1,0,0,1,1,1,1,499.00,0.00,1,0,4,'2025-12-27 13:01:05','2025-12-27 13:01:05'),(5,'Dedicated Pro','dedicated-pro',NULL,'dedicated','16','32Gi','500Gi',250,100,10,10,5,1,0,0,1,1,1,1,999.00,0.00,1,1,5,'2025-12-27 13:01:05','2025-12-27 13:01:05');
/*!40000 ALTER TABLE `k8s_hosting_tiers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_installation_jobs`
--

DROP TABLE IF EXISTS `k8s_installation_jobs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_installation_jobs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cluster_id` int DEFAULT NULL,
  `node_id` int DEFAULT NULL,
  `job_type` enum('install_master','install_worker','join_node','upgrade','uninstall','reset') NOT NULL,
  `status` enum('pending','running','completed','failed','cancelled') DEFAULT 'pending',
  `progress` int DEFAULT '0',
  `current_step` varchar(255) DEFAULT NULL,
  `output_log` longtext,
  `error_log` text,
  `started_at` timestamp NULL DEFAULT NULL,
  `completed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cluster` (`cluster_id`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_installation_jobs`
--

LOCK TABLES `k8s_installation_jobs` WRITE;
/*!40000 ALTER TABLE `k8s_installation_jobs` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_installation_jobs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_managed_features`
--

DROP TABLE IF EXISTS `k8s_managed_features`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_managed_features` (
  `id` int NOT NULL AUTO_INCREMENT,
  `assignment_id` int NOT NULL,
  `monitoring_enabled` tinyint(1) DEFAULT '1',
  `logging_enabled` tinyint(1) DEFAULT '1',
  `backup_enabled` tinyint(1) DEFAULT '0',
  `autoscaling_enabled` tinyint(1) DEFAULT '0',
  `ingress_controller` enum('nginx','traefik','none') COLLATE utf8mb4_unicode_ci DEFAULT 'traefik',
  `cert_manager_enabled` tinyint(1) DEFAULT '0',
  `external_dns_enabled` tinyint(1) DEFAULT '0',
  `metrics_server_enabled` tinyint(1) DEFAULT '1',
  `prometheus_enabled` tinyint(1) DEFAULT '0',
  `grafana_enabled` tinyint(1) DEFAULT '0',
  `grafana_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `grafana_credentials_encrypted` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_assignment` (`assignment_id`),
  CONSTRAINT `k8s_managed_features_ibfk_1` FOREIGN KEY (`assignment_id`) REFERENCES `client_k8s_assignments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_managed_features`
--

LOCK TABLES `k8s_managed_features` WRITE;
/*!40000 ALTER TABLE `k8s_managed_features` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_managed_features` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_migration_checklists`
--

DROP TABLE IF EXISTS `k8s_migration_checklists`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_migration_checklists` (
  `id` int NOT NULL AUTO_INCREMENT,
  `migration_id` int NOT NULL,
  `phase` varchar(50) NOT NULL,
  `task_order` int DEFAULT '0',
  `task_title` varchar(255) NOT NULL,
  `task_description` text,
  `is_required` tinyint(1) DEFAULT '1',
  `is_completed` tinyint(1) DEFAULT '0',
  `status` enum('pending','in_progress','completed','skipped','blocked') DEFAULT 'pending',
  `completed_by` int DEFAULT NULL,
  `completed_at` datetime DEFAULT NULL,
  `notes` text,
  `blockers` text,
  `evidence_url` varchar(500) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_migration_phase` (`migration_id`,`phase`),
  KEY `idx_order` (`task_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_migration_checklists`
--

LOCK TABLES `k8s_migration_checklists` WRITE;
/*!40000 ALTER TABLE `k8s_migration_checklists` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_migration_checklists` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_migration_comparisons`
--

DROP TABLE IF EXISTS `k8s_migration_comparisons`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_migration_comparisons` (
  `id` int NOT NULL AUTO_INCREMENT,
  `migration_id` int NOT NULL,
  `comparison_date` datetime DEFAULT CURRENT_TIMESTAMP,
  `comparison_type` varchar(50) NOT NULL,
  `source_data` json DEFAULT NULL,
  `target_data` json DEFAULT NULL,
  `differences` json DEFAULT NULL,
  `compatibility_score` int DEFAULT NULL,
  `warnings` json DEFAULT NULL,
  `recommendations` json DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_migration_comparisons`
--

LOCK TABLES `k8s_migration_comparisons` WRITE;
/*!40000 ALTER TABLE `k8s_migration_comparisons` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_migration_comparisons` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_migration_inventories`
--

DROP TABLE IF EXISTS `k8s_migration_inventories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_migration_inventories` (
  `id` int NOT NULL AUTO_INCREMENT,
  `migration_id` int DEFAULT NULL,
  `cluster_id` int DEFAULT NULL,
  `scan_date` datetime DEFAULT CURRENT_TIMESTAMP,
  `resource_type` varchar(100) NOT NULL,
  `resource_name` varchar(255) NOT NULL,
  `namespace` varchar(255) DEFAULT 'default',
  `labels` json DEFAULT NULL,
  `annotations` json DEFAULT NULL,
  `yaml_content` longtext,
  `metadata_json` json DEFAULT NULL,
  `dependencies` json DEFAULT NULL,
  `issues` json DEFAULT NULL,
  `status` enum('discovered','reviewed','approved','migrated','verified','failed') DEFAULT 'discovered',
  `migrated_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_migration` (`migration_id`),
  KEY `idx_cluster` (`cluster_id`),
  KEY `idx_type` (`resource_type`),
  KEY `idx_namespace` (`namespace`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_migration_inventories`
--

LOCK TABLES `k8s_migration_inventories` WRITE;
/*!40000 ALTER TABLE `k8s_migration_inventories` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_migration_inventories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_migration_logs`
--

DROP TABLE IF EXISTS `k8s_migration_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_migration_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `migration_id` int NOT NULL,
  `log_type` varchar(50) NOT NULL,
  `message` text NOT NULL,
  `details` json DEFAULT NULL,
  `user_id` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_migration` (`migration_id`),
  KEY `idx_type` (`log_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_migration_logs`
--

LOCK TABLES `k8s_migration_logs` WRITE;
/*!40000 ALTER TABLE `k8s_migration_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_migration_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_migrations`
--

DROP TABLE IF EXISTS `k8s_migrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_migrations` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `description` text,
  `source_cluster_id` int DEFAULT NULL,
  `target_cluster_id` int DEFAULT NULL,
  `status` enum('planning','pre_migration','cutover','hypercare','completed','failed','cancelled') DEFAULT 'planning',
  `phase_data` json DEFAULT NULL COMMENT 'Stores phase-specific data and progress',
  `scheduled_start` datetime DEFAULT NULL,
  `scheduled_end` datetime DEFAULT NULL,
  `actual_start` datetime DEFAULT NULL,
  `actual_end` datetime DEFAULT NULL,
  `rollback_plan` text,
  `notes` text,
  `created_by` int DEFAULT NULL,
  `assigned_to` json DEFAULT NULL COMMENT 'Array of user IDs assigned to this migration',
  `started_at` datetime DEFAULT NULL,
  `completed_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_status` (`status`),
  KEY `idx_dates` (`scheduled_start`,`scheduled_end`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_migrations`
--

LOCK TABLES `k8s_migrations` WRITE;
/*!40000 ALTER TABLE `k8s_migrations` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_migrations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_notification_channels`
--

DROP TABLE IF EXISTS `k8s_notification_channels`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_notification_channels` (
  `id` int NOT NULL AUTO_INCREMENT,
  `client_id` int NOT NULL,
  `name` varchar(255) NOT NULL,
  `channel_type` enum('slack','teams','email','discord','webhook') NOT NULL,
  `webhook_url` varchar(500) DEFAULT NULL,
  `email_addresses` text,
  `config` json DEFAULT NULL,
  `events_filter` json DEFAULT NULL,
  `is_enabled` tinyint(1) DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_client_enabled` (`client_id`,`is_enabled`),
  KEY `idx_channel_type` (`channel_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_notification_channels`
--

LOCK TABLES `k8s_notification_channels` WRITE;
/*!40000 ALTER TABLE `k8s_notification_channels` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_notification_channels` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_notifications`
--

DROP TABLE IF EXISTS `k8s_notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_notifications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `channel_id` int NOT NULL,
  `event_type` varchar(100) NOT NULL,
  `event_source` varchar(100) DEFAULT NULL,
  `source_id` int DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `message` text NOT NULL,
  `metadata` json DEFAULT NULL,
  `status` enum('pending','sent','failed','retrying') DEFAULT 'pending',
  `attempts` int DEFAULT '0',
  `last_attempt_at` datetime DEFAULT NULL,
  `error_message` text,
  `sent_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_channel_status` (`channel_id`,`status`),
  KEY `idx_event_source` (`event_source`,`source_id`),
  KEY `idx_created` (`created_at`),
  CONSTRAINT `k8s_notifications_ibfk_1` FOREIGN KEY (`channel_id`) REFERENCES `k8s_notification_channels` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_notifications`
--

LOCK TABLES `k8s_notifications` WRITE;
/*!40000 ALTER TABLE `k8s_notifications` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_oauth_providers`
--

DROP TABLE IF EXISTS `k8s_oauth_providers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_oauth_providers` (
  `id` int NOT NULL AUTO_INCREMENT,
  `provider` enum('google','github','azure_ad') COLLATE utf8mb4_unicode_ci NOT NULL,
  `client_id_encrypted` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `client_secret_encrypted` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `auth_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `token_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `userinfo_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `scopes` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_enabled` tinyint(1) DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `provider` (`provider`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_oauth_providers`
--

LOCK TABLES `k8s_oauth_providers` WRITE;
/*!40000 ALTER TABLE `k8s_oauth_providers` DISABLE KEYS */;
INSERT INTO `k8s_oauth_providers` VALUES (1,'google','','','https://accounts.google.com/o/oauth2/v2/auth','https://oauth2.googleapis.com/token','https://openidconnect.googleapis.com/v1/userinfo','openid email profile',0,'2025-12-27 13:01:05','2025-12-27 13:01:05'),(2,'github','','','https://github.com/login/oauth/authorize','https://github.com/login/oauth/access_token','https://api.github.com/user','read:user user:email',0,'2025-12-27 13:01:05','2025-12-27 13:01:05'),(3,'azure_ad','','','https://login.microsoftonline.com/common/oauth2/v2.0/authorize','https://login.microsoftonline.com/common/oauth2/v2.0/token','https://graph.microsoft.com/v1.0/me','openid email profile',0,'2025-12-27 13:01:05','2025-12-27 13:01:05');
/*!40000 ALTER TABLE `k8s_oauth_providers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_pipeline_events`
--

DROP TABLE IF EXISTS `k8s_pipeline_events`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_pipeline_events` (
  `id` int NOT NULL AUTO_INCREMENT,
  `integration_id` int NOT NULL,
  `event_type` enum('push','merge_request','tag','manual','scheduled','webhook') NOT NULL,
  `pipeline_id` varchar(255) DEFAULT NULL,
  `commit_sha` varchar(64) DEFAULT NULL,
  `commit_message` text,
  `branch` varchar(255) DEFAULT NULL,
  `author` varchar(255) DEFAULT NULL,
  `status` enum('pending','running','success','failed','cancelled','skipped') DEFAULT 'pending',
  `stages_json` json DEFAULT NULL,
  `artifacts_json` json DEFAULT NULL,
  `triggered_at` datetime DEFAULT NULL,
  `started_at` datetime DEFAULT NULL,
  `completed_at` datetime DEFAULT NULL,
  `duration_seconds` int DEFAULT NULL,
  `logs_url` varchar(500) DEFAULT NULL,
  `error_message` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_integration_status` (`integration_id`,`status`),
  KEY `idx_triggered_at` (`triggered_at`),
  KEY `idx_commit_sha` (`commit_sha`),
  CONSTRAINT `k8s_pipeline_events_ibfk_1` FOREIGN KEY (`integration_id`) REFERENCES `k8s_cicd_integrations` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_pipeline_events`
--

LOCK TABLES `k8s_pipeline_events` WRITE;
/*!40000 ALTER TABLE `k8s_pipeline_events` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_pipeline_events` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_pipeline_jobs`
--

DROP TABLE IF EXISTS `k8s_pipeline_jobs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_pipeline_jobs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `stage_id` int NOT NULL,
  `job_name` varchar(255) NOT NULL,
  `job_id` varchar(255) DEFAULT NULL,
  `status` enum('pending','running','success','failed','cancelled','skipped') DEFAULT 'pending',
  `runner_name` varchar(255) DEFAULT NULL,
  `started_at` datetime DEFAULT NULL,
  `completed_at` datetime DEFAULT NULL,
  `duration_seconds` int DEFAULT NULL,
  `artifacts_json` json DEFAULT NULL,
  `logs_url` varchar(500) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `stage_id` (`stage_id`),
  CONSTRAINT `k8s_pipeline_jobs_ibfk_1` FOREIGN KEY (`stage_id`) REFERENCES `k8s_pipeline_stages` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_pipeline_jobs`
--

LOCK TABLES `k8s_pipeline_jobs` WRITE;
/*!40000 ALTER TABLE `k8s_pipeline_jobs` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_pipeline_jobs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_pipeline_metrics`
--

DROP TABLE IF EXISTS `k8s_pipeline_metrics`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_pipeline_metrics` (
  `id` int NOT NULL AUTO_INCREMENT,
  `integration_id` int NOT NULL,
  `date` date NOT NULL,
  `total_runs` int DEFAULT '0',
  `successful_runs` int DEFAULT '0',
  `failed_runs` int DEFAULT '0',
  `avg_duration_seconds` int DEFAULT '0',
  `deployments_triggered` int DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_integration_date` (`integration_id`,`date`),
  CONSTRAINT `k8s_pipeline_metrics_ibfk_1` FOREIGN KEY (`integration_id`) REFERENCES `k8s_cicd_integrations` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_pipeline_metrics`
--

LOCK TABLES `k8s_pipeline_metrics` WRITE;
/*!40000 ALTER TABLE `k8s_pipeline_metrics` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_pipeline_metrics` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_pipeline_stages`
--

DROP TABLE IF EXISTS `k8s_pipeline_stages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_pipeline_stages` (
  `id` int NOT NULL AUTO_INCREMENT,
  `event_id` int NOT NULL,
  `stage_name` varchar(255) NOT NULL,
  `stage_order` int DEFAULT '0',
  `status` enum('pending','running','success','failed','cancelled','skipped') DEFAULT 'pending',
  `started_at` datetime DEFAULT NULL,
  `completed_at` datetime DEFAULT NULL,
  `duration_seconds` int DEFAULT NULL,
  `logs` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `event_id` (`event_id`),
  CONSTRAINT `k8s_pipeline_stages_ibfk_1` FOREIGN KEY (`event_id`) REFERENCES `k8s_pipeline_events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_pipeline_stages`
--

LOCK TABLES `k8s_pipeline_stages` WRITE;
/*!40000 ALTER TABLE `k8s_pipeline_stages` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_pipeline_stages` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_rbac_templates`
--

DROP TABLE IF EXISTS `k8s_rbac_templates`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_rbac_templates` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `role_type` enum('namespace_admin','namespace_developer','namespace_viewer','custom') COLLATE utf8mb4_unicode_ci NOT NULL,
  `role_yaml` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `rolebinding_yaml` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_role_name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_rbac_templates`
--

LOCK TABLES `k8s_rbac_templates` WRITE;
/*!40000 ALTER TABLE `k8s_rbac_templates` DISABLE KEYS */;
INSERT INTO `k8s_rbac_templates` VALUES (1,'Namespace Admin','Full access to all namespace resources','namespace_admin','apiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata:\n  name: namespace-admin\n  namespace: {{NAMESPACE}}\nrules:\n- apiGroups: [\"*\"]\n  resources: [\"*\"]\n  verbs: [\"*\"]','apiVersion: rbac.authorization.k8s.io/v1\nkind: RoleBinding\nmetadata:\n  name: namespace-admin-binding\n  namespace: {{NAMESPACE}}\nsubjects:\n- kind: ServiceAccount\n  name: {{SERVICE_ACCOUNT}}\n  namespace: {{NAMESPACE}}\nroleRef:\n  kind: Role\n  name: namespace-admin\n  apiGroup: rbac.authorization.k8s.io',1,'2025-12-27 13:01:05'),(2,'Namespace Developer','Deploy and manage applications, no RBAC access','namespace_developer','apiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata:\n  name: namespace-developer\n  namespace: {{NAMESPACE}}\nrules:\n- apiGroups: [\"\", \"apps\", \"batch\", \"networking.k8s.io\"]\n  resources: [\"pods\", \"deployments\", \"replicasets\", \"services\", \"configmaps\", \"secrets\", \"ingresses\", \"jobs\", \"cronjobs\", \"persistentvolumeclaims\"]\n  verbs: [\"get\", \"list\", \"watch\", \"create\", \"update\", \"patch\", \"delete\"]\n- apiGroups: [\"\"]\n  resources: [\"pods/log\", \"pods/exec\", \"pods/portforward\"]\n  verbs: [\"get\", \"create\"]\n- apiGroups: [\"\"]\n  resources: [\"events\"]\n  verbs: [\"get\", \"list\", \"watch\"]','apiVersion: rbac.authorization.k8s.io/v1\nkind: RoleBinding\nmetadata:\n  name: namespace-developer-binding\n  namespace: {{NAMESPACE}}\nsubjects:\n- kind: ServiceAccount\n  name: {{SERVICE_ACCOUNT}}\n  namespace: {{NAMESPACE}}\nroleRef:\n  kind: Role\n  name: namespace-developer\n  apiGroup: rbac.authorization.k8s.io',1,'2025-12-27 13:01:05'),(3,'Namespace Viewer','Read-only access to namespace resources','namespace_viewer','apiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata:\n  name: namespace-viewer\n  namespace: {{NAMESPACE}}\nrules:\n- apiGroups: [\"*\"]\n  resources: [\"*\"]\n  verbs: [\"get\", \"list\", \"watch\"]','apiVersion: rbac.authorization.k8s.io/v1\nkind: RoleBinding\nmetadata:\n  name: namespace-viewer-binding\n  namespace: {{NAMESPACE}}\nsubjects:\n- kind: ServiceAccount\n  name: {{SERVICE_ACCOUNT}}\n  namespace: {{NAMESPACE}}\nroleRef:\n  kind: Role\n  name: namespace-viewer\n  apiGroup: rbac.authorization.k8s.io',1,'2025-12-27 13:01:05');
/*!40000 ALTER TABLE `k8s_rbac_templates` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_templates`
--

DROP TABLE IF EXISTS `k8s_templates`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_templates` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `description` text,
  `category` varchar(50) DEFAULT NULL,
  `icon` varchar(50) DEFAULT NULL,
  `yaml_content` longtext NOT NULL,
  `is_system` tinyint(1) DEFAULT '0',
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_template_name` (`name`),
  KEY `idx_category` (`category`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_templates`
--

LOCK TABLES `k8s_templates` WRITE;
/*!40000 ALTER TABLE `k8s_templates` DISABLE KEYS */;
INSERT INTO `k8s_templates` VALUES (1,'NGINX Web Server','Basic NGINX deployment with service','Web Servers','fa-globe','apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: nginx-deployment\n  labels:\n    app: nginx\nspec:\n  replicas: 2\n  selector:\n    matchLabels:\n      app: nginx\n  template:\n    metadata:\n      labels:\n        app: nginx\n    spec:\n      containers:\n      - name: nginx\n        image: nginx:latest\n        ports:\n        - containerPort: 80\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: nginx-service\nspec:\n  selector:\n    app: nginx\n  ports:\n  - port: 80\n    targetPort: 80\n  type: LoadBalancer',1,1,'2025-12-27 03:01:05','2025-12-27 03:01:05'),(2,'MySQL Database','MySQL with persistent storage','Databases','fa-database','apiVersion: v1\nkind: PersistentVolumeClaim\nmetadata:\n  name: mysql-pvc\nspec:\n  accessModes:\n    - ReadWriteOnce\n  resources:\n    requests:\n      storage: 10Gi\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: mysql\nspec:\n  selector:\n    matchLabels:\n      app: mysql\n  template:\n    metadata:\n      labels:\n        app: mysql\n    spec:\n      containers:\n      - name: mysql\n        image: mysql:8.0\n        env:\n        - name: MYSQL_ROOT_PASSWORD\n          value: \"changeme\"\n        ports:\n        - containerPort: 3306\n        volumeMounts:\n        - name: mysql-storage\n          mountPath: /var/lib/mysql\n      volumes:\n      - name: mysql-storage\n        persistentVolumeClaim:\n          claimName: mysql-pvc\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: mysql-service\nspec:\n  selector:\n    app: mysql\n  ports:\n  - port: 3306\n  type: ClusterIP',1,1,'2025-12-27 03:01:05','2025-12-27 03:01:05'),(3,'Redis Cache','Redis in-memory cache','Databases','fa-bolt','apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: redis\nspec:\n  selector:\n    matchLabels:\n      app: redis\n  template:\n    metadata:\n      labels:\n        app: redis\n    spec:\n      containers:\n      - name: redis\n        image: redis:alpine\n        ports:\n        - containerPort: 6379\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: redis-service\nspec:\n  selector:\n    app: redis\n  ports:\n  - port: 6379\n  type: ClusterIP',1,1,'2025-12-27 03:01:05','2025-12-27 03:01:05'),(4,'WordPress','WordPress with MySQL','CMS','fa-wordpress','apiVersion: v1\nkind: Secret\nmetadata:\n  name: wordpress-secrets\ntype: Opaque\nstringData:\n  mysql-password: \"changeme\"\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: wordpress\nspec:\n  selector:\n    matchLabels:\n      app: wordpress\n  template:\n    metadata:\n      labels:\n        app: wordpress\n    spec:\n      containers:\n      - name: wordpress\n        image: wordpress:latest\n        env:\n        - name: WORDPRESS_DB_HOST\n          value: mysql-service\n        - name: WORDPRESS_DB_PASSWORD\n          valueFrom:\n            secretKeyRef:\n              name: wordpress-secrets\n              key: mysql-password\n        ports:\n        - containerPort: 80\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: wordpress-service\nspec:\n  selector:\n    app: wordpress\n  ports:\n  - port: 80\n  type: LoadBalancer',1,1,'2025-12-27 03:01:05','2025-12-27 03:01:05');
/*!40000 ALTER TABLE `k8s_templates` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_warroom_communications`
--

DROP TABLE IF EXISTS `k8s_warroom_communications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_warroom_communications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `session_id` int NOT NULL,
  `user_id` int NOT NULL,
  `message_type` enum('chat','announcement','status_update','escalation') DEFAULT 'chat',
  `message` text NOT NULL,
  `attachments` json DEFAULT NULL,
  `is_pinned` tinyint(1) DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_session_time` (`session_id`,`created_at`),
  KEY `idx_pinned` (`session_id`,`is_pinned`),
  CONSTRAINT `k8s_warroom_communications_ibfk_1` FOREIGN KEY (`session_id`) REFERENCES `k8s_warroom_sessions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_warroom_communications`
--

LOCK TABLES `k8s_warroom_communications` WRITE;
/*!40000 ALTER TABLE `k8s_warroom_communications` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_warroom_communications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_warroom_sessions`
--

DROP TABLE IF EXISTS `k8s_warroom_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_warroom_sessions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `description` text,
  `session_type` enum('migration','incident','maintenance','deployment','drill') NOT NULL,
  `related_migration_id` int DEFAULT NULL,
  `status` enum('scheduled','active','paused','completed','cancelled') DEFAULT 'scheduled',
  `severity` enum('low','medium','high','critical') DEFAULT 'medium',
  `scheduled_start` datetime DEFAULT NULL,
  `scheduled_end` datetime DEFAULT NULL,
  `actual_start` datetime DEFAULT NULL,
  `actual_end` datetime DEFAULT NULL,
  `participants` json DEFAULT NULL,
  `notification_channels` json DEFAULT NULL,
  `created_by` int NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_status` (`status`),
  KEY `idx_scheduled` (`scheduled_start`,`scheduled_end`),
  KEY `idx_created_by` (`created_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_warroom_sessions`
--

LOCK TABLES `k8s_warroom_sessions` WRITE;
/*!40000 ALTER TABLE `k8s_warroom_sessions` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_warroom_sessions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_warroom_timeline`
--

DROP TABLE IF EXISTS `k8s_warroom_timeline`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_warroom_timeline` (
  `id` int NOT NULL AUTO_INCREMENT,
  `session_id` int NOT NULL,
  `event_type` enum('session_start','session_end','session_pause','session_resume','task_start','task_complete','task_failed','task_blocked','decision_made','approval_requested','approval_granted','approval_denied','issue_reported','issue_resolved','blocker_added','blocker_removed','rollback_initiated','rollback_complete','notification_sent','escalation','note','checkpoint','milestone') NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text,
  `metadata` json DEFAULT NULL,
  `user_id` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_session_time` (`session_id`,`created_at`),
  CONSTRAINT `k8s_warroom_timeline_ibfk_1` FOREIGN KEY (`session_id`) REFERENCES `k8s_warroom_sessions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_warroom_timeline`
--

LOCK TABLES `k8s_warroom_timeline` WRITE;
/*!40000 ALTER TABLE `k8s_warroom_timeline` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_warroom_timeline` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `k8s_webhook_logs`
--

DROP TABLE IF EXISTS `k8s_webhook_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `k8s_webhook_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `integration_id` int DEFAULT NULL,
  `provider` varchar(50) NOT NULL,
  `event_type` varchar(100) DEFAULT NULL,
  `payload_json` json DEFAULT NULL,
  `headers_json` json DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `processed` tinyint(1) DEFAULT '0',
  `error_message` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `integration_id` (`integration_id`),
  KEY `idx_created_at` (`created_at`),
  CONSTRAINT `k8s_webhook_logs_ibfk_1` FOREIGN KEY (`integration_id`) REFERENCES `k8s_cicd_integrations` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `k8s_webhook_logs`
--

LOCK TABLES `k8s_webhook_logs` WRITE;
/*!40000 ALTER TABLE `k8s_webhook_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `k8s_webhook_logs` ENABLE KEYS */;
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
INSERT INTO `kb_articles` VALUES (1,'Quick Start Guide','quick-start-guide','<h2>Welcome to Code0.space</h2>\r\n<p>This guide will help you get started with our DevOps services.</p>\r\n<h3>Step 1: Create Your Account</h3>\r\n<p>Sign up for an account to access all our services and manage your projects.</p>\r\n<h3>Step 2: Choose Your Service</h3>\r\n<p>Browse our products and services to find the right solution for your needs.</p>\r\n<h3>Step 3: Place Your Order</h3>\r\n<p>Add items to your cart and complete checkout. Our team will contact you within 24 hours.</p>\r\n<h3>Step 4: Track Progress</h3>\r\n<p>Use your client dashboard to monitor project status and communicate with our team.</p>',1,NULL,'published',1,0,0,1,'2025-12-17 12:45:02','2025-12-17 19:26:13'),(2,'Account Setup','account-setup','<h2>Setting Up Your Account</h2>\n<p>Learn how to configure your Code0.space account for optimal experience.</p>\n<h3>Profile Settings</h3>\n<p>Update your personal information, contact details, and notification preferences.</p>\n<h3>Security Settings</h3>\n<p>Enable two-factor authentication and manage your login sessions.</p>\n<h3>Billing Information</h3>\n<p>Add payment methods and view your billing history.</p>',1,NULL,'published',2,0,0,2,'2025-12-17 12:45:02','2025-12-22 20:13:56'),(3,'Jenkins Setup Guide','jenkins-setup','<h2>Setting Up Jenkins for CI/CD</h2>\n<p>A comprehensive guide to setting up Jenkins for your projects.</p>\n<h3>Prerequisites</h3>\n<ul>\n<li>Java 11 or higher</li>\n<li>2GB RAM minimum</li>\n<li>10GB disk space</li>\n</ul>\n<h3>Installation Steps</h3>\n<p>Follow our step-by-step guide to install and configure Jenkins on your server.</p>\n<h3>Best Practices</h3>\n<p>Learn about pipeline best practices, security configurations, and plugin management.</p>',2,NULL,'published',1,0,0,1,'2025-12-17 12:45:02','2025-12-17 12:49:23'),(4,'GitHub Actions Tutorial','github-actions-tutorial','<h2>CI/CD with GitHub Actions</h2>\n<p>Learn how to automate your workflows using GitHub Actions.</p>\n<h3>Creating Your First Workflow</h3>\n<p>Create a .github/workflows directory and add your workflow YAML files.</p>\n<h3>Common Workflow Examples</h3>\n<ul>\n<li>Build and test on push</li>\n<li>Deploy to production on release</li>\n<li>Scheduled tasks</li>\n</ul>',2,NULL,'published',0,0,0,2,'2025-12-17 12:45:02','2025-12-17 12:45:02'),(5,'Docker Basics','docker-basics','<h2>Getting Started with Docker</h2>\n<p>Learn the fundamentals of containerization with Docker.</p>\n<h3>Key Concepts</h3>\n<ul>\n<li>Images vs Containers</li>\n<li>Dockerfile basics</li>\n<li>Docker Compose</li>\n</ul>\n<h3>Common Commands</h3>\n<pre>docker build -t myapp .\ndocker run -p 8080:80 myapp\ndocker-compose up -d</pre>',15,NULL,'published',0,0,0,1,'2025-12-17 12:45:02','2025-12-17 12:45:02'),(6,'Kubernetes Setup','kubernetes-setup','<h2>Kubernetes Cluster Setup</h2>\n<p>Deploy and manage your applications with Kubernetes.</p>\n<h3>Cluster Options</h3>\n<ul>\n<li>Managed: EKS, GKE, AKS</li>\n<li>Self-hosted: kubeadm, k3s</li>\n<li>Local: minikube, kind</li>\n</ul>\n<h3>Core Components</h3>\n<p>Understanding Pods, Services, Deployments, and ConfigMaps.</p>',15,NULL,'published',0,0,0,2,'2025-12-17 12:45:02','2025-12-17 12:45:02'),(7,'AWS Configuration Guide','aws-configuration','<h2>AWS Infrastructure Setup</h2>\n<p>Configure your AWS environment for production workloads.</p>\n<h3>Essential Services</h3>\n<ul>\n<li>EC2 - Virtual servers</li>\n<li>RDS - Managed databases</li>\n<li>S3 - Object storage</li>\n<li>CloudFront - CDN</li>\n</ul>\n<h3>Security Best Practices</h3>\n<p>IAM policies, security groups, and VPC configuration.</p>',16,NULL,'published',0,0,0,1,'2025-12-17 12:45:02','2025-12-17 12:45:02'),(8,'Terraform Infrastructure as Code','terraform-guide','<h2>Infrastructure as Code with Terraform</h2>\n<p>Manage your cloud infrastructure with Terraform.</p>\n<h3>Getting Started</h3>\n<pre>terraform init\nterraform plan\nterraform apply</pre>\n<h3>Best Practices</h3>\n<ul>\n<li>Use modules for reusability</li>\n<li>Store state remotely</li>\n<li>Version control your configs</li>\n</ul>',16,NULL,'published',0,0,0,2,'2025-12-17 12:45:02','2025-12-17 12:45:02'),(9,'Prometheus & Grafana Setup','prometheus-grafana-setup','<h2>Monitoring with Prometheus & Grafana</h2>\n<p>Set up comprehensive monitoring for your infrastructure.</p>\n<h3>Prometheus</h3>\n<p>Collect and store metrics from your applications and servers.</p>\n<h3>Grafana</h3>\n<p>Create beautiful dashboards to visualize your metrics.</p>\n<h3>Alert Configuration</h3>\n<p>Set up alerting rules to notify you of issues.</p>',17,NULL,'published',0,0,0,1,'2025-12-17 12:45:02','2025-12-17 12:45:02'),(10,'Security Best Practices','security-best-practices','<h2>DevOps Security Best Practices</h2>\n<p>Secure your infrastructure and applications.</p>\n<h3>Infrastructure Security</h3>\n<ul>\n<li>Firewall configuration</li>\n<li>Network segmentation</li>\n<li>Regular updates and patches</li>\n</ul>\n<h3>Application Security</h3>\n<ul>\n<li>SSL/TLS configuration</li>\n<li>Secret management</li>\n<li>Vulnerability scanning</li>\n</ul>',6,NULL,'published',0,0,0,1,'2025-12-17 12:45:02','2025-12-17 12:45:02');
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
-- Table structure for table `kube_alerts`
--

DROP TABLE IF EXISTS `kube_alerts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kube_alerts` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cluster_id` int DEFAULT NULL,
  `namespace` varchar(253) DEFAULT NULL,
  `resource_type` varchar(50) DEFAULT NULL,
  `resource_name` varchar(253) DEFAULT NULL,
  `severity` enum('info','warning','critical') DEFAULT 'warning',
  `title` varchar(255) NOT NULL,
  `message` text,
  `status` enum('firing','resolved','acknowledged') DEFAULT 'firing',
  `acknowledged_by` int DEFAULT NULL,
  `acknowledged_at` timestamp NULL DEFAULT NULL,
  `resolved_at` timestamp NULL DEFAULT NULL,
  `triggered_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `cluster_id` (`cluster_id`),
  KEY `idx_status` (`status`),
  KEY `idx_severity` (`severity`),
  CONSTRAINT `kube_alerts_ibfk_1` FOREIGN KEY (`cluster_id`) REFERENCES `kube_clusters` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `kube_alerts`
--

LOCK TABLES `kube_alerts` WRITE;
/*!40000 ALTER TABLE `kube_alerts` DISABLE KEYS */;
/*!40000 ALTER TABLE `kube_alerts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `kube_clusters`
--

DROP TABLE IF EXISTS `kube_clusters`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kube_clusters` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `slug` varchar(100) DEFAULT NULL,
  `description` text,
  `api_server` varchar(255) DEFAULT NULL,
  `kubeconfig` longtext,
  `auth_type` enum('kubeconfig','token','certificate','rancher') DEFAULT 'kubeconfig',
  `auth_token` text,
  `ca_certificate` text,
  `client_certificate` text,
  `client_key` text,
  `version` varchar(50) DEFAULT NULL,
  `provider` enum('self-managed','aws-eks','gcp-gke','azure-aks','digitalocean','linode','rancher','other') DEFAULT 'self-managed',
  `region` varchar(100) DEFAULT NULL,
  `status` enum('connecting','healthy','warning','critical','disconnected') DEFAULT 'connecting',
  `last_health_check` timestamp NULL DEFAULT NULL,
  `nodes_count` int DEFAULT '0',
  `pods_count` int DEFAULT '0',
  `cpu_usage` decimal(5,2) DEFAULT '0.00',
  `memory_usage` decimal(5,2) DEFAULT '0.00',
  `is_active` tinyint(1) DEFAULT '1',
  `is_default` tinyint(1) DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` int DEFAULT NULL,
  `rancher_cluster_id` varchar(100) DEFAULT NULL,
  `kubernetes_version` varchar(50) DEFAULT NULL,
  `node_count` int DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  KEY `idx_status` (`status`),
  KEY `idx_provider` (`provider`),
  KEY `idx_rancher_cluster_id` (`rancher_cluster_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `kube_clusters`
--

LOCK TABLES `kube_clusters` WRITE;
/*!40000 ALTER TABLE `kube_clusters` DISABLE KEYS */;
/*!40000 ALTER TABLE `kube_clusters` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `kube_deployments`
--

DROP TABLE IF EXISTS `kube_deployments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kube_deployments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cluster_id` int NOT NULL,
  `namespace` varchar(253) NOT NULL,
  `name` varchar(253) NOT NULL,
  `replicas` int DEFAULT '1',
  `available_replicas` int DEFAULT '0',
  `ready_replicas` int DEFAULT '0',
  `updated_replicas` int DEFAULT '0',
  `image` varchar(500) DEFAULT NULL,
  `containers` json DEFAULT NULL,
  `status` enum('running','pending','failed','updating') DEFAULT 'pending',
  `conditions` json DEFAULT NULL,
  `labels` json DEFAULT NULL,
  `selector` json DEFAULT NULL,
  `k8s_created_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_deployment` (`cluster_id`,`namespace`,`name`),
  KEY `idx_namespace` (`namespace`),
  KEY `idx_status` (`status`),
  CONSTRAINT `kube_deployments_ibfk_1` FOREIGN KEY (`cluster_id`) REFERENCES `kube_clusters` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `kube_deployments`
--

LOCK TABLES `kube_deployments` WRITE;
/*!40000 ALTER TABLE `kube_deployments` DISABLE KEYS */;
/*!40000 ALTER TABLE `kube_deployments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `kube_integrations`
--

DROP TABLE IF EXISTS `kube_integrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kube_integrations` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `type` enum('rancher','argocd','harbor','prometheus','grafana','vault','lens','other') NOT NULL,
  `api_url` varchar(500) DEFAULT NULL,
  `api_token` text,
  `api_token_encrypted` text,
  `username` varchar(255) DEFAULT NULL,
  `password_encrypted` text,
  `config` json DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `status` enum('connected','disconnected','error') DEFAULT 'disconnected',
  `last_check` timestamp NULL DEFAULT NULL,
  `error_message` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_integration` (`type`,`api_url`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `kube_integrations`
--

LOCK TABLES `kube_integrations` WRITE;
/*!40000 ALTER TABLE `kube_integrations` DISABLE KEYS */;
INSERT INTO `kube_integrations` VALUES (1,'Docker Hub','harbor','https://hub.docker.com',NULL,NULL,NULL,NULL,NULL,0,'disconnected',NULL,NULL,'2025-12-27 02:33:10','2025-12-27 02:33:10');
/*!40000 ALTER TABLE `kube_integrations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `kube_namespaces`
--

DROP TABLE IF EXISTS `kube_namespaces`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kube_namespaces` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cluster_id` int NOT NULL,
  `name` varchar(253) NOT NULL,
  `status` varchar(50) DEFAULT NULL,
  `labels` json DEFAULT NULL,
  `annotations` json DEFAULT NULL,
  `resource_quota` json DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_cluster_namespace` (`cluster_id`,`name`),
  CONSTRAINT `kube_namespaces_ibfk_1` FOREIGN KEY (`cluster_id`) REFERENCES `kube_clusters` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `kube_namespaces`
--

LOCK TABLES `kube_namespaces` WRITE;
/*!40000 ALTER TABLE `kube_namespaces` DISABLE KEYS */;
/*!40000 ALTER TABLE `kube_namespaces` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `kube_pods`
--

DROP TABLE IF EXISTS `kube_pods`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kube_pods` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cluster_id` int NOT NULL,
  `namespace` varchar(253) NOT NULL,
  `name` varchar(253) NOT NULL,
  `phase` enum('Pending','Running','Succeeded','Failed','Unknown') DEFAULT 'Pending',
  `node_name` varchar(253) DEFAULT NULL,
  `ip` varchar(45) DEFAULT NULL,
  `containers` json DEFAULT NULL,
  `init_containers` json DEFAULT NULL,
  `cpu_request` varchar(20) DEFAULT NULL,
  `cpu_limit` varchar(20) DEFAULT NULL,
  `memory_request` varchar(20) DEFAULT NULL,
  `memory_limit` varchar(20) DEFAULT NULL,
  `conditions` json DEFAULT NULL,
  `restart_count` int DEFAULT '0',
  `k8s_created_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_pod` (`cluster_id`,`namespace`,`name`),
  KEY `idx_phase` (`phase`),
  KEY `idx_node` (`node_name`),
  CONSTRAINT `kube_pods_ibfk_1` FOREIGN KEY (`cluster_id`) REFERENCES `kube_clusters` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `kube_pods`
--

LOCK TABLES `kube_pods` WRITE;
/*!40000 ALTER TABLE `kube_pods` DISABLE KEYS */;
/*!40000 ALTER TABLE `kube_pods` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `kube_services`
--

DROP TABLE IF EXISTS `kube_services`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kube_services` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cluster_id` int NOT NULL,
  `namespace` varchar(253) NOT NULL,
  `name` varchar(253) NOT NULL,
  `type` enum('ClusterIP','NodePort','LoadBalancer','ExternalName') DEFAULT 'ClusterIP',
  `cluster_ip` varchar(45) DEFAULT NULL,
  `external_ip` varchar(255) DEFAULT NULL,
  `ports` json DEFAULT NULL,
  `selector` json DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_service` (`cluster_id`,`namespace`,`name`),
  CONSTRAINT `kube_services_ibfk_1` FOREIGN KEY (`cluster_id`) REFERENCES `kube_clusters` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `kube_services`
--

LOCK TABLES `kube_services` WRITE;
/*!40000 ALTER TABLE `kube_services` DISABLE KEYS */;
/*!40000 ALTER TABLE `kube_services` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `monitoring_activity_logs`
--

DROP TABLE IF EXISTS `monitoring_activity_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `monitoring_activity_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int DEFAULT NULL,
  `environment_id` int DEFAULT NULL,
  `action_type` enum('container_start','container_stop','container_restart','deploy','undeploy','scale','config_change','alert_ack','alert_resolve') NOT NULL,
  `resource_type` varchar(50) DEFAULT NULL,
  `resource_id` varchar(100) DEFAULT NULL,
  `resource_name` varchar(255) DEFAULT NULL,
  `details` json DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_monitoring_log_user` (`user_id`),
  KEY `idx_monitoring_log_env` (`environment_id`),
  KEY `idx_monitoring_log_time` (`created_at`),
  CONSTRAINT `monitoring_activity_logs_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `monitoring_activity_logs_ibfk_2` FOREIGN KEY (`environment_id`) REFERENCES `client_environments` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `monitoring_activity_logs`
--

LOCK TABLES `monitoring_activity_logs` WRITE;
/*!40000 ALTER TABLE `monitoring_activity_logs` DISABLE KEYS */;
INSERT INTO `monitoring_activity_logs` VALUES (1,1,1,'deploy','stack','2','mikj',NULL,'::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-02 05:37:15'),(2,1,1,'deploy','stack','3','promethus',NULL,'::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 20:14:51'),(3,1,NULL,'container_restart','container','1ef2c8ca91a2',NULL,NULL,'::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-04 06:28:49'),(4,1,NULL,'container_stop','container','1ef2c8ca91a2',NULL,NULL,'::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-04 06:32:56'),(5,1,NULL,'container_stop','container','5db9a3b5631e',NULL,NULL,'::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-04 06:32:59'),(6,1,NULL,'container_stop','container','bf9bf1ad408f',NULL,NULL,'::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-04 06:33:00'),(7,1,NULL,'container_stop','container','fac23fbbb946',NULL,NULL,'::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-04 06:33:02'),(8,1,NULL,'container_start','container','1ef2c8ca91a2',NULL,NULL,'::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-04 06:33:20'),(9,1,NULL,'container_start','container','5db9a3b5631e',NULL,NULL,'::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-04 06:33:21'),(10,1,NULL,'container_start','container','bf9bf1ad408f',NULL,NULL,'::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-04 06:33:23'),(11,1,NULL,'container_start','container','fac23fbbb946',NULL,NULL,'::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-04 06:33:24');
/*!40000 ALTER TABLE `monitoring_activity_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `monitoring_alert_incidents`
--

DROP TABLE IF EXISTS `monitoring_alert_incidents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `monitoring_alert_incidents` (
  `id` int NOT NULL AUTO_INCREMENT,
  `rule_id` int NOT NULL,
  `environment_id` int DEFAULT NULL,
  `container_id` varchar(64) DEFAULT NULL,
  `resource_name` varchar(255) DEFAULT NULL,
  `triggered_value` decimal(10,2) DEFAULT NULL,
  `threshold_value` decimal(10,2) DEFAULT NULL,
  `status` enum('firing','acknowledged','resolved','silenced') DEFAULT 'firing',
  `triggered_at` datetime NOT NULL,
  `acknowledged_at` datetime DEFAULT NULL,
  `acknowledged_by` int DEFAULT NULL,
  `resolved_at` datetime DEFAULT NULL,
  `resolved_by` int DEFAULT NULL,
  `notes` text,
  `notification_sent` tinyint(1) DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `environment_id` (`environment_id`),
  KEY `acknowledged_by` (`acknowledged_by`),
  KEY `resolved_by` (`resolved_by`),
  KEY `idx_incident_status` (`status`),
  KEY `idx_incident_time` (`triggered_at`),
  KEY `idx_incident_rule` (`rule_id`),
  CONSTRAINT `monitoring_alert_incidents_ibfk_1` FOREIGN KEY (`rule_id`) REFERENCES `monitoring_alert_rules` (`id`) ON DELETE CASCADE,
  CONSTRAINT `monitoring_alert_incidents_ibfk_2` FOREIGN KEY (`environment_id`) REFERENCES `client_environments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `monitoring_alert_incidents_ibfk_3` FOREIGN KEY (`acknowledged_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `monitoring_alert_incidents_ibfk_4` FOREIGN KEY (`resolved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `monitoring_alert_incidents`
--

LOCK TABLES `monitoring_alert_incidents` WRITE;
/*!40000 ALTER TABLE `monitoring_alert_incidents` DISABLE KEYS */;
/*!40000 ALTER TABLE `monitoring_alert_incidents` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `monitoring_alert_rules`
--

DROP TABLE IF EXISTS `monitoring_alert_rules`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `monitoring_alert_rules` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `description` text,
  `environment_id` int DEFAULT NULL,
  `metric_type` enum('cpu','memory','disk','network','container_status','response_time','custom') NOT NULL,
  `metric_query` varchar(500) DEFAULT NULL,
  `operator` enum('gt','lt','eq','ne','gte','lte') NOT NULL,
  `threshold` decimal(10,2) NOT NULL,
  `threshold_unit` varchar(20) DEFAULT NULL,
  `duration_seconds` int DEFAULT '300',
  `severity` enum('critical','warning','info') DEFAULT 'warning',
  `notification_channels` json DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `last_triggered` datetime DEFAULT NULL,
  `trigger_count` int DEFAULT '0',
  `created_by` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `created_by` (`created_by`),
  KEY `idx_alert_rule_active` (`is_active`),
  KEY `idx_alert_rule_env` (`environment_id`),
  CONSTRAINT `monitoring_alert_rules_ibfk_1` FOREIGN KEY (`environment_id`) REFERENCES `client_environments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `monitoring_alert_rules_ibfk_2` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `monitoring_alert_rules`
--

LOCK TABLES `monitoring_alert_rules` WRITE;
/*!40000 ALTER TABLE `monitoring_alert_rules` DISABLE KEYS */;
INSERT INTO `monitoring_alert_rules` VALUES (1,'High CPU Usage','Alert when CPU usage exceeds 80%',NULL,'cpu',NULL,'gt',80.00,'%',300,'warning',NULL,1,NULL,0,1,'2025-12-24 09:56:09','2025-12-24 09:56:09'),(2,'Critical CPU Usage','Alert when CPU usage exceeds 95%',NULL,'cpu',NULL,'gt',95.00,'%',120,'critical',NULL,1,NULL,0,1,'2025-12-24 09:56:09','2025-12-24 09:56:09'),(3,'High Memory Usage','Alert when memory usage exceeds 85%',NULL,'memory',NULL,'gt',85.00,'%',300,'warning',NULL,1,NULL,0,1,'2025-12-24 09:56:09','2025-12-24 09:56:09'),(4,'Critical Memory Usage','Alert when memory usage exceeds 95%',NULL,'memory',NULL,'gt',95.00,'%',120,'critical',NULL,1,NULL,0,1,'2025-12-24 09:56:09','2025-12-24 09:56:09'),(5,'Disk Space Warning','Alert when disk usage exceeds 80%',NULL,'disk',NULL,'gt',80.00,'%',600,'warning',NULL,1,NULL,0,1,'2025-12-24 09:56:09','2025-12-24 09:56:09'),(6,'Container Stopped','Alert when a container stops unexpectedly',NULL,'container_status',NULL,'eq',0.00,'running',60,'critical',NULL,1,NULL,0,1,'2025-12-24 09:56:09','2025-12-24 09:56:09');
/*!40000 ALTER TABLE `monitoring_alert_rules` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `monitoring_config`
--

DROP TABLE IF EXISTS `monitoring_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `monitoring_config` (
  `id` int NOT NULL AUTO_INCREMENT,
  `service_name` enum('portainer','grafana','prometheus') NOT NULL,
  `api_url` varchar(255) NOT NULL,
  `api_username` varchar(100) DEFAULT NULL,
  `api_password_encrypted` text,
  `api_token_encrypted` text,
  `is_active` tinyint(1) DEFAULT '1',
  `last_health_check` datetime DEFAULT NULL,
  `health_status` enum('healthy','unhealthy','unknown') DEFAULT 'unknown',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_service` (`service_name`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `monitoring_config`
--

LOCK TABLES `monitoring_config` WRITE;
/*!40000 ALTER TABLE `monitoring_config` DISABLE KEYS */;
INSERT INTO `monitoring_config` VALUES (1,'portainer','http://localhost:9000','admin','code0admin@981#','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MSwidXNlcm5hbWUiOiJhZG1pbiIsInJvbGUiOjEsInNjb3BlIjoiZGVmYXVsdCIsImZvcmNlQ2hhbmdlUGFzc3dvcmQiOmZhbHNlLCJleHAiOjE3Njc1MzcwMDksImlhdCI6MTc2NzUwODIwOSwianRpIjoiYmI1ZTg0ZDUtZjQwZC00ZThmLWE5MzgtYzQ0NWIyZWZmMjVlIn0.hWnr2dLX5DtPiI_9YOenUMJothe3C4yvtJ_qNEJZSUI',1,'2026-01-04 11:31:00','healthy','2025-12-24 09:56:09','2026-01-04 06:31:00'),(2,'grafana','http://localhost:3001','admin','Code0Admin123!',NULL,1,'2026-01-04 11:31:00','healthy','2025-12-24 09:56:09','2026-01-04 06:31:00'),(3,'prometheus','http://localhost:9090','',NULL,NULL,1,'2026-01-04 11:31:00','healthy','2025-12-24 09:56:09','2026-01-04 06:31:00');
/*!40000 ALTER TABLE `monitoring_config` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `monitoring_sso_tokens`
--

DROP TABLE IF EXISTS `monitoring_sso_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `monitoring_sso_tokens` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `service_name` enum('portainer','grafana') NOT NULL,
  `service_user_id` int DEFAULT NULL,
  `access_token` text,
  `refresh_token` text,
  `expires_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_user_service` (`user_id`,`service_name`),
  CONSTRAINT `monitoring_sso_tokens_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `monitoring_sso_tokens`
--

LOCK TABLES `monitoring_sso_tokens` WRITE;
/*!40000 ALTER TABLE `monitoring_sso_tokens` DISABLE KEYS */;
/*!40000 ALTER TABLE `monitoring_sso_tokens` ENABLE KEYS */;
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
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_items`
--

LOCK TABLES `order_items` WRITE;
/*!40000 ALTER TABLE `order_items` DISABLE KEYS */;
INSERT INTO `order_items` VALUES (1,4,1,'Basic Website',NULL,1,499.00,499.00,NULL,'2025-12-23 16:00:57'),(2,4,2,'E-Commerce Website',NULL,1,1499.00,1499.00,NULL,'2025-12-23 16:00:57'),(3,5,1,'Basic Website',NULL,2,499.00,998.00,NULL,'2025-12-23 16:06:58'),(4,5,2,'E-Commerce Website',NULL,2,1499.00,2998.00,NULL,'2025-12-23 16:06:58'),(5,6,1,'Basic Website',NULL,2,499.00,998.00,NULL,'2025-12-23 16:14:12'),(6,6,2,'E-Commerce Website',NULL,2,1499.00,2998.00,NULL,'2025-12-23 16:14:12'),(7,7,1,'Basic Website',NULL,1,499.00,499.00,NULL,'2025-12-23 16:20:32'),(8,7,2,'E-Commerce Website',NULL,1,1499.00,1499.00,NULL,'2025-12-23 16:20:32'),(9,8,1,'Basic Website',NULL,1,499.00,499.00,NULL,'2025-12-23 16:20:43'),(10,8,2,'E-Commerce Website',NULL,1,1499.00,1499.00,NULL,'2025-12-23 16:20:43'),(11,9,1,'Basic Website',NULL,1,499.00,499.00,NULL,'2025-12-23 16:25:11'),(12,9,2,'E-Commerce Website',NULL,1,1499.00,1499.00,NULL,'2025-12-23 16:25:11'),(13,10,1,'Basic Website',NULL,1,499.00,499.00,NULL,'2025-12-23 16:25:21'),(14,10,2,'E-Commerce Website',NULL,1,1499.00,1499.00,NULL,'2025-12-23 16:25:21'),(15,11,1,'Basic Website',NULL,1,499.00,499.00,NULL,'2025-12-23 16:26:02'),(16,11,2,'E-Commerce Website',NULL,1,1499.00,1499.00,NULL,'2025-12-23 16:26:02'),(17,11,5,'UI/UX Design Package',NULL,1,799.00,799.00,NULL,'2025-12-23 16:26:02');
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
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `orders`
--

LOCK TABLES `orders` WRITE;
/*!40000 ALTER TABLE `orders` DISABLE KEYS */;
INSERT INTO `orders` VALUES (4,'ORD-1766505656996',1,'pending','unpaid',NULL,NULL,0.00,0.00,0.00,1998.00,NULL,NULL,NULL,'2025-12-23 16:00:56','2025-12-23 16:00:56'),(5,'ORD-1766506018989',1,'pending','unpaid',NULL,NULL,0.00,0.00,0.00,3996.00,NULL,NULL,NULL,'2025-12-23 16:06:58','2025-12-23 16:06:58'),(6,'ORD-1766506452297',1,'pending','unpaid',NULL,NULL,0.00,0.00,0.00,3996.00,NULL,NULL,2,'2025-12-23 16:14:12','2025-12-23 16:14:12'),(7,'ORD-1766506832742',2,'pending','unpaid',NULL,NULL,1998.00,0.00,0.00,1998.00,NULL,NULL,NULL,'2025-12-23 16:20:32','2025-12-23 16:20:32'),(8,'ORD-1766506843641',2,'pending','unpaid',NULL,NULL,1998.00,0.00,0.00,1998.00,NULL,NULL,NULL,'2025-12-23 16:20:43','2025-12-23 16:20:43'),(9,'ORD-1766507111356',2,'cancelled','unpaid',NULL,NULL,1998.00,0.00,0.00,1998.00,NULL,NULL,NULL,'2025-12-23 16:25:11','2025-12-25 09:51:03'),(10,'ORD-1766507121398',2,'cancelled','unpaid',NULL,NULL,1998.00,0.00,0.00,1998.00,NULL,NULL,NULL,'2025-12-23 16:25:21','2025-12-25 09:50:54'),(11,'ORD-1766507162686',2,'cancelled','unpaid',NULL,NULL,2797.00,0.00,0.00,2797.00,NULL,NULL,3,'2025-12-23 16:26:02','2025-12-25 09:50:47');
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
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
) ENGINE=InnoDB AUTO_INCREMENT=27 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
) ENGINE=InnoDB AUTO_INCREMENT=21 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
-- Table structure for table `registry_images`
--

DROP TABLE IF EXISTS `registry_images`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `registry_images` (
  `id` int NOT NULL AUTO_INCREMENT,
  `registry_id` int NOT NULL,
  `repository` varchar(255) NOT NULL,
  `tag` varchar(255) NOT NULL DEFAULT 'latest',
  `digest` varchar(255) DEFAULT NULL,
  `size_bytes` bigint DEFAULT '0',
  `architecture` varchar(50) DEFAULT NULL,
  `os` varchar(50) DEFAULT NULL,
  `labels` json DEFAULT NULL,
  `created_at_registry` timestamp NULL DEFAULT NULL,
  `pushed_at` timestamp NULL DEFAULT NULL,
  `vulnerability_count` int DEFAULT '0',
  `last_scan` timestamp NULL DEFAULT NULL,
  `scan_status` enum('pending','scanning','completed','failed') DEFAULT 'pending',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_image` (`registry_id`,`repository`,`tag`),
  KEY `idx_repository` (`repository`),
  CONSTRAINT `registry_images_ibfk_1` FOREIGN KEY (`registry_id`) REFERENCES `container_registries` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `registry_images`
--

LOCK TABLES `registry_images` WRITE;
/*!40000 ALTER TABLE `registry_images` DISABLE KEYS */;
/*!40000 ALTER TABLE `registry_images` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `registry_webhooks`
--

DROP TABLE IF EXISTS `registry_webhooks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `registry_webhooks` (
  `id` int NOT NULL AUTO_INCREMENT,
  `registry_id` int NOT NULL,
  `name` varchar(100) NOT NULL,
  `event_types` json DEFAULT NULL,
  `target_url` varchar(500) DEFAULT NULL,
  `secret` varchar(255) DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `last_triggered` timestamp NULL DEFAULT NULL,
  `trigger_count` int DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `registry_id` (`registry_id`),
  CONSTRAINT `registry_webhooks_ibfk_1` FOREIGN KEY (`registry_id`) REFERENCES `container_registries` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `registry_webhooks`
--

LOCK TABLES `registry_webhooks` WRITE;
/*!40000 ALTER TABLE `registry_webhooks` DISABLE KEYS */;
/*!40000 ALTER TABLE `registry_webhooks` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `resource_usage_logs`
--

DROP TABLE IF EXISTS `resource_usage_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `resource_usage_logs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `environment_id` int NOT NULL,
  `container_id` varchar(64) DEFAULT NULL,
  `container_name` varchar(255) DEFAULT NULL,
  `cpu_percent` decimal(5,2) DEFAULT NULL,
  `memory_usage` bigint DEFAULT NULL,
  `memory_limit` bigint DEFAULT NULL,
  `memory_percent` decimal(5,2) DEFAULT NULL,
  `network_rx_bytes` bigint DEFAULT '0',
  `network_tx_bytes` bigint DEFAULT '0',
  `disk_read_bytes` bigint DEFAULT '0',
  `disk_write_bytes` bigint DEFAULT '0',
  `recorded_at` datetime NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_usage_env_time` (`environment_id`,`recorded_at`),
  KEY `idx_usage_container` (`container_id`,`recorded_at`),
  CONSTRAINT `resource_usage_logs_ibfk_1` FOREIGN KEY (`environment_id`) REFERENCES `client_environments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `resource_usage_logs`
--

LOCK TABLES `resource_usage_logs` WRITE;
/*!40000 ALTER TABLE `resource_usage_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `resource_usage_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `selfhosted_k8s_clusters`
--

DROP TABLE IF EXISTS `selfhosted_k8s_clusters`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `selfhosted_k8s_clusters` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `description` text,
  `cluster_type` enum('k3s','kubeadm','microk8s','existing') NOT NULL,
  `kubernetes_version` varchar(20) DEFAULT NULL,
  `status` enum('pending','installing','active','degraded','offline','error') DEFAULT 'pending',
  `status_message` text,
  `api_server_url` varchar(500) DEFAULT NULL,
  `kubeconfig_encrypted` text,
  `master_server_id` int DEFAULT NULL,
  `master_ip` varchar(45) DEFAULT NULL,
  `master_hostname` varchar(255) DEFAULT NULL,
  `cluster_token_encrypted` text,
  `pod_cidr` varchar(50) DEFAULT '10.42.0.0/16',
  `service_cidr` varchar(50) DEFAULT '10.43.0.0/16',
  `cluster_dns` varchar(45) DEFAULT '10.43.0.10',
  `traefik_enabled` tinyint(1) DEFAULT '1',
  `servicelb_enabled` tinyint(1) DEFAULT '1',
  `local_storage_enabled` tinyint(1) DEFAULT '1',
  `metrics_server_enabled` tinyint(1) DEFAULT '1',
  `node_count` int DEFAULT '0',
  `pod_count` int DEFAULT '0',
  `namespace_count` int DEFAULT '0',
  `last_health_check` timestamp NULL DEFAULT NULL,
  `health_status` enum('healthy','warning','critical','unknown') DEFAULT 'unknown',
  `created_by` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_cluster_name` (`name`),
  KEY `idx_status` (`status`),
  KEY `idx_type` (`cluster_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `selfhosted_k8s_clusters`
--

LOCK TABLES `selfhosted_k8s_clusters` WRITE;
/*!40000 ALTER TABLE `selfhosted_k8s_clusters` DISABLE KEYS */;
/*!40000 ALTER TABLE `selfhosted_k8s_clusters` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `selfhosted_k8s_nodes`
--

DROP TABLE IF EXISTS `selfhosted_k8s_nodes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `selfhosted_k8s_nodes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cluster_id` int NOT NULL,
  `node_name` varchar(255) NOT NULL,
  `role` enum('master','worker') DEFAULT 'worker',
  `server_id` int DEFAULT NULL,
  `ip_address` varchar(45) NOT NULL,
  `hostname` varchar(255) DEFAULT NULL,
  `ssh_port` int DEFAULT '22',
  `ssh_user` varchar(100) DEFAULT 'root',
  `ssh_key_id` int DEFAULT NULL,
  `status` enum('pending','joining','ready','not_ready','offline','draining','error') DEFAULT 'pending',
  `status_message` text,
  `kubelet_version` varchar(20) DEFAULT NULL,
  `container_runtime` varchar(100) DEFAULT NULL,
  `os_image` varchar(100) DEFAULT NULL,
  `kernel_version` varchar(50) DEFAULT NULL,
  `architecture` varchar(20) DEFAULT NULL,
  `cpu_capacity` varchar(20) DEFAULT NULL,
  `memory_capacity` varchar(20) DEFAULT NULL,
  `pods_capacity` int DEFAULT NULL,
  `cpu_allocatable` varchar(20) DEFAULT NULL,
  `memory_allocatable` varchar(20) DEFAULT NULL,
  `pods_allocatable` int DEFAULT NULL,
  `conditions` json DEFAULT NULL,
  `labels` json DEFAULT NULL,
  `taints` json DEFAULT NULL,
  `joined_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_node` (`cluster_id`,`node_name`),
  KEY `idx_status` (`status`),
  KEY `idx_role` (`role`),
  CONSTRAINT `selfhosted_k8s_nodes_ibfk_1` FOREIGN KEY (`cluster_id`) REFERENCES `selfhosted_k8s_clusters` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `selfhosted_k8s_nodes`
--

LOCK TABLES `selfhosted_k8s_nodes` WRITE;
/*!40000 ALTER TABLE `selfhosted_k8s_nodes` DISABLE KEYS */;
/*!40000 ALTER TABLE `selfhosted_k8s_nodes` ENABLE KEYS */;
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
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
) ENGINE=InnoDB AUTO_INCREMENT=21 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `server_connection_logs`
--

LOCK TABLES `server_connection_logs` WRITE;
/*!40000 ALTER TABLE `server_connection_logs` DISABLE KEYS */;
INSERT INTO `server_connection_logs` VALUES (8,8,1,'::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','connected',0,NULL,'2025-12-25 16:29:19'),(9,8,1,'::ffff:127.0.0.1',NULL,'disconnected',0,NULL,'2025-12-25 16:30:49'),(19,8,1,'::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','connected',0,NULL,'2026-01-03 18:47:00'),(20,8,1,'::ffff:127.0.0.1',NULL,'disconnected',0,NULL,'2026-01-03 18:48:25');
/*!40000 ALTER TABLE `server_connection_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `server_health_checks`
--

DROP TABLE IF EXISTS `server_health_checks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `server_health_checks` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `server_id` int NOT NULL,
  `status` enum('online','offline','timeout','error') NOT NULL,
  `response_time_ms` int DEFAULT NULL COMMENT 'Response time in milliseconds',
  `error_message` varchar(255) DEFAULT NULL,
  `checked_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_health_server` (`server_id`),
  KEY `idx_health_checked` (`checked_at`),
  KEY `idx_health_status` (`status`),
  CONSTRAINT `server_health_checks_ibfk_1` FOREIGN KEY (`server_id`) REFERENCES `client_servers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=429 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `server_health_checks`
--

LOCK TABLES `server_health_checks` WRITE;
/*!40000 ALTER TABLE `server_health_checks` DISABLE KEYS */;
INSERT INTO `server_health_checks` VALUES (3,8,'online',298,NULL,'2025-12-26 05:24:51'),(6,8,'online',224,NULL,'2025-12-26 05:29:51'),(9,8,'online',219,NULL,'2025-12-26 05:32:10'),(12,8,'online',298,NULL,'2025-12-26 05:37:10'),(15,8,'online',305,NULL,'2025-12-26 05:39:42'),(18,8,'online',298,NULL,'2025-12-26 05:42:29'),(21,8,'online',296,NULL,'2025-12-26 05:47:29'),(24,8,'online',296,NULL,'2025-12-26 05:52:30'),(27,8,'online',297,NULL,'2025-12-26 05:56:16'),(30,8,'online',213,NULL,'2025-12-26 06:01:16'),(33,8,'online',285,NULL,'2025-12-26 06:06:16'),(36,8,'online',216,NULL,'2025-12-26 06:11:16'),(39,8,'online',294,NULL,'2025-12-26 06:11:59'),(42,8,'online',292,NULL,'2025-12-26 06:16:59'),(45,8,'online',245,NULL,'2025-12-26 06:21:59'),(48,8,'online',298,NULL,'2025-12-26 06:26:59'),(51,8,'online',299,NULL,'2025-12-26 06:31:59'),(54,8,'online',325,NULL,'2025-12-26 06:36:59'),(57,8,'online',298,NULL,'2025-12-26 06:41:59'),(60,8,'online',302,NULL,'2025-12-26 06:46:59'),(63,8,'online',287,NULL,'2025-12-26 06:51:59'),(66,8,'online',255,NULL,'2025-12-26 06:56:59'),(69,8,'online',299,NULL,'2025-12-26 07:01:59'),(72,8,'online',298,NULL,'2025-12-26 07:06:59'),(75,8,'online',300,NULL,'2025-12-26 07:11:59'),(78,8,'online',247,NULL,'2025-12-26 07:16:59'),(81,8,'online',223,NULL,'2025-12-26 07:22:00'),(84,8,'online',246,NULL,'2025-12-26 07:26:59'),(87,8,'online',402,NULL,'2025-12-26 07:31:59'),(88,8,'online',218,NULL,'2025-12-26 07:36:58'),(89,8,'online',228,NULL,'2025-12-26 07:41:58'),(90,8,'online',253,NULL,'2025-12-26 07:46:58'),(91,8,'online',282,NULL,'2025-12-26 07:51:58'),(92,8,'online',306,NULL,'2025-12-26 07:56:59'),(93,8,'online',231,NULL,'2025-12-26 08:01:58'),(94,8,'online',259,NULL,'2025-12-26 08:06:58'),(95,8,'online',287,NULL,'2025-12-26 08:11:59'),(96,8,'online',233,NULL,'2025-12-26 08:16:58'),(97,8,'online',251,NULL,'2025-12-26 08:21:58'),(98,8,'online',244,NULL,'2025-12-26 08:26:58'),(99,8,'online',226,NULL,'2025-12-26 08:31:58'),(100,8,'online',319,NULL,'2025-12-26 08:36:59'),(101,8,'online',247,NULL,'2025-12-26 08:41:58'),(102,8,'online',293,NULL,'2025-12-26 08:46:59'),(103,8,'online',291,NULL,'2025-12-26 08:51:59'),(104,8,'online',266,NULL,'2025-12-26 08:56:59'),(105,8,'online',238,NULL,'2025-12-26 09:01:59'),(106,8,'online',211,NULL,'2025-12-26 09:06:59'),(107,8,'online',276,NULL,'2025-12-26 09:09:05'),(108,8,'online',308,NULL,'2025-12-26 09:14:05'),(109,8,'online',232,NULL,'2025-12-26 09:19:05'),(110,8,'online',208,NULL,'2025-12-26 09:24:05'),(111,8,'online',385,NULL,'2025-12-26 09:29:05'),(112,8,'online',304,NULL,'2025-12-26 09:34:05'),(113,8,'online',227,NULL,'2025-12-26 09:39:05'),(114,8,'online',257,NULL,'2025-12-26 09:44:05'),(115,8,'online',282,NULL,'2025-12-26 09:49:05'),(116,8,'online',224,NULL,'2025-12-26 09:54:05'),(117,8,'online',240,NULL,'2025-12-26 09:55:14'),(118,8,'online',289,NULL,'2025-12-26 10:00:14'),(119,8,'online',241,NULL,'2025-12-26 18:04:39'),(120,8,'online',272,NULL,'2025-12-26 18:09:39'),(121,8,'online',255,NULL,'2025-12-26 18:14:39'),(122,8,'online',278,NULL,'2025-12-26 18:19:39'),(123,8,'online',304,NULL,'2025-12-26 18:24:39'),(124,8,'online',404,NULL,'2025-12-26 18:27:43'),(125,8,'online',528,NULL,'2025-12-26 18:32:43'),(126,8,'online',412,NULL,'2025-12-26 18:37:43'),(127,8,'online',379,NULL,'2025-12-26 18:42:43'),(128,8,'online',318,NULL,'2025-12-26 18:47:42'),(129,8,'online',388,NULL,'2025-12-26 18:52:43'),(130,8,'online',336,NULL,'2025-12-26 18:52:57'),(131,8,'online',246,NULL,'2025-12-27 02:07:31'),(132,8,'online',270,NULL,'2025-12-27 02:12:31'),(133,8,'online',329,NULL,'2025-12-27 02:17:32'),(134,8,'online',243,NULL,'2025-12-27 02:22:32'),(135,8,'online',282,NULL,'2025-12-27 02:27:32'),(136,8,'online',289,NULL,'2025-12-27 02:32:32'),(137,8,'online',292,NULL,'2025-12-27 02:33:48'),(138,8,'online',315,NULL,'2025-12-27 02:38:48'),(139,8,'online',325,NULL,'2025-12-27 02:43:48'),(140,8,'online',233,NULL,'2025-12-27 02:48:48'),(141,8,'online',239,NULL,'2025-12-27 02:53:48'),(142,8,'online',311,NULL,'2025-12-27 02:58:48'),(143,8,'online',227,NULL,'2025-12-27 03:02:16'),(144,8,'online',214,NULL,'2025-12-27 03:05:31'),(145,8,'online',223,NULL,'2025-12-27 03:07:24'),(146,8,'online',213,NULL,'2025-12-27 03:12:24'),(147,8,'online',303,NULL,'2025-12-27 03:17:24'),(148,8,'online',216,NULL,'2025-12-27 03:22:24'),(149,8,'online',330,NULL,'2025-12-27 03:22:58'),(150,8,'online',296,NULL,'2025-12-27 08:02:30'),(151,8,'online',223,NULL,'2025-12-27 08:04:25'),(152,8,'online',292,NULL,'2025-12-27 08:05:58'),(153,8,'online',2360,NULL,'2025-12-27 08:11:00'),(154,8,'online',327,NULL,'2025-12-27 08:11:47'),(155,8,'online',219,NULL,'2025-12-27 08:16:51'),(156,8,'online',250,NULL,'2025-12-27 08:21:51'),(157,8,'online',281,NULL,'2025-12-27 08:26:51'),(158,8,'online',212,NULL,'2025-12-27 08:30:36'),(159,8,'online',214,NULL,'2025-12-27 08:32:03'),(160,8,'online',241,NULL,'2025-12-27 08:37:03'),(161,8,'online',289,NULL,'2025-12-27 08:42:03'),(162,8,'online',226,NULL,'2025-12-27 08:45:32'),(163,8,'online',287,NULL,'2025-12-27 08:50:32'),(164,8,'online',275,NULL,'2025-12-27 08:55:32'),(165,8,'online',310,NULL,'2025-12-27 09:00:32'),(166,8,'online',219,NULL,'2025-12-27 09:05:32'),(167,8,'online',215,NULL,'2025-12-27 09:10:32'),(168,8,'online',229,NULL,'2025-12-27 09:15:32'),(169,8,'online',217,NULL,'2025-12-27 09:20:32'),(170,8,'online',247,NULL,'2025-12-27 09:25:32'),(171,8,'online',322,NULL,'2025-12-27 10:00:40'),(172,8,'online',213,NULL,'2025-12-27 12:45:08'),(173,8,'online',217,NULL,'2025-12-27 12:50:08'),(174,8,'online',272,NULL,'2025-12-27 12:55:08'),(175,8,'online',220,NULL,'2025-12-27 13:00:08'),(176,8,'online',239,NULL,'2025-12-27 13:04:26'),(177,8,'online',305,NULL,'2025-12-27 13:05:05'),(178,8,'online',219,NULL,'2025-12-27 13:06:26'),(179,8,'online',299,NULL,'2025-12-27 13:06:58'),(180,8,'online',233,NULL,'2025-12-27 13:11:58'),(181,8,'online',212,NULL,'2025-12-27 13:16:58'),(182,8,'online',224,NULL,'2025-12-27 13:17:13'),(183,8,'online',212,NULL,'2025-12-27 13:17:32'),(184,8,'online',244,NULL,'2025-12-27 13:22:32'),(185,8,'online',272,NULL,'2025-12-27 13:27:24'),(186,8,'online',233,NULL,'2025-12-27 13:30:43'),(187,8,'online',226,NULL,'2025-12-27 17:41:32'),(188,8,'online',245,NULL,'2025-12-27 17:45:47'),(189,8,'online',263,NULL,'2025-12-27 17:50:47'),(190,8,'online',220,NULL,'2025-12-27 17:55:47'),(191,8,'online',225,NULL,'2025-12-27 18:00:47'),(192,8,'online',222,NULL,'2025-12-27 18:05:31'),(193,8,'online',225,NULL,'2025-12-27 18:10:31'),(194,8,'online',275,NULL,'2025-12-27 18:15:31'),(195,8,'online',223,NULL,'2025-12-27 18:20:31'),(196,8,'online',331,NULL,'2025-12-27 18:25:31'),(197,8,'online',242,NULL,'2025-12-27 18:30:31'),(198,8,'online',225,NULL,'2025-12-27 18:33:24'),(199,8,'online',281,NULL,'2025-12-27 18:38:24'),(200,8,'online',214,NULL,'2025-12-27 18:43:24'),(201,8,'online',229,NULL,'2025-12-27 18:45:02'),(202,8,'online',212,NULL,'2025-12-27 18:50:02'),(203,8,'online',217,NULL,'2025-12-27 18:55:02'),(204,8,'online',220,NULL,'2025-12-27 19:00:02'),(205,8,'online',311,NULL,'2025-12-27 19:05:02'),(206,8,'online',219,NULL,'2025-12-27 19:10:02'),(207,8,'online',224,NULL,'2025-12-27 19:14:04'),(208,8,'online',298,NULL,'2025-12-27 19:19:04'),(209,8,'online',345,NULL,'2025-12-27 19:24:04'),(210,8,'online',387,NULL,'2025-12-27 19:29:04'),(211,8,'online',324,NULL,'2025-12-27 19:34:04'),(212,8,'online',468,NULL,'2025-12-27 19:39:04'),(213,8,'online',342,NULL,'2025-12-27 19:41:14'),(214,8,'online',232,NULL,'2025-12-27 19:46:14'),(215,8,'online',407,NULL,'2025-12-27 19:51:14'),(216,8,'online',301,NULL,'2025-12-28 06:11:21'),(217,8,'online',225,NULL,'2025-12-28 06:16:21'),(218,8,'online',259,NULL,'2025-12-28 06:21:21'),(219,8,'online',220,NULL,'2025-12-28 06:26:21'),(220,8,'online',260,NULL,'2025-12-28 06:31:21'),(221,8,'online',295,NULL,'2025-12-28 06:36:21'),(222,8,'online',230,NULL,'2025-12-28 06:41:21'),(223,8,'online',243,NULL,'2025-12-28 06:46:21'),(224,8,'online',3058,NULL,'2026-01-01 11:37:30'),(225,8,'online',1341,NULL,'2026-01-01 11:40:08'),(226,8,'online',5096,NULL,'2026-01-01 11:44:45'),(227,8,'online',3823,NULL,'2026-01-01 11:49:43'),(228,8,'online',2824,NULL,'2026-01-01 11:54:41'),(229,8,'online',965,NULL,'2026-01-01 11:59:40'),(230,8,'online',2571,NULL,'2026-01-01 12:04:40'),(231,8,'online',2658,NULL,'2026-01-01 12:09:40'),(232,8,'online',1497,NULL,'2026-01-01 12:14:39'),(233,8,'offline',NULL,'connect ENETUNREACH 18.212.211.203:22 - Local (0.0.0.0:0)','2026-01-01 12:19:38'),(234,8,'offline',NULL,'connect ENETUNREACH 18.212.211.203:22 - Local (0.0.0.0:0)','2026-01-01 12:24:38'),(235,8,'offline',NULL,'connect ENETUNREACH 18.212.211.203:22 - Local (0.0.0.0:0)','2026-01-01 12:29:38'),(236,8,'online',1773,NULL,'2026-01-01 12:34:40'),(237,8,'online',1098,NULL,'2026-01-01 12:39:40'),(238,8,'online',1931,NULL,'2026-01-01 12:44:41'),(239,8,'online',479,NULL,'2026-01-01 12:49:39'),(240,8,'online',1507,NULL,'2026-01-01 12:54:40'),(241,8,'online',407,NULL,'2026-01-01 12:59:39'),(242,8,'online',329,NULL,'2026-01-01 13:04:39'),(243,8,'online',294,NULL,'2026-01-01 13:09:39'),(244,8,'online',384,NULL,'2026-01-01 13:14:39'),(245,8,'online',296,NULL,'2026-01-01 13:19:39'),(246,8,'online',420,NULL,'2026-01-01 13:24:39'),(247,8,'online',402,NULL,'2026-01-01 13:29:39'),(248,8,'online',435,NULL,'2026-01-01 13:34:39'),(249,8,'online',338,NULL,'2026-01-01 13:39:39'),(250,8,'online',528,NULL,'2026-01-01 13:44:39'),(251,8,'online',430,NULL,'2026-01-01 13:49:39'),(252,8,'online',280,NULL,'2026-01-01 18:27:22'),(253,8,'online',245,NULL,'2026-01-01 18:32:23'),(254,8,'online',309,NULL,'2026-01-01 18:35:05'),(255,8,'online',298,NULL,'2026-01-01 18:40:05'),(256,8,'online',220,NULL,'2026-01-01 18:45:05'),(257,8,'online',299,NULL,'2026-01-01 18:50:05'),(258,8,'online',238,NULL,'2026-01-01 18:55:05'),(259,8,'online',2290,NULL,'2026-01-01 19:00:07'),(260,8,'online',234,NULL,'2026-01-01 19:05:05'),(261,8,'online',313,NULL,'2026-01-01 19:06:55'),(262,8,'online',333,NULL,'2026-01-01 19:11:55'),(263,8,'online',222,NULL,'2026-01-02 05:35:00'),(264,8,'online',302,NULL,'2026-01-02 05:40:00'),(265,8,'online',325,NULL,'2026-01-02 05:45:00'),(266,8,'online',354,NULL,'2026-01-02 05:50:00'),(267,8,'online',279,NULL,'2026-01-02 05:55:00'),(268,8,'online',293,NULL,'2026-01-02 10:22:47'),(269,8,'online',265,NULL,'2026-01-02 10:27:47'),(270,8,'online',214,NULL,'2026-01-02 10:32:47'),(271,8,'online',293,NULL,'2026-01-02 10:37:47'),(272,8,'online',227,NULL,'2026-01-02 10:42:47'),(273,8,'online',260,NULL,'2026-01-02 10:47:47'),(274,8,'online',218,NULL,'2026-01-02 10:52:47'),(275,8,'online',226,NULL,'2026-01-02 10:57:47'),(276,8,'online',210,NULL,'2026-01-02 11:02:47'),(277,8,'online',280,NULL,'2026-01-02 11:07:47'),(278,8,'online',227,NULL,'2026-01-02 11:12:47'),(279,8,'online',221,NULL,'2026-01-02 11:17:47'),(280,8,'online',264,NULL,'2026-01-02 11:22:47'),(281,8,'online',296,NULL,'2026-01-02 11:27:47'),(282,8,'online',300,NULL,'2026-01-02 11:32:47'),(283,8,'online',220,NULL,'2026-01-02 11:37:47'),(284,8,'online',250,NULL,'2026-01-02 11:42:47'),(285,8,'online',264,NULL,'2026-01-02 11:47:47'),(286,8,'online',222,NULL,'2026-01-02 11:52:47'),(287,8,'online',211,NULL,'2026-01-02 11:57:47'),(288,8,'online',317,NULL,'2026-01-02 12:02:47'),(289,8,'online',250,NULL,'2026-01-02 12:07:47'),(290,8,'online',256,NULL,'2026-01-02 12:12:47'),(291,8,'online',272,NULL,'2026-01-02 12:17:47'),(292,8,'online',301,NULL,'2026-01-02 12:22:47'),(293,8,'online',307,NULL,'2026-01-02 12:27:47'),(294,8,'online',316,NULL,'2026-01-02 12:32:47'),(295,8,'online',216,NULL,'2026-01-02 12:37:47'),(296,8,'online',263,NULL,'2026-01-02 12:42:47'),(297,8,'online',217,NULL,'2026-01-02 12:47:47'),(298,8,'online',225,NULL,'2026-01-02 12:52:47'),(299,8,'online',219,NULL,'2026-01-02 12:57:47'),(300,8,'online',208,NULL,'2026-01-02 13:02:47'),(301,8,'online',214,NULL,'2026-01-02 13:07:47'),(302,8,'online',214,NULL,'2026-01-02 13:12:47'),(303,8,'online',223,NULL,'2026-01-02 13:17:47'),(304,8,'online',225,NULL,'2026-01-02 13:22:47'),(305,8,'online',217,NULL,'2026-01-02 13:27:47'),(306,8,'online',231,NULL,'2026-01-02 13:32:47'),(307,8,'online',311,NULL,'2026-01-02 13:37:47'),(308,8,'online',226,NULL,'2026-01-02 13:42:47'),(309,8,'online',222,NULL,'2026-01-02 13:47:47'),(310,8,'online',265,NULL,'2026-01-02 13:52:47'),(311,8,'online',208,NULL,'2026-01-02 13:57:47'),(312,8,'online',227,NULL,'2026-01-02 14:02:47'),(313,8,'online',214,NULL,'2026-01-02 14:07:47'),(314,8,'online',261,NULL,'2026-01-02 14:12:47'),(315,8,'online',290,NULL,'2026-01-02 14:17:47'),(316,8,'online',314,NULL,'2026-01-02 14:22:47'),(317,8,'online',331,NULL,'2026-01-02 14:27:47'),(318,8,'online',213,NULL,'2026-01-02 14:32:47'),(319,8,'online',211,NULL,'2026-01-02 14:37:47'),(320,8,'online',220,NULL,'2026-01-02 14:42:47'),(321,8,'online',349,NULL,'2026-01-02 14:47:47'),(322,8,'online',311,NULL,'2026-01-02 14:52:47'),(323,8,'online',345,NULL,'2026-01-02 14:57:47'),(324,8,'online',2365,NULL,'2026-01-02 15:02:50'),(325,8,'online',1429,NULL,'2026-01-02 15:07:49'),(326,8,'online',1226,NULL,'2026-01-02 15:12:48'),(327,8,'online',530,NULL,'2026-01-02 15:17:48'),(328,8,'online',559,NULL,'2026-01-02 15:22:48'),(329,8,'online',565,NULL,'2026-01-02 15:27:48'),(330,8,'online',588,NULL,'2026-01-02 15:32:48'),(331,8,'online',617,NULL,'2026-01-02 15:37:48'),(332,8,'online',248,NULL,'2026-01-02 15:42:48'),(333,8,'online',216,NULL,'2026-01-03 10:25:44'),(334,8,'online',310,NULL,'2026-01-03 10:25:58'),(335,8,'online',213,NULL,'2026-01-03 10:26:39'),(336,8,'online',326,NULL,'2026-01-03 10:31:39'),(337,8,'online',252,NULL,'2026-01-03 10:36:39'),(338,8,'online',300,NULL,'2026-01-03 10:41:39'),(339,8,'online',220,NULL,'2026-01-03 10:46:39'),(340,8,'online',310,NULL,'2026-01-03 10:49:52'),(341,8,'online',320,NULL,'2026-01-03 10:53:50'),(342,8,'online',252,NULL,'2026-01-03 10:58:50'),(343,8,'online',259,NULL,'2026-01-03 11:31:55'),(344,8,'online',297,NULL,'2026-01-03 11:36:55'),(345,8,'online',233,NULL,'2026-01-03 11:41:55'),(346,8,'online',327,NULL,'2026-01-03 11:46:55'),(347,8,'online',305,NULL,'2026-01-03 11:51:55'),(348,8,'online',228,NULL,'2026-01-03 11:56:55'),(349,8,'online',223,NULL,'2026-01-03 17:09:49'),(350,8,'online',323,NULL,'2026-01-03 17:14:50'),(351,8,'online',236,NULL,'2026-01-03 17:19:50'),(352,8,'online',248,NULL,'2026-01-03 17:24:50'),(353,8,'online',305,NULL,'2026-01-03 17:29:50'),(354,8,'online',271,NULL,'2026-01-03 17:34:50'),(355,8,'online',1324,NULL,'2026-01-03 17:39:51'),(356,8,'online',251,NULL,'2026-01-03 17:44:50'),(357,8,'online',269,NULL,'2026-01-03 17:49:50'),(358,8,'online',302,NULL,'2026-01-03 17:54:50'),(359,8,'online',230,NULL,'2026-01-03 17:59:50'),(360,8,'online',300,NULL,'2026-01-03 18:04:50'),(361,8,'online',265,NULL,'2026-01-03 18:19:16'),(362,8,'online',272,NULL,'2026-01-03 18:30:57'),(363,8,'online',234,NULL,'2026-01-03 18:35:57'),(364,8,'online',287,NULL,'2026-01-03 18:40:57'),(365,8,'online',282,NULL,'2026-01-03 18:45:49'),(366,8,'online',323,NULL,'2026-01-03 18:50:49'),(367,8,'online',261,NULL,'2026-01-03 18:55:49'),(368,8,'online',300,NULL,'2026-01-03 19:00:49'),(369,8,'online',234,NULL,'2026-01-03 19:05:49'),(370,8,'online',1326,NULL,'2026-01-03 19:10:50'),(371,8,'online',282,NULL,'2026-01-03 19:15:49'),(372,8,'online',228,NULL,'2026-01-03 19:20:49'),(373,8,'online',572,NULL,'2026-01-03 19:25:49'),(374,8,'online',299,NULL,'2026-01-03 19:30:49'),(375,8,'online',1378,NULL,'2026-01-03 19:33:52'),(376,8,'online',318,NULL,'2026-01-03 19:38:51'),(377,8,'online',218,NULL,'2026-01-03 19:43:51'),(378,8,'online',220,NULL,'2026-01-03 19:47:34'),(379,8,'online',253,NULL,'2026-01-03 19:52:34'),(380,8,'online',224,NULL,'2026-01-03 19:57:34'),(381,8,'online',224,NULL,'2026-01-03 20:02:34'),(382,8,'online',213,NULL,'2026-01-03 20:07:34'),(383,8,'online',291,NULL,'2026-01-03 20:12:34'),(384,8,'online',229,NULL,'2026-01-03 20:17:34'),(385,8,'online',257,NULL,'2026-01-03 20:18:56'),(386,8,'online',218,NULL,'2026-01-03 20:23:56'),(387,8,'online',242,NULL,'2026-01-03 20:24:05'),(388,8,'online',223,NULL,'2026-01-03 20:29:05'),(389,8,'online',331,NULL,'2026-01-03 20:34:05'),(390,8,'online',290,NULL,'2026-01-03 20:39:05'),(391,8,'online',289,NULL,'2026-01-03 20:44:05'),(392,8,'online',314,NULL,'2026-01-03 20:49:05'),(393,8,'online',328,NULL,'2026-01-03 20:54:05'),(394,8,'online',246,NULL,'2026-01-03 20:59:05'),(395,8,'online',220,NULL,'2026-01-03 21:03:56'),(396,8,'online',268,NULL,'2026-01-03 21:07:51'),(397,8,'online',303,NULL,'2026-01-03 21:10:48'),(398,8,'online',286,NULL,'2026-01-03 21:11:56'),(399,8,'online',304,NULL,'2026-01-03 22:00:01'),(400,8,'online',232,NULL,'2026-01-03 22:05:01'),(401,8,'online',263,NULL,'2026-01-03 22:10:01'),(402,8,'online',294,NULL,'2026-01-03 22:15:01'),(403,8,'online',245,NULL,'2026-01-03 22:16:23'),(404,8,'online',277,NULL,'2026-01-03 22:21:23'),(405,8,'online',267,NULL,'2026-01-03 22:26:38'),(406,8,'online',297,NULL,'2026-01-03 22:31:38'),(407,8,'online',257,NULL,'2026-01-03 22:36:39'),(408,8,'online',263,NULL,'2026-01-03 22:37:42'),(409,8,'online',310,NULL,'2026-01-03 22:42:42'),(410,8,'online',274,NULL,'2026-01-04 06:18:10'),(411,8,'online',263,NULL,'2026-01-04 06:21:10'),(412,8,'online',256,NULL,'2026-01-04 06:26:10'),(413,8,'online',209,NULL,'2026-01-04 06:27:08'),(414,8,'online',258,NULL,'2026-01-04 06:32:08'),(415,8,'online',314,NULL,'2026-01-04 06:37:08'),(416,8,'online',261,NULL,'2026-01-04 06:42:08'),(417,8,'online',337,NULL,'2026-01-04 06:47:08'),(418,8,'online',243,NULL,'2026-01-04 06:52:08'),(419,8,'online',309,NULL,'2026-01-04 06:57:08'),(420,8,'online',429,NULL,'2026-01-04 07:02:08'),(421,8,'online',430,NULL,'2026-01-04 07:07:08'),(422,8,'online',455,NULL,'2026-01-04 07:12:08'),(423,8,'online',279,NULL,'2026-01-04 07:17:08'),(424,8,'online',2974,NULL,'2026-01-04 07:22:11'),(425,8,'online',237,NULL,'2026-01-04 07:27:08'),(426,8,'online',374,NULL,'2026-01-04 07:32:08'),(427,8,'online',303,NULL,'2026-01-04 07:37:08'),(428,8,'online',439,NULL,'2026-01-04 07:42:08');
/*!40000 ALTER TABLE `server_health_checks` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `server_incidents`
--

DROP TABLE IF EXISTS `server_incidents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `server_incidents` (
  `id` int NOT NULL AUTO_INCREMENT,
  `server_id` int NOT NULL,
  `started_at` timestamp NOT NULL,
  `ended_at` timestamp NULL DEFAULT NULL,
  `duration_seconds` int DEFAULT NULL,
  `incident_type` enum('downtime','high_latency','connection_refused','timeout') NOT NULL,
  `error_message` text,
  `resolved` tinyint(1) DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_incident_server` (`server_id`),
  KEY `idx_incident_started` (`started_at`),
  KEY `idx_incident_resolved` (`resolved`),
  CONSTRAINT `server_incidents_ibfk_1` FOREIGN KEY (`server_id`) REFERENCES `client_servers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `server_incidents`
--

LOCK TABLES `server_incidents` WRITE;
/*!40000 ALTER TABLE `server_incidents` DISABLE KEYS */;
INSERT INTO `server_incidents` VALUES (1,8,'2026-01-01 12:19:38','2026-01-01 12:34:40',902,'downtime','connect ENETUNREACH 18.212.211.203:22 - Local (0.0.0.0:0)',1,'2026-01-01 12:19:38');
/*!40000 ALTER TABLE `server_incidents` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `server_uptime_daily`
--

DROP TABLE IF EXISTS `server_uptime_daily`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `server_uptime_daily` (
  `id` int NOT NULL AUTO_INCREMENT,
  `server_id` int NOT NULL,
  `date` date NOT NULL,
  `total_checks` int DEFAULT '0',
  `successful_checks` int DEFAULT '0',
  `failed_checks` int DEFAULT '0',
  `avg_response_time_ms` int DEFAULT NULL,
  `min_response_time_ms` int DEFAULT NULL,
  `max_response_time_ms` int DEFAULT NULL,
  `uptime_percentage` decimal(5,2) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_server_date` (`server_id`,`date`),
  KEY `idx_uptime_server` (`server_id`),
  KEY `idx_uptime_date` (`date`),
  CONSTRAINT `server_uptime_daily_ibfk_1` FOREIGN KEY (`server_id`) REFERENCES `client_servers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=429 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `server_uptime_daily`
--

LOCK TABLES `server_uptime_daily` WRITE;
/*!40000 ALTER TABLE `server_uptime_daily` DISABLE KEYS */;
INSERT INTO `server_uptime_daily` VALUES (3,8,'2025-12-26',72,72,0,284,208,528,100.00,'2025-12-26 05:24:51','2025-12-26 18:52:58'),(131,8,'2025-12-27',85,85,0,286,212,2360,100.00,'2025-12-27 02:07:31','2025-12-27 19:51:14'),(216,8,'2025-12-28',8,8,0,255,220,301,100.00,'2025-12-28 06:11:21','2025-12-28 06:46:21'),(224,8,'2026-01-01',39,36,3,1227,220,5096,92.31,'2026-01-01 11:37:30','2026-01-01 19:11:55'),(263,8,'2026-01-02',70,70,0,339,208,2365,100.00,'2026-01-02 05:35:00','2026-01-02 15:42:48'),(333,8,'2026-01-03',77,77,0,313,213,1378,100.00,'2026-01-03 10:25:44','2026-01-03 22:42:42'),(410,8,'2026-01-04',19,19,0,454,209,2974,100.00,'2026-01-04 06:18:10','2026-01-04 07:42:08');
/*!40000 ALTER TABLE `server_uptime_daily` ENABLE KEYS */;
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
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `settings`
--

LOCK TABLES `settings` WRITE;
/*!40000 ALTER TABLE `settings` DISABLE KEYS */;
INSERT INTO `settings` VALUES (1,'site_name','Code0.space','Website name','2025-12-14 17:59:02'),(2,'support_email','info@code0.space','Support email address','2025-12-14 17:59:02'),(3,'support_phone','+92 336 5032557','Support phone number','2025-12-14 17:59:02'),(4,'currency','PKR','Default currency','2025-12-14 17:59:02'),(5,'tax_rate','0','Tax rate percentage','2025-12-14 17:59:02'),(6,'kube_portal_enabled','true','Enable Kubernetes management portal','2025-12-26 09:54:37'),(7,'kube_portal_url','/kube/dashboard','Kubernetes portal URL','2025-12-26 09:54:37');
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
) ENGINE=InnoDB AUTO_INCREMENT=159 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `site_settings`
--

LOCK TABLES `site_settings` WRITE;
/*!40000 ALTER TABLE `site_settings` DISABLE KEYS */;
INSERT INTO `site_settings` VALUES (1,'company_name','Code0.space','text','company',NULL,1,'2025-12-17 18:58:52','2025-12-17 19:20:20'),(2,'company_email','info@code0.space','text','company',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(3,'support_email','support@code0.space','text','company',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(4,'company_phone','+92 336 1234567','text','company',NULL,1,'2025-12-17 18:58:52','2025-12-18 04:52:33'),(5,'company_address','Lahore, Pakistan','text','company',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(6,'smtp_host','smtp.gmail.com','text','email',NULL,0,'2025-12-17 18:58:52','2025-12-17 19:20:28'),(7,'smtp_port','587','text','email',NULL,0,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(8,'payment_jazzcash_enabled','true','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(9,'payment_jazzcash_name','Code0.space','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(10,'payment_jazzcash_number','0310-1234567','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:59:58'),(11,'payment_easypaisa_enabled','true','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(12,'payment_easypaisa_name','Code0.space','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(13,'payment_easypaisa_number','0310-1234567','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:59:58'),(14,'payment_bank_enabled','false','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(15,'payment_bank_name','','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(16,'payment_bank_account_title','','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(17,'payment_bank_account_number','','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(18,'payment_bank_iban','','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(19,'payment_notes_email','info@code0.space','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:58:52'),(20,'payment_notes_phone','+92 336 1234567','text','payment',NULL,1,'2025-12-17 18:58:52','2025-12-17 18:59:58'),(33,'key','rate_limit_enabled','text','general',NULL,0,'2025-12-18 20:14:17','2026-01-03 19:47:23'),(34,'value','true','text','general',NULL,0,'2025-12-18 20:14:17','2026-01-03 19:47:23');
/*!40000 ALTER TABLE `site_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `ssh_command_logs`
--

DROP TABLE IF EXISTS `ssh_command_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ssh_command_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `session_id` int NOT NULL,
  `server_id` int NOT NULL,
  `user_id` int NOT NULL,
  `command` text NOT NULL,
  `executed_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cmd_session` (`session_id`),
  KEY `idx_cmd_server` (`server_id`),
  KEY `idx_cmd_user` (`user_id`),
  KEY `idx_cmd_executed` (`executed_at`),
  CONSTRAINT `ssh_command_logs_ibfk_1` FOREIGN KEY (`session_id`) REFERENCES `ssh_sessions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ssh_command_logs_ibfk_2` FOREIGN KEY (`server_id`) REFERENCES `client_servers` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ssh_command_logs_ibfk_3` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ssh_command_logs`
--

LOCK TABLES `ssh_command_logs` WRITE;
/*!40000 ALTER TABLE `ssh_command_logs` DISABLE KEYS */;
INSERT INTO `ssh_command_logs` VALUES (5,4,8,1,'sido ssidp sudo -i','2026-01-03 18:47:30'),(6,4,8,1,'df -h','2026-01-03 18:47:38'),(7,4,8,1,'cd ..','2026-01-03 18:47:45'),(8,4,8,1,'cd','2026-01-03 18:47:50'),(9,4,8,1,'df -g','2026-01-03 18:47:53'),(10,4,8,1,'df -hg','2026-01-03 18:48:00'),(11,4,8,1,';sb;llsblk','2026-01-03 18:48:13'),(12,4,8,1,'exit','2026-01-03 18:48:22'),(13,4,8,1,'exit','2026-01-03 18:48:25');
/*!40000 ALTER TABLE `ssh_command_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `ssh_sessions`
--

DROP TABLE IF EXISTS `ssh_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ssh_sessions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `server_id` int NOT NULL,
  `user_id` int NOT NULL,
  `session_uuid` varchar(36) NOT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text,
  `started_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `ended_at` timestamp NULL DEFAULT NULL,
  `duration_seconds` int DEFAULT NULL,
  `status` enum('active','closed','disconnected','error') DEFAULT 'active',
  `bytes_sent` bigint DEFAULT '0',
  `bytes_received` bigint DEFAULT '0',
  `command_count` int DEFAULT '0',
  `error_message` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `session_uuid` (`session_uuid`),
  KEY `idx_session_server` (`server_id`),
  KEY `idx_session_user` (`user_id`),
  KEY `idx_session_uuid` (`session_uuid`),
  KEY `idx_session_started` (`started_at`),
  KEY `idx_session_status` (`status`),
  CONSTRAINT `ssh_sessions_ibfk_1` FOREIGN KEY (`server_id`) REFERENCES `client_servers` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ssh_sessions_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ssh_sessions`
--

LOCK TABLES `ssh_sessions` WRITE;
/*!40000 ALTER TABLE `ssh_sessions` DISABLE KEYS */;
INSERT INTO `ssh_sessions` VALUES (4,8,1,'e1b24c0a-ea63-499f-984e-bc130a6c2cdf','::ffff:127.0.0.1','Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0','2026-01-03 18:47:00','2026-01-03 18:48:25',91,'disconnected',113,4481,9,NULL,'2026-01-03 18:47:00');
/*!40000 ALTER TABLE `ssh_sessions` ENABLE KEYS */;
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
-- Table structure for table `ticket_messages`
--

DROP TABLE IF EXISTS `ticket_messages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ticket_messages` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ticket_id` int NOT NULL,
  `sender_type` enum('customer','admin','system') NOT NULL,
  `sender_id` int DEFAULT NULL,
  `sender_email` varchar(255) NOT NULL,
  `sender_name` varchar(255) DEFAULT NULL,
  `message` text NOT NULL,
  `message_html` text,
  `email_message_id` varchar(500) DEFAULT NULL,
  `is_internal_note` tinyint(1) DEFAULT '0',
  `attachments` json DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ticket` (`ticket_id`),
  KEY `idx_email_message_id` (`email_message_id`),
  CONSTRAINT `ticket_messages_ibfk_1` FOREIGN KEY (`ticket_id`) REFERENCES `tickets` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ticket_messages`
--

LOCK TABLES `ticket_messages` WRITE;
/*!40000 ALTER TABLE `ticket_messages` DISABLE KEYS */;
/*!40000 ALTER TABLE `ticket_messages` ENABLE KEYS */;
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
-- Table structure for table `tickets`
--

DROP TABLE IF EXISTS `tickets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tickets` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ticket_number` varchar(20) NOT NULL,
  `department_id` int NOT NULL,
  `user_id` int DEFAULT NULL,
  `subject` varchar(500) NOT NULL,
  `status` enum('open','in_progress','awaiting_reply','resolved','closed') DEFAULT 'open',
  `priority` enum('low','medium','high','urgent') DEFAULT 'medium',
  `from_email` varchar(255) NOT NULL,
  `from_name` varchar(255) DEFAULT NULL,
  `email_message_id` varchar(500) DEFAULT NULL,
  `email_thread_id` varchar(500) DEFAULT NULL,
  `assigned_to` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `last_reply_at` timestamp NULL DEFAULT NULL,
  `resolved_at` timestamp NULL DEFAULT NULL,
  `closed_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ticket_number` (`ticket_number`),
  KEY `user_id` (`user_id`),
  KEY `assigned_to` (`assigned_to`),
  KEY `idx_ticket_number` (`ticket_number`),
  KEY `idx_status` (`status`),
  KEY `idx_department` (`department_id`),
  KEY `idx_from_email` (`from_email`),
  KEY `idx_email_thread` (`email_thread_id`),
  CONSTRAINT `tickets_ibfk_1` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`),
  CONSTRAINT `tickets_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `tickets_ibfk_3` FOREIGN KEY (`assigned_to`) REFERENCES `admin_users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tickets`
--

LOCK TABLES `tickets` WRITE;
/*!40000 ALTER TABLE `tickets` DISABLE KEYS */;
/*!40000 ALTER TABLE `tickets` ENABLE KEYS */;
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
  `tax_id` varchar(50) DEFAULT NULL,
  `website` varchar(255) DEFAULT NULL,
  `industry` varchar(50) DEFAULT NULL,
  `state` varchar(100) DEFAULT NULL,
  `postal_code` varchar(20) DEFAULT NULL,
  `timezone` varchar(50) DEFAULT NULL,
  `admin_notes` text,
  `login_count` int DEFAULT '0',
  `email_verified` tinyint(1) DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  KEY `idx_email` (`email`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'admin@code0.space','$2b$10$UkI0WScNBGWvFvXG/uPGzOAdQiu.SpshLObKO4soR7/DXlKe7.3i6','Admin User',NULL,NULL,NULL,NULL,NULL,'active','admin','2025-12-14 17:59:00','2025-12-16 12:04:12',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,0,0),(2,'hamza@gmail.com','$2b$10$YqRF9AjSoZsWQOXPs0/3q.t0xP3DtSjlwP0prRU7vergvrUdCg652','Hamza','','03101234567',NULL,NULL,NULL,'active','client','2025-12-14 18:55:39','2025-12-17 13:17:29','2025-12-15 12:48:35',NULL,NULL,NULL,NULL,NULL,NULL,NULL,0,0);
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Temporary view structure for view `v_active_sessions`
--

DROP TABLE IF EXISTS `v_active_sessions`;
/*!50001 DROP VIEW IF EXISTS `v_active_sessions`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `v_active_sessions` AS SELECT 
 1 AS `id`,
 1 AS `name`,
 1 AS `description`,
 1 AS `session_type`,
 1 AS `related_migration_id`,
 1 AS `status`,
 1 AS `severity`,
 1 AS `scheduled_start`,
 1 AS `scheduled_end`,
 1 AS `actual_start`,
 1 AS `actual_end`,
 1 AS `participants`,
 1 AS `notification_channels`,
 1 AS `created_by`,
 1 AS `created_at`,
 1 AS `updated_at`,
 1 AS `event_count`,
 1 AS `pending_approvals`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `v_notification_stats`
--

DROP TABLE IF EXISTS `v_notification_stats`;
/*!50001 DROP VIEW IF EXISTS `v_notification_stats`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `v_notification_stats` AS SELECT 
 1 AS `channel_id`,
 1 AS `channel_name`,
 1 AS `channel_type`,
 1 AS `total_notifications`,
 1 AS `sent_count`,
 1 AS `failed_count`,
 1 AS `last_sent`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `v_pending_approvals`
--

DROP TABLE IF EXISTS `v_pending_approvals`;
/*!50001 DROP VIEW IF EXISTS `v_pending_approvals`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `v_pending_approvals` AS SELECT 
 1 AS `id`,
 1 AS `workflow_id`,
 1 AS `session_id`,
 1 AS `operation_type`,
 1 AS `operation_details`,
 1 AS `title`,
 1 AS `description`,
 1 AS `urgency`,
 1 AS `status`,
 1 AS `requested_by`,
 1 AS `expires_at`,
 1 AS `resolved_at`,
 1 AS `created_at`,
 1 AS `workflow_name`,
 1 AS `session_name`,
 1 AS `hours_pending`*/;
SET character_set_client = @saved_cs_client;

--
-- Dumping events for database 'code0space_db'
--

--
-- Dumping routines for database 'code0space_db'
--

--
-- Final view structure for view `v_active_sessions`
--

/*!50001 DROP VIEW IF EXISTS `v_active_sessions`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `v_active_sessions` AS select `s`.`id` AS `id`,`s`.`name` AS `name`,`s`.`description` AS `description`,`s`.`session_type` AS `session_type`,`s`.`related_migration_id` AS `related_migration_id`,`s`.`status` AS `status`,`s`.`severity` AS `severity`,`s`.`scheduled_start` AS `scheduled_start`,`s`.`scheduled_end` AS `scheduled_end`,`s`.`actual_start` AS `actual_start`,`s`.`actual_end` AS `actual_end`,`s`.`participants` AS `participants`,`s`.`notification_channels` AS `notification_channels`,`s`.`created_by` AS `created_by`,`s`.`created_at` AS `created_at`,`s`.`updated_at` AS `updated_at`,(select count(0) from `k8s_warroom_timeline` where (`k8s_warroom_timeline`.`session_id` = `s`.`id`)) AS `event_count`,(select count(0) from `k8s_approval_requests` where ((`k8s_approval_requests`.`session_id` = `s`.`id`) and (`k8s_approval_requests`.`status` = 'pending'))) AS `pending_approvals` from `k8s_warroom_sessions` `s` where (`s`.`status` in ('scheduled','active','paused')) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `v_notification_stats`
--

/*!50001 DROP VIEW IF EXISTS `v_notification_stats`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `v_notification_stats` AS select `nc`.`id` AS `channel_id`,`nc`.`name` AS `channel_name`,`nc`.`channel_type` AS `channel_type`,count(`n`.`id`) AS `total_notifications`,sum((case when (`n`.`status` = 'sent') then 1 else 0 end)) AS `sent_count`,sum((case when (`n`.`status` = 'failed') then 1 else 0 end)) AS `failed_count`,max(`n`.`sent_at`) AS `last_sent` from (`k8s_notification_channels` `nc` left join `k8s_notifications` `n` on((`nc`.`id` = `n`.`channel_id`))) group by `nc`.`id`,`nc`.`name`,`nc`.`channel_type` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `v_pending_approvals`
--

/*!50001 DROP VIEW IF EXISTS `v_pending_approvals`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `v_pending_approvals` AS select `ar`.`id` AS `id`,`ar`.`workflow_id` AS `workflow_id`,`ar`.`session_id` AS `session_id`,`ar`.`operation_type` AS `operation_type`,`ar`.`operation_details` AS `operation_details`,`ar`.`title` AS `title`,`ar`.`description` AS `description`,`ar`.`urgency` AS `urgency`,`ar`.`status` AS `status`,`ar`.`requested_by` AS `requested_by`,`ar`.`expires_at` AS `expires_at`,`ar`.`resolved_at` AS `resolved_at`,`ar`.`created_at` AS `created_at`,`aw`.`name` AS `workflow_name`,`s`.`name` AS `session_name`,timestampdiff(HOUR,`ar`.`created_at`,now()) AS `hours_pending` from ((`k8s_approval_requests` `ar` join `k8s_approval_workflows` `aw` on((`ar`.`workflow_id` = `aw`.`id`))) left join `k8s_warroom_sessions` `s` on((`ar`.`session_id` = `s`.`id`))) where (`ar`.`status` = 'pending') */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-01-04 12:42:23
