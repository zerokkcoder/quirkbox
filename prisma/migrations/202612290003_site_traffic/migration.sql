CREATE TABLE `SiteTrafficDaily` (
  `day` DATE NOT NULL,
  `pathHash` CHAR(64) NOT NULL,
  `path` VARCHAR(255) NOT NULL,
  `views` INT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (`day`, `pathHash`),
  INDEX `SiteTrafficDaily_day_idx`(`day`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `SiteVisitorDaily` (
  `day` DATE NOT NULL,
  `visitorHash` CHAR(64) NOT NULL,
  PRIMARY KEY (`day`, `visitorHash`),
  INDEX `SiteVisitorDaily_day_idx`(`day`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
