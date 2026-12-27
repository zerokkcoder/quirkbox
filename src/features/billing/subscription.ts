import type { Order, Payment, Prisma } from "@prisma/client";
import type { WebhookEvent } from "@waffo/pancake-ts";
import { db } from "../../lib/db.ts";
import { cents, proBundle } from "./pancake.ts";

const statuses = new Map([
  ["subscription.activated", "active"], ["subscription.renewed", "active"],
  ["subscription.recovered", "active"], ["subscription.past_due", "past_due"],
  ["subscription.canceling", "canceling"], ["subscription.uncanceled", "active"],
  ["subscription.canceled", "canceled"],
]);

function date(value?: string) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T\d\d:\d\d:\d\d(?:\.\d{1,3})?Z)?$/.test(value)) return null;
  const parsed = new Date(value);
  return Number.isFinite(+parsed) && parsed.toISOString().startsWith(value.slice(0, 10)) ? parsed : null;
}

export async function subscriptionEvent(event: WebhookEvent, merchantId: string) {
  const { eventType, data, storeId } = event;
  const charge = eventType === "subscription.payment_succeeded";
  const failed = eventType === "refund.failed";
  const refund = failed || eventType === "refund.succeeded";
  const status = statuses.get(eventType);
  const boundary = status === "active" && eventType !== "subscription.uncanceled";
  const meta = data?.orderMetadata;
  const number = data?.periodNumber;
  const time = date(event.timestamp);
  const orderId = data?.orderMerchantExternalId;
  const subscriptionId = data?.orderId;
  const eventId = [storeId, eventType, event.eventId].join(":");
  if ((!charge && !refund && !status) || !time || !number || !Number.isInteger(number) || number < 1 || number > 2147483647 ||
    typeof event.eventId !== "string" || !/^[A-Za-z0-9_.:-]+$/.test(event.eventId) || eventId.length > 128 ||
    !meta || typeof meta.requestId !== "string" || typeof orderId !== "string" ||
    !/^[a-f0-9-]{36}$/.test(orderId) || typeof subscriptionId !== "string" || !/^ORD_[a-zA-Z0-9]{1,64}$/.test(subscriptionId) ||
    ((charge || refund) && (typeof data.paymentId !== "string" || !/^PAY_[a-zA-Z0-9]{1,64}$/.test(data.paymentId))) ||
    (charge && event.eventId !== data.paymentId) || (refund && !/^REF_[a-zA-Z0-9]{1,64}$/.test(event.eventId))) return 422;

  const scope = { environment: "SANDBOX" as const, merchantId };
  return db.$transaction(async tx => {
    // One lock covers both halves of a period, later refunds and out-of-order delivery.
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${orderId} FOR UPDATE`;
    const order = await tx.order.findFirst({ where: { ...scope, id: orderId } });
    if (!order?.billingPeriod || !order.planId || !order.userId || order.id !== orderId) return 409;
    const first = await tx.payment.findUnique({ where: { orderId_periodNumber: { orderId, periodNumber: 1 } } });
    if (!first || first.paymentRequestId !== meta.requestId) return 409;
    const where = { orderId_periodNumber: { orderId, periodNumber: number } };
    const prior = number === 1 ? first : await tx.payment.findUnique({ where });
    const seen = await tx.paymentEvent.findFirst({ where: { ...scope, eventId } });
    if (seen) return seen.processedAt && prior?.paymentRequestId === seen.paymentRequestId &&
      order.subscriptionId === subscriptionId ? 200 : 409;

    const start = date(data.currentPeriodStart);
    const end = date(data.currentPeriodEnd);
    const amount = refund ? cents(data.refundedAmount) : charge ? cents(data.chargedAmount) : null;
    const refunded = (prior?.refundedMinor ?? 0) + (refund && !failed ? amount ?? 0 : 0);
    const valid = (order.status === "PAID" || order.status === "PENDING" || order.status === "REFUNDED") &&
      (!order.subscriptionId || order.subscriptionId === subscriptionId) &&
      data.merchantProvidedBuyerIdentity === order.userId && data.currency === order.currency && order.currency === "USD" &&
      meta.productId === order.priceVersion && meta.planId === order.planId && meta.revision === String(order.planRevision) &&
      meta.sku === order.sku && meta.version === proBundle.version &&
      (order.sku === proBundle.sku ? order.billingPeriod === "monthly" : order.sku === "business-v1" && order.billingPeriod === "yearly") &&
      (!status || (data.orderStatus === status && data.billingPeriod === order.billingPeriod)) &&
      (!boundary || (start && end && start < end && (!prior?.periodStart ||
        (+prior.periodStart === +start && prior.periodEnd?.getTime() === +end)) &&
        (eventType !== "subscription.activated" || number === 1) && (eventType !== "subscription.renewed" || number > 1))) &&
      (!(charge || refund) || !prior?.providerId || prior.providerId === data.paymentId) &&
      (!charge || (data.paymentStatus === "succeeded" && amount === order.amountMinor && cents(data.listPrice?.total) === amount)) &&
      (!refund || (data.refundStatus === (failed ? "failed" : "succeeded") && amount && cents(data.originalChargedAmount) === order.amountMinor &&
        refunded <= order.amountMinor));
    const now = new Date();
    if (!valid) {
      await tx.paymentEvent.create({ data: { ...scope, eventId, eventType, paymentRequestId: first.paymentRequestId,
        providerStatus: "review", processedAt: null } });
      return 409;
    }

    if (refund && amount && data.refundTicketMerchantExternalId && prior) {
      await tx.refund.updateMany({ where: { ...scope, paymentRequestId: prior.paymentRequestId,
        refundRequestId: data.refundTicketMerchantExternalId, amountMinor: amount, status: "PENDING" },
        data: { status: failed ? "FAILED" : "SUCCEEDED" } });
    }
    if (failed) {
      if (!prior || prior.providerId !== data.paymentId) throw Error("Unmatched refund");
      await tx.paymentEvent.create({ data: { ...scope, eventId, eventType, paymentRequestId: prior.paymentRequestId,
        providerStatus: "failed", amountMinor: amount, processedAt: now } });
      return 200;
    }

    const values = {
      ...(boundary ? { periodStart: start, periodEnd: end } : {}),
      ...(charge || refund ? { providerId: data.paymentId } : {}),
      ...(charge ? { status: "SUCCEEDED" as const, providerStatus: "succeeded" } : {}),
      refundedMinor: refunded,
    };
    const payment = prior ? await tx.payment.update({ where, data: values }) :
      await tx.payment.create({ data: { ...scope, orderId, periodNumber: number, ...values } });
    await tx.paymentEvent.create({ data: { ...scope, eventId, eventType, paymentRequestId: payment.paymentRequestId,
      providerStatus: status ?? "succeeded", amountMinor: amount, processedAt: now } });

    const next = await applyPeriod(tx, order, payment, charge || boundary, now);
    const newer = status && order.subscriptionStatus !== "canceled" && (!order.subscriptionUpdatedAt || time > order.subscriptionUpdatedAt);
    await tx.order.update({ where: { id: orderId }, data: {
      subscriptionId, status: next,
      ...(newer ? { subscriptionStatus: status, subscriptionUpdatedAt: time } : {}),
    } });
    return 200;
  });
}

export async function applyPeriod(tx: Prisma.TransactionClient, order: Order, payment: Payment, grant: boolean, now: Date) {
  const orderId = order.id;
  const period = String(payment.periodNumber);
  const { periodStart, periodEnd } = payment;
  let next = order.status;
  if (payment.refundedMinor === order.amountMinor) {
    await tx.entitlement.updateMany({ where: { orderId, period, revokedAt: null }, data: { revokedAt: now } });
    if (!await tx.entitlement.count({ where: { orderId, revokedAt: null, expiresAt: { gt: now } } })) next = "REFUNDED";
  } else if (grant && payment.status === "SUCCEEDED" && periodStart && periodEnd) {
    await tx.entitlement.createMany({ skipDuplicates: true, data: [...proBundle.resources, "seo-unlimited"].map(resource => ({
      orderId, resource, period, version: proBundle.version, startsAt: periodStart, expiresAt: periodEnd,
    })) });
    if (next === "PENDING" && order.checkoutLocale && !order.receiptStatus && periodEnd > now) {
      await tx.order.update({ where: { id: orderId }, data: { receiptStatus: "queued" } });
    }
    if (next !== "REFUNDED" || periodEnd > now) next = "PAID";
  }
  return next;
}
