CREATE TABLE `SeoUsage` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `reference` CHAR(36) NOT NULL,
    `pro` BOOLEAN NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `SeoUsage_reference_id_idx`(`reference`, `id`),
    PRIMARY KEY (`id`),
    CONSTRAINT `SeoUsage_reference_fkey` FOREIGN KEY (`reference`) REFERENCES `SeoQuota`(`reference`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
