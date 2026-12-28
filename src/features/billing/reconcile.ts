import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "../../lib/db.ts";
import { catalogClient, cents, proBundle, storeId, transactionScope } from "./pancake.ts";
import { applyPeriod } from "./subscription.ts";

const query = `query Reconcile($storeId: String!, $ref: String!) {
  subscriptionOrders(storeId: $storeId, filter: { orderMerchantExternalId: { eq: $ref } }) {
    id storeId testMode status orderMerchantExternalId metadata merchantProvidedBuyerIdentity billingPeriod currency
    currentPeriodNumber currentPeriodStart currentPeriodEnd willRenew updatedAt createdAt subscriptionProduct { id }
  }
  payments(limit: 100, filter: { orderMerchantExternalId: { eq: $ref } }) {
    id orderId testMode orderMerchantExternalId status periodNumber amount { display currency }
    refundedAmount { display } pspAmountDetails { amount currency } snapshotAmountDetails { total }
    refunds { id paymentId status refundTicketMerchantExternalId orderMerchantExternalId amount { display currency } pspAmountDetails { amount currency } }
  }
}`;

type Money = { amount: { display: string; currency: string }; pspAmountDetails: { amount: string; currency: string } };
type Remote = {
  subscriptionOrders: {
    id: string; storeId: string; testMode: boolean; status: string; orderMerchantExternalId: string;
    metadata: string; merchantProvidedBuyerIdentity: string; billingPeriod: string; currency: string;
    currentPeriodNumber: number; currentPeriodStart: string; currentPeriodEnd: string; willRenew: boolean;
    updatedAt: string; createdAt: string; subscriptionProduct: { id: string };
  }[];
  payments: (Money & {
    id: string; orderId: string; testMode: boolean; orderMerchantExternalId: string; status: string; periodNumber: number;
    refundedAmount: { display: string }; snapshotAmountDetails: { total: string };
    refunds: (Money & { refundTicketMerchantExternalId?: string; id: string; paymentId: string; status: string; orderMerchantExternalId: string })[];
  })[];
};

export function amount(row: Money) {
  const actual = row.pspAmountDetails;
  return row.amount?.currency === "USD" && actual?.currency === "USD" && cents(actual.amount) === cents(row.amount.display)
    ? cents(actual.amount) : null;
}

export const checkoutSeconds = 1800;

export async function readInquiry(client: NonNullable<ReturnType<typeof catalogClient>>, id: string) {
  const { data, errors } = await client.graphql.query<Remote>({ query, variables: { storeId, ref: id } });
  if (errors?.length || !Array.isArray(data?.subscriptionOrders) || !Array.isArray(data.payments)) throw Error("Inquiry failed");
  return data;
}

