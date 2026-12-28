import { readFile } from "node:fs/promises";
import { BillingPeriod, TaxCategory, type WaffoPancake } from "@waffo/pancake-ts";
import type { PaidPlan } from "@prisma/client";
import { cents, catalogClient, storeId } from "./pancake.ts";

export const periodLabels = { monthly: "月订阅", yearly: "年订阅", quarterly: "季订阅", weekly: "周订阅" };

export function parsePlan(body: Record<string, unknown>) {
  const { name, period, description, benefits, productId } = body;
  const limit = (value: unknown) => value === "" || value === undefined ? null :
    typeof value === "string" && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : NaN;
  const domains = limit(body.domains);
  const seoScans = limit(body.seoScans);
  if ((typeof name === "string" && /^(pro|business)$/i.test(name.trim()) && seoScans !== null) ||
    Number.isNaN(domains) || Number.isNaN(seoScans) ||
    [body.effects, body.hosting, body.clientSites].some(v => v !== undefined && v !== "on") ||
    (!body.effects && (body.hosting || body.clientSites))) return null;
  const amountMinor = cents(body.amount);
  if (typeof name !== "string" || !name.trim() || name.length > 64 || /[\r\n]/.test(name) ||
    /^(free|免费版)$/i.test(name.trim()) || typeof period !== "string" || !Object.hasOwn(periodLabels, period) ||
    typeof description !== "string" || !description.trim() || description.length > 600 ||
    typeof benefits !== "string" || !benefits.trim() || benefits.length > 900 ||
    typeof productId !== "string" || (productId && !/^PROD_[a-zA-Z0-9]{22}$/.test(productId)) || !amountMinor) return null;
  return { domains, seoScans, effects: !!body.effects, hosting: !!body.hosting, clientSites: !!body.clientSites,
    name: name.trim(), period, amountMinor, description: description.trim(),
    benefits: benefits.split(/\r?\n/).map(s => s.trim()).filter(Boolean).join("\n"), productId: productId || null };
}

type Remote = {
  id: string; storeId: string; name: string; description: string; status: string; autoTranslate: boolean; billingPeriod: string;
  texts: { language: string; description: string | null; status: string }[];
  hasProdVersion: boolean; store: { prodEnabled: boolean };
  media: { type: string; url: string }[]; metadata: string | Record<string, unknown>; successUrl: string;
  prices: { currency: string; priceInfo: { amount: string; taxCategory: TaxCategory; trialAmount: string | null } }[];
};

async function readProduct(client: WaffoPancake, id: string) {
  const { data, errors } = await client.graphql.query<{ product: Remote }>({
    query: "query ($id: String!) { product: subscriptionProduct(id: $id) { id storeId name description status autoTranslate texts { language description status } hasProdVersion store { prodEnabled } media { type url } successUrl metadata billingPeriod prices { currency priceInfo { amount taxCategory trialAmount } } } }",
    variables: { id },
  });
  const item = data?.product;
  if (errors?.length || item?.id !== id || item.storeId !== storeId) throw Error("Wrong store or product");
  return item;
}

async function verifyStore(client: WaffoPancake) {
  const result = await client.graphql.query<{ stores: { id: string; prodEnabled: boolean }[] }>({
    query: "query { stores { id prodEnabled } }",
  });
  const store = result.data?.stores.find(s => s.id === storeId);
  if (result.errors?.length || !store) throw Error("Wrong store");
  return store;
}

function metadataOf(item: Remote) {
  return typeof item.metadata === "string" ? JSON.parse(item.metadata) : item.metadata;
}

function description(plan: PaidPlan) {
  return plan.description + "\n\n" + plan.benefits.split("\n").map(item => "- " + item).join("\n") +
    "\n\nSupport · huanggz0315@gmail.com";
}

const successUrl = "https://starrudder.cc/dashboard/orders";

async function productFields(plan: PaidPlan, current?: Remote) {
  const prices = current?.prices ?? [];
  const usd = prices.find(p => p.currency === "USD");
  if (current && (!usd || prices.length !== 1 || usd.priceInfo.trialAmount != null)) throw Error("Unsupported pricing");
  const billingPeriod = Object.values(BillingPeriod).find(p => p === plan.period);
  if (!billingPeriod) throw Error("Invalid billing period");
  const fields = {
    name: plan.name, billingPeriod, description: description(plan), successUrl,
    prices: { USD: { amount: (plan.amountMinor / 100).toFixed(2), taxCategory: usd?.priceInfo.taxCategory ?? TaxCategory.DigitalGoods } },
  };
  const metadata = current && metadataOf(current);
  if (metadata?.trialDays || (metadata?.planId && metadata.planId !== plan.id)) throw Error("Product already managed");
  const cover = plan.name === "Pro" || plan.name === "Business" ? plan.name.toLowerCase() : "plan";
  const media = current?.media?.length ? {} : { media: [{
    type: "image" as const, alt: "StarRudder • Website Effects & SEO Scan",
    url: "data:image/jpeg;base64," + (await readFile(`public/data/${cover}-cover.jpg`)).toString("base64"),
  }] };
  // SDK 0.30 forwards autoTranslate but omits it from the parameter types.
  return { ...fields, ...media, autoTranslate: true, metadata: { ...metadata, planId: plan.id, revision: String(plan.revision), platform: "StarRudder" } };
}

