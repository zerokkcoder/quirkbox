import { db } from "../../lib/db.ts";
import { sandboxClient, sandboxMerchant, storeId } from "./pancake.ts";

export async function setRenewal(userId: string, id: string, renew: boolean) {
  const client = sandboxClient();
  const merchantId = sandboxMerchant();
  if (!client || !merchantId || !storeId) return 503;
  const order = await db.order.findFirst({
    where: { id, userId, merchantId, environment: "SANDBOX", status: { in: ["PAID", "REFUNDED"] } },
    select: { subscriptionId: true, subscriptionStatus: true, subscriptionUpdatedAt: true },
  });
  if (!order?.subscriptionId || !order.subscriptionUpdatedAt) return 404;
  const current = order.subscriptionStatus;
  if (current === (renew ? "active" : "canceling") || (!renew && current === "canceled")) return 200;
  if (renew ? current !== "canceling" : current !== "active" && current !== "past_due") return 409;
  const { token } = await client.auth.issueSessionToken({ storeId, buyerIdentity: userId });
  const customer = client.customer(token, { environment: "test" });
  const params = { orderId: order.subscriptionId };
  const options = { idempotencyKey: [id, current, +order.subscriptionUpdatedAt].join("-") };
  const result = renew ? await customer.reactivateSubscription(params, options) : await customer.cancelSubscription(params, options);
  if (result.orderId !== params.orderId || (renew ? result.status !== "active" : !["canceling", "canceled"].includes(result.status))) return 502;
  // A newer platform notification wins if it arrived while the request was in flight.
  await db.order.updateMany({ where: { id, userId, ...order }, data: {
    subscriptionStatus: result.status, subscriptionUpdatedAt: new Date(),
  } });
  return 200;
}
