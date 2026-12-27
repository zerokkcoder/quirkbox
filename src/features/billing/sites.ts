import { Resolver } from "node:dns/promises";
import { isIP } from "node:net";
import { domainToASCII } from "node:url";
import { db } from "../../lib/db.ts";
import { grantsFor } from "./orders.ts";
import { proBundle } from "./pancake.ts";

export function siteDomain(value: unknown) {
  if (typeof value !== "string") return null;
  const input = value.trim().replace(/^https?:\/\//i, "").replace(/\/$/, "");
  if (!input || /[\s@:%/?#\\]/.test(input)) return null;
  const host = domainToASCII(input).toLowerCase().replace(/\.$/, "");
  if (host.length > 240 || isIP(host) || !host.includes(".") || /\.(local|localhost|internal)$/.test(host)) return null;
  return host.split(".").every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) ? host : null;
}

export async function sitePlans(userId: string, orderId?: string) {
  const plans = new Map<string, { id: string; name: string; limit: number; expiresAt: Date }>();
  for (const grant of await grantsFor(userId, orderId)) {
    const { order } = grant;
    const business = order.sku === "business-v1";
    if (!grant.expiresAt || !order.merchantId || order.merchantId !== process.env.WAFFO_MERCHANT_ID?.trim() ||
      (!business && order.sku !== proBundle.sku) || order.billingPeriod !== (business ? "yearly" : "monthly") ||
      grant.version !== proBundle.version || !proBundle.resources.includes(grant.resource)) continue;
    plans.set(grant.orderId, { id: grant.orderId, name: business ? "Business" : "Pro",
      limit: business ? 3 : 1, expiresAt: grant.expiresAt });
  }
  const sites = await db.effectSite.findMany({ where: { orderId: { in: [...plans.keys()] } }, orderBy: { slot: "asc" } });
  return Array.from(plans.values(), plan => ({ ...plan, sites: sites.filter(site => site.orderId === plan.id) }));
}

export async function verifySite(site: { key: string; domain: string }, resolver = new Resolver({ timeout: 3000, tries: 1 })) {
  const records = await resolver.resolveTxt("_starrudder." + site.domain + ".").catch(error => {
    if (["ENODATA", "ENOTFOUND"].includes(error.code)) return [];
    throw error;
  });
  if (!records.some(parts => parts.join("") === "starrudder=" + site.key)) return false;
  return (await db.effectSite.updateMany({ where: { key: site.key, domain: site.domain }, data: { verifiedAt: new Date() } })).count === 1;
}
