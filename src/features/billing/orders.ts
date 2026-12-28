import { Prisma } from "@prisma/client";
import { editions, orderBenefits } from "./benefits.ts";
import { db } from "../../lib/db.ts";

const environment = process.env.NODE_ENV === "production" ? "LIVE" : "SANDBOX";

export function paidSeoOrder(): Prisma.OrderWhereInput {
  const merchantId = process.env.WAFFO_MERCHANT_ID?.trim();
  return {
    environment, status: "PAID", merchantId: { in: merchantId ? [merchantId] : [] },
    sku: { in: editions.map(b => b.sku) }, payments: { some: { status: "SUCCEEDED" } },
  };
}

// Match the exact charge, including its dates.
export function paidSeoPeriods(now: Date) {
  return Prisma.sql`FROM Entitlement e
    JOIN \`Order\` o ON o.id = e.orderId
    JOIN Payment p ON p.orderId = o.id AND e.period = CAST(p.periodNumber AS CHAR)
      AND p.periodStart = e.startsAt AND p.periodEnd = e.expiresAt
    WHERE o.environment = ${environment} AND o.merchantId = ${process.env.WAFFO_MERCHANT_ID?.trim() || null}
      AND o.status = 'PAID' AND o.subscriptionId IS NOT NULL
      AND (${Prisma.join(editions.map(b => Prisma.sql`(o.sku = ${b.sku} AND o.billingPeriod = ${b.period}
        AND ((o.benefitSnapshot IS NULL AND o.sku <> 'all-access-v1') OR (JSON_CONTAINS(o.benefitSnapshot, ${JSON.stringify(b)})
          AND JSON_CONTAINS(${JSON.stringify(b)}, o.benefitSnapshot) AND e.version = ${b.version})))`), " OR ")})
      AND p.periodNumber > 0 AND p.status = 'SUCCEEDED' AND p.refundedMinor < o.amountMinor
      AND e.resource = 'seo-unlimited' AND e.revokedAt IS NULL AND e.suspended = FALSE
      AND e.startsAt <= ${now} AND e.expiresAt > ${now}`;
}

const summary = {
  id: true, createdAt: true, status: true, sku: true, currency: true, amountMinor: true,
  billingPeriod: true, providerOrderId: true, merchantId: true,
  payments: { where: { OR: [{ refundedMinor: { gt: 0 } }, { refunds: { some: { status: "PENDING" } } },
    { disputes: { some: { decision: "lostRevoked" } } }] },
    orderBy: { periodNumber: "desc" }, select: { periodNumber: true, periodEnd: true, refundedMinor: true,
      disputes: { where: { decision: "lostRevoked" }, select: { id: true }, take: 1 },
      refunds: { where: { status: "PENDING" }, select: { amountMinor: true } } } },
  entitlements: { where: { resource: "seo-unlimited", revokedAt: null }, orderBy: { expiresAt: "desc" },
    take: 1, select: { expiresAt: true, suspended: true } },
} satisfies Prisma.OrderSelect;

export async function orderFor(userId: string, id: unknown) {
  if (typeof id !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)) return null;
  return db.order.findFirst({ where: { id, userId, environment }, select: summary });
}

export async function ordersFor(userId: string, page: number) {
  return db.order.findMany({
    where: { userId, environment }, select: summary, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: page * 10, take: 11,
  });
}

export async function grantsFor(userId: string, orderId?: string) {
  const now = new Date();
  const grants = await db.entitlement.findMany({
    where: {
      orderId, order: { userId, environment, status: "PAID", payments: { some: { status: "SUCCEEDED" } } },
      resource: { not: "seo-unlimited" }, revokedAt: null, suspended: false, startsAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    select: { id: true, resource: true, version: true, startsAt: true, expiresAt: true, period: true, orderId: true,
      order: { select: { merchantId: true, benefitSnapshot: true, sku: true, termsVersion: true, billingPeriod: true, amountMinor: true,
        payments: { where: { status: "SUCCEEDED", periodStart: { lte: now }, periodEnd: { gt: now } },
          select: { periodNumber: true, periodStart: true, periodEnd: true, refundedMinor: true } } } } },
    orderBy: { id: "desc" },
  });
  return grants.filter(g => {
    if (g.order.benefitSnapshot !== null) {
      const benefits = orderBenefits(g.order);
      if (!benefits || g.version !== benefits.version || !benefits.resources.includes(g.resource)) return false;
    }
    return !g.order.billingPeriod || g.order.payments.some(p =>
      p.periodNumber && String(p.periodNumber) === g.period && p.refundedMinor < g.order.amountMinor &&
      p.periodStart?.getTime() === g.startsAt.getTime() && p.periodEnd?.getTime() === g.expiresAt?.getTime());
  });
}
