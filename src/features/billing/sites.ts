import { Resolver } from "node:dns/promises";
import { isIP } from "node:net";
import { domainToASCII } from "node:url";
import { db } from "../../lib/db.ts";
import { grantsFor, paidSeoOrder } from "./orders.ts";
import { proBundle } from "./pancake.ts";

export const hostingEnabled = () => process.env.EFFECT_HOSTING_ENABLED !== "false";

export function siteDomain(value: unknown) {
  if (typeof value !== "string") return null;
  const input = value.trim().replace(/^https?:\/\//i, "").replace(/\/$/, "");
  if (!input || /[\s@:%/?#\\]/.test(input)) return null;
  const host = domainToASCII(input).toLowerCase().replace(/\.$/, "");
  if (host.length > 240 || isIP(host) || !host.includes(".") || /\.(local|localhost|internal)$/.test(host)) return null;
  return host.split(".").every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) ? host : null;
}

export function hostedGrant(grant: Awaited<ReturnType<typeof grantsFor>>[number]) {
  const { order } = grant;
  return grant.expiresAt && order.merchantId && order.merchantId === process.env.WAFFO_MERCHANT_ID?.trim() &&
    ((order.sku === proBundle.sku && order.billingPeriod === "monthly") ||
      (order.sku === "business-v1" && order.billingPeriod === "yearly")) &&
    grant.version === proBundle.version && proBundle.resources.includes(grant.resource);
}

export async function sitePlans(userId: string, orderId?: string) {
  const plans = new Map<string, { id: string; name: string; limit: number; expiresAt: Date; effects: string[] }>();
  for (const grant of await grantsFor(userId, orderId)) {
    const { order } = grant;
    const business = order.sku === "business-v1";
    if (!grant.expiresAt || !hostedGrant(grant)) continue;
    const current = plans.get(grant.orderId);
    if (current) current.effects.push(grant.resource);
    else plans.set(grant.orderId, { effects: [grant.resource], id: grant.orderId, name: business ? "Business" : "Pro",
      limit: business ? 3 : 1, expiresAt: grant.expiresAt });
  }
  const sites = await db.effectSite.findMany({ where: { orderId: { in: [...plans.keys()] } }, orderBy: { slot: "asc" },
    include: { releases: { orderBy: { revision: "desc" }, take: 2 } } });
  return Array.from(plans.values(), plan => ({ ...plan, sites: sites.filter(site => site.orderId === plan.id) }));
}

export async function expiredSitePlans(userId: string) {
  const now = new Date();
  const orders = await db.order.findMany({
    where: { ...paidSeoOrder(), userId, OR: [
      { sku: proBundle.sku, billingPeriod: "monthly" }, { sku: "business-v1", billingPeriod: "yearly" },
    ], payments: { some: { status: "SUCCEEDED", periodEnd: { lte: now } },
      none: { status: "SUCCEEDED", periodEnd: { gt: now } } } },
    select: {
      id: true, sku: true, amountMinor: true, subscriptionStatus: true,
      payments: { where: { status: "SUCCEEDED" }, orderBy: { periodNumber: "desc" }, take: 1,
        select: { periodNumber: true, periodStart: true, periodEnd: true, refundedMinor: true } },
      entitlements: { where: { resource: { in: proBundle.resources }, revokedAt: null, expiresAt: { lte: now } },
        orderBy: { expiresAt: "desc" }, take: 1, select: { period: true, startsAt: true, expiresAt: true } },
      sites: { orderBy: { slot: "asc" }, select: { domain: true,
        releases: { orderBy: { revision: "desc" }, take: 1, select: { revision: true, effect: true } } } },
    },
  });
  return orders.flatMap(order => {
    const [payment] = order.payments;
    const [grant] = order.entitlements;
    if (!payment?.periodNumber || !grant?.expiresAt || payment.refundedMinor >= order.amountMinor ||
      grant.period !== String(payment.periodNumber) || +grant.startsAt !== payment.periodStart?.getTime() ||
      +grant.expiresAt !== payment.periodEnd?.getTime()) return [];
    return [{ id: order.id, name: order.sku === proBundle.sku ? "Pro" : "Business", expiresAt: grant.expiresAt,
      status: order.subscriptionStatus, sites: order.sites }];
  }).sort((a, b) => +b.expiresAt - +a.expiresAt);
}

export async function verifySite(site: { key: string; domain: string }, resolver = new Resolver({ timeout: 3000, tries: 1 })) {
  const records = await resolver.resolveTxt("_starrudder." + site.domain + ".").catch(error => {
    if (["ENODATA", "ENOTFOUND"].includes(error.code)) return [];
    throw error;
  });
  if (!records.some(parts => parts.join("") === "starrudder=" + site.key)) return false;
  return (await db.effectSite.updateMany({ where: { key: site.key, domain: site.domain }, data: { verifiedAt: new Date() } })).count === 1;
}
