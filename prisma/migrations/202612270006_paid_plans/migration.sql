CREATE TABLE `PaidPlan` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(64) NOT NULL,
    `period` VARCHAR(16) NOT NULL,
    `amountMinor` INTEGER UNSIGNED NOT NULL,
    `description` TEXT NOT NULL,
    `benefits` TEXT NOT NULL,
    `productId` VARCHAR(40) COLLATE utf8mb4_bin NULL,
    `remoteState` VARCHAR(16) NULL,
    `syncState` VARCHAR(16) NOT NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `PaidPlan_name_key` (`name`),
    UNIQUE INDEX `PaidPlan_productId_key` (`productId`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE AdminAudit MODIFY COLUMN action ENUM('GRANT','REVOKE','SIGN_OUT','PASSWORD','ADD_ADMIN','DISABLE_ADMIN','ENABLE_ADMIN','SAVE_PLAN') NOT NULL;
