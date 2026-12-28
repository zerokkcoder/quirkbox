import { db } from "../../lib/db.ts";
import { siteConfig } from "../../config/site.ts";
import { checkoutSeconds, reconcile } from "./reconcile.ts";
import { TaxCategory } from "@waffo/pancake-ts";
import { catalogClient, checkStore, proBundle, transactionScope, type Offer } from "./pancake.ts";

export function checkoutEnabled() {
  const scope = transactionScope();
  if (!scope) return false;
  if (scope.environment === "SANDBOX") return process.env.SUBSCRIPTION_CHECKOUT_ENABLED !== "false";
  return process.env.SUBSCRIPTION_CHECKOUT_ENABLED === "true" && process.env.EFFECT_HOSTING_ENABLED === "true" &&
    !process.env.WAFFO_WEBHOOK_PUBLIC_KEY && process.env.NEXT_PUBLIC_SITE_URL === "https://starrudder.cc" && !!catalogClient("prod");
}

export function checkoutAmount(offer: Offer, userId: string) {
  return offer.environment === "LIVE" && offer.sku === proBundle.sku && offer.period === "monthly" &&
    offer.currency === "USD" && userId && userId === process.env.WAFFO_PRO_TEST_USER_ID ? 100 : offer.amountMinor;
}

export function renewalQuote(offer: Offer, userId: string) {
  return [offer.environment, offer.sku, offer.productId, offer.planRevision, offer.currency,
    checkoutAmount(offer, userId), offer.period, siteConfig.termsVersion].join("/");
}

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
    const paid = await tx.order.findFirst({ where: { ...where, status: { in: ["PAID", "REFUNDED"] },
      OR: [{ subscriptionStatus: null }, { subscriptionStatus: { not: "canceled" } },
        { entitlements: { some: { revokedAt: null, expiresAt: { gt: new Date() } } } }],
    } });
    if (paid) return { orderId: paid.id };
    const existing = await tx.order.findFirst({
      where: { ...where, status: { in: ["PENDING", "REFUNDING", "DISPUTED"] } },
      include: { payments: { take: 1, orderBy: { createdAt: "desc" } } },
    });
    if (existing) {
      const payment = existing.payments[0];
      if (existing.status !== "PENDING" || payment?.status !== "PENDING" ||
        existing.subscriptionId || existing.termsVersion !== siteConfig.termsVersion || existing.planRevision !== offer.planRevision || existing.priceVersion !== productId ||
        existing.amountMinor !== amountMinor || existing.currency !== currency ||
        Date.now() - existing.createdAt.getTime() >= checkoutSeconds * 1000) return { orderId: existing.id };
      return { orderId: existing.id, requestId: payment.paymentRequestId };
    }
    const order = await tx.order.create({ data: {
      ...where, checkoutLocale: new URL(returnUrl).pathname.startsWith("/zh/") ? "zh" : "en",
      nextCheckAt: new Date(Date.now() + checkoutSeconds * 1000), planId: offer.planId, planRevision: offer.planRevision, termsVersion: siteConfig.termsVersion, priceVersion: productId, amountMinor, currency,
      payments: { create: { periodNumber: 1 } },
    }, include: { payments: true } });
    return { orderId: order.id, requestId: order.payments[0].paymentRequestId };
  });

  const { orderId, requestId } = attempt;
  if (!requestId) return { orderId };
  const result = await client.checkout.authenticated.create({
    productId, currency, priceSnapshot, buyerIdentity: userId, orderMerchantExternalId: orderId,
    successUrl: returnUrl + "?order=" + orderId, expiresInSeconds: checkoutSeconds,
    metadata: { requestId, sku, version, productId, planId: offer.planId, revision: String(offer.planRevision) },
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
