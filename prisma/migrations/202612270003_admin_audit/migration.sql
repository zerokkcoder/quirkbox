CREATE TABLE `AdminAudit` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `actorId` CHAR(36) NOT NULL,
    `reference` CHAR(36) NOT NULL,
    `action` ENUM('GRANT', 'REVOKE', 'SIGN_OUT') NOT NULL,
    `expiresAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `AdminAudit_reference_id_idx` (`reference`, `id`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
