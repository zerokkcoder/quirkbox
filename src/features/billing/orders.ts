import type { Prisma } from "@prisma/client";
import { db } from "../../lib/db.ts";

const environment = process.env.NODE_ENV === "production" ? "LIVE" : "SANDBOX";

export function paidSeoOrder(): Prisma.OrderWhereInput {
  const merchantId = process.env.WAFFO_MERCHANT_ID?.trim();
  return {
    environment, status: "PAID", merchantId: { in: merchantId ? [merchantId] : [] },
    sku: { in: ["pro-v1", "business-v1"] }, payments: { some: { status: "SUCCEEDED" } },
  };
}

export function paidSeoPeriod(now: Date) {
  return { resource: "seo-unlimited", period: { notIn: ["once", ""] }, revokedAt: null, startsAt: { lte: now }, expiresAt: { gt: now } };
}

const summary = {
  id: true, createdAt: true, status: true, sku: true, currency: true, amountMinor: true,
  billingPeriod: true, subscriptionId: true, subscriptionStatus: true, merchantId: true,
  payments: { where: { OR: [{ refundedMinor: { gt: 0 } }, { refunds: { some: { status: "PENDING" } } }] },
    orderBy: { periodNumber: "desc" }, select: { periodNumber: true, refundedMinor: true,
      refunds: { where: { status: "PENDING" }, select: { amountMinor: true } } } },
  entitlements: { where: { resource: "seo-unlimited", revokedAt: null }, orderBy: { expiresAt: "desc" },
    take: 1, select: { expiresAt: true } },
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

export async function grantsFor(userId: string) {
  const now = new Date();
  return db.entitlement.findMany({
    where: {
      order: { userId, environment, status: "PAID", payments: { some: { status: "SUCCEEDED" } } },
      resource: { not: "seo-unlimited" }, revokedAt: null, startsAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    select: { id: true, resource: true, version: true, expiresAt: true, orderId: true, order: { select: { merchantId: true, sku: true } } },
    orderBy: { id: "desc" },
  });
}
