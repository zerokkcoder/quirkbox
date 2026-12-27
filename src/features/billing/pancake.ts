import { db } from "../../lib/db.ts";
import { createPrivateKey } from "node:crypto";
import { WaffoPancake } from "@waffo/pancake-ts";

// Historical orders must keep this exact bundle even after the gallery changes.
export const proBundle = {
  sku: "pro-v1", version: "0.1.0",
  resources: ["snow", "cherry-blossoms", "confetti", "star-trail", "fireworks", "glass-rain"],
};

export const storeId = process.env.WAFFO_STORE_ID?.trim();

export function sandboxMerchant() {
  const merchantId = process.env.WAFFO_MERCHANT_ID?.trim();
  if (process.env.NODE_ENV === "production" || process.env.WAFFO_ENV !== "test" ||
    storeId !== "STO_14zmvV0Fbo5KTNi9GOo3DJ" || !merchantId || !/^MER_[a-zA-Z0-9]{22}$/.test(merchantId)) return null;
  return merchantId;
}

// The first sandbox checkout accepts only a single explicitly configured USD price.
export function cents(value: unknown) {
  if (typeof value !== "string" || !/^(0|[1-9]\d{0,7})(\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return amount > 0 && amount <= 4294967295 ? amount : null;
}

export async function sandboxOffer() {
  const merchantId = sandboxMerchant();
  if (!merchantId) return null;
  const plan = await db.paidPlan.findUnique({ where: { name: "Pro" } });
  if (!plan?.productId || plan.syncState !== "synced") return null;
  return { merchantId, productId: plan.productId, amountMinor: plan.amountMinor, period: plan.period,
    active: plan.remoteState === "active", sku: proBundle.sku, version: proBundle.version, currency: "USD" };
}

export type Offer = NonNullable<Awaited<ReturnType<typeof sandboxOffer>>>;

export function merchantKey() {
  const input = process.env.WAFFO_PRIVATE_KEY?.trim().replaceAll("\\n", "\n");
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
  const merchantId = sandboxMerchant();
  const privateKey = merchantKey();
  if (!merchantId || !privateKey) return null;
  try {
    return new WaffoPancake({
      merchantId, privateKey,
      fetch: (url, init) => fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(10000), cache: "no-store" }),
    });
  } catch {
    return null;
  }
}

export async function checkStore(client: WaffoPancake, offer: Offer | null) {
  const result = await client.graphql.query<{ stores: { id: string; name: string }[] }>({
    query: "query { stores { id name } }",
  });
  if (result.errors?.length || !result.data?.stores.some(s => s.id === storeId && s.name === "StarRudder")) return false;
  if (!offer) return true;
  const product = await client.graphql.query<{
    subscriptionProduct: { id: string; storeId: string; billingPeriod: string; status: string; prices: { currency: string; priceInfo: { amount: string } }[] };
  }>({
    query: "query ($id: String!) { subscriptionProduct(id: $id) { id storeId billingPeriod status prices { currency priceInfo { amount } } } }",
    variables: { id: offer.productId },
  });
  const item = product.data?.subscriptionProduct;
  return !product.errors?.length && item?.id === offer.productId && item.storeId === storeId && item.billingPeriod === offer.period && (item.status === "active") === offer.active &&
    item.prices.some(p => p.currency === offer.currency && cents(p.priceInfo.amount) === offer.amountMinor);
}
