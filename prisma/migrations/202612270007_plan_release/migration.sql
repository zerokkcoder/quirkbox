ALTER TABLE PaidPlan
  ADD liveState VARCHAR(16) NULL,
  ADD differences VARCHAR(255) NULL,
  ADD checkedAt DATETIME(3) NULL,
  ADD seoScans INT UNSIGNED NULL,
  ADD domains INT UNSIGNED NULL,
  ADD effects BOOLEAN NOT NULL DEFAULT false,
  ADD clientSites BOOLEAN NOT NULL DEFAULT false,
  ADD hosting BOOLEAN NOT NULL DEFAULT false;

UPDATE PaidPlan SET effects = true WHERE id = '92a4adb8-b6a7-4fc0-abc1-fdf0939f88dc' AND name = 'Pro';
UPDATE PaidPlan SET effects = true, domains = 3, clientSites = true, hosting = true
WHERE id = '071ec2db-7242-4fc0-82e5-293d8cbe5ee4' AND name = 'Business';

ALTER TABLE AdminAudit
  ADD revision INT NULL,
  MODIFY action ENUM('GRANT','REVOKE','SIGN_OUT','PASSWORD','ADD_ADMIN','DISABLE_ADMIN','ENABLE_ADMIN','SAVE_PLAN','PUBLISH_PLAN','PLAN_PUBLISHED','PUBLISH_UNVERIFIED') NOT NULL;
