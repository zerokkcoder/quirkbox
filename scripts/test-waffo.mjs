import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import test from "node:test";
import { db } from "../src/lib/db.ts";
import { digest } from "../src/features/account/server/auth.ts";
import { cents, checkStore, sandboxClient, transactionOffer, storeId } from "../src/features/billing/pancake.ts";
import { requestRefund } from "../src/features/billing/refund.ts";
import { replayGrants, reviewPeriod } from "../src/features/billing/subscription.ts";
import { grantsFor } from "../src/features/billing/orders.ts";
import { reconcile } from "../src/features/billing/reconcile.ts";
import { setRenewal } from "../src/features/billing/renewal.ts";
import { billingOrigin } from "../src/features/billing/body.ts";
import { checkout, checkoutAmount, checkoutEnabled, renewalQuote } from "../src/features/billing/checkout.ts";
import { accessFor, consume } from "../src/features/seo-scan/lib/quota.ts";
import nodemailer from "nodemailer";
import { deliverReceipts, deliverSubscriptionNotices, receipt, resendReceipt, subscriptionNotice } from "../src/features/billing/delivery.ts";
import { maintainOrders } from "../src/features/billing/maintenance.ts";
import { receive } from "../src/features/billing/webhook.ts";
import { firstPayment } from "./check-first-payment.mjs";