function chineseCopy(item: Remote) {
  const text = item.texts.find(t => t.language === "zh" && t.status === "ready")?.description;
  const [intro, ...lines] = text?.split(/\r?\n(?=- )/) ?? [];
  const benefits = lines.map(line => line.split(/\r?\n/)[0].slice(2).trim()).filter(Boolean);
  if (!intro || !benefits.length || ![intro, ...benefits].every(line => /\p{Script=Han}/u.test(line))) {
    return { descriptionZh: null, benefitsZh: null };
  }
  return { descriptionZh: intro.trim(), benefitsZh: benefits.join("\n") };
}

function differences(plan: PaidPlan, item: Remote) {
  const changes: string[] = [];
  const meta = metadataOf(item);
  if (meta?.planId !== plan.id || meta?.revision !== String(plan.revision)) changes.push("套餐版本");
  if (item.name !== plan.name) changes.push("名称");
  if (item.billingPeriod !== plan.period) changes.push("周期");
  const [price] = item.prices;
  if (item.prices.length !== 1 || price.currency !== "USD" || cents(price.priceInfo.amount) !== plan.amountMinor) changes.push("价格");
  if (meta?.trialDays || price?.priceInfo.trialAmount != null) changes.push("试用");
  if (item.description !== description(plan)) changes.push("描述与权益");
  if (!item.autoTranslate) changes.push("自动翻译");
  if (!item.media.length) changes.push("封面");
  if (item.successUrl !== successUrl) changes.push("回跳地址");
  return changes;
}

export async function syncPlan(plan: PaidPlan) {
  const test = catalogClient("test");
  if (!test || !storeId) throw Error("Test configuration unavailable");
  const current = plan.productId ? await readProduct(test, plan.productId) : undefined;
  if (!current) await verifyStore(test);
  const fields = await productFields(plan, current);
  const options = { idempotencyKey: plan.id + "-" + plan.revision };
  const { product } = current
    ? await test.subscriptionProducts.update({ ...fields, id: current.id }, options)
    : await test.subscriptionProducts.create({ ...fields, storeId }, options);
  if (!/^PROD_[a-zA-Z0-9]{22}$/.test(product.id) || (current && current.id !== product.id)) throw Error("Wrong ID");
  let saved = await readProduct(test, product.id);
  if (saved.autoTranslate === false) {
    const settings = { id: product.id, autoTranslate: true };
    await test.subscriptionProducts.update(settings, { idempotencyKey: options.idempotencyKey + "-translate" });
    saved = await readProduct(test, product.id);
  }
  if (differences(plan, saved).length) throw Error("Verify product");
  return { ...chineseCopy(saved), productId: saved.id, remoteState: saved.status, syncState: "synced" };
}

export async function checkPlan(plan: PaidPlan, publish = false) {
  const test = catalogClient("test");
  const live = catalogClient("prod");
  const id = plan.productId;
  if (!test || !id) throw Error("Missing binding");
  const item = await readProduct(test, id);
  if (typeof item.hasProdVersion !== "boolean" || typeof item.store?.prodEnabled !== "boolean") throw Error("Missing version or permission status");
  const changes = differences(plan, item);
  const result = {
    ...chineseCopy(item), remoteState: item.status, syncState: changes.length ? "review" : "synced",
    checkedAt: new Date(), differences: changes.length ? "测试差异 · " + changes.join("、") : null,
  };
  if (publish && (plan.syncState !== "synced" || changes.length || item.status !== "active" ||
    item.hasProdVersion !== false || !item.store.prodEnabled || !live)) throw Error("Cannot publish");
  if (!item.store.prodEnabled) return { ...result, liveState: "blocked" };
  if (!item.hasProdVersion) {
    if (!live) return { ...result, liveState: "noKey" };
    if ((await verifyStore(live)).prodEnabled !== true) throw Error("Production unavailable");
    if (!publish) return { ...result, liveState: "ready" };
    const response = await live.subscriptionProducts.publish({ id }, { idempotencyKey: "publish-" + id });
    if (response.product.id !== id) throw Error("Wrong published product");
  }
  if (!live) return { ...result, liveState: "unverified" };
  const actual = await readProduct(live, id);
  if (actual.store?.prodEnabled !== true) return { ...result, liveState: "blocked" };
  const diff = differences(plan, actual);
  if (item.status !== actual.status) diff.push("启用状态");
  if (JSON.stringify(item.media) !== JSON.stringify(actual.media)) diff.push("商品图片");
  if (item.prices[0]?.priceInfo.taxCategory !== actual.prices[0]?.priceInfo.taxCategory) diff.push("税务类别");
  if (publish && diff.length) throw Error("Verify publication");
  return { ...result, liveState: actual.status,
    differences: [result.differences, diff.length ? "生产差异 · " + diff.join("、") : null].filter(Boolean).join("；") || null };
}
