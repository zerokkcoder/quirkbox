import { db } from "../../lib/db.ts";
import { deliverReceipts } from "./delivery.ts";
import { deliverExpiryReminders } from "./expiry.ts";
import { proBundle, transactionScope } from "./pancake.ts";
import { checkoutSeconds, reconcile } from "./reconcile.ts";

export async function maintainOrders() {
  const scope = transactionScope();
  if (!scope) return;
  const now = new Date();
  const rows = await db.order.findMany({
    where: { ...scope, userId: { not: null }, planId: { not: null }, billingPeriod: { in: ["days30", "days365", "lifetime"] },
      sku: { in: [proBundle.sku, "business-v1", "all-access-v1"] },
      OR: [{ nextCheckAt: null }, { nextCheckAt: { lte: now } }],
      AND: [{ OR: [
        { status: "PENDING", createdAt: { lte: new Date(+now - checkoutSeconds * 1000) } },
        { status: { in: ["PAID", "REFUNDED"] }, providerOrderId: { not: null },
          payments: { some: { refunds: { some: { status: "PENDING" } } } } },
      ] }],
    },
    orderBy: [{ nextCheckAt: "asc" }, { id: "asc" }], take: 20,
    select: { id: true, updatedAt: true, nextCheckAt: true },
  });
  const counts = { checked: 0, closed: 0, review: 0, failed: 0 };
  for (const row of rows) {
    const retry = new Date(Date.now() + 15 * 60000);
    const claim = await db.order.updateMany({ where: row, data: { nextCheckAt: retry } });
    if (!claim.count) continue;
    try {
      const result = await reconcile(row.id, "scheduler");
      if (result === "orderWaiting") continue;
      if (result === "orderReview") counts.review++;
      else if (result === "orderClosed") counts.closed++;
      else counts.checked++;
      await db.order.updateMany({ where: { id: row.id, nextCheckAt: retry },
        data: { nextCheckAt: new Date(Date.now() + 86400000) } });
    } catch {
      counts.failed++;
    }
  }
  await deliverReceipts();
  await deliverExpiryReminders();
  return counts;
}
