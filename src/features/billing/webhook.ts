import { verifyWebhook, WebhookEventType, type WebhookEventData } from "@waffo/pancake-ts";
import { db } from "../../lib/db.ts";
import { cents, proBundle, storeId, transactionScope } from "./pancake.ts";
import { subscriptionEvent } from "./subscription.ts";
import { readBody } from "./body.ts";

export async function receive(request: Request) {
  const scope = transactionScope();
  if (!scope) return 503;
  const environment = scope.environment === "LIVE" ? "prod" : "test";
  if (environment === "prod" && process.env.WAFFO_WEBHOOK_PUBLIC_KEY) return 503;
  const signature = request.headers.get("x-waffo-signature");
  if (!signature || signature.length > 2048) return 401;
  let event;
  try {
    const raw = await readBody(request, 65536);
    if (raw === null) return 413;
    event = verifyWebhook<WebhookEventData>(raw, signature, { environment });
  } catch {
    return 401;
  }
  if (event?.mode !== environment || event.storeId !== storeId) return 403;
  const { eventType, data } = event;
  if (eventType !== WebhookEventType.OrderCompleted) {
    try {
      return await subscriptionEvent(event, scope);
    } catch (error) {
      // MySQL rolled back the whole transaction. Retry once with the same verified event.
      if (error && typeof error === "object" && "code" in error && error.code === "P2034") return subscriptionEvent(event, scope);
      throw error;
    }
  }
  if (scope.environment === "LIVE") return 403;
  const meta = data?.orderMetadata;
  const requestId = meta?.requestId;
  if (typeof requestId !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(requestId) ||
    typeof data.paymentId !== "string" || !/^PAY_[a-zA-Z0-9]{1,64}$/.test(data.paymentId) ||
    event.eventId !== data.paymentId || typeof data.orderId !== "string" || !/^ORD_[a-zA-Z0-9]{1,64}$/.test(data.orderId)) return 422;

  const eventId = [storeId, eventType, data.paymentId].join(":");
  const providerId = data.paymentId;
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT orderId FROM Payment WHERE paymentRequestId = ${requestId} FOR UPDATE`;
    const payment = await tx.payment.findFirst({
      where: { ...scope, paymentRequestId: requestId }, include: { order: true },
    });
    if (!payment) return 409;
    const { order } = payment;
    const seen = await tx.paymentEvent.findFirst({ where: { ...scope, eventId } });
    if (seen) return seen.paymentRequestId === requestId && seen.processedAt ? 200 : 409;
    const valid = !order.billingPeriod && order.sku === proBundle.sku && order.status === "PENDING" && payment.status === "PENDING" && !payment.providerId &&
      order.userId && data.merchantProvidedBuyerIdentity === order.userId && data.orderMerchantExternalId === order.id &&
      meta?.sku === order.sku && meta.version === proBundle.version && meta.productId === order.priceVersion &&
      data.orderStatus === "completed" && data.paymentStatus === "succeeded" &&
      order.currency === "USD" && data.currency === order.currency && cents(data.chargedAmount) === order.amountMinor &&
      cents(data.listPrice?.total) === order.amountMinor;
    const now = new Date();
    await tx.paymentEvent.create({ data: {
      ...scope, eventType, eventId, paymentRequestId: requestId,
      providerStatus: valid ? "succeeded" : "review", processedAt: valid ? now : null,
    } });
    if (!valid) return 409;
    const changed = await tx.order.updateMany({ where: { id: order.id, status: "PENDING" }, data: { status: "PAID" } });
    if (!changed.count) throw Error("Concurrent order change");
    await tx.payment.update({ where: { paymentRequestId: requestId }, data: {
      status: "SUCCEEDED", providerStatus: "succeeded", providerId,
    } });
    await tx.entitlement.createMany({ data: proBundle.resources.map(resource => ({
      orderId: order.id, resource, version: proBundle.version,
    })) });
    return 200;
  });
}
