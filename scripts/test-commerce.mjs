import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { hashPassword } from "../src/features/admin/auth.ts";
import { db } from "../src/lib/db.ts";
import { digest, verifyCode } from "../src/features/account/server/auth.ts";
import { grantsFor, orderFor, ordersFor } from "../src/features/billing/orders.ts";
import { price } from "../src/features/billing/money.ts";

test("private orders, scoped payment identifiers and independent licenses", async t => {
  assert.notEqual(process.env.NODE_ENV, "production");
  const merchantId = randomUUID();
  const scope = { environment: "SANDBOX", merchantId };
  const email = merchantId + "@example.invalid";
  const token = randomUUID();
  const expiresAt = new Date(Date.now() + 600000);
  const binding = digest(token);
  const user = await db.user.create({ data: { email, termsVersion: "test", quota: { create: {} },
    sessions: { create: { digest: binding, expiresAt } } } });
  const userId = user.id;
  const adminToken = randomUUID();
  const adminId = randomUUID();
  t.after(async () => {
    const where = { merchantId };
    await db.adminUser.deleteMany({ where: { id: adminId } });
    await db.paymentEvent.deleteMany({ where });
    await db.refund.deleteMany({ where });
    await db.dispute.deleteMany({ where });
    await db.entitlement.deleteMany({ where: { order: where } });
    await db.payment.deleteMany({ where });
    await db.order.deleteMany({ where });
    await db.emailCode.deleteMany({ where: { email } });
    await db.user.deleteMany({ where: { id: userId } });
    await db.$disconnect();
  });
  assert.deepEqual(await grantsFor(userId), []);
  const data = { ...scope, userId, sku: "fixture", termsVersion: "test", priceVersion: "test", amountMinor: 1234, currency: "USD" };
  assert.match(price(data, "en"), /12\.34/);
  assert.match(price({ ...data, currency: "JPY" }, "en"), /1,234/);
  assert.match(price({ ...data, currency: "KWD" }, "en"), /1\.234/);
  const paid = await db.order.create({ data: { ...data, status: "PAID" } });
  const orderId = paid.id;
  const payment = { ...scope, orderId, status: "SUCCEEDED", providerId: randomUUID() };
  await db.payment.create({ data: { ...scope, orderId, status: "FAILED" } });
  const { paymentRequestId } = await db.payment.create({ data: payment });
  const duplicate = { code: "P2002" };
  await assert.rejects(db.payment.create({ data: payment }), duplicate);
  await db.payment.create({ data: { ...payment, providerId: randomUUID() } });
  const event = { ...scope, paymentRequestId, eventId: randomUUID(), eventType: "fixture", providerStatus: "test" };
  await db.paymentEvent.create({ data: event });
  await assert.rejects(db.paymentEvent.create({ data: event }), duplicate);
  await db.paymentEvent.create({ data: { ...event, environment: "LIVE", paymentRequestId: null } });
  const refund = { ...scope, paymentRequestId, amountMinor: 1, operatorId: randomUUID(), reason: "test", refundRequestId: randomUUID() };
  await db.refund.create({ data: refund });
  await assert.rejects(db.refund.create({ data: refund }), duplicate);
  const grant = { resource: "glass-rain", version: "0.1.0" };
  await db.entitlement.create({ data: { ...grant, orderId } });
  await assert.rejects(db.entitlement.create({ data: { ...grant, orderId } }), duplicate);
  const past = new Date(Date.now() - 60000);
  for (const [status, extra] of [["FAILED", {}], ["REFUNDED", {}], ["DISPUTED", {}], ["PAID", { expiresAt: past }],
    ["PAID", { startsAt: expiresAt }], ["PAID", { revokedAt: past }], ["PAID", { expiresAt, period: "test" }]]) {
    await db.order.create({ data: { ...data, status, payments: { create: { status: status === "FAILED" ? "FAILED" : "SUCCEEDED" } },
      entitlements: { create: { ...grant, ...extra } } } });
  }
  assert.equal((await grantsFor(userId)).length, 2);
  await db.adminUser.create({ data: {
    id: adminId, username: merchantId, passwordHash: await hashPassword(randomUUID()), mustChange: false, superAdmin: true,
    sessions: { create: { digest: digest(adminToken), expiresAt } },
  } });
  const origin = "http://127.0.0.1:4000";
  for (const query of [email, payment.providerId, orderId]) {
    const response = await fetch(origin + "/api/admin", {
      method: "POST", headers: { origin, "content-type": "application/json", cookie: "sr-admin=" + adminToken },
      body: JSON.stringify({ action: "list", view: "orders", query, page: 0 }),
    });
    assert.equal(response.status, 200);
    const row = (await response.json()).rows.find(item => item.id === orderId);
    assert.equal(row.payments.length, 3);
    assert.equal(row.statusLabel, "已付款");
  }
  const other = randomUUID();
  assert.equal(await orderFor(other, orderId), null);
  assert.equal(await orderFor(userId, [orderId]), null);
  assert.deepEqual(await ordersFor(other, 0), []);
  assert.deepEqual(await grantsFor(other), []);
  assert.equal((await orderFor(userId, orderId)).status, "PAID");
  const request = async (id, cookie = token) => {
    const response = await fetch("http://127.0.0.1:4000/zh/checkout/result?status=PAID&order=" + id,
      { headers: { cookie: "sr-session=" + cookie }, redirect: "manual" });
    assert.match(response.headers.get("cache-control"), /no-store/);
    return response.text();
  };
  assert.ok((await request(orderId)).includes("fixture"));
  assert.ok(!(await request(other)).includes("fixture"));
  assert.ok(!(await request(orderId, randomUUID())).includes("fixture"));
  const challenge = { email, binding, purpose: "delete" };
  await db.emailCode.create({ data: { email, purpose: "delete", sentAt: new Date(), expiresAt, digest: digest(token + binding + "123456") } });
  await assert.rejects(verifyCode(challenge, token, "123456"), /unsettled/);
  await db.order.updateMany({ where: { merchantId, status: "DISPUTED" }, data: { status: "REFUNDED" } });
  await assert.rejects(verifyCode(challenge, token, "123456"), /unsettled/);
  await db.entitlement.updateMany({ where: { order: { merchantId }, period: "test" }, data: { revokedAt: new Date() } });
  assert.equal((await grantsFor(userId)).length, 1);
  assert.deepEqual(await verifyCode(challenge, token, "123456"), { token: null });
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: orderId } })).userId, null);
  assert.deepEqual(await grantsFor(userId), []);
});
