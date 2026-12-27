CREATE TABLE AdminUser (
    id CHAR(36) NOT NULL,
    username VARCHAR(40) NOT NULL,
    passwordHash VARCHAR(192) NOT NULL,
    superAdmin BOOLEAN NOT NULL DEFAULT false,
    disabled BOOLEAN NOT NULL DEFAULT false,
    mustChange BOOLEAN NOT NULL DEFAULT true,
    createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX AdminUser_username_key (username),
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE AdminSession (
    digest CHAR(64) NOT NULL,
    adminId CHAR(36) NOT NULL,
    expiresAt DATETIME(3) NOT NULL,
    INDEX AdminSession_adminId_idx (adminId),
    INDEX AdminSession_expiresAt_idx (expiresAt),
    PRIMARY KEY (digest),
    CONSTRAINT AdminSession_adminId_fkey FOREIGN KEY (adminId) REFERENCES AdminUser(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE AdminAudit MODIFY COLUMN action ENUM('GRANT','REVOKE','SIGN_OUT','PASSWORD','ADD_ADMIN','DISABLE_ADMIN','ENABLE_ADMIN') NOT NULL;
