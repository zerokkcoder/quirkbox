import { isDeepStrictEqual } from "node:util";
import type { Order, PaidPlan } from "@prisma/client";

// Never edit a sold edition. Add a new one and retain these definitions for old orders.
export const proBundle = {
  sku: "pro-v1", version: "0.1.0",
  resources: ["snow", "cherry-blossoms", "confetti", "star-trail", "fireworks", "glass-rain"],
};

const hosted = { version: proBundle.version, resources: proBundle.resources, seo: "seo-unlimited", hosting: true };
const originalEditions = [
  { ...hosted, id: "pro-hosted-v1", sku: proBundle.sku, period: "days30", days: 30, domains: 1, clientSites: false },
  { ...hosted, id: "business-hosted-v1", sku: "business-v1", period: "days365", days: 365, domains: 3, clientSites: true },
];

export const lifetime = { ...hosted, id: "all-access-v1", sku: "all-access-v1", period: "lifetime",
  days: null, domains: null, clientSites: true, allAccess: true };
export const editions = [...originalEditions, lifetime];

export function planBenefits(sku: string, plan: Pick<PaidPlan, "period" | "domains" | "clientSites" | "hosting" | "effects" | "seoScans">) {
  return editions.find(b => b.sku === sku && b.period === plan.period && plan.effects && plan.seoScans === null &&
    b.hosting === plan.hosting && b.domains === plan.domains && b.clientSites === plan.clientSites);
}

type Purchased = Pick<Order, "sku" | "billingPeriod" | "benefitSnapshot">;

export function orderBenefits(order: Purchased) {
  const candidates = order.benefitSnapshot === null ? originalEditions : editions;
  return candidates.find(b => b.sku === order.sku && b.period === order.billingPeriod &&
    (order.benefitSnapshot === null || isDeepStrictEqual(b, order.benefitSnapshot)));
}

export function matchesBenefits(order: Purchased, meta: { version?: unknown; benefitId?: unknown }) {
  const benefits = orderBenefits(order);
  return benefits && meta.version === benefits.version &&
    meta.benefitId === (order.benefitSnapshot === null ? undefined : benefits.id);
}
