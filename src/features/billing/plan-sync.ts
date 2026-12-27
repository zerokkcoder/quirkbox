import { execFile } from "node:child_process";
import { readFile, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PaidPlan } from "@prisma/client";
import { cents, merchantKey, sandboxClient, sandboxMerchant, storeId } from "./pancake.ts";

export const periodLabels = { monthly: "月订阅", yearly: "年订阅", quarterly: "季订阅", weekly: "周订阅" };

export function parsePlan(body: Record<string, unknown>) {
  const { name, period, description, benefits, productId } = body;
  const amountMinor = cents(body.amount);
  if (typeof name !== "string" || !name.trim() || name.length > 64 || /[\r\n]/.test(name) ||
    /^(free|免费版)$/i.test(name.trim()) || typeof period !== "string" || !Object.hasOwn(periodLabels, period) ||
    typeof description !== "string" || !description.trim() || description.length > 600 ||
    typeof benefits !== "string" || !benefits.trim() || benefits.length > 900 ||
    typeof productId !== "string" || (productId && !/^PROD_[a-zA-Z0-9]{22}$/.test(productId)) || !amountMinor) return null;
  return { name: name.trim(), period, amountMinor, description: description.trim(),
    benefits: benefits.split(/\r?\n/).map(s => s.trim()).filter(Boolean).join("\n"), productId: productId || null };
}

type Remote = {
  id: string; storeId: string; name: string; description: string; status: string; autoTranslate: boolean; billingPeriod: string;
  media: { type: string; url: string }[]; metadata: string | Record<string, unknown>; successUrl: string;
  prices: { currency: string; priceInfo: { amount: string; taxCategory: string; trialAmount: string | null } }[];
};

async function cli(args: string[], input?: object) {
  const merchant = sandboxMerchant();
  if (!merchant) throw Error("Test only");
  const privateKey = merchantKey();
  if (!privateKey) throw Error("Missing merchant key");
  const env: NodeJS.ProcessEnv = { NODE_ENV: process.env.NODE_ENV, WAFFO_MERCHANT_ID: merchant, WAFFO_PRIVATE_KEY: privateKey };
  for (const key of ["SystemRoot", "USERPROFILE", "HOME", "TEMP", "TMP", "PATH", "APPDATA", "LOCALAPPDATA"]) {
    if (process.env[key]) env[key] = process.env[key];
  }
  const bin = join(process.cwd(), "node_modules", "@waffo", "pancake-cli", "dist", "index.js");
  const file = join(tmpdir(), "sr-plan-" + randomUUID() + ".json");
  if (input) {
    await writeFile(file, JSON.stringify(input), { flag: "wx", mode: 0o600 });
    args[args.indexOf("--file") + 1] = file;
  }
  const stdout = await new Promise<string>((resolve, reject) => {
    const child = execFile(process.execPath, [bin, ...args, "--json"], {
      timeout: 45000, windowsHide: true, env,
    }, (error, out) => error && !out ? reject(Error("CLI unavailable")) : resolve(out));
    child.stdin?.end();
  }).finally(() => input && unlink(file).catch(() => {}));
  const { ok, data, meta, error } = JSON.parse(stdout);
  if (!ok) throw Error(args[0] + ": " + (error?.code ?? "CLI failure"));
  if (!args.includes("--dry-run") && (!meta.environmentVerified || meta.actualEnvironment !== "test" ||
    (meta.merchantId ?? data.merchantId) !== merchant)) throw Error("Wrong account or environment");
  return data;
}

async function readProduct(id: string): Promise<Remote> {
  const file = join(tmpdir(), "pancake-" + randomUUID() + ".json");
  try {
    await cli(["graphql", "query", "--background", "--file", "-", "--output", file], {
      query: "query ($id: String!) { product: subscriptionProduct(id: $id) { id storeId name description status autoTranslate media { type url } successUrl metadata billingPeriod prices { currency priceInfo { amount taxCategory trialAmount } } } }",
      variables: { id },
    });
    const { product } = JSON.parse(await readFile(file, "utf8"));
    if (product?.id !== id || product.storeId !== storeId) throw Error("Wrong store");
    return product;
  } finally {
    await unlink(file).catch(() => {});
  }
}

export async function productFields(plan: PaidPlan, current?: Remote) {
  const prices = current?.prices ?? [];
  const usd = prices.find(p => p.currency === "USD");
  if (current && (!usd || prices.length !== 1 || usd.priceInfo.trialAmount != null)) throw Error("Unsupported pricing");
  const features = plan.benefits.split("\n").map(item => "- " + item).join("\n");
  const fields = {
    name: plan.name, billingPeriod: plan.period,
    description: plan.description + "\n\n" + features + "\n\nSupport · huanggz0315@gmail.com",
    successUrl: "https://starrudder.cc/dashboard/orders",
    prices: { USD: { amount: (plan.amountMinor / 100).toFixed(2), taxCategory: usd?.priceInfo.taxCategory ?? "digital_goods" } },
  };
  const metadata = typeof current?.metadata === "string" ? JSON.parse(current.metadata) : current?.metadata;
  if (metadata?.trialDays || (metadata?.planId && metadata.planId !== plan.id)) throw Error("Product already managed");
  const cover = plan.name === "Pro" || plan.name === "Business" ? plan.name.toLowerCase() : "plan";
  const media = current?.media?.length ? {} : { media: [{
    type: "image", alt: "StarRudder • Website Effects & SEO Scan",
    url: "data:image/jpeg;base64," + (await readFile(`public/data/${cover}-cover.jpg`)).toString("base64"),
  }] };
  return { ...fields, ...media, metadata: { ...metadata, planId: plan.id, revision: String(plan.revision), platform: "StarRudder" } };
}

export async function syncPlan(plan: PaidPlan) {
  const identity = await cli(["whoami"]);
  if (!identity.credentialVerified) throw Error("Not verified");
  const current = plan.productId ? await readProduct(plan.productId) : undefined;
  const fields = await productFields(plan, current);
  const input = { ...fields, ...(current ? { id: current.id } : { storeId }) };
  const args = ["products", current ? "update" : "create", "--type", "subscription", "--file", "-"];
  await cli([...args, "--dry-run"], input);
  const result = await cli([...args, "--yes", "--idempotency-key", plan.id + "-" + plan.revision], input);
  const productId = plan.productId ?? result.product?.id;
  if (!productId || !/^PROD_[a-zA-Z0-9]{22}$/.test(productId)) throw Error("Missing ID");
  let saved = await readProduct(productId);
  if (saved.autoTranslate === false) {
    // CLI 0.0.1-rc.8 omits this shared switch. SDK 0.30 forwards it but lacks the type.
    const client = sandboxClient();
    if (!client) throw Error("Test client unavailable");
    const settings = { id: productId, autoTranslate: true };
    await client.subscriptionProducts.update(settings, { idempotencyKey: plan.id + "-" + plan.revision + "-translate" });
    saved = await readProduct(productId);
  }
  const metadata = typeof saved.metadata === "string" ? JSON.parse(saved.metadata) : saved.metadata;
  if (saved.autoTranslate !== true || saved.name !== fields.name || saved.description !== fields.description || saved.successUrl !== fields.successUrl ||
    saved.billingPeriod !== plan.period || !saved.media?.length || metadata?.planId !== plan.id ||
    cents(saved.prices.find(p => p.currency === "USD")?.priceInfo.amount) !== plan.amountMinor) throw Error("Verify product");
  return { productId: saved.id, remoteState: saved.status, syncState: "synced" };
}
