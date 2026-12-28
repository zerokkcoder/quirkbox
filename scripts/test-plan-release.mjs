import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("catalog checks both keys, rejects drift and publishes only once", async t => {
  const storeId = "STO_14zmvV0Fbo5KTNi9GOo3DJ";
  const key = () => generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" });
  Object.assign(process.env, { WAFFO_STORE_ID: storeId, WAFFO_ENV: "production", WAFFO_PRIVATE_KEY: key(),
    WAFFO_PROD_PRIVATE_KEY: key(), WAFFO_MERCHANT_ID: "MER_1234567890123456789012" });
  const { checkPlan, syncPlan } = await import("../src/features/billing/plan-sync.ts");
  const [seed] = JSON.parse(await readFile(new URL("../prisma/plans.json", import.meta.url), "utf8"));
  const plan = { ...seed, syncState: "synced", productId: "PROD_1234567890123456789012" };
  const product = {
    id: plan.productId, storeId, status: "active", store: { prodEnabled: true }, hasProdVersion: false,
    texts: [{ language: "zh", status: "ready", description: "商品简介\n\n- 不限次扫描\n- 特效\n\n支持" }],
    name: plan.name, autoTranslate: true, media: [{ type: "image", url: "cover" }],
    successUrl: "https://starrudder.cc/dashboard/orders", metadata: { period: "lifetime", planId: plan.id, revision: String(plan.revision) },
    description: plan.description + "\n\n- " + plan.benefits.replaceAll("\n", "\n- ") + "\n\nSupport · huanggz0315@gmail.com",
    prices: [{ currency: "USD", priceInfo: { amount: "19.98", taxCategory: "digital_goods" } }],
  };
  let published = 0;
  let live = false;
  let compare = false;
  let wrongKey = false;
  let livePermission = true;
  let actual = product;
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const body = JSON.parse(init.body);
    if (url.endsWith("/graphql")) {
      if (!body.variables) return Response.json({ data: { stores: [{ id: storeId, prodEnabled: livePermission }] } },
        { headers: { "x-waffo-environment": live ? "prod" : "test" } });
      const response = Response.json({ data: { product: live ? actual : product } },
        { headers: { "x-waffo-environment": live || wrongKey ? "prod" : "test" } });
      live = compare;
      return response;
    }
    if (url.endsWith("/publish-product")) {
      assert.deepEqual(body, { id: product.id });
      assert.equal(init.headers["X-Idempotency-Key"], "publish-" + product.id);
      published++;
      product.hasProdVersion = true;
    } else {
      assert.ok(url.endsWith("/update-product"));
      assert.equal(body.autoTranslate, true);
      assert.equal(body.status, undefined);
      writes++;
    }
    return Response.json({ data: { product } }, { headers: { "x-waffo-environment": live ? "prod" : "test" } });
  });
  wrongKey = true;
  await assert.rejects(syncPlan(plan));
  assert.equal(writes, 0);
  wrongKey = false;
  const synced = await syncPlan(plan);
  assert.equal(synced.syncState, "synced");
  assert.equal(synced.descriptionZh, "商品简介");
  assert.equal(synced.benefitsZh, "不限次扫描\n特效");
  assert.equal(writes, 1);
  await assert.rejects(checkPlan(plan, true));
  assert.equal(published, 0);
  compare = true;
  function check(input, publish = false) {
    live = false;
    return checkPlan(input, publish);
  }
  product.store.prodEnabled = false;
  assert.equal((await check(plan)).liveState, "blocked");
  await assert.rejects(check(plan, true));
  product.store.prodEnabled = "false";
  await assert.rejects(check(plan, true));
  product.store.prodEnabled = true;
  const productionKey = process.env.WAFFO_PROD_PRIVATE_KEY;
  process.env.WAFFO_PROD_PRIVATE_KEY = process.env.WAFFO_PRIVATE_KEY.replaceAll("\n", "\\n");
  assert.equal((await check(plan)).liveState, "noKey");
  await assert.rejects(check(plan, true));
  process.env.WAFFO_PROD_PRIVATE_KEY = productionKey;
  livePermission = "false";
  await assert.rejects(check(plan, true));
  livePermission = true;
  assert.equal(published, 0);
  assert.equal((await check(plan)).liveState, "ready");
  await assert.rejects(check({ ...plan, amountMinor: 100 }, true));
  assert.equal(published, 0);
  assert.equal((await check(plan, true)).liveState, "active");
  await assert.rejects(check(plan, true));
  assert.equal(published, 1);
  product.store.prodEnabled = false;
  assert.equal((await check(plan)).liveState, "blocked");
  product.store.prodEnabled = true;
  actual = { ...product, store: { prodEnabled: "false" } };
  assert.equal((await check(plan)).liveState, "blocked");
  actual = { ...product, metadata: { ...product.metadata, period: "days365" } };
  assert.match((await check(plan)).differences, /周期/);
});
