ALTER TABLE `Order`
  ADD checkoutLocale VARCHAR(2) NULL,
  ADD receiptStatus VARCHAR(16) NULL,
  ADD receiptAt DATETIME(3) NULL,
  ADD nextCheckAt DATETIME(3) NULL,
  ADD INDEX Order_environment_merchantId_nextCheckAt_idx (environment, merchantId, nextCheckAt);
