import type { Prisma } from "@prisma/client";
import { db } from "../../lib/db.ts";
import { siteConfig } from "../../config/site.ts";
import { checkoutSeconds, reconcile } from "./reconcile.ts";
import { orderBenefits } from "./benefits.ts";
import { grantsFor } from "./orders.ts";
import { TaxCategory } from "@waffo/pancake-ts";
import { catalogClient, checkStore, proBundle, transactionOffer, transactionScope, type Offer } from "./pancake.ts";

export function checkoutEnabled() {
  const scope = transactionScope();
  if (!scope) return false;
  if (scope.environment === "SANDBOX") return process.env.CHECKOUT_ENABLED !== "false";
  return process.env.CHECKOUT_ENABLED === "true" && process.env.EFFECT_HOSTING_ENABLED === "true" &&
    !process.env.WAFFO_WEBHOOK_PUBLIC_KEY && process.env.NEXT_PUBLIC_SITE_URL === "https://starrudder.cc" && !!catalogClient("prod");
}

export function checkoutAmount(offer: Offer, userId: string) {
  return offer.environment === "LIVE" && offer.sku === proBundle.sku && offer.period === "days30" &&
    offer.currency === "USD" && userId && userId === process.env.WAFFO_PRO_TEST_USER_ID ? 100 : offer.amountMinor;
}

export function purchaseQuote(offer: Offer, userId: string) {
  return [offer.environment, offer.sku, offer.productId, offer.planRevision, offer.currency,
    checkoutAmount(offer, userId), offer.period, offer.benefits.id, siteConfig.termsVersion].join("/");
}

