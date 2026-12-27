-- CreateTable
CREATE TABLE `Order` (
    `id` CHAR(36) NOT NULL,
    `userId` CHAR(36) NULL,
    `sku` VARCHAR(80) NOT NULL,
    `termsVersion` VARCHAR(32) NOT NULL,
    `priceVersion` VARCHAR(32) NOT NULL,
    `amountMinor` INTEGER UNSIGNED NOT NULL,
    `currency` CHAR(3) NOT NULL,
    `status` ENUM('PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDING', 'REFUNDED', 'DISPUTED') NOT NULL DEFAULT 'PENDING',
    `environment` ENUM('SANDBOX', 'LIVE') NOT NULL,
    `merchantId` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Order_userId_createdAt_idx`(`userId`, `createdAt`),
    UNIQUE INDEX `Order_id_environment_merchantId_key`(`id`, `environment`, `merchantId`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Payment` (
    `paymentRequestId` CHAR(36) NOT NULL,
    `orderId` CHAR(36) NOT NULL,
    `environment` ENUM('SANDBOX', 'LIVE') NOT NULL,
    `merchantId` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL,
    `providerId` VARCHAR(128) COLLATE utf8mb4_bin NULL,
    `status` ENUM('PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `providerStatus` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Payment_paymentRequestId_environment_merchantId_key`(`paymentRequestId`, `environment`, `merchantId`),
    UNIQUE INDEX `Payment_environment_merchantId_providerId_key`(`environment`, `merchantId`, `providerId`),
    PRIMARY KEY (`paymentRequestId`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaymentEvent` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `environment` ENUM('SANDBOX', 'LIVE') NOT NULL,
    `merchantId` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL,
    `eventId` VARCHAR(128) COLLATE utf8mb4_bin NOT NULL,
    `paymentRequestId` CHAR(36) NULL,
    `eventType` VARCHAR(64) NOT NULL,
    `providerStatus` VARCHAR(64) NOT NULL,
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `processedAt` DATETIME(3) NULL,

    UNIQUE INDEX `PaymentEvent_environment_merchantId_eventId_key`(`environment`, `merchantId`, `eventId`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Refund` (
    `refundRequestId` CHAR(36) NOT NULL,
    `environment` ENUM('SANDBOX', 'LIVE') NOT NULL,
    `merchantId` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL,
    `paymentRequestId` CHAR(36) NOT NULL,
    `providerId` VARCHAR(128) COLLATE utf8mb4_bin NULL,
    `amountMinor` INTEGER UNSIGNED NOT NULL,
    `reason` VARCHAR(255) NOT NULL,
    `operatorId` CHAR(36) NOT NULL,
    `status` ENUM('PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Refund_environment_merchantId_providerId_key`(`environment`, `merchantId`, `providerId`),
    PRIMARY KEY (`refundRequestId`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Dispute` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `environment` ENUM('SANDBOX', 'LIVE') NOT NULL,
    `merchantId` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL,
    `paymentRequestId` CHAR(36) NOT NULL,
    `providerId` VARCHAR(128) COLLATE utf8mb4_bin NOT NULL,
    `status` VARCHAR(64) NOT NULL,
    `respondBy` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Dispute_environment_merchantId_providerId_key`(`environment`, `merchantId`, `providerId`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Entitlement` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` CHAR(36) NOT NULL,
    `resource` VARCHAR(80) COLLATE utf8mb4_bin NOT NULL,
    `version` VARCHAR(32) NOT NULL,
    `period` VARCHAR(128) COLLATE utf8mb4_bin NOT NULL DEFAULT 'once',
    `startsAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expiresAt` DATETIME(3) NULL,
    `revokedAt` DATETIME(3) NULL,

    UNIQUE INDEX `Entitlement_orderId_resource_period_key`(`orderId`, `resource`, `period`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_orderId_environment_merchantId_fkey` FOREIGN KEY (`orderId`, `environment`, `merchantId`) REFERENCES `Order`(`id`, `environment`, `merchantId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentEvent` ADD CONSTRAINT `PaymentEvent_paymentRequestId_environment_merchantId_fkey` FOREIGN KEY (`paymentRequestId`, `environment`, `merchantId`) REFERENCES `Payment`(`paymentRequestId`, `environment`, `merchantId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Refund` ADD CONSTRAINT `Refund_paymentRequestId_environment_merchantId_fkey` FOREIGN KEY (`paymentRequestId`, `environment`, `merchantId`) REFERENCES `Payment`(`paymentRequestId`, `environment`, `merchantId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Dispute` ADD CONSTRAINT `Dispute_paymentRequestId_environment_merchantId_fkey` FOREIGN KEY (`paymentRequestId`, `environment`, `merchantId`) REFERENCES `Payment`(`paymentRequestId`, `environment`, `merchantId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Entitlement` ADD CONSTRAINT `Entitlement_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
