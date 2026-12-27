import { db } from "../../lib/db.ts";

const environment = process.env.NODE_ENV === "production" ? "LIVE" : "SANDBOX";
const summary = { id: true, createdAt: true, status: true, sku: true, currency: true, amountMinor: true } as const;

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
      revokedAt: null, startsAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    select: { id: true, resource: true, version: true, expiresAt: true, orderId: true },
    orderBy: { id: "desc" },
  });
}
