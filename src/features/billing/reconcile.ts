import { randomUUID } from "node:crypto";
import { db } from "../../lib/db.ts";
import { cents, proBundle, sandboxClient, sandboxMerchant, storeId } from "./pancake.ts";
import { applyPeriod } from "./subscription.ts";

const query = `query Reconcile($storeId: String!, $ref: String!) {
  subscriptionOrders(storeId: $storeId, filter: { orderMerchantExternalId: { eq: $ref } }) {
    id storeId testMode status orderMerchantExternalId metadata merchantProvidedBuyerIdentity billingPeriod currency
    currentPeriodNumber currentPeriodStart currentPeriodEnd updatedAt createdAt subscriptionProduct { id }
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
    currentPeriodNumber: number; currentPeriodStart: string; currentPeriodEnd: string;
    updatedAt: string; createdAt: string; subscriptionProduct: { id: string };
  }[];
  payments: (Money & {
    id: string; orderId: string; testMode: boolean; orderMerchantExternalId: string; status: string; periodNumber: number;
    refundedAmount: { display: string }; snapshotAmountDetails: { total: string };
    refunds: (Money & { refundTicketMerchantExternalId?: string; id: string; paymentId: string; status: string; orderMerchantExternalId: string })[];
  })[];
};

function amount(row: Money) {
  const actual = row.pspAmountDetails;
  return row.amount?.currency === "USD" && actual?.currency === "USD" && cents(actual.amount) === cents(row.amount.display)
    ? cents(actual.amount) : null;
}

export const checkoutSeconds = 1800;

export async function reconcile(id: string, actorId: string) {
  const client = sandboxClient();
  const merchantId = sandboxMerchant();
  if (!client || !merchantId || !storeId) throw Error("Test unavailable");
  const scope = { merchantId, environment: "SANDBOX" as const };
  const order = await db.order.findFirst({ where: { id, ...scope }, include: {
    payments: { orderBy: { periodNumber: "asc" } },
  } });
  const first = order?.payments[0];
  if (!order?.userId || !order.planId || first?.periodNumber !== 1 || order.currency !== "USD" ||
      !["PENDING", "PAID", "REFUNDED"].includes(order.status) ||
      !((order.sku === proBundle.sku && order.billingPeriod === "monthly") ||
        (order.sku === "business-v1" && order.billingPeriod === "yearly"))) return "orderReview";

  const { data, errors } = await client.graphql.query<Remote>({ query, variables: { storeId, ref: id } });
  if (errors?.length || !Array.isArray(data?.subscriptionOrders) || !Array.isArray(data.payments)) throw Error("Inquiry failed");
  const [s] = data.subscriptionOrders;
  const meta = s?.metadata && JSON.parse(s.metadata);
  const payments = data.payments;
  if (data.subscriptionOrders.length !== 1 || payments.length >= 100 || !meta || s.testMode !== true ||
      s.storeId !== storeId || s.orderMerchantExternalId !== id || s.merchantProvidedBuyerIdentity !== order.userId ||
      !/^ORD_[a-zA-Z0-9]{22}$/.test(s.id) || (order.subscriptionId && order.subscriptionId !== s.id) ||
      s.subscriptionProduct?.id !== order.priceVersion || s.currency !== order.currency || s.billingPeriod !== order.billingPeriod ||
      meta.productId !== order.priceVersion || meta.planId !== order.planId || meta.revision !== String(order.planRevision) ||
      meta.requestId !== first.paymentRequestId || meta.version !== proBundle.version || meta.sku !== order.sku ||
      payments.some(p => p.testMode !== true || p.orderId !== s.id || p.orderMerchantExternalId !== id)) return "orderReview";

  const number = s.currentPeriodNumber;
  const unpaid = !payments.length && number == null && !s.currentPeriodStart && !s.currentPeriodEnd;
  if (unpaid) {
    if (order.status !== "PENDING" || order.subscriptionId || first.providerId || first.status !== "PENDING" ||
        order.payments.length !== 1 || !["canceled", "pending"].includes(s.status)) return "orderReview";
    if (s.status === "pending") {
      const deadline = Math.max(+order.createdAt, Date.parse(s.createdAt)) + checkoutSeconds * 1000;
      if (!(Date.now() >= deadline)) return "orderWaiting";
      const result = await client.orders.cancelSubscription({ orderId: s.id }, { idempotencyKey: "expire-" + id });
      if (result.orderId !== s.id || result.status !== "canceled") return "orderReview";
    }
    await db.$transaction(async tx => {
      await tx.order.update({ where: { id, updatedAt: order.updatedAt, status: "PENDING", subscriptionId: null },
        data: { status: "CANCELLED", subscriptionId: s.id, subscriptionStatus: "canceled", subscriptionUpdatedAt: new Date() } });
      await tx.payment.update({ where: { paymentRequestId: first.paymentRequestId, status: "PENDING", providerId: null },
        data: { status: "CANCELLED", providerStatus: "canceled", events: { create: {
          eventType: "reconcile.closed", eventId: "close:" + actorId + ":" + id, providerStatus: "canceled", processedAt: new Date(),
        } } } });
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
  if (!Number.isSafeInteger(number) || number < 1 || number > 2147483647 || !(start < end) || !Number.isFinite(+updated) ||
      !["active", "canceling", "canceled"].includes(s.status) || matches.length !== 1 ||
      !/^PAY_[a-zA-Z0-9]{22}$/.test(p.id) || amount(p) !== order.amountMinor || cents(p.snapshotAmountDetails?.total) !== order.amountMinor ||
      (prior?.providerId && prior.providerId !== p.id) || (prior?.periodStart && (+prior.periodStart !== +start || prior.periodEnd?.getTime() !== +end)) ||
      order.payments.some(row => (row.periodNumber ?? 0) > number) || !Array.isArray(p.refunds)) return "orderReview";

  const refunds = new Map<string, number>();
  let refunded = 0;
  for (const r of p.refunds) {
    if (r.status === "failed") continue;
    const value = amount(r);
    if (!value || r.status !== "succeeded" || r.paymentId !== p.id || r.orderMerchantExternalId !== id ||
        !/^REF_[a-zA-Z0-9]{22}$/.test(r.id) || refunds.has(r.id)) return "orderReview";
    refunded += value;
    refunds.set(r.id, value);
  }
  if (refunded > order.amountMinor || refunded < (prior?.refundedMinor ?? 0) ||
      (refunded ? cents(p.refundedAmount?.display) !== refunded : !/^0(\.00?)?$/.test(p.refundedAmount?.display))) return "orderReview";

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
      else if (!seen.processedAt || seen.paymentRequestId !== prior?.paymentRequestId || seen.amountMinor !== value) return "orderReview";
    }
    if (missing.reduce((sum, r) => sum + r.amountMinor, prior?.refundedMinor ?? 0) !== refunded) return "orderReview";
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
    return missing.length ? "orderRefund" : "orderChecked";
  });
}
