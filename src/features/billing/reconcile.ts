import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "../../lib/db.ts";
import { catalogClient, cents, storeId, transactionScope } from "./pancake.ts";
import { matchesBenefits } from "./benefits.ts";
import { applyPeriod, accessEnd } from "./fulfillment.ts";

const query = `query Reconcile($storeId: String!, $ref: String!) {
  onetimeOrders(storeId: $storeId, filter: { orderMerchantExternalId: { eq: $ref } }) {
    id storeId testMode status orderMerchantExternalId metadata merchantProvidedBuyerIdentity currency
    createdAt onetimeProduct { id }
  }
  payments(limit: 100, filter: { orderMerchantExternalId: { eq: $ref } }) {
    id orderId testMode orderMerchantExternalId status amount { display currency }
    refundedAmount { display } pspAmountDetails { amount currency } snapshotAmountDetails { total }
    refunds { id paymentId status refundTicketMerchantExternalId orderMerchantExternalId amount { display currency } pspAmountDetails { amount currency } }
  }
}`;

type Money = { amount: { display: string; currency: string }; pspAmountDetails: { amount: string; currency: string } };
type Remote = {
  onetimeOrders: {
    id: string; storeId: string; testMode: boolean; status: string; orderMerchantExternalId: string;
    metadata: string; merchantProvidedBuyerIdentity: string; currency: string;
    createdAt: string; onetimeProduct: { id: string };
  }[];
  payments: (Money & {
    id: string; orderId: string; testMode: boolean; orderMerchantExternalId: string; status: string;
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
  if (errors?.length || !Array.isArray(data?.onetimeOrders) || !Array.isArray(data.payments)) throw Error("Inquiry failed");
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
      order.payments.length !== 1 || !accessEnd(order, new Date())) return "orderReview";

  const review = async (reason: string, tx: Prisma.TransactionClient = db) => {
    await tx.paymentEvent.create({ data: { ...scope, paymentRequestId: first.paymentRequestId,
      eventId: "review:" + actorId + ":" + randomUUID(), eventType: "reconcile.review", providerStatus: reason } });
    return "orderReview" as const;
  };
  const resolve = (tx: Prisma.TransactionClient) => tx.paymentEvent.updateMany({
    where: { id: { in: first.events.map(e => e.id) }, processedAt: null }, data: { processedAt: new Date() },
  });
  const data = await readInquiry(client, id);
  const [s] = data.onetimeOrders;
  let meta;
  try { meta = s?.metadata && JSON.parse(s.metadata); }
  catch { return review("identity"); }
  const payments = data.payments;
  if (data.onetimeOrders.length !== 1 || payments.length >= 100 || !meta || s.testMode !== testMode ||
      s.storeId !== storeId || s.orderMerchantExternalId !== id || s.merchantProvidedBuyerIdentity !== order.userId ||
      !/^ORD_[a-zA-Z0-9]{22}$/.test(s.id) || (order.providerOrderId && order.providerOrderId !== s.id) ||
      s.onetimeProduct?.id !== order.priceVersion || s.currency !== order.currency ||
      meta.productId !== order.priceVersion || meta.planId !== order.planId || meta.revision !== String(order.planRevision) ||
      meta.requestId !== first.paymentRequestId || !matchesBenefits(order, meta) || meta.sku !== order.sku ||
      payments.some(p => p.testMode !== testMode || p.orderId !== s.id || p.orderMerchantExternalId !== id)) return review("identity");

  if (s.status !== "completed") {
    if (order.status !== "PENDING" || order.providerOrderId || first.providerId || first.status !== "PENDING" ||
        !["canceled", "pending"].includes(s.status) ||
        payments.some(p => p.status !== "failed" || !/^PAY_[a-zA-Z0-9]{22}$/.test(p.id) ||
          !Array.isArray(p.refunds) || p.refunds.length)) return review("unpaid");
    if (s.status === "pending") {
      const deadline = Math.max(+order.createdAt, Date.parse(s.createdAt)) + checkoutSeconds * 1000;
      if (!(Date.now() >= deadline)) return "orderWaiting";
      const { token } = await client.auth.issueSessionToken({ storeId, buyerIdentity: order.userId });
      const customer = client.customer(token, { environment: testMode ? "test" : "prod" });
      const result = await customer.cancelOnetimeOrder({ orderId: s.id }, { idempotencyKey: "expire-" + id });
      if (result.orderId !== s.id || result.status !== "canceled") return review("unpaid");
    }
    const failed = payments.length > 0;
    const status = failed ? "FAILED" : "CANCELLED";
    await db.$transaction(async tx => {
      await tx.order.update({ where: { id, updatedAt: order.updatedAt, status: "PENDING", providerOrderId: null },
        data: { status, providerOrderId: s.id } });
      await tx.payment.update({ where: { paymentRequestId: first.paymentRequestId, status: "PENDING", providerId: null },
        data: { status, providerStatus: failed ? "failed" : "canceled", events: { create: {
          eventType: "reconcile.closed", eventId: "close:" + actorId + ":" + id, providerStatus: failed ? "failed" : "canceled", processedAt: new Date(),
        } } } });
      await resolve(tx);
    });
    return "orderClosed";
  }

  const matches = payments.filter(p => p.status === "succeeded");
  const [p] = matches;
  const start = first.periodStart ?? new Date();
  const end = accessEnd(order, start);
  if (!end) return review("period");
  if (matches.length !== 1 || (first.providerId && first.providerId !== p.id) ||
      (first.periodEnd && +first.periodEnd !== +end) || !Array.isArray(p.refunds)) return review("period");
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
  if (refunded > order.amountMinor || refunded < (first.refundedMinor) ||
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
      else if (!seen.processedAt || seen.paymentRequestId !== first.paymentRequestId || seen.amountMinor !== value) return review("refund", tx);
    }
    if (missing.reduce((sum, r) => sum + r.amountMinor, first.refundedMinor) !== refunded) return review("refund", tx);
    const values = { status: "SUCCEEDED" as const, providerStatus: "succeeded", providerId: p.id,
      periodStart: start, periodEnd: end, refundedMinor: refunded };
    const payment = await tx.payment.update({ where: { paymentRequestId: first.paymentRequestId, updatedAt: first.updatedAt }, data: values });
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
    await tx.order.update({ where: { id }, data: { status, providerOrderId: s.id } });
    await tx.paymentEvent.create({ data: { ...audit, eventType: "reconcile.checked", eventId: "check:" + actorId + ":" + randomUUID(),
      providerStatus: s.status, amountMinor: order.amountMinor } });
    await resolve(tx);
    return missing.length ? "orderRefund" : "orderChecked";
  });
}
