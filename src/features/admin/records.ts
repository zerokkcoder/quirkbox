import { plans, trialLimit } from "../../config/plans.ts";
import { effects } from "../effects/catalog.ts";
import { getMessages } from "@/lib/i18n";
import { db } from "../../lib/db.ts";

import { OrderStatus } from "@prisma/client";
import type { View } from "./views";
export type { View } from "./views";

export async function overview() {
  const now = new Date();
  const [users, sessions, pro, scans] = await Promise.all([
    db.user.count(),
    db.session.count({ where: { expiresAt: { gt: now } } }),
    db.seoQuota.count({ where: {
      userId: { not: null }, grants: { some: { revokedAt: null, expiresAt: { gt: now } } },
    } }),
    db.seoUsage.count({ where: { createdAt: { gte: new Date(Date.now() - 86400000) } } }),
  ]);
  return { users, sessions, pro, scans };
}

export async function records(view: Exclude<View, "dashboard">, query: string, page: number) {
  const limit = 12;
  const paging = { skip: page * limit, take: limit + 1 };
  const filter = query ? { OR: [{ reference: query }, { user: { email: query } }, { userId: query }] } : {};
  const now = new Date();
  const newest = { id: "desc" } as const;
  async function fetchRows() {
    switch (view) {
      case "orders": {
        const labels = getMessages("zh").commerce;
        const status = Object.values(OrderStatus).find(s => labels[s] === query || s === query.toUpperCase());
        return (await db.order.findMany({
          ...paging, orderBy: [{ createdAt: "desc" }, newest],
          where: query ? { OR: [
            { id: query }, { userId: query }, { user: { email: query } }, ...(status ? [{ status }] : []),
            { payments: { some: { OR: [{ providerId: query }, { paymentRequestId: query }] } } },
          ] } : {},
          select: {
            id: true, createdAt: true, environment: true, sku: true, status: true, currency: true, amountMinor: true,
            user: { select: { email: true } },
            payments: { orderBy: { createdAt: "desc" }, select: {
              providerId: true, paymentRequestId: true, status: true,
              _count: { select: { events: true, refunds: true, disputes: true } },
            } },
          },
        })).map(item => ({ kind: "order" as const, ...item, statusLabel: labels[item.status] }));
      }
      case "effects":
        return effects.filter(item => item.name.zh.includes(query) || item.slug.includes(query))
          .slice(paging.skip, paging.skip + paging.take).map(item => ({ kind: "effect" as const, ...item }));
      case "plans": {
        const copy = getMessages("zh").pricing;
        return plans.filter(item => item.name.toLowerCase().includes(query.toLowerCase()) || copy[item.billing].includes(query))
          .slice(paging.skip, paging.skip + paging.take).map(item => ({
            kind: "plan" as const, name: item.name === "Free" ? "免费版" : item.name,
            billing: copy[item.billing], status: item.billing === "free" ? copy.live : copy.planned,
            features: item.features.map(key => copy.features[key].replace("{count}", String(trialLimit))),
          }));
      }
      case "admins":
        return (await db.adminUser.findMany({
          ...paging, orderBy: [{ createdAt: "desc" }, newest], where: query ? { username: query } : {},
          select: { id: true, username: true, superAdmin: true, disabled: true, mustChange: true, createdAt: true },
        })).map(item => ({ kind: "admin" as const, ...item }));
      case "audit":
        return (await db.adminAudit.findMany({
          ...paging, orderBy: newest, where: query ? { OR: [{ reference: query }, { actorId: query }] } : {},
        })).map(item => ({ kind: "audit" as const, ...item }));
      case "usage":
        return (await db.seoUsage.findMany({
          ...paging, orderBy: newest, where: { quota: filter },
          select: { createdAt: true, reference: true, pro: true, grantId: true },
        })).map(item => ({ kind: "usage" as const, ...item }));
      case "grants":
        return (await db.seoGrant.findMany({
          ...paging, orderBy: newest, where: { quota: filter },
        })).map(item => ({ kind: "grant" as const, ...item }));
      default:
        return (await db.seoQuota.findMany({
          ...paging, orderBy: view === "guests" ? [{ expiresAt: "desc" }, { reference: "desc" }] :
            [{ user: { createdAt: "desc" } }, { reference: "desc" }],
          where: { ...filter, ...(view === "guests" ? { userId: null, claimedAt: null, expiresAt: { gt: now } } : { userId: { not: null } }) },
          select: {
            reference: true, used: true, expiresAt: true,
            user: { select: { email: true, id: true, createdAt: true, _count: { select: { sessions: { where: { expiresAt: { gt: now } } } } } } },
            grants: { where: { revokedAt: null, expiresAt: { gt: now } }, orderBy: [{ expiresAt: "desc" }, newest],
              take: 1, select: { id: true, expiresAt: true } },
          },
        })).map(item => ({ kind: "quota" as const, ...item }));
    }
  }
  const rows = await fetchRows();
  return { rows: rows.slice(0, limit), more: rows.length > limit };
}
