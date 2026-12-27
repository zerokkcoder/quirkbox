ALTER TABLE `Order`
  ADD planId CHAR(36) NULL,
  ADD planRevision INT NULL,
  ADD billingPeriod VARCHAR(16) NULL,
  ADD subscriptionId VARCHAR(68) COLLATE utf8mb4_bin NULL,
  ADD subscriptionStatus VARCHAR(16) NULL,
  ADD subscriptionUpdatedAt DATETIME(3) NULL,
  ADD UNIQUE INDEX Order_environment_merchantId_subscriptionId_key (environment, merchantId, subscriptionId);

ALTER TABLE Payment
  ADD periodNumber INT NULL,
  ADD periodStart DATETIME(3) NULL,
  ADD periodEnd DATETIME(3) NULL,
  ADD refundedMinor INT UNSIGNED NOT NULL DEFAULT 0,
  ADD UNIQUE INDEX Payment_orderId_periodNumber_key (orderId, periodNumber);

ALTER TABLE PaymentEvent ADD amountMinor INT UNSIGNED NULL;
