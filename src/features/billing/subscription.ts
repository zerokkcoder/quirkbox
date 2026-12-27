import type { Order, Payment, Prisma } from "@prisma/client";
import type { WebhookEvent } from "@waffo/pancake-ts";
import { db } from "../../lib/db.ts";
import { cents, proBundle, sandboxMerchant, storeId } from "./pancake.ts";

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

async function chargeback(event: WebhookEvent, merchantId: string) {
  const { data, eventType } = event;
  const item = data?.chargeback;
  const reportedAt = date(event.timestamp);
  const respondBy = date(item?.deadline ?? undefined);
  const amountMinor = cents(item?.disputedAmount);
  const paymentId = data?.paymentId;
  const eventId = [event.storeId, eventType, event.eventId].join(":");
  if (!reportedAt || !item || typeof item.chargebackId !== "string" || !/^CHB_[a-zA-Z0-9]{1,64}$/.test(item.chargebackId) ||
    typeof event.eventId !== "string" || !/^[a-zA-Z0-9_.:-]+$/.test(event.eventId) || eventId.length > 128 ||
    typeof paymentId !== "string" || !/^PAY_[a-zA-Z0-9]{1,64}$/.test(paymentId) ||
    (item.deadline != null && !respondBy) || (item.disputedAmount != null && (!amountMinor || item.currency !== "USD")) ||
    (item.status != null && (typeof item.status !== "string" || !item.status.trim() || item.status.length > 64))) return 422;
  const scope = { merchantId, environment: "SANDBOX" as const };
  const providerId = item.chargebackId;
  const source = await db.payment.findFirst({ where: { ...scope, providerId: paymentId }, select: { orderId: true } });
  if (!source) return 409;
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${source.orderId} FOR UPDATE`;
    const payment = await tx.payment.findFirst({ where: { ...scope, orderId: source.orderId, providerId: paymentId, status: "SUCCEEDED" },
      include: { order: true } });
    if (!payment || !payment.order.subscriptionId || payment.order.subscriptionId !== data.orderId ||
      payment.order.currency !== "USD" || data.currency !== "USD" || (amountMinor && amountMinor > payment.order.amountMinor) ||
      (data.orderMerchantExternalId != null && data.orderMerchantExternalId !== source.orderId) ||
      (data.periodNumber != null && data.periodNumber !== payment.periodNumber) ||
      (payment.order.userId && data.merchantProvidedBuyerIdentity != null && data.merchantProvidedBuyerIdentity !== payment.order.userId)) return 409;
    const { paymentRequestId } = payment;
    const prior = await tx.dispute.findFirst({ where: { ...scope, providerId } });
    if (prior && prior.paymentRequestId !== paymentRequestId) return 409;
    const seen = await tx.paymentEvent.findFirst({ where: { ...scope, eventId } });
    if (seen) return prior && seen.paymentRequestId === paymentRequestId && seen.processedAt ? 200 : 409;
    const status = item.status ?? "UNKNOWN";
    if (!prior) {
      const { order, periodNumber, periodStart, periodEnd } = payment;
      const grants = await tx.entitlement.findMany({ where: { orderId: order.id, period: String(periodNumber) },
        select: { resource: true, version: true, revokedAt: true, suspended: true }, orderBy: { resource: "asc" } });
      const sites = await tx.effectSite.findMany({ where: { orderId: order.id },
        select: { verifiedAt: true, connectedAt: true }, orderBy: { slot: "asc" } });
      const evidence = [
        "订单 " + order.id + " · " + order.sku + " · 条款 " + order.termsVersion,
        "收款 " + paymentId + " · USD " + (order.amountMinor / 100).toFixed(2),
        "第 " + periodNumber + " 期 · " + (periodStart?.toISOString() ?? "待核对") + " 至 " + (periodEnd?.toISOString() ?? "待核对"),
        "首期确认邮件 · " + (order.receiptAt?.toISOString() ?? "无时间记录") + " · " + (order.receiptStatus ?? "无记录"),
        "已登记权益 " + grants.length + " 项",
        ...grants.map(g => g.resource + " v" + g.version + (g.revokedAt ? " 已撤销" : g.suspended ? " 已暂停" : "")),
        ...sites.map((s, i) => "站点 " + (i + 1) + " · 验证 " + (s.verifiedAt?.toISOString() ?? "无记录") +
          " · 连接 " + (s.connectedAt?.toISOString() ?? "无记录")),
      ].join("\n");
      await tx.dispute.create({ data: { ...scope, providerId, paymentRequestId, status, reportedAt, respondBy, amountMinor, evidence } });
    } else if (!prior.reportedAt || reportedAt > prior.reportedAt) {
      await tx.dispute.update({ where: { id: prior.id }, data: { reportedAt, status: item.status ?? prior.status,
        respondBy: respondBy ?? prior.respondBy, amountMinor: amountMinor ?? prior.amountMinor } });
    }
    await tx.paymentEvent.create({ data: { ...scope, eventType, eventId, paymentRequestId, amountMinor,
      providerStatus: status, processedAt: new Date() } });
    return 200;
  });
}

export async function reviewPeriod(orderId: string, disputeRef: string, updatedAt: string,
  action: "HOLD_PERIOD" | "RELEASE_PERIOD" | "CLOSE_DISPUTE", actorId: string, requestId: string, reason: string, decision?: string) {
  const merchantId = sandboxMerchant();
  const closing = action === "CLOSE_DISPUTE";
  if (!merchantId || (closing ? !["won", "lost", "lostRevoked"].includes(decision ?? "") : decision !== undefined)) return null;
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${orderId} FOR UPDATE`;
    const held = action === "HOLD_PERIOD";
    const now = new Date();
    const dispute = await tx.dispute.findFirst({ where: { merchantId, environment: "SANDBOX", providerId: disputeRef,
      decision: null, held: closing ? undefined : !held,
      payment: { orderId, status: "SUCCEEDED", periodNumber: { gt: 0 }, order: { subscriptionId: { not: null } } } },
      include: { payment: { include: { order: true } } } });
    if (!dispute || dispute.updatedAt.toISOString() !== updatedAt) return null;
    const { payment } = dispute;
    const revoke = decision === "lostRevoked";
    if ((!closing || revoke) && (!payment.periodStart || payment.periodStart > now || !payment.periodEnd || payment.periodEnd <= now ||
      !payment.order.userId || payment.order.status !== "PAID" || payment.refundedMinor >= payment.order.amountMinor)) return null;
    await tx.dispute.update({ where: { id: dispute.id }, data: { held, decision, decidedAt: closing ? now : undefined } });
    const suspended = held || !!await tx.dispute.findFirst({ where: { paymentRequestId: dispute.paymentRequestId, held: true } });
    await tx.entitlement.updateMany({ where: { orderId, period: String(dispute.payment.periodNumber), revokedAt: null },
      data: revoke ? { revokedAt: now, suspended: false } : { suspended } });
    const result = decision ?? (held ? "periodHeld" : suspended ? "otherHold" : "holdReleased");
    await tx.adminAudit.create({ data: { actorId, requestId, action, reference: orderId, disputeRef, reason, result } });
    return result;
  });
}

