import { verifyWebhook, WebhookEventType, type WebhookEventData } from "@waffo/pancake-ts";
import { db } from "../../lib/db.ts";
import { cents, storeId, transactionScope } from "./pancake.ts";
import { matchesBenefits } from "./benefits.ts";
import { applyPeriod, chargeback, durationMs } from "./fulfillment.ts";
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
  if (eventType === "chargeback.filed" || eventType === "chargeback.updated") return chargeback(event, scope);
  const sale = eventType === WebhookEventType.OrderCompleted;
  const failed = eventType === "refund.failed";
  if (!sale && !failed && eventType !== "refund.succeeded") return 422;
  const meta = data?.orderMetadata;
  const requestId = meta?.requestId;
  const orderId = data?.orderMerchantExternalId;
  const providerOrderId = data?.orderId;
  const providerId = data?.paymentId;
  if (typeof requestId !== "string" || !/^[a-f0-9-]{36}$/.test(requestId) ||
    typeof orderId !== "string" || !/^[a-f0-9-]{36}$/.test(orderId) ||
    typeof providerId !== "string" || !/^PAY_[a-zA-Z0-9]{1,64}$/.test(providerId) ||
    typeof providerOrderId !== "string" || !/^ORD_[a-zA-Z0-9]{1,64}$/.test(providerOrderId) ||
    (sale ? event.eventId !== providerId : !/^REF_[a-zA-Z0-9]{1,64}$/.test(event.eventId))) return 422;

  const eventId = [storeId, eventType, event.eventId].join(":");
  const amount = cents(sale ? data.chargedAmount : data.refundedAmount);
  const processEvent = () => db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${orderId} FOR UPDATE`;
    const payment = await tx.payment.findFirst({ where: { ...scope, orderId, paymentRequestId: requestId, periodNumber: 1 },
      include: { order: true } });
    if (!payment) return 409;
    const { order } = payment;
    const seen = await tx.paymentEvent.findFirst({ where: { ...scope, eventId } });
    if (seen) return seen.paymentRequestId === requestId && seen.processedAt &&
      payment.providerId === providerId && order.providerOrderId === providerOrderId ? 200 : 409;
    const duration = durationMs(order);
    const now = new Date();
    const valid = duration && order.planId && order.userId && order.id === orderId &&
      (!order.providerOrderId || order.providerOrderId === providerOrderId) &&
      (!payment.providerId || payment.providerId === providerId) &&
      ["PENDING", "PAID", "REFUNDED"].includes(order.status) &&
      data.merchantProvidedBuyerIdentity === order.userId && meta?.sku === order.sku &&
      matchesBenefits(order, meta) && meta.productId === order.priceVersion &&
      meta.planId === order.planId && meta.revision === String(order.planRevision) &&
      order.currency === "USD" && data.currency === order.currency && amount &&
      (sale ? data.orderStatus === "completed" && data.paymentStatus === "succeeded" &&
        amount === order.amountMinor && cents(data.listPrice?.total) === amount :
        data.refundStatus === (failed ? "failed" : "succeeded") &&
        cents(data.originalChargedAmount) === order.amountMinor &&
        (failed || payment.refundedMinor + amount <= order.amountMinor));
    await tx.paymentEvent.create({ data: {
      ...scope, eventType, eventId, paymentRequestId: requestId, amountMinor: amount,
      providerStatus: valid ? failed ? "failed" : "succeeded" : "review", processedAt: valid ? now : null,
    } });
    if (!valid || !amount) return 409;
    if (!sale && data.refundTicketMerchantExternalId) {
      await tx.refund.updateMany({ where: { ...scope, paymentRequestId: requestId, amountMinor: amount,
        refundRequestId: data.refundTicketMerchantExternalId, status: "PENDING" },
        data: { status: failed ? "FAILED" : "SUCCEEDED" } });
    }
    const paid = await tx.payment.update({ where: { paymentRequestId: requestId }, data: {
      providerId, ...(sale ? { status: "SUCCEEDED", providerStatus: "succeeded",
        periodStart: payment.periodStart ?? now, periodEnd: payment.periodEnd ?? new Date(+now + duration) }
        : failed ? {} : { refundedMinor: payment.refundedMinor + amount }),
    } });
    const status = await applyPeriod(tx, order, paid, sale, now);
    await tx.order.update({ where: { id: orderId }, data: { status, providerOrderId } });
    return 200;
  });
  try { return await processEvent(); }
  catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2034") return processEvent();
    throw error;
  }
}
