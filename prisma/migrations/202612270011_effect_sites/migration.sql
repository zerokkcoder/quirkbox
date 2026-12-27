CREATE TABLE `EffectSite` (
    `key` CHAR(36) NOT NULL,
    `orderId` CHAR(36) NOT NULL,
    `domain` VARCHAR(240) NOT NULL,
    `slot` TINYINT UNSIGNED NOT NULL,
    `verifiedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `EffectSite_orderId_domain_key`(`orderId`, `domain`),
    UNIQUE INDEX `EffectSite_orderId_slot_key`(`orderId`, `slot`),
    PRIMARY KEY (`key`),
    CONSTRAINT `EffectSite_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
