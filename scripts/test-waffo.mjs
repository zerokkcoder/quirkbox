import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import test from "node:test";
import { db } from "../src/lib/db.ts";
import { digest } from "../src/features/account/server/auth.ts";
import { cents, checkStore, sandboxClient, sandboxOffer, storeId } from "../src/features/billing/pancake.ts";
import { checkout } from "../src/features/billing/checkout.ts";
import { receive } from "../src/features/billing/webhook.ts";

test("Pancake test checkout, signed notifications and account isolation", async t => {
  assert.notEqual(process.env.NODE_ENV, "production");
  const merchantId = "MER_" + randomUUID().replaceAll("-", "").slice(0, 22);
  const productId = "PROD_1234567890123456789012";
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const token = randomUUID();
  const origin = "http://localhost:4000";
  const api = origin + "/api/billing/orders/";
  const expiresAt = new Date(Date.now() + 600000);
  const merchant = { merchantId };
  Object.assign(process.env, {
    WAFFO_ENV: "test", WAFFO_MERCHANT_ID: merchantId, WAFFO_PRIVATE_KEY: "",
    WAFFO_WEBHOOK_TEST_PUBLIC_KEY: publicKey.export({ type: "spki", format: "pem" }),
  });
  assert.equal(sandboxClient(), null);
  process.env.WAFFO_PRIVATE_KEY = privateKey.export({ type: "pkcs8", format: "pem" });
  process.env.WAFFO_ENV = "prod";
  assert.equal(sandboxClient(), null);
  assert.equal(await sandboxOffer(), null);
  process.env.WAFFO_ENV = "test";
  const offer = { merchantId, productId, sku: "pro-v1", version: "0.1.0", amountMinor: 1234, currency: "USD", period: "monthly", active: true };
  assert.equal(offer.amountMinor, 1234);
  for (const bad of ["0", "-1", 1, "12.345", "1e3", "42949672.96", " 12", "NaN"]) assert.equal(cents(bad), null);
  const client = sandboxClient();
  assert.ok(client);
  const user = await db.user.create({ data: {
    email: merchantId + "@example.invalid", termsVersion: "test", quota: { create: {} },
    sessions: { create: { digest: digest(token), expiresAt } },
  } });
  t.after(async () => {
    await db.paymentEvent.deleteMany({ where: merchant });
    await db.entitlement.deleteMany({ where: { order: merchant } });
    await db.payment.deleteMany({ where: merchant });
    await db.order.deleteMany({ where: merchant });
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  });
  const requests = [];
  const local = globalThis.fetch;
  let host = "checkout.waffo.ai";
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(new URL(url).origin, "https://api.waffo.ai");
    const body = JSON.parse(init.body);
    assert.ok(init.headers["X-Signature"]);
    let data;
    if (url.endsWith("/graphql")) {
      data = body.variables ? { subscriptionProduct: { id: productId, storeId, status: "active", billingPeriod: "monthly", prices: [{ currency: "USD", priceInfo: { amount: "12.34" } }] } }
        : { stores: [{ id: storeId, name: "StarRudder" }] };
    } else if (url.endsWith("/issue-session-token")) {
      assert.equal(body.buyerIdentity, user.id);
      data = { token: "fixture", expiresAt: expiresAt.toISOString() };
    } else {
      assert.ok(url.endsWith("/create-session"));
      assert.equal(init.headers["X-Idempotency-Key"], body.metadata.requestId);
      requests.push(body);
      data = { sessionId: "cs_fixture", checkoutUrl: "https://" + host + "/store/checkout/cs_fixture", expiresAt: expiresAt.toISOString() };
    }
    return Response.json({ data });
  });
  assert.equal(await checkStore(client, { ...offer, amountMinor: 100 }), false);
  const pay = () => checkout(client, offer, user.id, origin + "/zh/checkout/result");
  const [a, b] = await Promise.all([pay(), pay()]);
  assert.ok(a.checkoutUrl.endsWith("#token=fixture"));
  assert.equal(a.orderId, b.orderId);
  assert.equal(requests[0].metadata.requestId, requests[1].metadata.requestId);
  assert.equal(await db.payment.count({ where: merchant }), 1);
  host = "checkout.waffo.ai.example.invalid";
  await assert.rejects(pay(), /Invalid session/);
  const headers = { cookie: "sr-session=" + token };
  const status = async () => {
    const response = await local(api + a.orderId, { headers });
    assert.match(response.headers.get("cache-control"), /no-store/);
    return response.json();
  };
  assert.equal((await local(api + a.orderId)).status, 401);
  assert.equal((await local(api + randomUUID(), { headers })).status, 404);
  assert.deepEqual(await status(), { status: "PENDING" });
  const event = {
    mode: "test", storeId, eventType: "order.completed", eventId: "PAY_abc",
    data: { paymentId: "PAY_abc", orderId: "ORD_abc", orderStatus: "completed", paymentStatus: "succeeded",
      merchantProvidedBuyerIdentity: user.id, orderMerchantExternalId: a.orderId, orderMetadata: requests[0].metadata,
      currency: "USD", chargedAmount: "12.34", listPrice: { total: "12.34" } },
  };
  function notify(payload, time = Date.now(), suffix = "") {
    const body = JSON.stringify(payload, null, 2);
    const signature = sign("sha256", Buffer.from(time + "." + body), privateKey).toString("base64");
    return receive(new Request(origin, { method: "POST", body: body + suffix,
      headers: { "X-Waffo-Signature": "t=" + time + ",v1=" + signature } }));
  }
  assert.equal(await notify(event, Date.now(), " "), 401);
  assert.equal(await notify(event, 1), 401);
  assert.equal(await notify({ ...event, mode: "prod" }), 403);
  assert.equal(await notify({ ...event, storeId: "other" }), 403);
  assert.equal(await notify({ ...event, eventType: "refund.succeeded" }), 422);
  assert.equal(await notify({ padding: "a".repeat(65537) }), 413);
  assert.equal(await db.paymentEvent.count({ where: merchant }), 0);
  const wrong = (id, fields) => notify({ ...event, eventId: id, data: { ...event.data, paymentId: id, ...fields } });
  assert.equal(await wrong("PAY_other", { merchantProvidedBuyerIdentity: randomUUID() }), 409);
  assert.equal(await wrong("PAY_price", { chargedAmount: "0.01" }), 409);
  assert.deepEqual(await status(), { status: "PENDING" });
  assert.equal(await db.entitlement.count({ where: { order: merchant } }), 0);
  assert.deepEqual(await Promise.all([notify(event), notify(event)]), [200, 200]);
  assert.deepEqual(await status(), { status: "PAID" });
  assert.equal((await pay()).checkoutUrl, undefined);
  const grants = await db.entitlement.findMany({ where: { order: merchant } });
  assert.deepEqual(grants.map(g => g.resource).sort(), ["cherry-blossoms", "confetti", "fireworks", "glass-rain", "snow", "star-trail"]);
  assert.equal(await wrong("PAY_second", {}), 409);
  await db.order.update({ where: { id: a.orderId }, data: { status: "REFUNDED" } });
  assert.equal(await notify(event), 200);
  assert.deepEqual(await status(), { status: "REFUNDED" });
});