test("Pancake test checkout, signed notifications and account isolation", async t => {
  assert.notEqual(process.env.NODE_ENV, "production");
  const originalCheckout = process.env.SUBSCRIPTION_CHECKOUT_ENABLED;
  t.after(() => {
    if (originalCheckout === undefined) delete process.env.SUBSCRIPTION_CHECKOUT_ENABLED;
    else process.env.SUBSCRIPTION_CHECKOUT_ENABLED = originalCheckout;
  });
  process.env.SUBSCRIPTION_CHECKOUT_ENABLED = "true";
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
  assert.equal(await transactionOffer(), null);
  process.env.WAFFO_ENV = "test";
  const offer = { environment: "SANDBOX", merchantId, productId, planId: randomUUID(), planRevision: 3, sku: "pro-v1", version: "0.1.0", amountMinor: 1234, currency: "USD", period: "monthly", active: true };
  assert.equal(offer.amountMinor, 1234);
  for (const bad of ["0", "-1", 1, "12.345", "1e3", "42949672.96", " 12", "NaN"]) assert.equal(cents(bad), null);
  const client = sandboxClient();
  assert.ok(client);
  const user = await db.user.create({ data: {
    email: merchantId + "@example.invalid", termsVersion: "test", quota: { create: {} },
    sessions: { create: { digest: digest(token), expiresAt } },
  } });
  process.env.WAFFO_PRO_TEST_USER_ID = user.id;
  const actorId = randomUUID();
  t.after(async () => {
    await db.adminAudit.deleteMany({ where: { actorId } });
    await db.paymentEvent.deleteMany({ where: merchant });
    await db.entitlement.deleteMany({ where: { order: merchant } });
    await db.refund.deleteMany({ where: merchant });
    await db.dispute.deleteMany({ where: merchant });
    await db.payment.deleteMany({ where: merchant });
    await db.order.deleteMany({ where: merchant });
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  });
  const tickets = [];
  let inquiry;
  const requests = [];
  const local = globalThis.fetch;
  let host = "checkout.waffo.ai";
  let prodEnabled = false;
  let catalogAmount = "12.34";
  let taxCategory = "digital_goods";
  let responseMode = "test";
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(new URL(url).origin, "https://api.waffo.ai");
    const body = JSON.parse(init.body);
    if (url.endsWith("/refund-ticket/create-ticket")) {
      assert.ok(init.headers["X-Signature"]);
      assert.equal(init.headers["X-Idempotency-Key"], body.refundTicketMerchantExternalId);
      assert.deepEqual(body.requestedAmount, { amount: responseMode === "prod" ? "1.00" : "12.34", currency: "USD" });
      tickets.push(body);
      return Response.json({ data: { ticket: { subjectId: body.paymentId, id: "TKT_" + String(tickets.length).repeat(22),
        refundTicketMerchantExternalId: body.refundTicketMerchantExternalId } } }, { headers: { "x-waffo-environment": responseMode } });
    }
    if (body.query?.includes("query Reconcile")) {
      assert.equal(body.variables.ref, inquiry.subscriptionOrders[0].orderMerchantExternalId);
      return Response.json({ data: inquiry }, { headers: { "x-waffo-environment": responseMode } });
    }
    if (body.orderId === "ORD_2222222222222222222222") {
      assert.ok(url.endsWith("/cancel-order"));
      return Response.json({ data: { orderId: body.orderId, status: "canceled" } }, { headers: { "x-waffo-environment": "test" } });
    }
    if (url.endsWith("/cancel-order") || url.endsWith("/reactivate-order")) {
      assert.equal(init.headers["X-Environment"], responseMode);
      assert.equal(body.orderId, "ORD_1234567890123456789012");
      const status = url.endsWith("/cancel-order") ? "canceling" : "active";
      return Response.json({ data: { orderId: body.orderId, status } });
    }
    assert.ok(init.headers["X-Signature"]);
    let data;
    if (url.endsWith("/graphql")) {
      data = body.variables ? { subscriptionProduct: { id: productId, storeId, metadata: { planId: offer.planId, revision: "3" }, status: "active", billingPeriod: offer.period, prices: [{ currency: "USD", priceInfo: { amount: catalogAmount, taxCategory } }] } }
        : { stores: [{ id: storeId, name: "StarRudder", prodEnabled }] };
    } else if (url.endsWith("/issue-session-token")) {
      assert.equal(body.buyerIdentity, user.id);
      data = { token: "fixture", expiresAt: expiresAt.toISOString() };
    } else {
      assert.ok(url.endsWith("/create-session"));
      assert.equal(init.headers["X-Idempotency-Key"], body.metadata.requestId);
      requests.push(body);
      data = { sessionId: "cs_fixture", checkoutUrl: "https://" + host + "/store/checkout/cs_fixture", expiresAt: expiresAt.toISOString() };
    }
    return Response.json({ data }, { headers: { "x-waffo-environment": responseMode } });
  });
  assert.equal(await checkStore(client, { ...offer, amountMinor: 100 }), false);
  const pay = () => checkout(offer, user.id, origin + "/zh/checkout/result");
  const [a, b] = await Promise.all([pay(), pay()]);
  assert.ok(a.checkoutUrl.endsWith("#token=fixture"));
  assert.equal(a.orderId, b.orderId);
  assert.equal(requests[0].metadata.requestId, requests[1].metadata.requestId);
  assert.equal(requests[0].priceSnapshot, undefined);
  assert.equal(checkoutAmount(offer, user.id), 1234);
  assert.equal(await db.payment.count({ where: merchant }), 1);
  host = "checkout.waffo.ai.example.invalid";
  await assert.rejects(pay(), /Invalid session/);
  const headers = { cookie: "sr-session=" + token };
  const renew = (extra, renew = false) => local(origin + "/api/billing/subscriptions", {
    method: "POST", headers: { origin, "content-type": "application/json", ...extra },
    body: JSON.stringify({ id: a.orderId, renew }),
  });
  assert.equal((await renew({})).status, 401);
  assert.equal((await renew({ ...headers, origin: "https://example.invalid" })).status, 403);
  assert.equal((await renew(headers, "false")).status, 400);
  assert.equal((await renew(headers)).status, 404);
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
    data: { paymentId: "PAY_abc", orderId: "ORD_1234567890123456789012", orderStatus: "completed", paymentStatus: "succeeded",
      merchantProvidedBuyerIdentity: user.id, orderMerchantExternalId: a.orderId, orderMetadata: requests[0].metadata,
      currency: "USD", chargedAmount: "12.34", listPrice: { total: "12.34" } },
  };
  function notify(payload, time = Date.now(), suffix = "", signer = privateKey) {
    const body = JSON.stringify(payload, null, 2);
    const signature = sign("sha256", Buffer.from(time + "." + body), signer).toString("base64");
    return receive(new Request(origin, { method: "POST", body: body + suffix,
      headers: { "X-Waffo-Signature": "t=" + time + ",v1=" + signature } }));
  }
  process.env.WAFFO_ENV = "production";
  assert.equal(await notify(event), 503);
  process.env.WAFFO_ENV = "test";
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
  assert.equal(await notify(event), 409);
  const base = { ...event, timestamp: new Date().toISOString() };
  function charge(n, paymentId = "PAY_sub" + n) {
    return { ...base, eventType: "subscription.payment_succeeded", eventId: paymentId,
      data: { ...event.data, paymentId, orderStatus: undefined, periodNumber: n } };
  }
  const day = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  function period(n, start, end) {
    return { ...base, eventType: n === 1 ? "subscription.activated" : "subscription.renewed",
      eventId: n === 1 ? "ORD_abc" : "ORD_abc-renewed-" + day(end),
      data: { ...event.data, paymentId: undefined, paymentStatus: undefined, chargedAmount: undefined, listPrice: undefined,
        orderStatus: "active", periodNumber: n, currentPeriodStart: day(start), currentPeriodEnd: day(end), billingPeriod: "monthly" } };
  }
  const owner = { userId: user.id };
  const failed = charge(1, "PAY_low");
  failed.data.chargedAmount = "0.01";
  assert.equal(await notify(failed), 409);
  const transaction = db.$transaction;
  let attempts = 0;
  db.$transaction = async (...args) => {
    if (++attempts === 1) throw Object.assign(Error("transaction rolled back"), { code: "P2034" });
    return transaction.apply(db, args);
  };
  try {
    assert.equal(await notify(period(1, -31, -1)), 200);
    assert.equal(attempts, 2);
  } finally {
    db.$transaction = transaction;
  }
  assert.equal((await accessFor(owner)).pro, false);
  assert.deepEqual(await status(), { status: "PENDING" });
  assert.deepEqual(await Promise.all([notify(charge(1)), notify(charge(1))]), [200, 200]);
  assert.deepEqual(await status(), { status: "PAID" });
  assert.equal((await pay()).checkoutUrl, undefined);
  process.env.SUBSCRIPTION_CHECKOUT_ENABLED = "false";
  await assert.rejects(pay(), /Checkout paused/);
  assert.equal((await accessFor(owner)).pro, false);
  const renewal = period(2, -1, 29);
  const due = { ...renewal, eventType: "subscription.past_due", eventId: "ORD_abc-due",
    timestamp: new Date(Date.parse(base.timestamp) + 10).toISOString(), data: { ...renewal.data, orderStatus: "past_due" } };
  const subscriptionState = async () => (await db.order.findUniqueOrThrow({ where: { id: a.orderId } })).subscriptionStatus;
  assert.deepEqual(await Promise.all([notify(due), notify(due)]), [200, 200]);
  assert.equal(await subscriptionState(), "past_due");
  assert.equal((await accessFor(owner)).pro, false);
  const recovered = { ...renewal, eventType: "subscription.recovered", eventId: "ORD_abc-recovered",
    timestamp: new Date(Date.parse(base.timestamp) + 20).toISOString() };
  assert.equal(await notify(recovered), 200);
  assert.equal(await notify({ ...due, eventId: "ORD_abc-due-late" }), 200);
  assert.equal(await subscriptionState(), "active");
  assert.equal((await accessFor(owner)).pro, false);
  assert.equal(await notify(charge(2)), 200);
  assert.equal((await accessFor(owner)).pro, true);
  assert.equal(await notify(recovered), 200);
  assert.deepEqual(await Promise.all([notify(renewal), notify(renewal)]), [200, 200]);
  const grants = await db.entitlement.findMany({ where: { orderId: a.orderId } });
  assert.equal(grants.length, 14);
  const paymentEvent = async providerId => db.paymentEvent.findFirstOrThrow({ where: {
    ...merchant, eventType: "subscription.payment_succeeded", eventId: { endsWith: ":" + providerId },
  } });
  const successful = await paymentEvent("PAY_sub2");
  const replay = (id = successful.id, request = randomUUID()) => replayGrants(a.orderId, id, actorId, request, "补齐权益");
  assert.equal(await replay((await paymentEvent("PAY_low")).id), "replayBlocked");
  assert.equal(await replay((await paymentEvent("PAY_sub1")).id), "replayBlocked");
  const missingGrant = grants.find(g => g.period === "2" && g.resource === "seo-unlimited");
  await db.entitlement.delete({ where: { id: missingGrant.id } });
  assert.equal((await accessFor(owner)).pro, false);
  assert.deepEqual((await Promise.all([replay(), replay()])).sort(), ["replayRestored", "replayUnchanged"]);
  const restored = await db.adminAudit.findFirstOrThrow({ where: { actorId, paymentEventId: successful.id, result: "1" } });
  await assert.rejects(replay(successful.id, restored.requestId), { code: "P2002" });
  assert.equal(await db.entitlement.count({ where: { orderId: a.orderId } }), 14);
  assert.ok(grants.every(g => g.expiresAt && g.period !== "once"));
  assert.equal((await consume(owner, randomUUID())).remaining, 3);
  assert.deepEqual((await accessFor(owner)).proUntil, new Date(day(29)));
  const orderPage = async prefix => {
    const response = await local(origin + prefix + "/checkout/result?order=" + a.orderId, { headers });
    assert.equal(response.status, 200);
    return (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "").replace(/<[^>]*>/g, "");
  };
  assert.match(await orderPage(""), /Estimated next charge.*?UTC.*?12\.34/s);
  assert.match(await orderPage("/zh"), /预计下次扣款.*?UTC.*?12\.34/s);
  assert.equal(await setRenewal(randomUUID(), a.orderId, false), 404);
  assert.equal(await setRenewal(user.id, a.orderId, false), 200);
  assert.equal(await setRenewal(user.id, a.orderId, false), 200);
  assert.equal(await setRenewal(user.id, a.orderId, true), 200);
  const cancel = { ...renewal, timestamp: new Date(Date.now() + 1000).toISOString(), eventType: "subscription.canceling",
    eventId: "ORD_abc-cancel", data: { ...renewal.data, orderStatus: "canceling" } };
  assert.equal(await notify(cancel), 200);
  const stopped = await orderPage("/zh");
  assert.ok(stopped.includes("已关闭续费") && stopped.includes("已付周期截止") && !stopped.includes("预计下次扣款"));
  assert.equal((await accessFor(owner)).pro, true);
  const refund = (n, amount, id) => ({ ...base, eventType: "refund.succeeded", eventId: "REF_" + id,
    data: { ...charge(n).data, refundStatus: "succeeded", refundedAmount: amount, originalChargedAmount: "12.34" } });
  assert.equal(await notify(refund(1, "12.34", 1)), 200);
  assert.equal((await accessFor(owner)).pro, true);
  assert.equal(await notify(refund(2, "2.34", 2)), 200);
  assert.equal(await notify(refund(2, "2.34", 2)), 200);
  assert.equal(await notify(refund(2, "11.00", 3)), 409);
  assert.equal((await accessFor(owner)).pro, true);
  assert.equal(await notify(refund(2, "10.00", 4)), 200);
  assert.equal(await replay(), "replayBlocked");
  assert.equal((await accessFor(owner)).pro, false);
  assert.equal(await notify(renewal), 200);
  assert.deepEqual(await status(), { status: "REFUNDED" });
  assert.equal(await notify(refund(3, "12.34", 5)), 200);
  assert.equal(await notify(charge(3)), 200);
  assert.equal(await notify(period(3, 29, 59)), 200);
  assert.equal(await db.entitlement.count({ where: { orderId: a.orderId, revokedAt: null } }), 0);
  process.env.SUBSCRIPTION_CHECKOUT_ENABLED = "true";
  assert.equal((await pay()).checkoutUrl, undefined);
  host = "pancake.waffo.ai/store";
  offer.sku = "business-v1";
  offer.period = "yearly";
  const annual = await pay();
  const annualMeta = requests.at(-1).metadata;
  const annualEvent = payload => ({ ...payload, data: { ...payload.data, orderId: "ORD_year",
    orderMerchantExternalId: annual.orderId, orderMetadata: annualMeta } });
  const annualStart = annualEvent(period(1, -1, 364));
  annualStart.eventId = "ORD_year";
  annualStart.data.billingPeriod = "yearly";
  const annualCharge = annualEvent(charge(1, "PAY_year"));
  const wrongBuyer = annualEvent(charge(1, "PAY_unauthorized"));
  wrongBuyer.data.merchantProvidedBuyerIdentity = randomUUID();
  assert.equal(await notify(wrongBuyer), 409);
  assert.deepEqual(await Promise.all([notify(annualCharge), notify(annualStart)]), [200, 200]);
  assert.deepEqual((await accessFor(owner)).proUntil, new Date(day(364)));
  assert.equal(await db.entitlement.count({ where: { orderId: annual.orderId } }), 7);
  const mail = [];
  Object.assign(process.env, { SEND_REAL_EMAIL: "true", SMTP_USER: "fixture", SMTP_PASS: "fixture",
    SMTP_HOST: "example.invalid", SMTP_FROM: "test@example.invalid", WAFFO_TEST_RECEIPT_TO: "preview@example.invalid" });
  t.mock.method(nodemailer, "createTransport", () => ({
    async sendMail(message) {
      mail.push(message);
      if (responseMode === "test" && mail.length > 1) throw Error("SMTP timeout");
    },
  }));
  await Promise.all([deliverReceipts(), deliverReceipts()]);
  await notify(annualCharge);
  await deliverReceipts();
  assert.equal(mail.length, 1);
  assert.equal(mail[0].to, "preview@example.invalid");
  assert.match(mail[0].subject, /Business 测试订阅/);
  assert.ok(mail[0].text.includes("/zh/checkout/result?order=" + annual.orderId));
  assert.ok(!mail[0].text.includes("/api/"));
  const receiptState = async id => (await db.order.findUniqueOrThrow({ where: { id } })).receiptStatus;
  assert.equal(await receiptState(annual.orderId), "sent");
  const annualRefund = annualEvent(refund(1, "12.34", "year"));
  annualRefund.data.paymentId = "PAY_year";
  assert.equal(await notify(annualRefund), 200);
  assert.equal((await accessFor(owner)).pro, false);
  const fixture = async () => db.order.create({ data: { ...merchant, environment: "SANDBOX", userId: user.id,
    sku: "pro-v1", priceVersion: productId, termsVersion: "test", amountMinor: 1234, currency: "USD",
    billingPeriod: "monthly", checkoutLocale: "en", planId: offer.planId, planRevision: 3, createdAt: new Date(day(-2)),
    payments: { create: { periodNumber: 1 } } }, include: { payments: true } });
  const pending = await fixture();
  const remote = { id: "ORD_2222222222222222222222", storeId, testMode: true, status: "pending",
    orderMerchantExternalId: pending.id, merchantProvidedBuyerIdentity: user.id, billingPeriod: "monthly", currency: "USD",
    metadata: JSON.stringify({ ...requests[0].metadata, requestId: pending.payments[0].paymentRequestId }),
    subscriptionProduct: { id: productId }, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  inquiry = { subscriptionOrders: [remote], payments: [] };
  assert.equal(await reconcile(pending.id, user.id), "orderWaiting");
  remote.createdAt = day(-2);
  remote.testMode = false;
  assert.equal(await reconcile(pending.id, user.id), "orderReview");
  remote.testMode = true;
  const retryOffer = { ...offer, sku: "pro-v1", period: "monthly" };
  offer.period = "monthly";
  await checkout(retryOffer, user.id, origin);
  offer.period = "yearly";
  assert.equal((await db.order.findUnique({ where: { id: pending.id } })).status, "CANCELLED");

  const rejected = await fixture();
  Object.assign(remote, { id: "ORD_6666666666666666666666", status: "canceled", willRenew: false,
    orderMerchantExternalId: rejected.id, currentPeriodNumber: 0,
    metadata: JSON.stringify({ ...requests[0].metadata, requestId: rejected.payments[0].paymentRequestId }) });
  const attempt = { id: "PAY_6666666666666666666666", orderId: remote.id, orderMerchantExternalId: rejected.id,
    testMode: true, status: "pending", periodNumber: 1, refunds: [] };
  inquiry.payments.push(attempt);
  assert.equal(await reconcile(rejected.id, user.id), "orderReview");
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: rejected.id } })).status, "PENDING");
  attempt.status = "failed";
  assert.equal(await reconcile(rejected.id, user.id), "orderClosed");
  const closed = await db.order.findUniqueOrThrow({ where: { id: rejected.id }, include: { payments: true, entitlements: true } });
  assert.equal(closed.status, "FAILED");
  assert.equal(closed.payments[0].status, "FAILED");
  assert.equal(closed.entitlements.length, 0);
  inquiry.payments.length = 0;

  const missing = await fixture();
  Object.assign(remote, { id: "ORD_3333333333333333333333", status: "active", willRenew: true, orderMerchantExternalId: missing.id,
    metadata: JSON.stringify({ ...requests[0].metadata, requestId: missing.payments[0].paymentRequestId }),
    currentPeriodStart: day(-1) + "T12:00:00Z", currentPeriodEnd: day(29) + "T12:00:00Z", currentPeriodNumber: 1 });
  const money = { amount: { display: "12.34", currency: "USD" }, pspAmountDetails: { amount: "12.34", currency: "USD" } };
  const paid = { ...money, testMode: true, id: "PAY_4444444444444444444444", orderId: remote.id, status: "succeeded",
    periodNumber: 1, orderMerchantExternalId: missing.id, snapshotAmountDetails: { total: "12.34" },
    refundedAmount: { display: "0.00" }, refunds: [] };
  inquiry.payments.push(paid);
  const sync = () => reconcile(missing.id, user.id);
  paid.pspAmountDetails.amount = "0.01";
  assert.equal(await sync(), "orderReview");
  assert.equal((await accessFor(owner)).pro, false);
  paid.pspAmountDetails.amount = "12.34";
  remote.willRenew = false;
  assert.equal(await sync(), "orderReview");
  const differences = () => db.paymentEvent.findMany({ where: { paymentRequestId: missing.payments[0].paymentRequestId,
    eventType: "reconcile.review" }, orderBy: { id: "asc" } });
  assert.deepEqual((await differences()).map(e => e.providerStatus), ["payment", "period"]);
  assert.ok((await differences()).every(e => !e.processedAt));
  remote.willRenew = true;
  const checks = await Promise.all([maintainOrders(), maintainOrders()]);
  assert.ok((await differences()).every(e => e.processedAt));
  assert.equal(checks.reduce((n, check) => n + check.checked, 0), 1);
  assert.equal((await maintainOrders()).checked, 0);
  assert.equal(await receiptState(missing.id), "unconfirmed");
  assert.equal(mail.length, 2);
  assert.ok(mail[1].text.includes("/checkout/result?order=" + missing.id));
  assert.match(receipt(missing).subject, /Pro test subscription/);
  assert.equal((await db.order.findUnique({ where: { id: missing.id } })).status, "PAID");
  assert.equal(await sync(), "orderChecked");
  assert.equal(await db.entitlement.count({ where: { orderId: missing.id } }), 7);
  assert.equal((await accessFor(owner)).pro, true);
  const apply = value => requestRefund(missing.payments[0].paymentRequestId, user.id, value, "Test refund");
  assert.equal(await apply("12.35"), "refundInvalid");
  assert.equal(await apply("12.34"), "refundSubmitted");
  assert.equal(await apply("12.34"), "refundInvalid");
  assert.equal(tickets.length, 1);
  const refundTicketMerchantExternalId = tickets[0].refundTicketMerchantExternalId;
  await deliverReceipts();
  assert.equal(mail.length, 2);
  const failedRefund = refund(1, "12.34", "7777777777777777777777");
  failedRefund.eventType = "refund.failed";
  Object.assign(failedRefund.data, { orderId: remote.id, paymentId: paid.id, orderMerchantExternalId: missing.id,
    orderMetadata: JSON.parse(remote.metadata), refundStatus: "failed", refundTicketMerchantExternalId });
  assert.equal(await notify(failedRefund), 200);
  assert.equal(await notify(failedRefund), 200);
  assert.equal((await accessFor(owner)).pro, true);
  assert.equal((await db.refund.findUnique({ where: { refundRequestId: refundTicketMerchantExternalId } })).status, "FAILED");
  assert.equal(await apply("12.34"), "refundSubmitted");
  const refundId = "REF_5555555555555555555555";
  paid.refundedAmount.display = "12.34";
  assert.equal(await sync(), "orderReview");
  paid.refunds.push({ ...money, refundTicketMerchantExternalId: tickets[1].refundTicketMerchantExternalId, id: refundId, status: "succeeded", paymentId: paid.id, orderMerchantExternalId: missing.id });
  assert.equal(await sync(), "orderRefund");
  assert.equal(await sync(), "orderChecked");
  assert.equal((await db.refund.findUnique({ where: { refundRequestId: tickets[1].refundTicketMerchantExternalId } })).status, "SUCCEEDED");
  const delayed = refund(1, "12.34", "5555555555555555555555");
  Object.assign(delayed.data, { orderId: remote.id, paymentId: paid.id, orderMerchantExternalId: missing.id,
    orderMetadata: JSON.parse(remote.metadata) });
  assert.equal(await notify(delayed), 200);
  assert.equal((await accessFor(owner)).pro, false);
  assert.equal((await db.payment.findFirst({ where: { orderId: missing.id } })).refundedMinor, 1234);
  delete process.env.WAFFO_TEST_RECEIPT_TO;
  const preview = await fixture();
  const previewOrder = { orderId: "ORD_preview", orderMerchantExternalId: preview.id,
    orderMetadata: { ...requests[0].metadata, requestId: preview.payments[0].paymentRequestId } };
  const previewStart = period(1, -1, 29);
  previewStart.eventId = previewOrder.orderId;
  const previewPayment = charge(1, "PAY_preview");
  Object.assign(previewStart.data, previewOrder);
  Object.assign(previewPayment.data, previewOrder);
  assert.equal(await notify(previewStart), 200);
  assert.equal(await receiptState(preview.id), null);
  assert.equal(await notify(previewPayment), 200);
  await deliverReceipts();
  assert.equal(await receiptState(preview.id), "preview");
  assert.equal(mail.length, 2);
  const previewEvent = await paymentEvent("PAY_preview");
  assert.equal(await replay(previewEvent.id), "replayBlocked");
  const revoked = { orderId: preview.id, resource: "snow", period: "1" };
  await db.entitlement.updateMany({ where: revoked, data: { revokedAt: new Date() } });
  assert.equal(await replayGrants(preview.id, previewEvent.id, actorId, randomUUID(), "撤销检查"), "replayUnchanged");
  assert.equal(await db.entitlement.count({ where: { ...revoked, revokedAt: { not: null } } }), 1);
  const resend = (id = randomUUID()) => resendReceipt(preview.id, actorId, id, "测试补发");
  assert.deepEqual((await Promise.all([resend(), resend()])).sort(), [null, "preview"]);
  const audit = await db.adminAudit.findFirstOrThrow({ where: { actorId, reference: preview.id, reason: "测试补发" } });
  assert.equal(audit.result, "preview");
  await db.adminAudit.update({ where: { id: audit.id }, data: { createdAt: new Date(Date.now() - 61000) } });
  await assert.rejects(resend(audit.requestId), { code: "P2002" });
  process.env.WAFFO_TEST_RECEIPT_TO = "preview@example.invalid";
  assert.equal(await resend(), "unconfirmed");
  delete process.env.WAFFO_TEST_RECEIPT_TO;
  assert.equal(await resend(), null);
  assert.equal(await receiptState(preview.id), "preview");
  assert.equal(mail.length, 3);
  const reminders = () => db.paymentEvent.findMany({ where: { paymentRequestId: preview.payments[0].paymentRequestId,
    eventType: { startsWith: "notice." } }, orderBy: { id: "asc" } });
  await deliverSubscriptionNotices(new Date(day(25)));
  assert.equal((await reminders()).length, 0);
  const remind = () => deliverSubscriptionNotices(new Date(day(26)));
  await Promise.all([remind(), remind()]);
  assert.deepEqual((await reminders()).map(e => e.eventType), ["notice.renewal"]);
  await db.order.update({ where: { id: preview.id }, data: { subscriptionStatus: "canceling" } });
  await remind();
  await db.order.update({ where: { id: preview.id }, data: { subscriptionStatus: "past_due", subscriptionUpdatedAt: new Date(day(28)) } });
  await deliverSubscriptionNotices(new Date(day(28)));
  await db.order.update({ where: { id: preview.id }, data: { subscriptionStatus: "canceled" } });
  await deliverSubscriptionNotices(new Date(day(29)));
  await deliverSubscriptionNotices(new Date(day(29)));
  const notices = await reminders();
  assert.deepEqual(notices.map(e => e.eventType), ["notice.renewal", "notice.ending", "notice.failed", "notice.expired"]);
  assert.ok(notices.every(e => e.providerStatus === "preview" && e.processedAt));
  assert.equal(mail.length, 3);
  const leap = subscriptionNotice({ ...preview, checkoutLocale: "zh" }, new Date("2028-02-29"), "notice.renewal");
  assert.match(leap.text, /2028-02-29 UTC.*12\.34/);
  assert.ok(leap.text.includes("/zh/checkout/result?order=" + preview.id));
  assert.match(subscriptionNotice(preview, new Date("2027-01-31"), "notice.ending").text, /Renewal is off.*2027-01-31 UTC/);
  const retry = await fixture();
  const subscriptionId = "ORD_8888888888888888888888";
  await db.order.update({ where: { id: retry.id }, data: { status: "PAID", subscriptionId,
    subscriptionStatus: "active", subscriptionUpdatedAt: new Date(day(-2)) } });
  await db.payment.update({ where: { paymentRequestId: retry.payments[0].paymentRequestId }, data: {
    status: "SUCCEEDED", periodStart: new Date(day(-31)), periodEnd: new Date(day(-1)),
  } });
  const retryRemote = { ...remote, id: subscriptionId, status: "past_due", currentPeriodNumber: 2,
    updatedAt: day(-1), orderMerchantExternalId: retry.id,
    metadata: JSON.stringify({ ...requests[0].metadata, requestId: retry.payments[0].paymentRequestId }) };
  const retryAttempt = { ...attempt, orderId: subscriptionId, orderMerchantExternalId: retry.id, periodNumber: 2 };
  inquiry = { subscriptionOrders: [retryRemote], payments: [retryAttempt] };
  const retrySync = () => reconcile(retry.id, user.id);
  assert.equal(await retrySync(), "orderPastDue");
  assert.equal(await retrySync(), "orderPastDue");
  assert.equal(await db.paymentEvent.count({ where: { paymentRequestId: retry.payments[0].paymentRequestId,
    eventType: "reconcile.past_due" } }), 1);
  assert.equal(await db.entitlement.count({ where: { orderId: retry.id } }), 0);
  Object.assign(retryRemote, { status: "active", updatedAt: new Date().toISOString() });
  assert.equal(await retrySync(), "orderReview");
  assert.equal(await db.entitlement.count({ where: { orderId: retry.id } }), 0);
  inquiry.payments.push({ ...paid, orderId: subscriptionId, id: "PAY_8888888888888888888888", periodNumber: 2,
    orderMerchantExternalId: retry.id, refunds: [], refundedAmount: { display: "0.00" } });
  assert.equal(await retrySync(), "orderChecked");
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: retry.id } })).subscriptionStatus, "active");
  assert.equal(await db.entitlement.count({ where: { orderId: retry.id, period: "2" } }), 7);
  const paymentId = "PAY_8888888888888888888888";
  const chargeback = { chargebackId: "CHB_case1", status: "OPEN", disputedAmount: "12.34", currency: "USD", deadline: day(4) };
  const filed = { ...base, eventType: "chargeback.filed", eventId: chargeback.chargebackId,
    data: { paymentId, orderId: subscriptionId, orderMerchantExternalId: retry.id, currency: "USD", chargeback } };
  const update = { ...filed, eventType: "chargeback.updated", eventId: "CHB_case1-2", timestamp: day(1),
    data: { ...filed.data, chargeback: { ...chargeback, status: "UNDER_REVIEW", deadline: day(6) } } };
  assert.equal(await notify(filed, Date.now(), " "), 401);
  assert.equal(await notify({ ...filed, data: { ...filed.data, orderMerchantExternalId: a.orderId } }), 409);
  assert.equal(await notify({ ...filed, data: { ...filed.data, chargeback: { ...chargeback, disputedAmount: "99" } } }), 409);
  assert.deepEqual(await Promise.all([notify(filed), notify(filed)]), [200, 200]);
  assert.equal(await notify(update), 200);
  assert.equal(await notify({ ...filed, eventType: update.eventType, eventId: "CHB_case1-1" }), 200);
  assert.equal(await db.dispute.count({ where: merchant }), 1);
  const dispute = await db.dispute.findFirstOrThrow({ where: merchant });
  assert.equal(dispute.status, "UNDER_REVIEW");
  assert.equal(dispute.amountMinor, 1234);
  assert.deepEqual(dispute.respondBy, new Date(day(6)));
  assert.equal(await db.paymentEvent.count({ where: { ...merchant, eventType: { startsWith: "chargeback." } } }), 3);
  const second = { ...filed, eventId: "CHB_case2", data: { ...filed.data, chargeback: {
    chargebackId: "CHB_case2", lifeCycle: "SECOND_CYCLE", disputedAmount: null, currency: null, deadline: null, status: null,
  } } };
  assert.equal(await notify(second), 200);
  assert.equal(await db.dispute.count({ where: { ...merchant, paymentRequestId: dispute.paymentRequestId } }), 2);
  assert.equal(await notify({ ...second, eventId: "CHB_case3", data: { ...second.data,
    paymentId: "PAY_preview", orderId: previewOrder.orderId, orderMerchantExternalId: preview.id } }), 409);
  assert.equal(await requestRefund(dispute.paymentRequestId, actorId, "12.34", "争议中"), "refundInvalid");
  assert.ok(dispute.evidence.includes(paymentId) && dispute.evidence.includes("已登记权益 7 项"));
  assert.ok(!dispute.evidence.includes(user.email));
  const review = (d, action, orderId = retry.id, decision) => reviewPeriod(orderId, d.providerId, d.updatedAt.toISOString(),
    action, actorId, randomUUID(), "核对拒付", decision);
  const currentCase = id => db.dispute.findUniqueOrThrow({ where: { id } });
  const otherCase = await db.dispute.findFirstOrThrow({ where: { ...merchant, providerId: "CHB_case2" } });
  assert.equal(await review(dispute, "HOLD_PERIOD", preview.id), null);
  assert.deepEqual((await Promise.all([review(dispute, "HOLD_PERIOD"), review(dispute, "HOLD_PERIOD")])).sort(), [null, "periodHeld"]);
  assert.equal((await grantsFor(user.id, retry.id)).length, 0);
  assert.equal((await accessFor(owner)).pro, true);
  assert.equal(await review(otherCase, "HOLD_PERIOD"), "periodHeld");
  assert.equal(await review(dispute, "RELEASE_PERIOD"), null);
  assert.equal(await review(await currentCase(dispute.id), "RELEASE_PERIOD"), "otherHold");
  assert.equal(await db.entitlement.count({ where: { orderId: retry.id, suspended: true } }), 7);
  assert.equal(await notify({ ...filed, eventId: "CHB_preview", data: { ...filed.data, paymentId: "PAY_preview",
    orderId: previewOrder.orderId, orderMerchantExternalId: preview.id, chargeback: { ...chargeback, chargebackId: "CHB_preview" } } }), 200);
  const previewCase = await db.dispute.findFirstOrThrow({ where: { ...merchant, providerId: "CHB_preview" } });
  assert.equal(await review(previewCase, "HOLD_PERIOD", preview.id), "periodHeld");
  assert.equal((await accessFor(owner)).pro, false);
  assert.equal(await retrySync(), "orderChecked");
  assert.equal((await accessFor(owner)).pro, false);
  const pendingCase = await currentCase(otherCase.id);
  const close = (d, decision, orderId = retry.id) => review(d, "CLOSE_DISPUTE", orderId, decision);
  assert.equal(await close(pendingCase, "invalid"), null);
  assert.equal(await close(pendingCase, "won", preview.id), null);
  assert.deepEqual((await Promise.all([close(pendingCase, "won"), close(pendingCase, "won")])).sort(), [null, "won"]);
  assert.equal(await close(await currentCase(otherCase.id), "lostRevoked"), null);
  assert.equal(await review(await currentCase(otherCase.id), "HOLD_PERIOD"), null);
  assert.equal((await accessFor(owner)).pro, true);
  assert.equal((await grantsFor(user.id, retry.id)).length, 6);
  assert.equal(await review(await currentCase(previewCase.id), "RELEASE_PERIOD", preview.id), "holdReleased");
  assert.equal((await grantsFor(user.id, preview.id)).length, 5);
  assert.equal(await db.adminAudit.count({ where: { actorId, reference: retry.id, reason: "核对拒付" } }), 4);
  assert.equal(await db.entitlement.count({ where: { orderId: retry.id, period: "2", revokedAt: null } }), 7);
  assert.equal(await close(await currentCase(previewCase.id), "lost", preview.id), "lost");
  assert.equal((await grantsFor(user.id, preview.id)).length, 5);
  assert.equal(await close(await currentCase(dispute.id), "lostRevoked"), "lostRevoked");
  assert.equal((await grantsFor(user.id, retry.id)).length, 0);
  assert.equal((await accessFor(owner)).pro, true);
  assert.equal(await retrySync(), "orderChecked");
  assert.equal(await db.entitlement.count({ where: { orderId: retry.id, period: "2", revokedAt: null } }), 0);
  assert.equal((await currentCase(dispute.id)).status, "UNDER_REVIEW");
  assert.equal(await db.adminAudit.count({ where: { actorId, disputeRef: dispute.providerId, action: "CLOSE_DISPUTE", result: "lostRevoked" } }), 1);
  const legacy = await db.order.create({ data: { ...merchant, environment: "SANDBOX", userId: user.id,
    status: "PENDING", sku: "pro-v1", priceVersion: productId, termsVersion: "test", amountMinor: 1234, currency: "USD",
    payments: { create: {} } }, include: { payments: true } });
  const old = { ...event, eventId: "PAY_once", data: { ...event.data, paymentId: "PAY_once", orderMerchantExternalId: legacy.id,
    orderMetadata: { ...event.data.orderMetadata, requestId: legacy.payments[0].paymentRequestId } } };
  assert.equal(await notify(old), 200);
  assert.equal(await db.entitlement.count({ where: { orderId: legacy.id, period: "once", expiresAt: null } }), 6);

  // The same merchant, buyer and provider IDs may exist in both environments.
  const live = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const liveNotify = payload => notify(payload, Date.now(), "", live.privateKey);
  Object.assign(process.env, {
    WAFFO_ENV: "production", WAFFO_LIVE_PROCESSING_ENABLED: "true",
    WAFFO_PROD_PRIVATE_KEY: live.privateKey.export({ type: "pkcs8", format: "pem" }),
    WAFFO_WEBHOOK_PROD_PUBLIC_KEY: live.publicKey.export({ type: "spki", format: "pem" }),
  });
  assert.equal(await liveNotify(base), 503);
  process.env.NODE_ENV = "production";
  process.env.WAFFO_LIVE_PROCESSING_ENABLED = "false";
  assert.equal(await liveNotify(base), 503);
  process.env.WAFFO_LIVE_PROCESSING_ENABLED = "true";
  process.env.WAFFO_WEBHOOK_PUBLIC_KEY = process.env.WAFFO_WEBHOOK_TEST_PUBLIC_KEY;
  assert.equal(await liveNotify(base), 503);
  delete process.env.WAFFO_WEBHOOK_PUBLIC_KEY;
  assert.equal(await notify(charge(1)), 401);
  assert.equal(await liveNotify(charge(1)), 403);
  assert.equal(await liveNotify({ ...old, mode: "prod" }), 403);
  assert.equal(await liveNotify({ ...charge(1), mode: "prod" }), 409);
  assert.equal(await reconcile(missing.id, user.id), "orderReview");
  offer.period = "monthly";
  const source = (origin, host) => billingOrigin(new Request(origin, { headers: { origin, host } }));
  assert.equal(source(origin, "localhost:4000"), null);
  assert.equal(source("https://starrudder.cc", "other.test"), null);
  assert.equal(source("https://starrudder.cc", "starrudder.cc"), "https://starrudder.cc");
  process.env.NEXT_PUBLIC_SITE_URL = "https://starrudder.cc";
  process.env.EFFECT_HOSTING_ENABLED = "false";
  assert.equal(checkoutEnabled(), false);
  process.env.EFFECT_HOSTING_ENABLED = "true";
  delete process.env.SUBSCRIPTION_CHECKOUT_ENABLED;
  assert.equal(checkoutEnabled(), false);
  process.env.SUBSCRIPTION_CHECKOUT_ENABLED = "true";
  assert.equal(checkoutEnabled(), true);
  const resultUrl = "https://starrudder.cc/checkout/result";
  await assert.rejects(checkout(retryOffer, user.id, resultUrl), /Invalid merchant or offer/);
  const plan = { id: offer.planId, revision: 3, effects: true, syncState: "synced", productId,
    period: "monthly", amountMinor: 1900, remoteState: "active", checkedAt: new Date() };
  const findPlan = db.paidPlan.findUnique;
  db.paidPlan.findUnique = async () => plan;
  t.after(() => { db.paidPlan.findUnique = findPlan; });
  assert.equal(await transactionOffer(), null);
  plan.liveState = "active";
  plan.differences = "生产差异";
  assert.equal(await transactionOffer(), null);
  plan.differences = null;
  const liveOffer = await transactionOffer();
  assert.equal(liveOffer.environment, "LIVE");
  const liveCheckout = () => checkout(liveOffer, user.id, resultUrl);
  await assert.rejects(checkout(liveOffer, user.id, origin), /Live checkout unavailable/);
  await assert.rejects(liveCheckout());
  assert.equal(await db.order.count({ where: { ...merchant, environment: "LIVE" } }), 0);
  responseMode = "prod";
  await assert.rejects(liveCheckout(), /Product mismatch/);
  prodEnabled = true;
  const ordinary = randomUUID();
  assert.equal(checkoutAmount(liveOffer, ordinary), 1900);
  assert.equal(checkoutAmount({ ...liveOffer, sku: "business-v1", period: "yearly", amountMinor: 4900 }, user.id), 4900);
  assert.equal(checkoutAmount(liveOffer, user.id), 100);
  const specialQuote = renewalQuote(liveOffer, user.id);
  assert.notEqual(specialQuote, renewalQuote(liveOffer, ordinary));
  await assert.rejects(liveCheckout(), /Product mismatch/);
  catalogAmount = "19.00";
  taxCategory = null;
  await assert.rejects(liveCheckout(), /Invalid tax category/);
  taxCategory = "saas";
  const { orderId } = await liveCheckout();
  assert.deepEqual(requests.at(-1).priceSnapshot, { amount: "1.00", taxCategory });
  assert.equal((await liveCheckout()).orderId, orderId);
  delete process.env.WAFFO_PRO_TEST_USER_ID;
  assert.equal(checkoutAmount(liveOffer, user.id), 1900);
  assert.notEqual(renewalQuote(liveOffer, user.id), specialQuote);
  assert.deepEqual(await liveCheckout(), { orderId });
  const metadata = requests.at(-1).metadata;
  const liveOrder = { ...merchant, environment: "LIVE", id: orderId };
  assert.equal((await db.order.findFirstOrThrow({ where: liveOrder })).status, "PENDING");
  assert.equal((await db.order.findFirstOrThrow({ where: liveOrder })).amountMinor, 100);
  process.env.SUBSCRIPTION_CHECKOUT_ENABLED = "false";
  await assert.rejects(liveCheckout(), /Checkout paused/);
  const liveEvent = payload => ({ ...payload, mode: "prod", data: { ...payload.data,
    orderMerchantExternalId: orderId, orderMetadata: metadata } });
  const liveCharge = liveEvent(charge(1, paid.id));
  liveCharge.data.chargedAmount = "1.00";
  liveCharge.data.listPrice = { total: "1.00" };
  assert.equal(await liveNotify(liveCharge), 200);
  assert.equal(await liveNotify(liveCharge), 200);
  assert.equal(await db.entitlement.count({ where: { orderId } }), 0);
  assert.equal(await liveNotify(liveEvent(period(1, -1, 29))), 200);
  const subscription = { ...remote, id: event.data.orderId, testMode: false, status: "active", willRenew: true,
    currentPeriodNumber: 1, currentPeriodStart: day(-1), currentPeriodEnd: day(29), updatedAt: new Date().toISOString(),
    orderMerchantExternalId: orderId, metadata: JSON.stringify(metadata) };
  const payment = { ...paid, orderId: subscription.id, orderMerchantExternalId: orderId,
    amount: { display: "1.00", currency: "USD" }, pspAmountDetails: { amount: "1.00", currency: "USD" },
    snapshotAmountDetails: { total: "1.00" },
    refundedAmount: { display: "0.00" }, refunds: [] };
  inquiry = { subscriptionOrders: [subscription], payments: [payment] };
  await assert.rejects(firstPayment(a.orderId), /Expected first period/);
  assert.equal((await firstPayment(orderId))["唯一成功扣款与订单金额一致"], false);
  assert.equal(await reconcile(orderId, user.id), "orderReview");
  payment.testMode = false;
  assert.equal(await reconcile(orderId, user.id), "orderChecked");
  assert.equal(await db.entitlement.count({ where: { orderId } }), 7);
  assert.equal(await db.payment.count({ where: { ...merchant, providerId: paid.id } }), 2);
  assert.equal((await db.order.findFirstOrThrow({ where: liveOrder })).status, "PAID");
  const beforeLive = mail.length;
  process.env.WAFFO_TEST_RECEIPT_TO = "preview@example.invalid";
  await db.order.update({ where: liveOrder, data: { nextCheckAt: null } });
  assert.equal((await maintainOrders()).checked, 1);
  assert.equal((await maintainOrders()).checked, 0);
  assert.equal(await receiptState(orderId), "sent");
  const beforeCheck = await db.order.findUnique({ where: { id: orderId }, include: {
    payments: { include: { events: true } }, entitlements: true,
  } });
  const report = await firstPayment(orderId);
  assert.deepEqual(Object.keys(report).filter(key => !report[key]), []);
  inquiry.payments.push({ ...payment, id: "PAY_5555555555555555555555" });
  assert.equal((await firstPayment(orderId))["唯一成功扣款与订单金额一致"], false);
  inquiry.payments.pop();
  assert.deepEqual(await db.order.findUnique({ where: { id: orderId }, include: {
    payments: { include: { events: true } }, entitlements: true,
  } }), beforeCheck);
  assert.equal(mail.length, beforeLive + 1);
  assert.equal(await resendReceipt(orderId, actorId, randomUUID(), "模拟正式补发"), "sent");
  assert.equal(await resendReceipt(preview.id, actorId, randomUUID(), "跨环境"), null);
  await Promise.all([remind(), remind()]);
  assert.equal(mail.length, beforeLive + 3);
  for (const message of mail.slice(beforeLive)) {
    assert.equal(message.to, user.email);
    assert.ok(message.text.includes(resultUrl + "?order=" + orderId));
    assert.doesNotMatch(message.subject + message.text, /test|测试|未实际扣款/i);
  }
  assert.match(mail.at(-1).subject, /Upcoming renewal/);
  assert.equal(await setRenewal(user.id, a.orderId, false), 404);
  assert.equal(await setRenewal(user.id, orderId, false), 200);
  assert.equal(await setRenewal(user.id, orderId, true), 200);
  assert.equal(await requestRefund(missing.payments[0].paymentRequestId, actorId, "12.34", "跨环境"), "refundInvalid");
  assert.equal(await requestRefund(metadata.requestId, actorId, "19.00", "超过实付"), "refundInvalid");
  const liveRefund = () => requestRefund(metadata.requestId, actorId, "1.00", "模拟正式退款");
  const beforeRefund = tickets.length;
  assert.equal(await liveRefund(), "refundSubmitted");
  assert.equal((await firstPayment(orderId))["无退款或争议记录"], false);
  assert.equal(await liveRefund(), "refundInvalid");
  assert.equal(tickets.length, beforeRefund + 1);
  const reservation = await db.refund.findUniqueOrThrow({ where: { refundRequestId: tickets.at(-1).refundTicketMerchantExternalId } });
  assert.equal(reservation.environment, "LIVE");
  assert.equal(reservation.status, "PENDING");
  process.env.NODE_ENV = "test";
  process.env.WAFFO_ENV = "test";
  assert.equal(await notify({ ...liveCharge, mode: "test" }), 409);
  assert.equal(await reconcile(orderId, user.id), "orderReview");
});
