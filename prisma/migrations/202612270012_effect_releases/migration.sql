ALTER TABLE `EffectSite`
    ADD COLUMN `revision` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    ADD COLUMN `paused` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `connectedAt` DATETIME(3) NULL;

CREATE TABLE `EffectRelease` (
    `siteKey` CHAR(36) NOT NULL,
    `revision` INTEGER UNSIGNED NOT NULL,
    `effect` VARCHAR(80) NOT NULL,
    `version` VARCHAR(32) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`siteKey`, `revision`),
    CONSTRAINT `EffectRelease_siteKey_fkey` FOREIGN KEY (`siteKey`) REFERENCES `EffectSite`(`key`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
