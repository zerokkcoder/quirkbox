ALTER TABLE `SiteVisitorDaily`
  ADD COLUMN `ip` VARCHAR(45) NULL,
  ADD COLUMN `country` CHAR(2) NULL,
  ADD COLUMN `region` VARCHAR(120) NULL,
  ADD COLUMN `city` VARCHAR(120) NULL;

CREATE INDEX `SiteVisitorDaily_ip_idx` ON `SiteVisitorDaily`(`ip`);
