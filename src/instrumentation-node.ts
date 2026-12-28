import { db } from "./lib/db";
import { cleanExpired } from "./features/account/server/cleanup";
import { feishuMonitor } from "./features/admin/feishu";
import { transactionScope } from "./features/billing/pancake";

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
    if (counts?.failed || counts?.review) console.warn("Waffo orders need attention", counts);
  } catch {
    console.error("Waffo order check failed.");
  }
}

void sweep();
setInterval(sweep, 24 * 60 * 60 * 1000).unref();
const webhook = process.env.FEISHU_WEBHOOK_URL?.trim();
const poll = webhook && feishuMonitor(webhook, async environment => {
  const { monitoring } = await import("./features/admin/records");
  return monitoring(environment);
});
if (poll) {
  void poll();
  setInterval(poll, 5 * 60000).unref();
}
if (transactionScope()) {
  void check();
  setInterval(check, 5 * 60000).unref();
}
