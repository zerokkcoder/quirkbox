import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { db } from "../src/lib/db.ts";
import { planBenefits } from "../src/features/billing/benefits.ts";
import { plans } from "../src/config/plans.ts";
import { loginEnabled } from "../src/features/account/server/auth.ts";
import { mailTransport } from "../src/features/account/server/mail.ts";

async function check(name, run) {
  try {
    await run();
    console.log("通过", name);
  } catch {
    process.exitCode = 1;
    console.error("未通过", name);
  }
}

const env = process.env;
await check("正式站点 NEXT_PUBLIC_SITE_URL=https://starrudder.cc", () => {
  assert.equal(env.NEXT_PUBLIC_SITE_URL, "https://starrudder.cc");
});
const paid = process.argv.includes("--paid");
if (paid) {
  await check("WAFFO_ENV=production", () => assert.equal(env.WAFFO_ENV, "production"));
  await check("LOGIN_ENABLED 开启登录", () => assert.ok(loginEnabled()));
  if (env.WAFFO_PRO_TEST_USER_ID) {
    await check("WAFFO_PRO_TEST_USER_ID 对应一个注册用户，Pro 将按 USD 1 一次性真实扣款", async () => {
      const id = env.WAFFO_PRO_TEST_USER_ID;
      assert.match(id, /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/);
      assert.equal((await db.user.findUnique({ where: { id }, select: { id: true } }))?.id, id);
    });
  }
  for (const key of ["WAFFO_LIVE_PROCESSING_ENABLED", "EFFECT_HOSTING_ENABLED", "NEXT_PUBLIC_EFFECTS_GALLERY"]) {
    await check(key + "=true", () => assert.equal(env[key], "true"));
  }
  await check("CHECKOUT_ENABLED 必须为 false 或 true，首次接入填 false",
    () => assert.ok(["false", "true"].includes(env.CHECKOUT_ENABLED)));
  for (const key of ["WAFFO_TEST_RECEIPT_TO", "WAFFO_WEBHOOK_PUBLIC_KEY",
    "WAFFO_WEBHOOK_TEST_PUBLIC_KEY", "WAFFO_WEBHOOK_PROD_PUBLIC_KEY"]) {
    await check(key + " 留空或删除", () => assert.ok(!env[key]));
  }
} else {
  await check("首版关闭新结账，停用 Waffo Test 和测试收件人", () => {
    assert.equal(env.CHECKOUT_ENABLED, "false");
    assert.ok(!env.WAFFO_ENV && !env.WAFFO_TEST_RECEIPT_TO);
  });
  await check("首版停用正式交易处理 WAFFO_LIVE_PROCESSING_ENABLED=false", () => {
    assert.ok(!env.WAFFO_LIVE_PROCESSING_ENABLED || env.WAFFO_LIVE_PROCESSING_ENABLED === "false");
  });
  await check("首版关闭付费托管 EFFECT_HOSTING_ENABLED=false", () => {
    assert.equal(env.EFFECT_HOSTING_ENABLED, "false");
  });
}
await check("MySQL 已应用当前源码全部迁移，无未完成迁移", async () => {
  const expected = readdirSync("prisma/migrations", { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  const rows = await db.$queryRaw`SELECT migration_name, finished_at FROM _prisma_migrations WHERE rolled_back_at IS NULL`;
  assert.ok(expected.length && rows.every(row => row.finished_at));
  assert.deepEqual(rows.map(row => row.migration_name).sort(), expected);
});
await check("Free、Pro、Business 价格、周期及付费套餐权益与当前版本一致", async () => {
  const catalog = await db.paidPlan.findMany();
  for (const { name, billing, usd } of plans) {
    const period = billing;
    assert.ok(catalog.some(p => p.name === name && p.period === period && p.amountMinor === usd * 100 &&
      (name === "Free" || planBenefits(name === "Pro" ? "pro-v1" : "business-v1", p))));
  }
});
await check("存在可用超级管理员，首次登录后移除临时密码", async () => {
  const admin = await db.adminUser.findFirst({ where: { superAdmin: true, disabled: false }, select: { mustChange: true },
    orderBy: { mustChange: "asc" } });
  assert.ok(admin && (admin.mustChange || !env.ADMIN_INITIAL_PASSWORD));
  if (admin.mustChange) console.warn("首次启动后请立即修改管理员密码并清除 ADMIN_INITIAL_PASSWORD。");
});
await db.$disconnect();
if (loginEnabled()) {
  await check("SMTP 连接和认证，不发送邮件", async () => {
    const transport = mailTransport();
    try { await transport.verify(); } finally { transport.close(); }
  });
} else {
  console.warn("LOGIN_ENABLED=false，登录已暂停，跳过 SMTP 验证。");
}