export async function reconcile(id: string, actorId: string) {
  const scope = transactionScope();
  if (!scope || !storeId) throw Error("Transactions unavailable");
  const testMode = scope.environment === "SANDBOX";
  const client = catalogClient(testMode ? "test" : "prod");
  if (!client) throw Error("Merchant unavailable");
  const order = await db.order.findFirst({ where: { id, ...scope }, include: {
    payments: { orderBy: { periodNumber: "asc" }, include: {
      events: { where: { eventType: "reconcile.review", processedAt: null }, select: { id: true } },
    } },
  } });
  const first = order?.payments[0];
  if (!order?.userId || !order.planId || first?.periodNumber !== 1 || order.currency !== "USD" ||
      !["PENDING", "PAID", "REFUNDED"].includes(order.status) ||
      !((order.sku === proBundle.sku && order.billingPeriod === "monthly") ||
        (order.sku === "business-v1" && order.billingPeriod === "yearly"))) return "orderReview";

  const review = async (reason: string, tx: Prisma.TransactionClient = db) => {
    await tx.paymentEvent.create({ data: { ...scope, paymentRequestId: first.paymentRequestId,
      eventId: "review:" + actorId + ":" + randomUUID(), eventType: "reconcile.review", providerStatus: reason } });
    return "orderReview" as const;
  };
  const resolve = (tx: Prisma.TransactionClient) => tx.paymentEvent.updateMany({
    where: { id: { in: first.events.map(e => e.id) }, processedAt: null }, data: { processedAt: new Date() },
  });
  const data = await readInquiry(client, id);
  const [s] = data.subscriptionOrders;
  let meta;
  try { meta = s?.metadata && JSON.parse(s.metadata); }
  catch { return review("identity"); }
  const payments = data.payments;
  if (data.subscriptionOrders.length !== 1 || payments.length >= 100 || !meta || s.testMode !== testMode ||
      s.storeId !== storeId || s.orderMerchantExternalId !== id || s.merchantProvidedBuyerIdentity !== order.userId ||
      !/^ORD_[a-zA-Z0-9]{22}$/.test(s.id) || (order.subscriptionId && order.subscriptionId !== s.id) ||
      s.subscriptionProduct?.id !== order.priceVersion || s.currency !== order.currency || s.billingPeriod !== order.billingPeriod ||
      meta.productId !== order.priceVersion || meta.planId !== order.planId || meta.revision !== String(order.planRevision) ||
      meta.requestId !== first.paymentRequestId || meta.version !== proBundle.version || meta.sku !== order.sku ||
      payments.some(p => p.testMode !== testMode || p.orderId !== s.id || p.orderMerchantExternalId !== id)) return review("identity");

  const number = s.currentPeriodNumber;
  const unpaid = (number == null || number === 0) && !s.currentPeriodStart && !s.currentPeriodEnd;
  if (unpaid) {
    if (order.status !== "PENDING" || order.subscriptionId || first.providerId || first.status !== "PENDING" ||
        order.payments.length !== 1 || !["canceled", "pending"].includes(s.status) || s.willRenew === true ||
        (s.status === "pending" && number === 0) ||
        payments.some(p => p.status !== "failed" || p.periodNumber !== 1 || !/^PAY_[a-zA-Z0-9]{22}$/.test(p.id) ||
          !Array.isArray(p.refunds) || p.refunds.length)) return review("unpaid");
    if (s.status === "pending") {
      const deadline = Math.max(+order.createdAt, Date.parse(s.createdAt)) + checkoutSeconds * 1000;
      if (!(Date.now() >= deadline)) return "orderWaiting";
      const result = await client.orders.cancelSubscription({ orderId: s.id }, { idempotencyKey: "expire-" + id });
      if (result.orderId !== s.id || result.status !== "canceled") return review("unpaid");
    }
    const failed = payments.length > 0;
    const status = failed ? "FAILED" : "CANCELLED";
    await db.$transaction(async tx => {
      await tx.order.update({ where: { id, updatedAt: order.updatedAt, status: "PENDING", subscriptionId: null },
        data: { status, subscriptionId: s.id, subscriptionStatus: "canceled", subscriptionUpdatedAt: new Date() } });
      await tx.payment.update({ where: { paymentRequestId: first.paymentRequestId, status: "PENDING", providerId: null },
        data: { status, providerStatus: failed ? "failed" : "canceled", events: { create: {
          eventType: "reconcile.closed", eventId: "close:" + actorId + ":" + id, providerStatus: failed ? "failed" : "canceled", processedAt: new Date(),
        } } } });
      await resolve(tx);
    });
    return "orderClosed";
  }

  // GraphQL timestamps include time of day. Subscription callbacks use UTC calendar dates.
  const start = new Date(s.currentPeriodStart?.slice(0, 10));
  const end = new Date(s.currentPeriodEnd?.slice(0, 10));
  const updated = new Date(s.updatedAt);
  const matches = payments.filter(p => p.periodNumber === number && p.status === "succeeded");
  const [p] = matches;
  const prior = order.payments.find(row => row.periodNumber === number);
  // A failed retry can be the only payment for the next period. It never establishes a paid boundary.
  if (s.status === "past_due" && !matches.length) {
    const previous = order.payments.find(row => row.periodNumber === number - 1);
    const attempts = payments.filter(row => row.periodNumber === number);
    if (order.status !== "PAID" || order.subscriptionStatus === "canceled" || !Number.isSafeInteger(number) ||
        number < 2 || !Number.isFinite(+updated) || !previous?.periodEnd || previous.status !== "SUCCEEDED" ||
        previous.periodEnd > new Date() || previous.refundedMinor >= order.amountMinor ||
        (prior && prior.status !== "PENDING") || order.payments.some(row => (row.periodNumber ?? 0) > number) ||
        !attempts.length || attempts.some(row => row.status !== "failed" || !/^PAY_[a-zA-Z0-9]{22}$/.test(row.id)) ||
        payments.some(row => row.periodNumber > number) || (order.subscriptionUpdatedAt && updated < order.subscriptionUpdatedAt)) {
      return review("period");
    }
    if (order.subscriptionStatus !== "past_due") {
      if (order.subscriptionUpdatedAt && +updated === +order.subscriptionUpdatedAt) return review("period");
      await db.$transaction([
        db.order.update({ where: { id, updatedAt: order.updatedAt },
          data: { subscriptionStatus: "past_due", subscriptionUpdatedAt: updated } }),
        db.paymentEvent.create({ data: { ...scope, paymentRequestId: previous.paymentRequestId,
          eventType: "reconcile.past_due", eventId: "due:" + actorId + ":" + randomUUID(),
          providerStatus: "past_due", processedAt: new Date() } }),
      ]);
    }
    return "orderPastDue";
  }
  if (!Number.isSafeInteger(number) || number < 1 || number > 2147483647 || !(start < end) || !Number.isFinite(+updated) ||
      !["active", "canceling", "canceled", "past_due"].includes(s.status) || matches.length !== 1 ||
      (s.status !== "past_due" && s.willRenew !== (s.status === "active")) ||
      (prior?.providerId && prior.providerId !== p.id) || (prior?.periodStart && (+prior.periodStart !== +start || prior.periodEnd?.getTime() !== +end)) ||
      order.payments.some(row => (row.periodNumber ?? 0) > number) || !Array.isArray(p.refunds)) return review("period");
  if (!/^PAY_[a-zA-Z0-9]{22}$/.test(p.id) || amount(p) !== order.amountMinor ||
      cents(p.snapshotAmountDetails?.total) !== order.amountMinor) return review("payment");

  const refunds = new Map<string, number>();
  let refunded = 0;
  for (const r of p.refunds) {
    if (r.status === "failed") continue;
    const value = amount(r);
    if (!value || r.status !== "succeeded" || r.paymentId !== p.id || r.orderMerchantExternalId !== id ||
        !/^REF_[a-zA-Z0-9]{22}$/.test(r.id) || refunds.has(r.id)) return review("refund");
    refunded += value;
    refunds.set(r.id, value);
  }
  if (refunded > order.amountMinor || refunded < (prior?.refundedMinor ?? 0) ||
      (refunded ? cents(p.refundedAmount?.display) !== refunded : !/^0(\.00?)?$/.test(p.refundedAmount?.display))) return review("refund");

  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${id} FOR UPDATE`;
    const current = await tx.order.findUniqueOrThrow({ where: { id } });
    if (+current.updatedAt !== +order.updatedAt || current.userId !== order.userId || current.status !== order.status) throw Error("stale");
    const now = new Date();
    const missing = [];
    for (const [refundId, value] of refunds) {
      const eventId = storeId + ":refund.succeeded:" + refundId;
      const seen = await tx.paymentEvent.findFirst({ where: { ...scope, eventId } });
      if (!seen) missing.push({ eventId, amountMinor: value });
      else if (!seen.processedAt || seen.paymentRequestId !== prior?.paymentRequestId || seen.amountMinor !== value) return review("refund", tx);
    }
    if (missing.reduce((sum, r) => sum + r.amountMinor, prior?.refundedMinor ?? 0) !== refunded) return review("refund", tx);
    const values = { status: "SUCCEEDED" as const, providerStatus: "succeeded", providerId: p.id,
      periodStart: start, periodEnd: end, refundedMinor: refunded };
    const payment = prior ? await tx.payment.update({ where: { paymentRequestId: prior.paymentRequestId, updatedAt: prior.updatedAt }, data: values })
      : await tx.payment.create({ data: { ...scope, orderId: id, periodNumber: number, ...values } });
    for (const r of p.refunds) {
      if (!r.refundTicketMerchantExternalId || r.paymentId !== p.id || r.orderMerchantExternalId !== id) continue;
      const value = cents(r.amount?.display);
      if (!value || r.amount.currency !== "USD") continue;
      await tx.refund.updateMany({ where: { ...scope, paymentRequestId: payment.paymentRequestId, amountMinor: value,
        refundRequestId: r.refundTicketMerchantExternalId, status: "PENDING" },
        data: { status: r.status === "failed" ? "FAILED" : "SUCCEEDED" } });
    }
    const audit = { ...scope, paymentRequestId: payment.paymentRequestId, processedAt: now };
    for (const r of missing) await tx.paymentEvent.create({ data: {
      ...audit, ...r, eventType: "reconcile.refund", providerStatus: "succeeded",
    } });
    const status = await applyPeriod(tx, order, payment, true, now);
    const newer = order.subscriptionStatus !== "canceled" && (!order.subscriptionUpdatedAt || updated > order.subscriptionUpdatedAt);
    await tx.order.update({ where: { id }, data: { status, subscriptionId: s.id,
      ...(newer ? { subscriptionStatus: s.status, subscriptionUpdatedAt: updated } : {}) } });
    await tx.paymentEvent.create({ data: { ...audit, eventType: "reconcile.checked", eventId: "check:" + actorId + ":" + randomUUID(),
      providerStatus: s.status, amountMinor: order.amountMinor } });
    await resolve(tx);
    return missing.length ? "orderRefund" : "orderChecked";
  });
}
