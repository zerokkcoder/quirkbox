import { db } from "../../lib/db.ts";
import { deliverReceipts, deliverSubscriptionNotices } from "./delivery.ts";
import { proBundle, sandboxMerchant } from "./pancake.ts";
import { checkoutSeconds, reconcile } from "./reconcile.ts";

export async function maintainOrders() {
  const merchantId = sandboxMerchant();
  if (!merchantId) return;
  const now = new Date();
  const rows = await db.order.findMany({
    where: { merchantId, environment: "SANDBOX", userId: { not: null }, planId: { not: null },
      sku: { in: [proBundle.sku, "business-v1"] },
      OR: [{ nextCheckAt: null }, { nextCheckAt: { lte: now } }],
      AND: [{ OR: [
        { status: "PENDING", createdAt: { lte: new Date(+now - checkoutSeconds * 1000) } },
        { status: { in: ["PAID", "REFUNDED"] }, subscriptionId: { not: null },
          OR: [{ subscriptionStatus: { not: "canceled" } }, { payments: { some: { refunds: { some: { status: "PENDING" } } } } }] },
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
      if (result === "orderPastDue") continue;
      await db.order.updateMany({ where: { id: row.id, nextCheckAt: retry },
        data: { nextCheckAt: new Date(Date.now() + 86400000) } });
    } catch {
      counts.failed++;
    }
  }
  await deliverReceipts();
  await deliverSubscriptionNotices();
  return counts;
}
