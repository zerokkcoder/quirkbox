ALTER TABLE `EffectSite` ADD COLUMN `analytics` BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE `EffectDailyView` (
    `siteKey` CHAR(36) NOT NULL,
    `day` DATE NOT NULL,
    `effect` VARCHAR(80) NOT NULL,
    `views` INTEGER UNSIGNED NOT NULL DEFAULT 1,
    PRIMARY KEY (`siteKey`, `day`, `effect`),
    CONSTRAINT `EffectDailyView_siteKey_fkey` FOREIGN KEY (`siteKey`) REFERENCES `EffectSite`(`key`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
