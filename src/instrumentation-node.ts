import { db } from "./lib/db";
import { cleanExpired } from "./features/account/server/cleanup";
import { feishuMonitor } from "./features/admin/feishu";

async function sweep() {
  try {
    const counts = await db.$transaction(cleanExpired);
    console.info("Expired records removed", counts);
  } catch {
    console.error("Account cleanup failed. Check the database connection and migrations.");
  }
}

async function check() {
  try {
    const { maintainOrders } = await import("./features/billing/maintenance");
    const counts = await maintainOrders();
    if (counts?.failed || counts?.review) console.warn("Waffo Test orders need attention", counts);
  } catch {
    console.error("Waffo Test order check failed.");
  }
}

void sweep();
setInterval(sweep, 24 * 60 * 60 * 1000).unref();
const webhook = process.env.FEISHU_WEBHOOK_URL?.trim();
if (webhook) {
  const poll = feishuMonitor(webhook, async () => {
    const { monitoring } = await import("./features/admin/records");
    return monitoring();
  });
  void poll();
  setInterval(poll, 5 * 60000).unref();
}
if (process.env.WAFFO_ENV === "test" && process.env.NODE_ENV !== "production") {
  void check();
  setInterval(check, 5 * 60000).unref();
}
