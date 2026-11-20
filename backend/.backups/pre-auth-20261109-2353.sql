-- MySQL dump 10.13  Distrib 9.4.0, for macos15.4 (arm64)
--
-- Host: 127.0.0.1    Database: sushichef
-- ------------------------------------------------------
-- Server version	9.5.0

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
SET @MYSQLDUMP_TEMP_LOG_BIN = @@SESSION.SQL_LOG_BIN;
SET @@SESSION.SQL_LOG_BIN= 0;

--
-- GTID state at the beginning of the backup 
--

SET @@GLOBAL.GTID_PURGED=/*!80000 '+'*/ 'b59acaf0-dc4c-11f1-b83a-554453d2284e:1-72';

--
-- Table structure for table `Category`
--

DROP TABLE IF EXISTS `Category`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Category` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `slug` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `sortOrder` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `Category_slug_key` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Category`
--

LOCK TABLES `Category` WRITE;
/*!40000 ALTER TABLE `Category` DISABLE KEYS */;
INSERT INTO `Category` VALUES ('cat_avocado_temaki','Avocado Top & Temaki','avocado-top-temaki',11),('cat_bento','Bento','bento',8),('cat_california_roll','California Roll','california-roll',9),('cat_express','Sushi Chef Express','express',16),('cat_family_set','Family Set','family-set',6),('cat_fresh_maki','Fresh Maki Roll','fresh-maki',7),('cat_lunch_menus','Lunch Menus','lunch-menus',2),('cat_maki','Maki','maki',12),('cat_ramen','Ramen','ramen',5),('cat_sashimi','Sashimi','sashimi',10),('cat_special_new','Special New','special-new',1),('cat_special_roll','Special Roll','special-roll',3),('cat_sushi','Sushi','sushi',4),('cat_sushi_cake','Sushi Cake','sushi-cake',15),('cat_yakitori','Yakitori','yakitori',13),('cat_yakitori_set','Yakitori Set','yakitori-set',14);
/*!40000 ALTER TABLE `Category` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `DeviceToken`
--

DROP TABLE IF EXISTS `DeviceToken`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `DeviceToken` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `userId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `token` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `platform` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'android',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `DeviceToken_token_key` (`token`),
  KEY `DeviceToken_userId_idx` (`userId`),
  CONSTRAINT `DeviceToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `DeviceToken`
--

LOCK TABLES `DeviceToken` WRITE;
/*!40000 ALTER TABLE `DeviceToken` DISABLE KEYS */;
INSERT INTO `DeviceToken` VALUES ('cmw8axiac0003v84bkqthunyu','cmw87imvg0000v8w2cksepnrw','ecZxLTMiQp6exhoe5iitg2:APA91bHg1oKoARKQ8RyTaunH2u_zD8CL8yLq4NUXW72iYSFiepfeQqyWOTcP8Ew1UhXeQKkyX_-npBhEml2ABUSgSxXnOIdLlLKQIy2K3pKBVLd09MakdYw','android','2026-11-08 20:45:33.779','2026-11-09 16:08:24.670');
/*!40000 ALTER TABLE `DeviceToken` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `MenuItem`
--

DROP TABLE IF EXISTS `MenuItem`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `MenuItem` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `priceCents` int NOT NULL,
  `pieces` int DEFAULT NULL,
  `imageKey` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'sushi',
  `imageUrl` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `available` tinyint(1) NOT NULL DEFAULT '1',
  `sortOrder` int NOT NULL DEFAULT '0',
  `categoryId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  KEY `MenuItem_categoryId_idx` (`categoryId`),
  CONSTRAINT `MenuItem_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `MenuItem`
--

LOCK TABLES `MenuItem` WRITE;
/*!40000 ALTER TABLE `MenuItem` DISABLE KEYS */;
INSERT INTO `MenuItem` VALUES ('item_at1','Top Salmon','Code AT1',580,8,'sushi','/menu/at1.png',1,1,'cat_avocado_temaki'),('item_at2','Top Tuna','Code AT2',580,8,'sushi','/menu/at2.png',1,2,'cat_avocado_temaki'),('item_at3','Top Shrimp','Code AT3',580,8,'sushi','/menu/at3.png',1,3,'cat_avocado_temaki'),('item_at4','Top Tempura Shrimp','Code AT4',650,8,'sushi','/menu/at4.png',1,4,'cat_avocado_temaki'),('item_bt1','Bento','Code BT1 · One set',750,1,'bento','/menu/bt1.png',1,1,'cat_bento'),('item_bt2','Bento Deluxe','Code BT2 · One set',850,1,'bento','/menu/bt2.png',1,2,'cat_bento'),('item_c1','Avocado Salmon','Code C1',350,8,'maki','/menu/c1.png',1,1,'cat_california_roll'),('item_c2','Avocado Tuna','Code C2',350,8,'maki','/menu/c2.png',1,2,'cat_california_roll'),('item_c3','Vegetable','Code C3',300,8,'maki','/menu/c3.png',1,3,'cat_california_roll'),('item_c5','Avocado Surimi','Code C5',320,8,'maki','/menu/c5.png',1,4,'cat_california_roll'),('item_c6','Tempura Shrimp Roll','Code C6',350,8,'tempura','/menu/c6.png',1,5,'cat_california_roll'),('item_fm1','Fresh Cheese','Code FM1',690,8,'maki','/menu/fm1.png',1,1,'cat_fresh_maki'),('item_fm2','Fresh Avocado','Code FM2',690,8,'maki','/menu/fm2.png',1,2,'cat_fresh_maki'),('item_fm3','Fresh California','Code FM3',690,8,'maki','/menu/fm3.png',1,3,'cat_fresh_maki'),('item_fm4','Fresh Salmon','Code FM4',690,8,'maki','/menu/fm4.png',1,4,'cat_fresh_maki'),('item_fm5','Fresh Cucumber','Code FM5',690,8,'maki','/menu/fm5.png',1,5,'cat_fresh_maki'),('item_fm6','Fresh Shrimp','Code FM6',690,8,'maki','/menu/fm6.png',1,6,'cat_fresh_maki'),('item_fs1','Family Set 24','Code FS1',1490,24,'family-set','/menu/fs1.png',1,3,'cat_family_set'),('item_fs10','Family Set 31','Code FS10',1950,31,'family-set','/menu/fs10.png',1,4,'cat_family_set'),('item_fs11','Family Set 23','Code FS11',1090,23,'family-set','/menu/fs11.png',1,2,'cat_family_set'),('item_fs20','Family Set 53','Code FS20',3050,53,'family-set','/menu/fs20.png',1,5,'cat_family_set'),('item_fs24','Family Set 63','Code FS24',4190,63,'family-set','/menu/fs24.png',1,6,'cat_family_set'),('item_fs5','Family Set 12','Code FS5',650,12,'family-set','/menu/fs5.png',1,1,'cat_family_set'),('item_m1','Maki Salmon','Code M1',200,6,'maki','/menu/m1.png',1,1,'cat_maki'),('item_m10','Maki Cucumber','Code M10',280,6,'maki','/menu/m10.png',1,10,'cat_maki'),('item_m13','Maki Cheese','Code M13',250,6,'maki','/menu/m13.png',1,11,'cat_maki'),('item_m2','Maki Salmon Cheese','Code M2',250,6,'maki','/menu/m2.png',1,2,'cat_maki'),('item_m3','Maki Tuna','Code M3',250,6,'maki','/menu/m3.png',1,3,'cat_maki'),('item_m4','Maki Tuna Spicy','Code M4',250,6,'maki','/menu/m4.png',1,4,'cat_maki'),('item_m5','Maki Avocado Salmon','Code M5',520,6,'maki','/menu/m5.png',1,5,'cat_maki'),('item_m6','Maki Roasted Sea Eel','Code M6',300,6,'maki','/menu/m6.png',1,6,'cat_maki'),('item_m7','Maki Avocado Surimi','Code M7',280,6,'maki','/menu/m7.png',1,7,'cat_maki'),('item_m8','Maki Avocado','Code M8',200,6,'maki','/menu/m8.png',1,8,'cat_maki'),('item_m9','Maki Avocado Cucumber','Code M9',280,6,'maki','/menu/m9.png',1,9,'cat_maki'),('item_r1','Tonkotsu Ramen','Code R1 · One bowl',350,NULL,'ramen','/menu/r1.png',1,1,'cat_ramen'),('item_r3','Shio Ramen','Code R3 · One bowl',350,NULL,'ramen','/menu/r3.png',1,2,'cat_ramen'),('item_s1','Top Salmon & Tuna','Code S1',200,2,'sushi','/menu/s1.png',1,1,'cat_sushi'),('item_s10','Salmon Avocado','Code S10',200,2,'sushi','/menu/s10.png',1,7,'cat_sushi'),('item_s2','Salmon Nigiri','Code S2',250,2,'sushi','/menu/s2.png',1,2,'cat_sushi'),('item_s3','Shrimp Nigiri','Code S3',200,2,'sushi','/menu/s3.png',1,3,'cat_sushi'),('item_s4','Egg Salmon','Code S4',500,2,'sushi','/menu/s4.png',1,4,'cat_sushi'),('item_s5','Lumpfish Egg','Code S5',400,2,'sushi','/menu/s5.png',1,5,'cat_sushi'),('item_s6','Roasted Sea Eel','Code S6',350,2,'sushi','/menu/s6.png',1,6,'cat_sushi'),('item_sc10','Gyoza','Code SC10',650,6,'tempura','/menu/sc10.png',1,11,'cat_sashimi'),('item_sc11','Dragon Roll','Code SC11',690,8,'maki','/menu/sc11.png',1,2,'cat_special_roll'),('item_sc12','Monaco Roll','Code SC12',650,8,'maki','/menu/sc12.png',1,3,'cat_special_roll'),('item_sc13','Miami','Code SC13',690,8,'maki','/menu/sc13.png',1,4,'cat_special_roll'),('item_sc14','Tiger Roll','Code SC14',690,8,'maki','/menu/sc14.png',1,5,'cat_special_roll'),('item_sc15','Egg Ebiko Shrimp','Code SC15',690,8,'maki','/menu/sc15.png',1,6,'cat_special_roll'),('item_sc19','Fresh Roll','Code SC19',680,8,'maki','/menu/sc19.png',1,7,'cat_special_roll'),('item_sc1a','Sashimi Salmon','Code SC1A',450,6,'sashimi','/menu/sc1a.png',1,1,'cat_sashimi'),('item_sc2','Sashimi Saba','Code SC2',520,6,'sashimi','/menu/sc2.png',1,2,'cat_sashimi'),('item_sc20','Red Tiger','Code SC20',580,8,'maki','/menu/sc20.png',1,8,'cat_special_roll'),('item_sc21','Top Tuna Spicy','Code SC21',590,8,'maki','/menu/sc21.png',1,9,'cat_special_roll'),('item_sc22','Top Salmon Cheese Cook 50%','Code SC22',580,8,'maki','/menu/sc22.png',1,10,'cat_special_roll'),('item_sc23','Top Salmon Cook 50%','Code SC23',580,8,'maki','/menu/sc23.png',1,11,'cat_special_roll'),('item_sc24','Mexican','Code SC24',650,8,'maki',NULL,1,12,'cat_special_roll'),('item_sc25','Spider Roll','Code SC25',650,8,'maki',NULL,1,13,'cat_special_roll'),('item_sc26','Style Tobiko Roll','Code SC26',650,8,'maki',NULL,1,14,'cat_special_roll'),('item_sc27','Ebiko California Roll','Code SC27',590,8,'maki',NULL,1,15,'cat_special_roll'),('item_sc28','Tempura Roll','Code SC28',550,8,'maki',NULL,1,16,'cat_special_roll'),('item_sc28a','Tempura Tai Roll','Code SC28A',650,8,'maki',NULL,1,17,'cat_special_roll'),('item_sc29','Parisien Roll','Code SC29',690,8,'maki',NULL,1,18,'cat_special_roll'),('item_sc2a','Sashimi Tuna','Code SC2A',480,6,'sashimi','/menu/sc2a.png',1,3,'cat_sashimi'),('item_sc32','Tobiko Futo Maki','Code SC32',770,10,'maki',NULL,1,19,'cat_special_roll'),('item_sc32a','Tobiko Futo Maki Spicy','Code SC32A',790,10,'maki',NULL,1,20,'cat_special_roll'),('item_sc33','Volcano','Code SC33',690,8,'maki',NULL,1,4,'cat_special_new'),('item_sc39','Edamame','Code SC39 · One bowl',300,1,'ramen','/menu/sc39.png',1,22,'cat_special_roll'),('item_sc3a','Octopus Sashimi','Code SC3A',1890,25,'sashimi','/menu/sc3a.png',1,4,'cat_sashimi'),('item_sc4','Assorted Sashimi','Code SC4',1250,15,'sashimi','/menu/sc4.png',1,5,'cat_sashimi'),('item_sc40','Special Tempura','Code SC40',590,8,'tempura',NULL,1,21,'cat_special_roll'),('item_sc41','Brazil Spicy','Code SC41',690,8,'maki',NULL,1,5,'cat_special_new'),('item_sc5','Assorted Tuna & Salmon','Code SC5',590,6,'sashimi','/menu/sc5.png',1,6,'cat_sashimi'),('item_sc5a','Nissan Yellow','Code SC5A',590,6,'sashimi','/menu/sc5a.png',1,7,'cat_sashimi'),('item_sc6','Nissan Red','Code SC6',590,8,'sashimi','/menu/sc6.png',1,8,'cat_sashimi'),('item_sc7','Black Dragon Tempura','Code SC7',1150,15,'maki','/menu/sc7.png',1,1,'cat_special_roll'),('item_sc8a','Hokkigai','Code SC8A',590,6,'sashimi','/menu/sc8a.png',1,9,'cat_sashimi'),('item_sc9','Scallop','Code SC9',300,6,'sashimi','/menu/sc9.png',1,10,'cat_sashimi'),('item_scake01','Sushi Cake 01','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,1,'cat_sushi_cake'),('item_scake02','Sushi Cake 02','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,2,'cat_sushi_cake'),('item_scake03','Sushi Cake 03','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,3,'cat_sushi_cake'),('item_scake04','Sushi Cake 04','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,4,'cat_sushi_cake'),('item_scake05','Sushi Cake 05','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,5,'cat_sushi_cake'),('item_scake06','Sushi Cake 06','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,6,'cat_sushi_cake'),('item_scake07','Sushi Cake 07','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,7,'cat_sushi_cake'),('item_scake08','Sushi Cake 08','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,8,'cat_sushi_cake'),('item_scake09','Sushi Cake 09','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,9,'cat_sushi_cake'),('item_scake10','Sushi Cake 10','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,10,'cat_sushi_cake'),('item_scake11','Sushi Cake 11','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,11,'cat_sushi_cake'),('item_scake12','Sushi Cake 12','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,12,'cat_sushi_cake'),('item_scake13','Sushi Cake 13','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,13,'cat_sushi_cake'),('item_scake14','Sushi Cake 14','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,14,'cat_sushi_cake'),('item_scake15','Sushi Cake 15','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,15,'cat_sushi_cake'),('item_scake16','Sushi Cake 16','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,16,'cat_sushi_cake'),('item_scake17','Sushi Cake 17','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,17,'cat_sushi_cake'),('item_scake18','Sushi Cake 18','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,18,'cat_sushi_cake'),('item_scake19','Sushi Cake 19','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,19,'cat_sushi_cake'),('item_scake20','Sushi Cake 20','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,20,'cat_sushi_cake'),('item_scake21','Sushi Cake 21','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,21,'cat_sushi_cake'),('item_scake22','Sushi Cake 22','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,22,'cat_sushi_cake'),('item_scake23','Sushi Cake 23','Price at the counter — not published on the website',0,NULL,'dessert',NULL,1,23,'cat_sushi_cake'),('item_se1','Sushi Chef Express 55','Code SE1',3590,55,'family-set','/menu/se1.png',1,1,'cat_express'),('item_se2','Sushi Chef Express 68','Code SE2',3950,68,'family-set',NULL,1,2,'cat_express'),('item_se3','Sushi Chef Express 56','Code SE3',4250,56,'family-set',NULL,1,3,'cat_express'),('item_se4','Sushi Chef Express 52','Code SE4',3550,52,'family-set',NULL,1,4,'cat_express'),('item_sn7','Two Style','Code SN7',650,8,'maki','/menu/sn7.png',1,2,'cat_special_new'),('item_sn8','Cobra Roll','Code SN8',650,8,'maki','/menu/sn8.png',1,3,'cat_special_new'),('item_sn9','The Snak Roll','Code SN9 · Rice bowl: salmon, mango, cucumber, avocado, edamame',1090,19,'ramen','/menu/sn9.png',1,1,'cat_special_new'),('item_spicy_seafood_ramen','Spicy Seafood Ramen','One bowl',380,NULL,'ramen',NULL,1,3,'cat_ramen'),('item_super_miso_ramen','Super Miso Ramen','One bowl',390,NULL,'ramen',NULL,1,4,'cat_ramen'),('item_t1','Temaki Avocado Salmon','Code T1',400,2,'sushi','/menu/t1.png',1,5,'cat_avocado_temaki'),('item_t2','Temaki Avocado','Code T2',400,2,'sushi','/menu/t2.png',1,6,'cat_avocado_temaki'),('item_t4','Temaki Shrimp','Code T4',450,2,'sushi','/menu/t4.png',1,7,'cat_avocado_temaki'),('item_t7','Temaki Tuna Spicy','Code T7',450,2,'sushi','/menu/t7.png',1,8,'cat_avocado_temaki'),('item_tonkotsu_super','Tonkotsu Super','One bowl',390,NULL,'ramen',NULL,1,5,'cat_ramen'),('item_y1','Yakitori Duck','Code Y1',250,2,'yakitori','/menu/y1.png',1,1,'cat_yakitori'),('item_y2','Yakitori Chicken','Code Y2',250,2,'yakitori','/menu/y2.png',1,2,'cat_yakitori'),('item_y3','Chicken Ball','Code Y3',250,2,'yakitori','/menu/y3.png',1,3,'cat_yakitori'),('item_y4','Bacon Mushroom','Code Y4',290,2,'yakitori',NULL,1,4,'cat_yakitori'),('item_y5','Yakitori Shrimp','Code Y5',250,2,'yakitori',NULL,1,5,'cat_yakitori'),('item_y6','Chicken Vegetable','Code Y6',250,2,'yakitori',NULL,1,6,'cat_yakitori'),('item_y7','France Corn','Code Y7',390,2,'yakitori',NULL,1,7,'cat_yakitori'),('item_y8','Yakitori Salmon','Code Y8',550,1,'yakitori',NULL,1,8,'cat_yakitori'),('item_ys1','Yakitori Set 1','Code YS1',650,1,'yakitori',NULL,1,1,'cat_yakitori_set'),('item_ys2','Yakitori Set 2','Code YS2',680,1,'yakitori',NULL,1,2,'cat_yakitori_set'),('item_ys3','Yakitori Set 3','Code YS3',350,1,'yakitori',NULL,1,3,'cat_yakitori_set'),('item_ys4','Yakitori Set 4','Code YS4',690,1,'yakitori',NULL,1,4,'cat_yakitori_set'),('item_ys5','Yakitori Set 5','Code YS5',590,1,'yakitori',NULL,1,5,'cat_yakitori_set'),('item_ys6','Grilled Salmon Set','Code YS6',500,1,'yakitori',NULL,1,6,'cat_yakitori_set');
/*!40000 ALTER TABLE `MenuItem` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Order`
--

DROP TABLE IF EXISTS `Order`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Order` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `userId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `storeId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mode` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `subtotalCents` int NOT NULL,
  `deliveryFeeCents` int NOT NULL,
  `taxCents` int NOT NULL,
  `totalCents` int NOT NULL,
  `contactName` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `contactPhone` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `address` text COLLATE utf8mb4_unicode_ci,
  `note` text COLLATE utf8mb4_unicode_ci,
  `paidWithBalance` tinyint(1) NOT NULL DEFAULT '0',
  `idempotencyKey` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `Order_code_key` (`code`),
  UNIQUE KEY `Order_userId_idempotencyKey_key` (`userId`,`idempotencyKey`),
  KEY `Order_userId_idx` (`userId`),
  KEY `Order_storeId_fkey` (`storeId`),
  CONSTRAINT `Order_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `Store` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Order_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Order`
--

LOCK TABLES `Order` WRITE;
/*!40000 ALTER TABLE `Order` DISABLE KEYS */;
INSERT INTO `Order` VALUES ('cmw87imvj0002v8w2x0r5p1hn','SC-DEMO','cmw87imvg0000v8w2cksepnrw','bkk1','PICKUP','COMPLETED',1290,0,103,1393,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 19:10:01.040','2026-11-08 19:27:50.615'),('cmw87t51o0005v8zit1mik7dq','SC-953RG3','cmw87imvg0000v8w2cksepnrw','bkk1','DELIVERY','CANCELLED',1090,200,87,1377,'Sokha','+85512345678','St352BKK1',NULL,0,NULL,'2026-11-08 19:18:11.148','2026-11-08 19:20:25.702'),('cmw87zh4c000dv8zi40du1b8p','SC-NX7MK9','cmw87zh3z000bv8zi6yr7b13e','bkk1','PICKUP','CANCELLED',200,0,16,216,'Test','096674955',NULL,NULL,1,NULL,'2026-11-08 19:23:06.732','2026-11-08 19:23:06.745'),('cmw886mf4000nv8zivegq76pa','SC-NBXMZT','cmw886mej000lv8ziw0kcbaup','bkk1','PICKUP','CONFIRMED',650,0,52,702,'Race','094523722',NULL,NULL,1,NULL,'2026-11-08 19:28:40.192','2026-11-08 19:28:40.192'),('cmw886mff000tv8zieqcz7ejg','SC-Q7CWN8','cmw886mej000lv8ziw0kcbaup','bkk1','PICKUP','CONFIRMED',650,0,52,702,'Race','094523722',NULL,NULL,1,NULL,'2026-11-08 19:28:40.204','2026-11-08 19:28:40.204'),('cmw886mfr000zv8zi79327ht4','SC-335E6G','cmw886mej000lv8ziw0kcbaup','bkk1','PICKUP','CONFIRMED',200,0,16,216,'Late','094523722',NULL,NULL,0,NULL,'2026-11-08 19:28:40.215','2026-11-08 19:28:40.215'),('cmw886t2t0015v8ziytd01xw0','SC-T5MP9H','cmw886t2n0013v8zig9ks3lal','bkk1','PICKUP','COMPLETED',200,0,16,216,'Life','012345678',NULL,NULL,0,NULL,'2026-11-08 19:28:48.821','2026-11-08 19:28:48.835'),('cmw887haf0003v8k9bygo30vn','SC-Y26Q9E','cmw887ha30001v8k9ey0q5xdi','bkk1','PICKUP','CONFIRMED',650,0,52,702,'Race','093853209',NULL,NULL,1,NULL,'2026-11-08 19:29:20.199','2026-11-08 19:29:20.199'),('cmw887kqu000hv8k904kyvumx','SC-9J8DN9','cmw887kpq000dv8k9wjhf7the','bkk1','PICKUP','PREPARING',1290,0,103,1393,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 19:29:24.678','2026-11-08 19:29:24.691'),('cmw887kr2000mv8k9tzjeci7h','SC-NCHTTU','cmw887kpq000dv8k9wjhf7the','bkk1','DELIVERY','CANCELLED',300,200,24,524,'Sokha','+85512345678','St 51, BKK1',NULL,0,NULL,'2026-11-08 19:29:24.687','2026-11-08 19:29:24.694'),('cmw887krp000uv8k9guteb9qb','SC-232J28','cmw887kpq000dv8k9wjhf7the','bkk1','PICKUP','CONFIRMED',350,0,28,378,'Sokha','+85512345678',NULL,NULL,1,NULL,'2026-11-08 19:29:24.710','2026-11-08 19:29:24.710'),('cmw8883mb0014v8k9zb3pe0ig','SC-WDKDVX','cmw8883km0010v8k9v9r4r311','bkk1','PICKUP','PREPARING',1290,0,103,1393,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 19:29:49.140','2026-11-08 19:29:49.161'),('cmw8883mq0019v8k9txl0636w','SC-EYZ5NQ','cmw8883km0010v8k9v9r4r311','bkk1','DELIVERY','CANCELLED',300,200,24,524,'Sokha','+85512345678','St 51, BKK1',NULL,0,NULL,'2026-11-08 19:29:49.154','2026-11-08 19:29:49.167'),('cmw8883nn001hv8k9a99l18so','SC-PF6XN3','cmw8883km0010v8k9v9r4r311','bkk1','PICKUP','CONFIRMED',350,0,28,378,'Sokha','+85512345678',NULL,NULL,1,NULL,'2026-11-08 19:29:49.188','2026-11-08 19:29:49.188'),('cmw88pkyj0005v81xzj4r9w1n','SC-HTAP86','cmw88pkw70001v81xnjif0473','bkk1','PICKUP','PREPARING',1290,0,103,1393,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 19:43:24.764','2026-11-08 19:43:24.780'),('cmw88pkyw000av81xhuy4jv1l','SC-79WWF3','cmw88pkw70001v81xnjif0473','bkk1','DELIVERY','CANCELLED',300,200,24,524,'Sokha','+85512345678','St 51, BKK1',NULL,0,NULL,'2026-11-08 19:43:24.776','2026-11-08 19:43:24.793'),('cmw88pkz5000ev81xwf6kkzyq','SC-A4C24E','cmw88pkw70001v81xnjif0473','bkk1','PICKUP','CONFIRMED',200,0,16,216,'Sokha','+85512345678',NULL,NULL,0,'smoke-1794167004782-dpos41ticnd','2026-11-08 19:43:24.785','2026-11-08 19:43:24.785'),('cmw88pkzt000mv81xvjt2mehd','SC-LENRR8','cmw88pkw70001v81xnjif0473','bkk1','PICKUP','CONFIRMED',350,0,28,378,'Sokha','+85512345678',NULL,NULL,1,NULL,'2026-11-08 19:43:24.810','2026-11-08 19:43:24.810'),('cmw88po63000wv81x1kp53d4v','SC-2J6AAF','cmw88po4f000sv81xyi1dfu2t','bkk1','PICKUP','PREPARING',1290,0,103,1393,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 19:43:28.923','2026-11-08 19:43:28.948'),('cmw88po6n0011v81xp8ijsz86','SC-7MLQDG','cmw88po4f000sv81xyi1dfu2t','bkk1','DELIVERY','CANCELLED',300,200,24,524,'Sokha','+85512345678','St 51, BKK1',NULL,0,NULL,'2026-11-08 19:43:28.943','2026-11-08 19:43:28.961'),('cmw88po6x0015v81xbilbhxgi','SC-6FSZR5','cmw88po4f000sv81xyi1dfu2t','bkk1','PICKUP','CONFIRMED',200,0,16,216,'Sokha','+85512345678',NULL,NULL,0,'smoke-1794167008950-7vly3xrblx','2026-11-08 19:43:28.953','2026-11-08 19:43:28.953'),('cmw88po7k001dv81xbv9tl5uh','SC-PPGAPY','cmw88po4f000sv81xyi1dfu2t','bkk1','PICKUP','CONFIRMED',350,0,28,378,'Sokha','+85512345678',NULL,NULL,1,NULL,'2026-11-08 19:43:28.976','2026-11-08 19:43:28.976'),('cmw88psvy001lv81xa3vpc3ke','SC-75NTAN','cmw88psv9001jv81xsx58ydm8','bkk1','PICKUP','CONFIRMED',650,0,52,702,'Race','098633925',NULL,NULL,1,'race-1794167015017-r1q3qfsawj','2026-11-08 19:43:35.039','2026-11-08 19:43:35.039'),('cmw88wjt40005v84jc8zq0alj','SC-6G36B7','cmw88wjrl0001v84j7rkcqar7','bkk1','PICKUP','PREPARING',1290,0,103,1393,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 19:48:49.864','2026-11-08 19:48:49.875'),('cmw88wjtb000av84jrnteev37','SC-8W2648','cmw88wjrl0001v84j7rkcqar7','bkk1','DELIVERY','CANCELLED',300,200,24,524,'Sokha','+85512345678','St 51, BKK1',NULL,0,NULL,'2026-11-08 19:48:49.872','2026-11-08 19:48:49.891'),('cmw88wjtj000ev84j3nq3a1dh','SC-B23G78','cmw88wjrl0001v84j7rkcqar7','bkk1','PICKUP','CONFIRMED',200,0,16,216,'Sokha','+85512345678',NULL,NULL,0,'smoke-1794167329876-gc0uge26hiq','2026-11-08 19:48:49.880','2026-11-08 19:48:49.880'),('cmw88wjub000mv84jmntq14ux','SC-Z5LNS7','cmw88wjrl0001v84j7rkcqar7','bkk1','PICKUP','CONFIRMED',350,0,28,378,'Sokha','+85512345678',NULL,NULL,1,NULL,'2026-11-08 19:48:49.908','2026-11-08 19:48:49.908'),('cmw88yc2d0001v81uzgfxqxra','SC-ZTEG67','cmw87imvg0000v8w2cksepnrw','bkk1','DELIVERY','CONFIRMED',1090,200,87,1377,'Sokha','+85512345678','ងង',NULL,0,'sc-hnz94pmc5l-d9o9z9d4qh6k3dbr376b8c6z','2026-11-08 19:50:13.141','2026-11-08 19:50:13.141'),('cmw88ylu50007v81ul8omzn02','SC-QPLREM','cmw87imvg0000v8w2cksepnrw','bkk1','PICKUP','READY',1290,0,103,1393,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 19:50:25.805','2026-11-08 19:56:42.554'),('cmw8992ed0003v8da4wurb951','SC-PEYWXF','cmw87imvg0000v8w2cksepnrw','bkk1','PICKUP','COMPLETED',200,0,16,216,'Realtime','+85512345678',NULL,NULL,0,NULL,'2026-11-08 19:58:33.830','2026-11-08 20:05:15.393'),('cmw89hyrp000dv8dau1pnxox7','SC-NCA2HJ','cmw87imvg0000v8w2cksepnrw','bkk1','PICKUP','COMPLETED',1090,0,87,1177,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 20:05:29.030','2026-11-08 20:21:43.478'),('cmw89ilmy000nv8dapbjao3zy','SC-VMX6BH','cmw89illn000jv8dal8bosnq7','bkk1','PICKUP','PREPARING',1290,0,103,1393,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 20:05:58.667','2026-11-08 20:05:58.683'),('cmw89ilna000sv8da96wfykha','SC-QFWRH3','cmw89illn000jv8dal8bosnq7','bkk1','DELIVERY','CANCELLED',300,200,24,524,'Sokha','+85512345678','St 51, BKK1',NULL,0,NULL,'2026-11-08 20:05:58.678','2026-11-08 20:05:58.698'),('cmw89ilnj000wv8daq8a1bx9e','SC-3SMSVD','cmw89illn000jv8dal8bosnq7','bkk1','PICKUP','CONFIRMED',200,0,16,216,'Sokha','+85512345678',NULL,NULL,0,'smoke-1794168358684-n3uile4hcui','2026-11-08 20:05:58.687','2026-11-08 20:05:58.687'),('cmw89iloe0014v8dal0hadzdq','SC-ZZYU4M','cmw89illn000jv8dal8bosnq7','bkk1','PICKUP','CONFIRMED',350,0,28,378,'Sokha','+85512345678',NULL,NULL,1,NULL,'2026-11-08 20:05:58.718','2026-11-08 20:05:58.718'),('cmw8a55b20003v8lvvjgnlo12','SC-9AFMXY','cmw87imvg0000v8w2cksepnrw','bkk1','PICKUP','PREPARING',1090,0,87,1177,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 20:23:30.590','2026-11-08 20:23:34.608'),('cmw8a60g60009v8lvsrd5ckev','SC-K5C627','cmw87imvg0000v8w2cksepnrw','bkk1','PICKUP','PREPARING',200,0,16,216,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 20:24:10.951','2026-11-08 20:24:14.472'),('cmw8abt57000dv8lvzvzytqi9','SC-PC9LDE','cmw87imvg0000v8w2cksepnrw','bkk1','PICKUP','COMPLETED',1090,0,87,1177,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 20:28:41.418','2026-11-08 20:45:52.382'),('cmw8ae2q3000lv8lv7ax9vne6','SC-X59749','cmw8ae2ow000hv8lvo021zhks','bkk1','PICKUP','PREPARING',1290,0,103,1393,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 20:30:27.147','2026-11-08 20:30:27.161'),('cmw8ae2qb000qv8lv9ch6qd8q','SC-PFU87G','cmw8ae2ow000hv8lvo021zhks','bkk1','DELIVERY','CANCELLED',300,200,24,524,'Sokha','+85512345678','St 51, BKK1',NULL,0,NULL,'2026-11-08 20:30:27.156','2026-11-08 20:30:27.190'),('cmw8ae2qm000uv8lvbmcx1vod','SC-GYXTLJ','cmw8ae2ow000hv8lvo021zhks','bkk1','PICKUP','CONFIRMED',200,0,16,216,'Sokha','+85512345678',NULL,NULL,0,'smoke-1794169827162-l75j7gwxdu','2026-11-08 20:30:27.166','2026-11-08 20:30:27.166'),('cmw8ae2v70012v8lvshve3rqv','SC-NM2CT6','cmw8ae2ow000hv8lvo021zhks','bkk1','PICKUP','CONFIRMED',350,0,28,378,'Sokha','+85512345678',NULL,NULL,1,NULL,'2026-11-08 20:30:27.332','2026-11-08 20:30:27.332'),('cmw8azlqf0005v8wlsnacjtd9','SC-9RGP6E','cmw87imvg0000v8w2cksepnrw','bkk1','PICKUP','PREPARING',1090,0,87,1177,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 20:47:11.559','2026-11-08 20:47:13.074'),('cmw8b1i8d0005v854ve37rker','SC-6BVFT2','cmw8b1i5v0001v854nnio3m5x','bkk1','PICKUP','PREPARING',1290,0,103,1393,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 20:48:40.334','2026-11-08 20:48:40.351'),('cmw8b1i8o000av854542b2kou','SC-AATMTS','cmw8b1i5v0001v854nnio3m5x','bkk1','DELIVERY','CANCELLED',300,200,24,524,'Sokha','+85512345678','St 51, BKK1',NULL,0,NULL,'2026-11-08 20:48:40.345','2026-11-08 20:48:40.372'),('cmw8b1i92000ev8544krzyxwb','SC-C5KDAU','cmw8b1i5v0001v854nnio3m5x','bkk1','PICKUP','CONFIRMED',200,0,16,216,'Sokha','+85512345678',NULL,NULL,0,'smoke-1794170920356-3b9tkj0h3n4','2026-11-08 20:48:40.359','2026-11-08 20:48:40.359'),('cmw8b1i9w000mv854d8far78j','SC-V9KK4T','cmw8b1i5v0001v854nnio3m5x','bkk1','PICKUP','CONFIRMED',350,0,28,378,'Sokha','+85512345678',NULL,NULL,1,NULL,'2026-11-08 20:48:40.389','2026-11-08 20:48:40.389'),('cmw8bfh1s0001v84tyjequ7ee','SC-9DPTJJ','cmw87imvg0000v8w2cksepnrw','bkk1','PICKUP','CONFIRMED',1090,0,87,1177,'Telegram Test','012345678',NULL,NULL,0,'b2c22115-769a-4108-8fc1-e92312f3bf70','2026-11-08 20:59:31.984','2026-11-08 20:59:31.984'),('cmw8bg51t0001v8i36ytydz2d','SC-ETT7MW','cmw87imvg0000v8w2cksepnrw','bkk1','DELIVERY','COMPLETED',2180,200,174,2554,'Telegram Test 2','012345678','#12 St 51, BKK1',NULL,0,'96ff67bc-18a3-484e-90a1-0231cf14ee91','2026-11-08 21:00:03.089','2026-11-08 21:06:59.509'),('cmw8brxc20001v845182x1vqd','SC-KDS6WC','cmw87imvg0000v8w2cksepnrw','tk','PICKUP','COMPLETED',1090,0,87,1177,'Card Persist Test','012345678',NULL,NULL,0,'116924a2-0099-47da-992b-4f0b70554b81','2026-11-08 21:09:12.963','2026-11-08 21:10:47.541'),('cmw8c5o3s0005v8h2dbvj2lfv','SC-L8G3YH','cmw8c5o1h0001v8h2mc0gwnyb','bkk1','PICKUP','PREPARING',1290,0,103,1393,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 21:19:54.184','2026-11-08 21:19:54.199'),('cmw8c5o41000av8h2ugdcyfbc','SC-6Q2R3K','cmw8c5o1h0001v8h2mc0gwnyb','bkk1','DELIVERY','CANCELLED',300,200,24,524,'Sokha','+85512345678','St 51, BKK1',NULL,0,NULL,'2026-11-08 21:19:54.193','2026-11-08 21:19:54.217'),('cmw8c5o4e000ev8h2s6iz0q7x','SC-V2RR6B','cmw8c5o1h0001v8h2mc0gwnyb','bkk1','PICKUP','CONFIRMED',200,0,16,216,'Sokha','+85512345678',NULL,NULL,0,'smoke-1794172794202-7296xd4l2xj','2026-11-08 21:19:54.206','2026-11-08 21:19:54.206'),('cmw8c5o5a000mv8h2nd7aoo8r','SC-3TWYDT','cmw8c5o1h0001v8h2mc0gwnyb','bkk1','PICKUP','CONFIRMED',350,0,28,378,'Sokha','+85512345678',NULL,NULL,1,NULL,'2026-11-08 21:19:54.239','2026-11-08 21:19:54.239'),('cmw8dntfk0005v8hqd6kyrpv4','SC-44663X','cmw8dnte00001v8hqfjn95tq0','bkk1','PICKUP','COMPLETED',1290,0,103,1393,'Sokha','+85512345678',NULL,NULL,0,NULL,'2026-11-08 22:02:00.512','2026-11-09 04:20:55.729'),('cmw8dntfr000av8hq0repann2','SC-M8JB6Z','cmw8dnte00001v8hqfjn95tq0','bkk1','DELIVERY','CANCELLED',300,200,24,524,'Sokha','+85512345678','St 51, BKK1',NULL,0,NULL,'2026-11-08 22:02:00.519','2026-11-08 22:02:00.539'),('cmw8dntg0000ev8hqu32iuu6o','SC-RRGXLT','cmw8dnte00001v8hqfjn95tq0','bkk1','PICKUP','CONFIRMED',200,0,16,216,'Sokha','+85512345678',NULL,NULL,0,'smoke-1794175320525-5yjc6f4e8jg','2026-11-08 22:02:00.529','2026-11-08 22:02:00.529'),('cmw8dntgs000mv8hqpurkq26p','SC-Q9SMUE','cmw8dnte00001v8hqfjn95tq0','bkk1','PICKUP','CONFIRMED',350,0,28,378,'Sokha','+85512345678',NULL,NULL,1,NULL,'2026-11-08 22:02:00.556','2026-11-08 22:02:00.556'),('cmw8qnuiq0004v8nev3cekmq2','SC-HD2HL5','cmw8qnqs30002v8nenhalwrxl','bkk1','DELIVERY','READY',1090,200,87,1377,'Sokha Test','+85512777666','#12, St 240, Phnom Penh','No wasabi please',0,'1cd4fcb2-88f6-41df-b43d-c32377d25a02','2026-11-09 04:05:56.930','2026-11-09 04:15:50.437'),('cmw9cdbrx0005v8a4ttw1feld','SC-CA44X3','cmw87imvg0000v8w2cksepnrw','bkk1','PICKUP','CANCELLED',1090,0,87,1177,'Sokha','+85512345678',NULL,NULL,0,'sc-ho03jm47g4-gnswd26lb7ca48h5pp1ct0tr','2026-11-09 14:13:37.629','2026-11-09 14:19:13.491'),('cmw9dz8w60005v81jpcxm1f1a','SC-79CAPF','cmw87imvg0000v8w2cksepnrw','tk','PICKUP','PREPARING',1090,0,87,1177,'Migration Test','+85512345678',NULL,'mysql migration check',0,'migtest-1794236319','2026-11-09 14:58:39.941','2026-11-09 15:15:39.258'),('cmw9ggw5j000vv8psofxzhtb4','SC-SUVMZH','cmw87imvg0000v8w2cksepnrw','bkk1','PICKUP','CONFIRMED',1090,0,87,1177,'Sokha','+85512345678',NULL,NULL,0,'sc-ho06pgr9lw-4jw0em56wq9ghftnxse1bks6','2026-11-09 16:08:22.469','2026-11-09 16:08:22.469');
/*!40000 ALTER TABLE `Order` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `OrderCard`
--

DROP TABLE IF EXISTS `OrderCard`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `OrderCard` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `orderId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `chatId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `messageId` int NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `OrderCard_orderId_chatId_key` (`orderId`,`chatId`),
  KEY `OrderCard_orderId_idx` (`orderId`),
  CONSTRAINT `OrderCard_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `OrderCard`
--

LOCK TABLES `OrderCard` WRITE;
/*!40000 ALTER TABLE `OrderCard` DISABLE KEYS */;
INSERT INTO `OrderCard` VALUES ('cmw8brxyk0005v8452g8y4m2s','cmw8brxc20001v845182x1vqd','-5453708789',12,'2026-11-08 21:09:13.772'),('cmw8bry9u0007v845386fjk5u','cmw8brxc20001v845182x1vqd','246575332',13,'2026-11-08 21:09:14.178'),('cmw8do7i70009v8ua47nanwoy','cmw8dntfk0005v8hqd6kyrpv4','-5453708789',54,'2026-11-08 22:02:18.751'),('cmw8do7vk000bv8ua840byhjz','cmw8dntfk0005v8hqd6kyrpv4','246575332',55,'2026-11-08 22:02:19.232'),('cmw8qnvbx0008v8neug6oyms2','cmw8qnuiq0004v8nev3cekmq2','-5453708789',145,'2026-11-09 04:05:57.981'),('cmw8qnvsn000av8newm45ophq','cmw8qnuiq0004v8nev3cekmq2','246575332',146,'2026-11-09 04:05:58.584'),('cmw9cdcnp0009v8a4x5nqxroh','cmw9cdbrx0005v8a4ttw1feld','-5453708789',147,'2026-11-09 14:13:38.773'),('cmw9cddpn000dv8a4s8l0nsin','cmw9cdbrx0005v8a4ttw1feld','246575332',148,'2026-11-09 14:13:40.139'),('cmw9dz9j80009v81j2trde3te','cmw9dz8w60005v81jpcxm1f1a','-5453708789',149,'2026-11-09 14:58:40.773'),('cmw9dz9v8000bv81jmotpqyh6','cmw9dz8w60005v81jpcxm1f1a','246575332',150,'2026-11-09 14:58:41.204'),('cmw9ggwv8000zv8ps8w6v2ozq','cmw9ggw5j000vv8psofxzhtb4','-5453708789',151,'2026-11-09 16:08:23.395'),('cmw9ggx8i0011v8psbllk0b80','cmw9ggw5j000vv8psofxzhtb4','246575332',152,'2026-11-09 16:08:23.873');
/*!40000 ALTER TABLE `OrderCard` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `OrderItem`
--

DROP TABLE IF EXISTS `OrderItem`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `OrderItem` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `orderId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `menuItemId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nameSnapshot` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `unitPriceCents` int NOT NULL,
  `quantity` int NOT NULL,
  `note` text COLLATE utf8mb4_unicode_ci,
  PRIMARY KEY (`id`),
  KEY `OrderItem_orderId_idx` (`orderId`),
  KEY `OrderItem_menuItemId_fkey` (`menuItemId`),
  CONSTRAINT `OrderItem_menuItemId_fkey` FOREIGN KEY (`menuItemId`) REFERENCES `MenuItem` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `OrderItem_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `OrderItem`
--

LOCK TABLES `OrderItem` WRITE;
/*!40000 ALTER TABLE `OrderItem` DISABLE KEYS */;
INSERT INTO `OrderItem` VALUES ('cmw87imvj0004v8w2yw7j2c60','cmw87imvj0002v8w2x0r5p1hn','item_sn9','The Snak Roll',1090,1,NULL),('cmw87imvj0005v8w2xv1bzj88','cmw87imvj0002v8w2x0r5p1hn','item_m1','Maki Salmon',200,1,NULL),('cmw87t51o0007v8zicf1ex1mt','cmw87t51o0005v8zit1mik7dq','item_sn9','The Snak Roll',1090,1,NULL),('cmw87zh4d000fv8zimbshbg4u','cmw87zh4c000dv8zi40du1b8p','item_m1','Maki Salmon',200,1,NULL),('cmw886mf4000pv8zi1gto4j7u','cmw886mf4000nv8zivegq76pa','item_fs5','Family Set 12',650,1,NULL),('cmw886mff000vv8zi1d5g0mja','cmw886mff000tv8zieqcz7ejg','item_fs5','Family Set 12',650,1,NULL),('cmw886mfr0011v8zil075pgen','cmw886mfr000zv8zi79327ht4','item_m1','Maki Salmon',200,1,NULL),('cmw886t2t0017v8ziu4dzae57','cmw886t2t0015v8ziytd01xw0','item_m1','Maki Salmon',200,1,NULL),('cmw887haf0005v8k9eg9qbyam','cmw887haf0003v8k9bygo30vn','item_fs5','Family Set 12',650,1,NULL),('cmw887kqu000jv8k9d2wykrth','cmw887kqu000hv8k904kyvumx','item_sn9','The Snak Roll',1090,1,NULL),('cmw887kqu000kv8k9ddvyll20','cmw887kqu000hv8k904kyvumx','item_m1','Maki Salmon',200,1,NULL),('cmw887kr2000ov8k949q4kxg5','cmw887kr2000mv8k9tzjeci7h','item_sc39','Edamame',300,1,NULL),('cmw887krp000wv8k9j4i33v8q','cmw887krp000uv8k9guteb9qb','item_r1','Tonkotsu Ramen',350,1,NULL),('cmw8883mc0016v8k9gniqlq9p','cmw8883mb0014v8k9zb3pe0ig','item_sn9','The Snak Roll',1090,1,NULL),('cmw8883mc0017v8k94zmv913i','cmw8883mb0014v8k9zb3pe0ig','item_m1','Maki Salmon',200,1,NULL),('cmw8883mq001bv8k9dg3ns4k0','cmw8883mq0019v8k9txl0636w','item_sc39','Edamame',300,1,NULL),('cmw8883nn001jv8k9m7g27pz2','cmw8883nn001hv8k9a99l18so','item_r1','Tonkotsu Ramen',350,1,NULL),('cmw88pkyj0007v81x5mi321vf','cmw88pkyj0005v81xzj4r9w1n','item_sn9','The Snak Roll',1090,1,NULL),('cmw88pkyj0008v81xdkalme97','cmw88pkyj0005v81xzj4r9w1n','item_m1','Maki Salmon',200,1,NULL),('cmw88pkyw000cv81xmr3yb74b','cmw88pkyw000av81xhuy4jv1l','item_sc39','Edamame',300,1,NULL),('cmw88pkz5000gv81x6l3y6i30','cmw88pkz5000ev81xwf6kkzyq','item_m1','Maki Salmon',200,1,NULL),('cmw88pkzt000ov81x1516158l','cmw88pkzt000mv81xvjt2mehd','item_r1','Tonkotsu Ramen',350,1,NULL),('cmw88po63000yv81xmwef71xj','cmw88po63000wv81x1kp53d4v','item_sn9','The Snak Roll',1090,1,NULL),('cmw88po63000zv81xpnnjxjua','cmw88po63000wv81x1kp53d4v','item_m1','Maki Salmon',200,1,NULL),('cmw88po6n0013v81xbdod7c0m','cmw88po6n0011v81xp8ijsz86','item_sc39','Edamame',300,1,NULL),('cmw88po6x0017v81xfsaaczij','cmw88po6x0015v81xbilbhxgi','item_m1','Maki Salmon',200,1,NULL),('cmw88po7k001fv81x257qg9jq','cmw88po7k001dv81xbv9tl5uh','item_r1','Tonkotsu Ramen',350,1,NULL),('cmw88psvy001nv81x90um2vh3','cmw88psvy001lv81xa3vpc3ke','item_fs5','Family Set 12',650,1,NULL),('cmw88wjt40007v84jf89npfe9','cmw88wjt40005v84jc8zq0alj','item_sn9','The Snak Roll',1090,1,NULL),('cmw88wjt40008v84jvjldef1l','cmw88wjt40005v84jc8zq0alj','item_m1','Maki Salmon',200,1,NULL),('cmw88wjtb000cv84j0kkrknx6','cmw88wjtb000av84jrnteev37','item_sc39','Edamame',300,1,NULL),('cmw88wjtj000gv84jd830lcc2','cmw88wjtj000ev84j3nq3a1dh','item_m1','Maki Salmon',200,1,NULL),('cmw88wjub000ov84jgjp26y86','cmw88wjub000mv84jmntq14ux','item_r1','Tonkotsu Ramen',350,1,NULL),('cmw88yc2e0003v81ungmtc44v','cmw88yc2d0001v81uzgfxqxra','item_sn9','The Snak Roll',1090,1,NULL),('cmw88ylu50009v81ukbxvdsi6','cmw88ylu50007v81ul8omzn02','item_sn9','The Snak Roll',1090,1,NULL),('cmw88ylu5000av81ujrxks2ce','cmw88ylu50007v81ul8omzn02','item_m1','Maki Salmon',200,1,NULL),('cmw8992ee0005v8daq2syfnje','cmw8992ed0003v8da4wurb951','item_m1','Maki Salmon',200,1,NULL),('cmw89hyrq000fv8da481k5krc','cmw89hyrp000dv8dau1pnxox7','item_sn9','The Snak Roll',1090,1,NULL),('cmw89ilmy000pv8danx2c9hyx','cmw89ilmy000nv8dapbjao3zy','item_sn9','The Snak Roll',1090,1,NULL),('cmw89ilmz000qv8dazsigvllq','cmw89ilmy000nv8dapbjao3zy','item_m1','Maki Salmon',200,1,NULL),('cmw89ilna000uv8da2qk30pem','cmw89ilna000sv8da96wfykha','item_sc39','Edamame',300,1,NULL),('cmw89ilnj000yv8daj83ktk38','cmw89ilnj000wv8daq8a1bx9e','item_m1','Maki Salmon',200,1,NULL),('cmw89iloe0016v8dal52xbehu','cmw89iloe0014v8dal0hadzdq','item_r1','Tonkotsu Ramen',350,1,NULL),('cmw8a55b20005v8lv6pss5ddi','cmw8a55b20003v8lvvjgnlo12','item_sn9','The Snak Roll',1090,1,NULL),('cmw8a60g6000bv8lvfc696ldm','cmw8a60g60009v8lvsrd5ckev','item_m1','Maki Salmon',200,1,NULL),('cmw8abt57000fv8lvdj4wtsm5','cmw8abt57000dv8lvzvzytqi9','item_sn9','The Snak Roll',1090,1,NULL),('cmw8ae2q3000nv8lvavkxisns','cmw8ae2q3000lv8lv7ax9vne6','item_sn9','The Snak Roll',1090,1,NULL),('cmw8ae2q3000ov8lvxxh3lwot','cmw8ae2q3000lv8lv7ax9vne6','item_m1','Maki Salmon',200,1,NULL),('cmw8ae2qb000sv8lvxd7o40fi','cmw8ae2qb000qv8lv9ch6qd8q','item_sc39','Edamame',300,1,NULL),('cmw8ae2qm000wv8lvut5sek1a','cmw8ae2qm000uv8lvbmcx1vod','item_m1','Maki Salmon',200,1,NULL),('cmw8ae2v70014v8lviu84rrtu','cmw8ae2v70012v8lvshve3rqv','item_r1','Tonkotsu Ramen',350,1,NULL),('cmw8azlqf0007v8wlcxo7kyq9','cmw8azlqf0005v8wlsnacjtd9','item_sn9','The Snak Roll',1090,1,NULL),('cmw8b1i8d0007v854tqkp3jme','cmw8b1i8d0005v854ve37rker','item_sn9','The Snak Roll',1090,1,NULL),('cmw8b1i8d0008v854gecg2n0a','cmw8b1i8d0005v854ve37rker','item_m1','Maki Salmon',200,1,NULL),('cmw8b1i8o000cv854o4lzq133','cmw8b1i8o000av854542b2kou','item_sc39','Edamame',300,1,NULL),('cmw8b1i92000gv854cpoia8e5','cmw8b1i92000ev8544krzyxwb','item_m1','Maki Salmon',200,1,NULL),('cmw8b1i9w000ov85409kbyqyw','cmw8b1i9w000mv854d8far78j','item_r1','Tonkotsu Ramen',350,1,NULL),('cmw8bfh1s0003v84t75y8m45l','cmw8bfh1s0001v84tyjequ7ee','item_sn9','The Snak Roll',1090,1,NULL),('cmw8bg51t0003v8i3wour6l99','cmw8bg51t0001v8i36ytydz2d','item_sn9','The Snak Roll',1090,2,NULL),('cmw8brxc30003v8456ohmrfrq','cmw8brxc20001v845182x1vqd','item_sn9','The Snak Roll',1090,1,NULL),('cmw8c5o3s0007v8h27cgk5xyv','cmw8c5o3s0005v8h2dbvj2lfv','item_sn9','The Snak Roll',1090,1,NULL),('cmw8c5o3s0008v8h2hcvleyme','cmw8c5o3s0005v8h2dbvj2lfv','item_m1','Maki Salmon',200,1,NULL),('cmw8c5o41000cv8h2odw0lwom','cmw8c5o41000av8h2ugdcyfbc','item_sc39','Edamame',300,1,NULL),('cmw8c5o4e000gv8h2k09mamdn','cmw8c5o4e000ev8h2s6iz0q7x','item_m1','Maki Salmon',200,1,NULL),('cmw8c5o5a000ov8h23gkvby6p','cmw8c5o5a000mv8h2nd7aoo8r','item_r1','Tonkotsu Ramen',350,1,NULL),('cmw8dntfk0007v8hq4o3itpqx','cmw8dntfk0005v8hqd6kyrpv4','item_sn9','The Snak Roll',1090,1,NULL),('cmw8dntfk0008v8hqx9ptc6rk','cmw8dntfk0005v8hqd6kyrpv4','item_m1','Maki Salmon',200,1,NULL),('cmw8dntfr000cv8hqmc0m74qd','cmw8dntfr000av8hq0repann2','item_sc39','Edamame',300,1,NULL),('cmw8dntg0000gv8hqgchqve2n','cmw8dntg0000ev8hqu32iuu6o','item_m1','Maki Salmon',200,1,NULL),('cmw8dntgs000ov8hq8wj2uafu','cmw8dntgs000mv8hqpurkq26p','item_r1','Tonkotsu Ramen',350,1,NULL),('cmw8qnuir0006v8nevb4qow2z','cmw8qnuiq0004v8nev3cekmq2','item_sn9','The Snak Roll',1090,1,NULL),('cmw9cdbrx0007v8a4svq5b9bg','cmw9cdbrx0005v8a4ttw1feld','item_sn9','The Snak Roll',1090,1,NULL),('cmw9dz8w60007v81jlbg1qwp9','cmw9dz8w60005v81jpcxm1f1a','item_sn9','The Snak Roll',1090,1,'extra wasabi'),('cmw9ggw5m000xv8pspa8nyg25','cmw9ggw5j000vv8psofxzhtb4','item_sn9','The Snak Roll',1090,1,NULL);
/*!40000 ALTER TABLE `OrderItem` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `OtpCode`
--

DROP TABLE IF EXISTS `OtpCode`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `OtpCode` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `expiresAt` datetime(3) NOT NULL,
  `consumed` tinyint(1) NOT NULL DEFAULT '0',
  `attempts` int NOT NULL DEFAULT '0',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `OtpCode_phone_idx` (`phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `OtpCode`
--

LOCK TABLES `OtpCode` WRITE;
/*!40000 ALTER TABLE `OtpCode` DISABLE KEYS */;
INSERT INTO `OtpCode` VALUES ('cmw87klek0000v8ziyqh1icoy','+85512345678','426088','2026-11-08 19:16:32.443',1,0,'2026-11-08 19:11:32.444'),('cmw87rpe70002v8zi9yvwdold','+85512345678','809125','2026-11-08 19:22:04.206',1,0,'2026-11-08 19:17:04.207'),('cmw87w0ud0008v8ziv2ju1229','+85512345678','796049','2026-11-08 19:25:25.668',1,0,'2026-11-08 19:20:25.669'),('cmw87zh3l000av8zihim0v9kt','+85596674955','776283','2026-11-08 19:28:06.704',1,0,'2026-11-08 19:23:06.705'),('cmw886mdz000kv8zi4u9on508','+85594523722','178195','2026-11-08 19:33:40.151',1,0,'2026-11-08 19:28:40.152'),('cmw886t2c0012v8ziv5b12qy1','+85599328314','751838','2026-11-08 19:33:48.804',1,0,'2026-11-08 19:28:48.805'),('cmw886t3d0018v8zie7lp7tak','+85593433671','850511','2026-11-08 19:33:48.841',1,0,'2026-11-08 19:28:48.841'),('cmw887h9r0000v8k9jzqc23ls','+85593853209','191137','2026-11-08 19:34:20.174',1,0,'2026-11-08 19:29:20.176'),('cmw887kpa000cv8k9uhmi7clj','+85599234560','180723','2026-11-08 19:34:24.622',1,0,'2026-11-08 19:29:24.623'),('cmw887kqf000ev8k9t9qfpbhx','+85512345678','235834','2026-11-08 19:34:24.663',1,0,'2026-11-08 19:29:24.664'),('cmw8883jx000zv8k91ixum5d0','+85598056552','762165','2026-11-08 19:34:49.052',1,0,'2026-11-08 19:29:49.053'),('cmw8883lm0011v8k9g2jrlmtb','+85512345678','110235','2026-11-08 19:34:49.114',1,0,'2026-11-08 19:29:49.115'),('cmw88n4lx0000v8wlt9uosiid','+85598752162','666203','2026-11-08 19:46:30.260',1,0,'2026-11-08 19:41:30.261'),('cmw88pkvn0000v81xssieu156','+85597437727','251140','2026-11-08 19:48:24.659',1,0,'2026-11-08 19:43:24.659'),('cmw88pky20002v81xpx071k34','+85512345678','593523','2026-11-08 19:48:24.746',1,0,'2026-11-08 19:43:24.746'),('cmw88po42000rv81x3x4kcg4o','+85598333598','436221','2026-11-08 19:48:28.850',1,0,'2026-11-08 19:43:28.851'),('cmw88po5j000tv81x6in6u24d','+85512345678','393402','2026-11-08 19:48:28.902',1,0,'2026-11-08 19:43:28.903'),('cmw88psut001iv81xeiffl47g','+85598633925','438118','2026-11-08 19:48:34.997',1,0,'2026-11-08 19:43:34.998'),('cmw88wjr10000v84jh1zvinlr','+85595420307','388285','2026-11-08 19:53:49.788',1,0,'2026-11-08 19:48:49.790'),('cmw88wjsp0002v84jj7e02lgw','+85512345678','782346','2026-11-08 19:53:49.849',1,0,'2026-11-08 19:48:49.849'),('cmw88yltk0004v81u1xgdtc3t','+85512345678','329810','2026-11-08 19:55:25.784',1,0,'2026-11-08 19:50:25.785'),('cmw893irq0000v8biztiup78j','+85512345678','810142','2026-11-08 19:59:15.109',1,0,'2026-11-08 19:54:15.110'),('cmw893mxm0002v8bi99ha4rks','+85512345678','514156','2026-11-08 19:59:20.506',1,0,'2026-11-08 19:54:20.507'),('cmw893qzq0004v8bijzy3yqb1','+85512345678','966864','2026-11-08 19:59:25.766',1,0,'2026-11-08 19:54:25.767'),('cmw896oit0006v8bioj4skdrd','+85512345678','834214','2026-11-08 20:01:42.533',1,0,'2026-11-08 19:56:42.534'),('cmw89922d0000v8dabrcbf124','+85512345678','912666','2026-11-08 20:03:33.397',1,0,'2026-11-08 19:58:33.397'),('cmw89evdl0006v8daam4qrmzs','+85512345678','985665','2026-11-08 20:08:04.665',1,0,'2026-11-08 20:03:04.666'),('cmw89ho880008v8dayem4q7qj','+85512345678','717923','2026-11-08 20:10:15.367',1,0,'2026-11-08 20:05:15.368'),('cmw89hyr0000av8dasiei4wzl','+85512345678','396105','2026-11-08 20:10:29.004',1,0,'2026-11-08 20:05:29.004'),('cmw89i0h0000gv8daav15qu9y','+85512345678','111314','2026-11-08 20:10:31.236',1,0,'2026-11-08 20:05:31.237'),('cmw89illc000iv8dafgd6puhy','+85596201554','661767','2026-11-08 20:10:58.608',1,0,'2026-11-08 20:05:58.608'),('cmw89ilmi000kv8dazf2ub5qm','+85512345678','898175','2026-11-08 20:10:58.650',1,0,'2026-11-08 20:05:58.650'),('cmw89kjtd0000v8nc82cn4kz2','+85588081966','607278','2026-11-08 20:12:29.611',1,0,'2026-11-08 20:07:29.618'),('cmw89m1900000v8v9dikd2h9m','+85589318186','327635','2026-11-08 20:13:38.867',1,5,'2026-11-08 20:08:38.868'),('cmw89m1ab0001v8v9488duckc','+85589318186','744381','2026-11-08 20:13:38.915',1,0,'2026-11-08 20:08:38.916'),('cmw89mkrf0000v88yw22ny0vy','+85587228866','811584','2026-11-08 20:14:04.155',1,5,'2026-11-08 20:09:04.155'),('cmw89mksd0001v88yh7yyfsk7','+85587228866','608881','2026-11-08 20:14:04.189',1,0,'2026-11-08 20:09:04.189'),('cmw89mr3g0003v88yivj1b07a','+85588855190','122992','2026-11-08 20:14:12.363',1,0,'2026-11-08 20:09:12.364'),('cmw89mr3v0004v88y0bxvq8th','+85588855190','366418','2026-11-08 20:14:12.379',1,0,'2026-11-08 20:09:12.379'),('cmw89mr410005v88y5e5gy6iw','+85588855190','264884','2026-11-08 20:14:12.384',1,0,'2026-11-08 20:09:12.385'),('cmw89mr470006v88y3a1ktyy0','+85588855190','584892','2026-11-08 20:14:12.390',1,0,'2026-11-08 20:09:12.391'),('cmw89mr4c0007v88yyc9miaue','+85588855190','480420','2026-11-08 20:14:12.396',0,0,'2026-11-08 20:09:12.397'),('cmw89mwm50000v8c04vkx5o48','+85512999888','312509','2026-11-08 20:14:19.517',1,0,'2026-11-08 20:09:19.517'),('cmw8a0qg20008v88y679x8f8x','+85512345678','779935','2026-11-08 20:25:04.705',1,0,'2026-11-08 20:20:04.706'),('cmw8a28sw000av88y32bok4rx','+85512345678','434157','2026-11-08 20:26:15.151',1,0,'2026-11-08 20:21:15.152'),('cmw8a2una000cv88ydhuyaijh','+85512345678','678053','2026-11-08 20:26:43.462',1,0,'2026-11-08 20:21:43.463'),('cmw8a55a10000v8lv0rfu80ud','+85512345678','414249','2026-11-08 20:28:30.552',1,0,'2026-11-08 20:23:30.553'),('cmw8a60fp0006v8lvhuiygwik','+85512345678','286392','2026-11-08 20:29:10.932',1,0,'2026-11-08 20:24:10.933'),('cmw8ae2od000gv8lvi3d64g58','+85594127208','450616','2026-11-08 20:35:27.085',1,1,'2026-11-08 20:30:27.085'),('cmw8ae2pn000iv8lvfyda3bqc','+85512345678','516350','2026-11-08 20:35:27.131',1,0,'2026-11-08 20:30:27.132'),('cmw8b0rp90000v8va2gjfhfkv','+85592540724','982419','2026-11-08 20:53:05.948',1,1,'2026-11-08 20:48:05.949'),('cmw8b0rrw0002v8vafwivkfs4','+85512345678','971582','2026-11-08 20:53:06.044',1,0,'2026-11-08 20:48:06.044'),('cmw8b1i5f0000v854y3m6vr07','+85597135415','619248','2026-11-08 20:53:40.226',1,1,'2026-11-08 20:48:40.227'),('cmw8b1i7r0002v854znohcnzs','+85512345678','442201','2026-11-08 20:53:40.311',1,0,'2026-11-08 20:48:40.311'),('cmw8c5a5u0000v8mm7a4rvrdh','+85597278689','680310','2026-11-08 21:24:36.114',0,1,'2026-11-08 21:19:36.115'),('cmw8c5o0w0000v8h2zsncatx9','+85597200726','967754','2026-11-08 21:24:54.080',1,1,'2026-11-08 21:19:54.080'),('cmw8c5o340002v8h21hhimikd','+85512345678','484260','2026-11-08 21:24:54.160',1,0,'2026-11-08 21:19:54.161'),('cmw8dn82s0000v8ua3ktfez0w','+85599800818','734691','2026-11-08 22:06:32.836',1,1,'2026-11-08 22:01:32.837'),('cmw8dn84c0002v8uaawd6b17m','+85512345678','588453','2026-11-08 22:06:32.892',1,0,'2026-11-08 22:01:32.893'),('cmw8dncx80004v8ua9qvmzgq6','+85597210451','752442','2026-11-08 22:06:39.116',1,1,'2026-11-08 22:01:39.116'),('cmw8dncyg0006v8uaxwi950cy','+85512345678','392193','2026-11-08 22:06:39.160',1,0,'2026-11-08 22:01:39.161'),('cmw8dntdm0000v8hqgboakwoa','+85595597825','706439','2026-11-08 22:07:00.442',1,1,'2026-11-08 22:02:00.443'),('cmw8dntf50002v8hqfxyoh4kn','+85512345678','892955','2026-11-08 22:07:00.497',1,0,'2026-11-08 22:02:00.498'),('cmw8qndgn0000v8nef9qehfps','+85512999888','430759','2026-11-09 04:10:34.822',0,0,'2026-11-09 04:05:34.823'),('cmw8qnps90001v8neijmdifb0','+85512777666','620863','2026-11-09 04:10:50.792',1,0,'2026-11-09 04:05:50.793'),('cmw8qp0dr000bv8ner8aetk12','+85512000000','270815','2026-11-09 04:11:51.183',0,0,'2026-11-09 04:06:51.184'),('cmw8qqrat000cv8ner658fvof','+85512777666','562929','2026-11-09 04:13:12.724',1,0,'2026-11-09 04:08:12.725'),('cmw8r04o30000v8hqnf8kup22','+85512777666','399299','2026-11-09 04:20:29.954',1,0,'2026-11-09 04:15:29.956'),('cmw8r0ckv0002v8hqix8rbxbl','+85512777666','851461','2026-11-09 04:20:40.207',1,0,'2026-11-09 04:15:40.208'),('cmw9cavg60000v8a42bmcv93s','+85512345678','984317','2026-11-09 14:16:43.156',1,0,'2026-11-09 14:11:43.158'),('cmw9dtdhx0000v81jvtk0wwe4','+85512345678','367820','2026-11-09 14:59:05.972',1,0,'2026-11-09 14:54:05.973'),('cmw9fyk99000mv8ps0irzd8gy','+85512345678','995976','2026-11-09 15:59:07.228',1,0,'2026-11-09 15:54:07.246');
/*!40000 ALTER TABLE `OtpCode` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `PageArt`
--

DROP TABLE IF EXISTS `PageArt`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `PageArt` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `motif` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `page` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'all',
  `placements` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'corners',
  `intensity` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'subtle',
  `startsAt` datetime(3) DEFAULT NULL,
  `endsAt` datetime(3) DEFAULT NULL,
  `enabled` tinyint(1) NOT NULL DEFAULT '1',
  `sortOrder` int NOT NULL DEFAULT '0',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `PageArt_enabled_page_idx` (`enabled`,`page`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `PageArt`
--

LOCK TABLES `PageArt` WRITE;
/*!40000 ALTER TABLE `PageArt` DISABLE KEYS */;
INSERT INTO `PageArt` VALUES ('art_bon_om_touk','Bon Om Touk — Water Festival','boat','all','corners,logo,footer','subtle',NULL,NULL,0,0,'2026-11-09 06:21:16.556','2026-11-09 06:29:49.990'),('art_independence_day','Independence Day — 9 November','monument','all','corners,logo,footer','subtle',NULL,NULL,1,0,'2026-11-09 06:29:49.987','2026-11-09 06:29:49.987'),('art_sakura_demo','Sakura — every page','sakura','all','corners','subtle',NULL,NULL,0,0,'2026-11-09 05:49:38.670','2026-11-09 06:29:49.992');
/*!40000 ALTER TABLE `PageArt` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Redemption`
--

DROP TABLE IF EXISTS `Redemption`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Redemption` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `userId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `rewardId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Redemption_code_key` (`code`),
  KEY `Redemption_userId_fkey` (`userId`),
  KEY `Redemption_rewardId_fkey` (`rewardId`),
  CONSTRAINT `Redemption_rewardId_fkey` FOREIGN KEY (`rewardId`) REFERENCES `Reward` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Redemption_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Redemption`
--

LOCK TABLES `Redemption` WRITE;
/*!40000 ALTER TABLE `Redemption` DISABLE KEYS */;
INSERT INTO `Redemption` VALUES ('cmw887krk000sv8k9ansc6pu1','cmw887kpq000dv8k9wjhf7the','reward_edamame','RW-24KCQ9','2026-11-08 19:29:24.705'),('cmw8883ni001fv8k9wb5kaai8','cmw8883km0010v8k9v9r4r311','reward_edamame','RW-U25SU9','2026-11-08 19:29:49.182'),('cmw88pkzn000kv81x46hyupac','cmw88pkw70001v81xnjif0473','reward_edamame','RW-E8VXZR','2026-11-08 19:43:24.804'),('cmw88po7f001bv81xiur9s4hm','cmw88po4f000sv81xyi1dfu2t','reward_edamame','RW-GUPQFK','2026-11-08 19:43:28.971'),('cmw88wju6000kv84jkgbpa58z','cmw88wjrl0001v84j7rkcqar7','reward_edamame','RW-8TJ8DQ','2026-11-08 19:48:49.902'),('cmw89ilo80012v8dahxcte0ev','cmw89illn000jv8dal8bosnq7','reward_edamame','RW-JZG8PS','2026-11-08 20:05:58.712'),('cmw8ae2um0010v8lvih78hl1c','cmw8ae2ow000hv8lvo021zhks','reward_edamame','RW-JSR88G','2026-11-08 20:30:27.310'),('cmw8avgqf0001v84bruh5nxm5','cmw87imvg0000v8w2cksepnrw','reward_maki','RW-82C3JH','2026-11-08 20:43:58.455'),('cmw8b1i9t000kv854n2q1qcdx','cmw8b1i5v0001v854nnio3m5x','reward_edamame','RW-6E4GQ5','2026-11-08 20:48:40.385'),('cmw8c5o55000kv8h2f41ajrb8','cmw8c5o1h0001v8h2mc0gwnyb','reward_edamame','RW-RS9NLW','2026-11-08 21:19:54.233'),('cmw8dntgl000kv8hqaohhoy8c','cmw8dnte00001v8hqfjn95tq0','reward_edamame','RW-QWQF5X','2026-11-08 22:02:00.550');
/*!40000 ALTER TABLE `Redemption` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Reward`
--

DROP TABLE IF EXISTS `Reward`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Reward` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `pointsCost` int NOT NULL,
  `kind` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `valueCents` int DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `sortOrder` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Reward`
--

LOCK TABLES `Reward` WRITE;
/*!40000 ALTER TABLE `Reward` DISABLE KEYS */;
INSERT INTO `Reward` VALUES ('reward_edamame','Free Edamame','One bowl, on any order',50,'FREE_ITEM',300,1,1),('reward_family','$5 off a Family Set','Dine-in or pickup',250,'DISCOUNT',500,1,5),('reward_maki','Free Maki Salmon','Six pieces',100,'FREE_ITEM',200,1,3),('reward_sashimi','Free Sashimi Salmon','Six pieces',150,'FREE_ITEM',450,1,4),('reward_two_off','$2 off any roll','Applies to a single roll',80,'DISCOUNT',200,1,2);
/*!40000 ALTER TABLE `Reward` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Store`
--

DROP TABLE IF EXISTS `Store`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Store` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `city` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `address` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `hours` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `openMinutes` int NOT NULL DEFAULT '660',
  `closeMinutes` int NOT NULL DEFAULT '1320',
  `lastOrderMinutes` int NOT NULL DEFAULT '1290',
  `lat` double DEFAULT NULL,
  `lng` double DEFAULT NULL,
  `isDefault` tinyint(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Store`
--

LOCK TABLES `Store` WRITE;
/*!40000 ALTER TABLE `Store` DISABLE KEYS */;
INSERT INTO `Store` VALUES ('bk','Boeng Kok','Phnom Penh','Boeng Kok, in Khalandale Mall','086 913 913','11:00–22:00 · last order 21:30',660,1320,1290,11.5758529,104.9109838,0),('bkk1','BKK1','Phnom Penh','#39, St 352 (between St 63 and Monivong Blvd)','010 913 913 / 012 686 050','11:00–22:00 · last order 21:30',660,1320,1290,11.5494005,104.9251003,1),('tk','Toul Kok','Phnom Penh','#18EO, St 337 (near St 528)','087 913 913 / 017 335 387','11:00–22:00 · last order 22:00',660,1320,1320,11.58596,104.89538,0),('ttp','Toul Tompoung','Phnom Penh','#28EO, St 460 (between St 135 and St 155)','081 913 913','11:00–22:00 · last order 21:30',660,1320,1290,11.5383664,104.9156836,0);
/*!40000 ALTER TABLE `Store` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `User`
--

DROP TABLE IF EXISTS `User`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `User` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `balanceCents` int NOT NULL DEFAULT '0',
  `points` int NOT NULL DEFAULT '0',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `User_phone_key` (`phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `User`
--

LOCK TABLES `User` WRITE;
/*!40000 ALTER TABLE `User` DISABLE KEYS */;
INSERT INTO `User` VALUES ('cmw87imvg0000v8w2cksepnrw','+85512345678','Sokha',NULL,3250,123,'2026-11-08 19:10:01.037','2026-11-09 16:08:22.525'),('cmw87zh3z000bv8zi6yr7b13e','+85596674955',NULL,NULL,1250,80,'2026-11-08 19:23:06.719','2026-11-08 19:23:06.747'),('cmw886mej000lv8ziw0kcbaup','+85594523722',NULL,NULL,-154,96,'2026-11-08 19:28:40.171','2026-11-08 19:28:40.216'),('cmw886t2n0013v8zig9ks3lal','+85599328314',NULL,NULL,1250,82,'2026-11-08 19:28:48.816','2026-11-08 19:28:48.823'),('cmw886t3i0019v8ziebvtqecm','+85593433671',NULL,NULL,1250,80,'2026-11-08 19:28:48.846','2026-11-08 19:28:48.846'),('cmw887ha30001v8k9ey0q5xdi','+85593853209',NULL,NULL,548,87,'2026-11-08 19:29:20.188','2026-11-08 19:29:20.201'),('cmw887kpq000dv8k9wjhf7the','+85599234560',NULL,NULL,1372,46,'2026-11-08 19:29:24.639','2026-11-08 19:29:24.711'),('cmw8883km0010v8k9v9r4r311','+85598056552',NULL,NULL,1372,46,'2026-11-08 19:29:49.079','2026-11-08 19:29:49.189'),('cmw88n4m60001v8wltgeqk8w9','+85598752162',NULL,NULL,1250,80,'2026-11-08 19:41:30.271','2026-11-08 19:41:30.271'),('cmw88pkw70001v81xnjif0473','+85597437727',NULL,NULL,1372,48,'2026-11-08 19:43:24.679','2026-11-08 19:43:24.811'),('cmw88po4f000sv81xyi1dfu2t','+85598333598',NULL,NULL,1372,48,'2026-11-08 19:43:28.863','2026-11-08 19:43:28.978'),('cmw88psv9001jv81xsx58ydm8','+85598633925',NULL,NULL,548,87,'2026-11-08 19:43:35.013','2026-11-08 19:43:35.041'),('cmw88wjrl0001v84j7rkcqar7','+85595420307',NULL,NULL,1372,48,'2026-11-08 19:48:49.809','2026-11-08 19:48:49.908'),('cmw89illn000jv8dal8bosnq7','+85596201554',NULL,NULL,1372,48,'2026-11-08 20:05:58.620','2026-11-08 20:05:58.719'),('cmw89kjvb0001v8nc0j40r077','+85588081966',NULL,NULL,1250,80,'2026-11-08 20:07:29.687','2026-11-08 20:07:29.687'),('cmw89m1af0002v8v9wf3dfoua','+85589318186',NULL,NULL,1250,80,'2026-11-08 20:08:38.920','2026-11-08 20:08:38.920'),('cmw89mksi0002v88y1c7yvnkx','+85587228866',NULL,NULL,1250,80,'2026-11-08 20:09:04.194','2026-11-08 20:09:04.194'),('cmw8ae2ow000hv8lvo021zhks','+85594127208',NULL,NULL,1372,48,'2026-11-08 20:30:27.104','2026-11-08 20:30:27.333'),('cmw8b0rpt0001v8var4y9ukno','+85592540724',NULL,NULL,1250,80,'2026-11-08 20:48:05.969','2026-11-08 20:48:05.969'),('cmw8b1i5v0001v854nnio3m5x','+85597135415',NULL,NULL,1372,48,'2026-11-08 20:48:40.244','2026-11-08 20:48:40.389'),('cmw8c5o1h0001v8h2mc0gwnyb','+85597200726',NULL,NULL,1372,48,'2026-11-08 21:19:54.102','2026-11-08 21:19:54.240'),('cmw8dn83a0001v8uajwe8kc7m','+85599800818',NULL,NULL,1250,80,'2026-11-08 22:01:32.854','2026-11-08 22:01:32.854'),('cmw8dncxo0005v8ua9sbhi0o4','+85597210451',NULL,NULL,1250,80,'2026-11-08 22:01:39.133','2026-11-08 22:01:39.133'),('cmw8dnte00001v8hqfjn95tq0','+85595597825',NULL,NULL,1372,48,'2026-11-08 22:02:00.457','2026-11-08 22:02:00.557'),('cmw8qnqs30002v8nenhalwrxl','+85512777666',NULL,NULL,1250,93,'2026-11-09 04:05:52.083','2026-11-09 04:05:56.934');
/*!40000 ALTER TABLE `User` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `WalletTransaction`
--

DROP TABLE IF EXISTS `WalletTransaction`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `WalletTransaction` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `userId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `kind` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `amountCents` int NOT NULL,
  `note` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `WalletTransaction_userId_idx` (`userId`),
  CONSTRAINT `WalletTransaction_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `WalletTransaction`
--

LOCK TABLES `WalletTransaction` WRITE;
/*!40000 ALTER TABLE `WalletTransaction` DISABLE KEYS */;
INSERT INTO `WalletTransaction` VALUES ('cmw87zh4f000hv8zij3suifni','cmw87zh3z000bv8zi6yr7b13e','PAYMENT',-216,'Order SC-NX7MK9','2026-11-08 19:23:06.735'),('cmw87zh4q000jv8zii8oqndxx','cmw87zh3z000bv8zi6yr7b13e','REFUND',216,'Refund for SC-NX7MK9','2026-11-08 19:23:06.747'),('cmw886mf7000rv8zi7ru0dsrj','cmw886mej000lv8ziw0kcbaup','PAYMENT',-702,'Order SC-NBXMZT','2026-11-08 19:28:40.195'),('cmw886mfh000xv8zires20niz','cmw886mej000lv8ziw0kcbaup','PAYMENT',-702,'Order SC-Q7CWN8','2026-11-08 19:28:40.206'),('cmw887hah0007v8k9ejkhjw18','cmw887ha30001v8k9ey0q5xdi','PAYMENT',-702,'Order SC-Y26Q9E','2026-11-08 19:29:20.202'),('cmw887krf000qv8k9n5ckr97t','cmw887kpq000dv8k9wjhf7the','TOPUP',500,'Wallet top up','2026-11-08 19:29:24.700'),('cmw887krq000yv8k92hhplrb3','cmw887kpq000dv8k9wjhf7the','PAYMENT',-378,'Order SC-232J28','2026-11-08 19:29:24.711'),('cmw8883nc001dv8k9dreuzwe4','cmw8883km0010v8k9v9r4r311','TOPUP',500,'Wallet top up','2026-11-08 19:29:49.176'),('cmw8883np001lv8k9av1ap7d0','cmw8883km0010v8k9v9r4r311','PAYMENT',-378,'Order SC-PF6XN3','2026-11-08 19:29:49.189'),('cmw88pkzi000iv81xwunb5voa','cmw88pkw70001v81xnjif0473','TOPUP',500,'Wallet top up','2026-11-08 19:43:24.798'),('cmw88pkzv000qv81xn3sgtjis','cmw88pkw70001v81xnjif0473','PAYMENT',-378,'Order SC-LENRR8','2026-11-08 19:43:24.811'),('cmw88po7a0019v81xjigi4ebp','cmw88po4f000sv81xyi1dfu2t','TOPUP',500,'Wallet top up','2026-11-08 19:43:28.966'),('cmw88po7m001hv81x8in9it6z','cmw88po4f000sv81xyi1dfu2t','PAYMENT',-378,'Order SC-PPGAPY','2026-11-08 19:43:28.978'),('cmw88psw1001pv81xquhhhqfh','cmw88psv9001jv81xsx58ydm8','PAYMENT',-702,'Order SC-75NTAN','2026-11-08 19:43:35.041'),('cmw88rf7w0001v86pgwqgdss0','cmw87imvg0000v8w2cksepnrw','TOPUP',2000,'Wallet top up','2026-11-08 19:44:50.636'),('cmw88wju0000iv84juql1221q','cmw88wjrl0001v84j7rkcqar7','TOPUP',500,'Wallet top up','2026-11-08 19:48:49.897'),('cmw88wjuc000qv84jkkantxw9','cmw88wjrl0001v84j7rkcqar7','PAYMENT',-378,'Order SC-Z5LNS7','2026-11-08 19:48:49.909'),('cmw89ilo20010v8dac9kits5c','cmw89illn000jv8dal8bosnq7','TOPUP',500,'Wallet top up','2026-11-08 20:05:58.707'),('cmw89ilof0018v8daqdmpdsjr','cmw89illn000jv8dal8bosnq7','PAYMENT',-378,'Order SC-ZZYU4M','2026-11-08 20:05:58.720'),('cmw8ae2u5000yv8lvss55chhu','cmw8ae2ow000hv8lvo021zhks','TOPUP',500,'Wallet top up','2026-11-08 20:30:27.294'),('cmw8ae2v80016v8lv7upb77gd','cmw8ae2ow000hv8lvo021zhks','PAYMENT',-378,'Order SC-NM2CT6','2026-11-08 20:30:27.333'),('cmw8b1i9o000iv854yejlhq6u','cmw8b1i5v0001v854nnio3m5x','TOPUP',500,'Wallet top up','2026-11-08 20:48:40.380'),('cmw8b1i9x000qv854nh5tbymh','cmw8b1i5v0001v854nnio3m5x','PAYMENT',-378,'Order SC-V9KK4T','2026-11-08 20:48:40.390'),('cmw8c5o4z000iv8h2t3dphod2','cmw8c5o1h0001v8h2mc0gwnyb','TOPUP',500,'Wallet top up','2026-11-08 21:19:54.227'),('cmw8c5o5b000qv8h24f9ci55g','cmw8c5o1h0001v8h2mc0gwnyb','PAYMENT',-378,'Order SC-3TWYDT','2026-11-08 21:19:54.240'),('cmw8dntgg000iv8hqs38x3a2x','cmw8dnte00001v8hqfjn95tq0','TOPUP',500,'Wallet top up','2026-11-08 22:02:00.545'),('cmw8dntgt000qv8hqp6dn2f0t','cmw8dnte00001v8hqfjn95tq0','PAYMENT',-378,'Order SC-Q9SMUE','2026-11-08 22:02:00.557');
/*!40000 ALTER TABLE `WalletTransaction` ENABLE KEYS */;
UNLOCK TABLES;
SET @@SESSION.SQL_LOG_BIN = @MYSQLDUMP_TEMP_LOG_BIN;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-11-09 23:53:25
