CREATE TABLE `ExpiryReminder` (
  `orderId` CHAR(36) NOT NULL,
  `days` TINYINT UNSIGNED NOT NULL,
  `status` VARCHAR(16) NOT NULL,
  `attempts` TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`orderId`, `days`),
  CONSTRAINT `ExpiryReminder_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