// Read the same blocking orders again under the buyer lock before creating a payment.
async function existingPurchase(tx: Prisma.TransactionClient, userId: string, offer: Offer) {
  const { environment, merchantId, sku, period: billingPeriod } = offer;
  const where = { environment, merchantId, userId, sku, billingPeriod };
  const now = new Date();
  const paid = await tx.order.findFirst({
    where: { ...where, status: "PAID", OR: [
      { entitlements: { some: { revokedAt: null, expiresAt: { gt: now } } } },
      { payments: { some: { status: "SUCCEEDED", periodEnd: { gt: now } } } },
    ] },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (paid) return { kind: "paid", orderId: paid.id } as const;
  const existing = await tx.order.findFirst({
    where: { ...where, status: { in: ["PENDING", "REFUNDING", "DISPUTED"] } },
    orderBy: { createdAt: "desc" },
    include: { payments: { take: 1, orderBy: { createdAt: "desc" } } },
  });
  if (!existing) return null;
  const orderId = existing.id;
  const payment = existing.payments[0];
  if (existing.status === "PENDING" && Date.now() - existing.createdAt.getTime() >= checkoutSeconds * 1000) {
    return { kind: "checkRetry", orderId } as const;
  }
  if (existing.status !== "PENDING" || payment?.status !== "PENDING" || existing.providerOrderId ||
      existing.termsVersion !== siteConfig.termsVersion || existing.planRevision !== offer.planRevision ||
      existing.priceVersion !== offer.productId || existing.amountMinor !== checkoutAmount(offer, userId) ||
      existing.currency !== offer.currency || orderBenefits(existing)?.id !== offer.benefits.id) return { kind: "review", orderId } as const;
  return { kind: "resume", orderId, requestId: payment.paymentRequestId, legacy: existing.benefitSnapshot === null } as const;
}

export async function purchaseChoices(userId: string) {
  return Promise.all([proBundle.sku, "business-v1"].map(async sku => {
    const offer = await transactionOffer(sku);
    if (!offer?.active) return null;
    const existing = await existingPurchase(db, userId, offer);
    if (existing) {
      const kind = existing.kind === "paid"
        ? (await grantsFor(userId, existing.orderId)).length ? "owned" : "review"
        : existing.kind;
      return { offer, kind, orderId: existing.orderId } as const;
    }
    const latest = await db.order.findFirst({
      where: { userId, merchantId: offer.merchantId, environment: offer.environment, sku, billingPeriod: offer.period },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { status: true },
    });
    return { offer, kind: latest?.status === "FAILED" ? "retry" : "buy" } as const;
  }));
}

export type PurchaseKind = NonNullable<Awaited<ReturnType<typeof purchaseChoices>>[number]>["kind"];

export async function checkout(offer: Offer, userId: string, returnUrl: string) {
  if (!checkoutEnabled()) throw Error("Checkout paused");
  const { merchantId, sku, version, currency, productId } = offer;
  const scope = transactionScope();
  if (!scope || scope.environment !== offer.environment || scope.merchantId !== merchantId || !offer.active) throw Error("Invalid merchant or offer");
  if (scope.environment === "LIVE" &&
    !["https://starrudder.cc/checkout/result", "https://starrudder.cc/zh/checkout/result"].includes(returnUrl)) throw Error("Live checkout unavailable");
  const client = catalogClient(scope.environment === "LIVE" ? "prod" : "test");
  const priceInfo = client && await checkStore(client, offer);
  if (!client || !priceInfo || priceInfo === true) throw Error("Product mismatch");
  // Verify the public catalog first. Only the buyer's order and checkout session use the override.
  const amountMinor = checkoutAmount(offer, userId);
  const priceSnapshot = amountMinor === offer.amountMinor ? undefined :
    { amount: (amountMinor / 100).toFixed(2), taxCategory: priceInfo.taxCategory };
  if (priceSnapshot && !Object.values(TaxCategory).includes(priceSnapshot.taxCategory)) throw Error("Invalid tax category");
  const where = { ...scope, userId, sku, billingPeriod: offer.period };
  const expired = await db.order.findFirst({ where: { ...where, status: "PENDING",
    createdAt: { lte: new Date(Date.now() - checkoutSeconds * 1000) } }, select: { id: true } });
  if (expired && await reconcile(expired.id, "checkout") !== "orderClosed") return { orderId: expired.id };

  const attempt = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM User WHERE id = ${userId} FOR UPDATE`;
    const existing = await existingPurchase(tx, userId, offer);
    if (existing) return { orderId: existing.orderId, requestId: existing.kind === "resume" ? existing.requestId : undefined,
      legacy: existing.kind === "resume" && existing.legacy };
    const order = await tx.order.create({ data: {
      ...where, benefitSnapshot: offer.benefits, checkoutLocale: new URL(returnUrl).pathname.startsWith("/zh/") ? "zh" : "en",
      nextCheckAt: new Date(Date.now() + checkoutSeconds * 1000), planId: offer.planId, planRevision: offer.planRevision, termsVersion: siteConfig.termsVersion, priceVersion: productId, amountMinor, currency,
      payments: { create: { periodNumber: 1 } },
    }, include: { payments: true } });
    return { orderId: order.id, requestId: order.payments[0].paymentRequestId, legacy: false };
  });

  const { orderId, requestId } = attempt;
  if (!requestId) return { orderId };
  const result = await client.checkout.authenticated.create({
    productId, currency, priceSnapshot, buyerIdentity: userId, orderMerchantExternalId: orderId,
    successUrl: returnUrl + "?order=" + orderId, expiresInSeconds: checkoutSeconds,
    metadata: { requestId, sku, version, ...(attempt.legacy ? {} : { benefitId: offer.benefits.id }), productId, planId: offer.planId, revision: String(offer.planRevision) },
  }, { idempotencyKey: requestId });
  const url = new URL(result.checkoutUrl);
  const hosted = url.origin === "https://checkout.waffo.ai" ||
    (url.origin === "https://pancake.waffo.ai" && /^\/store\/[\w-]+\/checkout\/cs_[\w-]+$/.test(url.pathname));
  if (!hosted || url.username || url.password ||
    !/^cs_[a-zA-Z0-9-]+$/.test(result.sessionId) || !url.pathname.endsWith("/checkout/" + result.sessionId) ||
    !url.hash.startsWith("#token=") || !result.token || url.hash !== "#token=" + result.token ||
    !(Date.parse(result.expiresAt) > Date.now())) throw Error("Invalid session");
  return { orderId, checkoutUrl: url.href };
}
