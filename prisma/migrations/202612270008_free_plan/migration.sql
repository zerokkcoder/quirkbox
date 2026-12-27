ALTER TABLE PaidPlan
  ADD descriptionZh TEXT NULL,
  ADD benefitsZh TEXT NULL;

INSERT INTO PaidPlan (id, name, period, amountMinor, description, descriptionZh, benefits, benefitsZh, syncState, updatedAt)
VALUES ('7fc2b468-93fb-49cf-b947-2d665e5e265a', 'Free', 'free', 0,
  'Explore StarRudder tools and try live SEO scans without a subscription.',
  '无需订阅，即可使用星舵工坊的在线工具并体验 SEO 联网扫描。',
  CONCAT_WS(CHAR(10), 'All current tools without signing in', '3 free live SEO scans in total', 'Unlimited HTML checks and report exports', 'Shared balance across devices when signed in'),
  CONCAT_WS(CHAR(10), '免登录使用全部现有工具', '累计 3 次免费联网扫描', '粘贴 HTML 检测与报告导出不限次', '登录后跨设备共享剩余额度'),
  'local', CURRENT_TIMESTAMP(3));
