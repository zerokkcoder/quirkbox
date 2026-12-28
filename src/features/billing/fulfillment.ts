import type { Order, Payment, Prisma } from "@prisma/client";
import type { WebhookEvent } from "@waffo/pancake-ts";
import { orderBenefits } from "./benefits.ts";
import { db } from "../../lib/db.ts";
import { cents, proBundle, sandboxMerchant, storeId } from "./pancake.ts";

function date(value?: string) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T\d\d:\d\d:\d\d(?:\.\d{1,3})?Z)?$/.test(value)) return null;
  const parsed = new Date(value);
  return Number.isFinite(+parsed) && parsed.toISOString().startsWith(value.slice(0, 10)) ? parsed : null;
}

type Scope = Pick<Order, "merchantId" | "environment">;

export async function chargeback(event: WebhookEvent, scope: Scope) {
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
  const providerId = item.chargebackId;
  const source = await db.payment.findFirst({ where: { ...scope, providerId: paymentId }, select: { orderId: true } });
  if (!source) return 409;
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${source.orderId} FOR UPDATE`;
    const payment = await tx.payment.findFirst({ where: { ...scope, orderId: source.orderId, providerId: paymentId, status: "SUCCEEDED" },
      include: { order: true } });
    if (!payment || !payment.order.providerOrderId || payment.order.providerOrderId !== data.orderId ||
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
      payment: { orderId, status: "SUCCEEDED", periodNumber: { gt: 0 }, order: { providerOrderId: { not: null } } } },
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

export function accessEnd(order: Order, start: Date) {
  const benefits = orderBenefits(order);
  if (!benefits) return null;
  // Keep half-open payment intervals for permanent grants.
  return benefits.days === null ? new Date("9999-12-31T00:00:00Z") : new Date(+start + benefits.days * 86400000);
}

async function issueGrants(tx: Prisma.TransactionClient, order: Order, payment: Payment, startsAt: Date, expiresAt: Date) {
  const benefits = orderBenefits(order);
  if (!benefits) throw Error("Unknown order benefits");
  const { orderId, paymentRequestId } = payment;
  const period = String(payment.periodNumber);
  const cases = await tx.dispute.findMany({ where: { paymentRequestId }, select: { decision: true, held: true } });
  if (cases.some(d => d.decision === "lostRevoked")) return { count: 0 };
  const suspended = cases.some(d => d.held);
  return tx.entitlement.createMany({ skipDuplicates: true, data: [...benefits.resources, benefits.seo].map(resource => ({
    orderId, resource, period, version: benefits.version, startsAt, expiresAt, suspended,
  })) });
}

export async function replayGrants(orderId: string, paymentEventId: number, actorId: string, requestId: string, reason: string) {
  const merchantId = sandboxMerchant();
  if (!merchantId) return "replayBlocked";
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${orderId} FOR UPDATE`;
    const now = new Date();
    const event = await tx.paymentEvent.findFirst({
      where: { id: paymentEventId, merchantId, environment: "SANDBOX", eventType: "order.completed",
        providerStatus: "succeeded", processedAt: { not: null },
        payment: { orderId, status: "SUCCEEDED", periodNumber: { gt: 0 }, periodStart: { lte: now }, periodEnd: { gt: now },
          disputes: { none: {} }, refunds: { none: { status: "PENDING" } },
          order: { status: "PAID", userId: { not: null }, providerOrderId: { not: null }, currency: "USD",
            OR: [{ sku: "all-access-v1", billingPeriod: "lifetime" }, { sku: proBundle.sku, billingPeriod: "days30" }, { sku: "business-v1", billingPeriod: "days365" }],
            payments: { none: { events: { some: { eventType: "reconcile.review", processedAt: null } } } } } } },
      include: { payment: { include: { order: true } } },
    });
    const payment = event?.payment;
    let result = "blocked";
    if (event && payment?.periodStart && orderBenefits(payment.order) && payment.periodEnd && payment.providerId &&
      event.eventId === [storeId, event.eventType, payment.providerId].join(":") &&
      event.amountMinor === payment.order.amountMinor && payment.refundedMinor < event.amountMinor) {
      const issued = await issueGrants(tx, payment.order, payment, payment.periodStart, payment.periodEnd);
      result = String(issued.count);
    }
    await tx.adminAudit.create({ data: { actorId, reference: orderId, action: "REPLAY_GRANTS", requestId, paymentEventId, reason, result } });
    return result === "blocked" ? "replayBlocked" : result === "0" ? "replayUnchanged" : "replayRestored";
  });
}

async function carrySites(tx: Prisma.TransactionClient, order: Order, startsAt: Date) {
  const { userId, environment, merchantId, sku, billingPeriod } = order;
  const benefits = orderBenefits(order);
  if (!userId || !benefits?.hosting || benefits.domains === null) return;
  // Look at the last purchase even if it has no sites. Never resurrect an older binding.
  const previous = await tx.payment.findFirst({
    where: { environment, merchantId, status: "SUCCEEDED", periodNumber: 1, orderId: { not: order.id },
      order: { userId, sku, billingPeriod } },
    orderBy: [{ periodEnd: "desc" }, { createdAt: "desc" }],
    include: { order: { include: { entitlements: true } } },
  });
  if (!previous?.periodStart || !previous.periodEnd || previous.periodEnd > startsAt ||
      previous.order.status !== "PAID" || previous.refundedMinor >= previous.order.amountMinor ||
      orderBenefits(previous.order)?.id !== benefits.id) return;
  const { periodStart, periodEnd } = previous;
  const eligible = previous.order.entitlements.some(g => g.period === "1" && !g.suspended && !g.revokedAt &&
    g.version === benefits.version && benefits.resources.includes(g.resource) &&
    +g.startsAt === +periodStart && g.expiresAt?.getTime() === +periodEnd);
  if (!eligible) return;
  await tx.effectSite.updateMany({
    where: { orderId: previous.orderId, verifiedAt: { not: null }, slot: { lte: benefits.domains } },
    data: { orderId: order.id, connectedAt: null },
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
    const issued = await issueGrants(tx, order, payment, periodStart, periodEnd);
    if (next === "PENDING" && issued.count && periodEnd > now) await carrySites(tx, order, periodStart);
    if (next === "PENDING" && order.checkoutLocale && !order.receiptStatus && periodEnd > now) {
      await tx.order.update({ where: { id: orderId }, data: { receiptStatus: "queued" } });
    }
    if (next !== "REFUNDED" || periodEnd > now) next = "PAID";
  }
  return next;
}