export async function subscriptionEvent(event: WebhookEvent, merchantId: string) {
  const { eventType, data, storeId } = event;
  if (eventType === "chargeback.filed" || eventType === "chargeback.updated") return chargeback(event, merchantId);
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

async function issueGrants(tx: Prisma.TransactionClient, payment: Payment, startsAt: Date, expiresAt: Date) {
  const { orderId, paymentRequestId } = payment;
  const period = String(payment.periodNumber);
  const cases = await tx.dispute.findMany({ where: { paymentRequestId }, select: { decision: true, held: true } });
  if (cases.some(d => d.decision === "lostRevoked")) return { count: 0 };
  const suspended = cases.some(d => d.held);
  return tx.entitlement.createMany({ skipDuplicates: true, data: [...proBundle.resources, "seo-unlimited"].map(resource => ({
    orderId, resource, period, version: proBundle.version, startsAt, expiresAt, suspended,
  })) });
}

export async function replayGrants(orderId: string, paymentEventId: number, actorId: string, requestId: string, reason: string) {
  const merchantId = sandboxMerchant();
  if (!merchantId) return "replayBlocked";
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${orderId} FOR UPDATE`;
    const now = new Date();
    const event = await tx.paymentEvent.findFirst({
      where: { id: paymentEventId, merchantId, environment: "SANDBOX", eventType: "subscription.payment_succeeded",
        providerStatus: "succeeded", processedAt: { not: null },
        payment: { orderId, status: "SUCCEEDED", periodNumber: { gt: 0 }, periodStart: { lte: now }, periodEnd: { gt: now },
          disputes: { none: {} }, refunds: { none: { status: "PENDING" } },
          order: { status: "PAID", userId: { not: null }, subscriptionId: { not: null }, currency: "USD",
            OR: [{ sku: proBundle.sku, billingPeriod: "monthly" }, { sku: "business-v1", billingPeriod: "yearly" }],
            payments: { none: { events: { some: { eventType: "reconcile.review", processedAt: null } } } } } } },
      include: { payment: { include: { order: true } } },
    });
    const payment = event?.payment;
    let result = "blocked";
    if (event && payment?.periodStart && payment.periodEnd && payment.providerId &&
      event.eventId === [storeId, event.eventType, payment.providerId].join(":") &&
      event.amountMinor === payment.order.amountMinor && payment.refundedMinor < event.amountMinor) {
      const issued = await issueGrants(tx, payment, payment.periodStart, payment.periodEnd);
      result = String(issued.count);
    }
    await tx.adminAudit.create({ data: { actorId, reference: orderId, action: "REPLAY_GRANTS", requestId, paymentEventId, reason, result } });
    return result === "blocked" ? "replayBlocked" : result === "0" ? "replayUnchanged" : "replayRestored";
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
    await issueGrants(tx, payment, periodStart, periodEnd);
    if (next === "PENDING" && order.checkoutLocale && !order.receiptStatus && periodEnd > now) {
      await tx.order.update({ where: { id: orderId }, data: { receiptStatus: "queued" } });
    }
    if (next !== "REFUNDED" || periodEnd > now) next = "PAID";
  }
  return next;
}
