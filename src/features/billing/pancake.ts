import { db } from "../../lib/db.ts";
import { createPrivateKey } from "node:crypto";
import { WaffoPancake, type TaxCategory } from "@waffo/pancake-ts";

// Historical orders must keep this exact bundle even after the gallery changes.
export const proBundle = {
  sku: "pro-v1", version: "0.1.0",
  resources: ["snow", "cherry-blossoms", "confetti", "star-trail", "fireworks", "glass-rain"],
};

export const storeId = process.env.WAFFO_STORE_ID?.trim();

function merchant() {
  const merchantId = process.env.WAFFO_MERCHANT_ID?.trim();
  if (storeId !== "STO_14zmvV0Fbo5KTNi9GOo3DJ" || !merchantId || !/^MER_[a-zA-Z0-9]{22}$/.test(merchantId)) return null;
  return merchantId;
}

export function sandboxMerchant() {
  return process.env.NODE_ENV !== "production" && process.env.WAFFO_ENV === "test" ? merchant() : null;
}

export function transactionScope() {
  const test = sandboxMerchant();
  if (test) return { merchantId: test, environment: "SANDBOX" as const };
  if (process.env.NODE_ENV === "production" && process.env.WAFFO_ENV === "production" &&
    process.env.WAFFO_LIVE_PROCESSING_ENABLED === "true") {
    const merchantId = merchant();
    if (merchantId) return { merchantId, environment: "LIVE" as const };
  }
  return null;
}

// The first sandbox checkout accepts only a single explicitly configured USD price.
export function cents(value: unknown) {
  if (typeof value !== "string" || !/^(0|[1-9]\d{0,7})(\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return amount > 0 && amount <= 4294967295 ? amount : null;
}

export async function transactionOffer(sku = proBundle.sku) {
  const scope = transactionScope();
  if (!scope) return null;
  const name = sku === proBundle.sku ? "Pro" : sku === "business-v1" ? "Business" : null;
  if (!name) return null;
  const plan = await db.paidPlan.findUnique({ where: { name } });
  if (!plan?.productId || !plan.effects || plan.syncState !== "synced" ||
    plan.period !== (name === "Pro" ? "monthly" : "yearly")) return null;
  if (scope.environment === "LIVE" && (plan.liveState !== "active" || !plan.checkedAt || plan.differences)) return null;
  return { ...scope, productId: plan.productId, amountMinor: plan.amountMinor, period: plan.period,
    active: plan.remoteState === "active", sku, planId: plan.id, planRevision: plan.revision, version: proBundle.version, currency: "USD" };
}

export type Offer = NonNullable<Awaited<ReturnType<typeof transactionOffer>>>;

export function merchantKey(value: string | undefined) {
  const input = value?.trim().replaceAll("\\n", "\n");
  if (!input) return null;
  try {
    const key = input.includes("BEGIN") ? createPrivateKey(input)
      : createPrivateKey({ key: Buffer.from(input, "base64"), type: "pkcs8", format: "der" });
    return key.asymmetricKeyType === "rsa" ? key.export({ type: "pkcs8", format: "pem" }).toString() : null;
  } catch {
    return null;
  }
}

export function sandboxClient() {
  return client(sandboxMerchant(), process.env.WAFFO_PRIVATE_KEY, "test");
}

export function catalogClient(environment: "test" | "prod") {
  const production = process.env.WAFFO_ENV === "production";
  if (!production && (!sandboxMerchant() || environment === "prod")) return null;
  return client(merchant(), environment === "prod" ? process.env.WAFFO_PROD_PRIVATE_KEY : process.env.WAFFO_PRIVATE_KEY, environment);
}

function client(merchantId: string | null, key: string | undefined, environment?: "test" | "prod") {
  const privateKey = merchantKey(key);
  if (!merchantId || !privateKey) return null;
  if (environment === "prod" && privateKey === merchantKey(process.env.WAFFO_PRIVATE_KEY)) return null;
  try {
    return new WaffoPancake({
      merchantId, privateKey,
      fetch: async (url, init) => {
        const response = await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(10000), cache: "no-store" });
        const actual = response.headers.get("x-waffo-environment");
        // Buyer actions use the verified session token and can omit the merchant response header.
        const headers = new Headers(init?.headers);
        const buyerAction = actual === null && headers.get("authorization")?.startsWith("Bearer ") &&
          headers.get("x-environment") === environment &&
          /^https:\/\/api\.waffo\.ai\/v1\/actions\/subscription-order\/(cancel|reactivate)-order$/.test(String(url));
        if (environment && actual !== environment && !buyerAction) throw Error("Wrong Waffo environment");
        return response;
      },
    });
  } catch {
    return null;
  }
}

export async function checkStore(client: WaffoPancake, offer: Offer | null) {
  const result = await client.graphql.query<{ stores: { id: string; name: string; prodEnabled: boolean }[] }>({
    query: "query { stores { id name prodEnabled } }",
  });
  if (result.errors?.length || !result.data?.stores.some(s => s.id === storeId && s.name === "StarRudder" &&
    (offer?.environment !== "LIVE" || s.prodEnabled === true))) return false;
  if (!offer) return true;
  const product = await client.graphql.query<{
    subscriptionProduct: { id: string; storeId: string; billingPeriod: string; status: string; metadata: string | Record<string, unknown>; prices: { currency: string; priceInfo: { amount: string; trialAmount?: string; taxCategory: TaxCategory } }[] };
  }>({
    query: "query ($id: String!) { subscriptionProduct(id: $id) { id storeId billingPeriod status metadata prices { currency priceInfo { amount trialAmount taxCategory } } } }",
    variables: { id: offer.productId },
  });
  const item = product.data?.subscriptionProduct;
  const metadata = typeof item?.metadata === "string" ? JSON.parse(item.metadata) : item?.metadata;
  return !product.errors?.length && item?.id === offer.productId && item.storeId === storeId && item.billingPeriod === offer.period && (item.status === "active") === offer.active &&
    metadata?.planId === offer.planId && metadata?.revision === String(offer.planRevision) && !metadata.trialDays &&
    item.prices.length === 1 && item.prices[0].priceInfo.trialAmount == null && item.prices[0].currency === offer.currency &&
    cents(item.prices[0].priceInfo.amount) === offer.amountMinor && item.prices[0].priceInfo;
}
