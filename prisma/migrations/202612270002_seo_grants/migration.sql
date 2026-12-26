CREATE TABLE `SeoGrant` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reference` CHAR(36) NOT NULL,
    `origin` CHAR(36) NOT NULL,
    `source` ENUM('LEGACY', 'MANUAL') NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expiresAt` DATETIME(3) NOT NULL,
    `revokedAt` DATETIME(3) NULL,

    INDEX `SeoGrant_reference_revokedAt_expiresAt_idx` (`reference`, `revokedAt`, `expiresAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `SeoGrant_reference_fkey` FOREIGN KEY (`reference`) REFERENCES `SeoQuota`(`reference`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `SeoUsage`
    ADD COLUMN `requestKey` CHAR(64) NULL,
    ADD COLUMN `grantId` INTEGER NULL,
    ADD UNIQUE INDEX `SeoUsage_requestKey_key` (`requestKey`),
    ADD INDEX `SeoUsage_grantId_idx` (`grantId`),
    ADD CONSTRAINT `SeoUsage_grantId_fkey` FOREIGN KEY (`grantId`) REFERENCES `SeoGrant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO `SeoGrant` (`reference`, `origin`, `source`, `expiresAt`)
SELECT `reference`, `reference`, 'LEGACY', `proUntil` FROM `SeoQuota`
WHERE `claimedAt` IS NULL AND `proUntil` > UTC_TIMESTAMP(3)
  AND (`expiresAt` IS NULL OR `expiresAt` > UTC_TIMESTAMP(3));
