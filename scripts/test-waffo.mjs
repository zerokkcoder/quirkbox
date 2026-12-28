import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import test from "node:test";
import { editions, orderBenefits, matchesBenefits } from "../src/features/billing/benefits.ts";
import { db } from "../src/lib/db.ts";
import { digest } from "../src/features/account/server/auth.ts";
import { cents, checkStore, sandboxClient, transactionOffer, storeId } from "../src/features/billing/pancake.ts";
import { requestRefund } from "../src/features/billing/refund.ts";
import { replayGrants, reviewPeriod } from "../src/features/billing/fulfillment.ts";
import { grantsFor } from "../src/features/billing/orders.ts";
import { reconcile } from "../src/features/billing/reconcile.ts";
import { billingOrigin } from "../src/features/billing/body.ts";
import { checkout, checkoutAmount, checkoutEnabled, purchaseQuote } from "../src/features/billing/checkout.ts";
import nodemailer from "nodemailer";
import { deliverReceipts, resendReceipt } from "../src/features/billing/delivery.ts";
import { maintainOrders } from "../src/features/billing/maintenance.ts";
import { receive } from "../src/features/billing/webhook.ts";
import { firstPayment } from "./check-first-payment.mjs";

test("Pancake test checkout, signed notifications and account isolation", async t => {
  assert.notEqual(process.env.NODE_ENV, "production");
  const originalCheckout = process.env.CHECKOUT_ENABLED;
  t.after(() => {
    if (originalCheckout === undefined) delete process.env.CHECKOUT_ENABLED;
    else process.env.CHECKOUT_ENABLED = originalCheckout;
  });
  process.env.CHECKOUT_ENABLED = "true";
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
  const offer = { benefits: editions[0], environment: "SANDBOX", merchantId, productId, planId: randomUUID(), planRevision: 3, sku: "pro-v1", version: "0.1.0", amountMinor: 1234, currency: "USD", period: "days30", active: true };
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
      assert.equal(body.variables.ref, inquiry.onetimeOrders[0].orderMerchantExternalId);
      return Response.json({ data: inquiry }, { headers: { "x-waffo-environment": responseMode } });
    }
    if (body.orderId === "ORD_2222222222222222222222") {
      assert.ok(url.endsWith("/onetime-order/cancel-order"));
      return Response.json({ data: { orderId: body.orderId, status: "canceled" } }, { headers: { "x-waffo-environment": "test" } });
    }
    assert.ok(init.headers["X-Signature"]);
    let data;
    if (url.endsWith("/graphql")) {
      data = body.variables ? { onetimeProduct: { id: productId, storeId, metadata: { planId: offer.planId, revision: "3", period: offer.period }, status: "active", prices: [{ currency: "USD", priceInfo: { amount: catalogAmount, taxCategory } }] } }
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
  const snapshot = await db.order.findUniqueOrThrow({ where: { id: a.orderId } });
  assert.deepEqual(snapshot.benefitSnapshot, editions[0]);
  assert.equal(requests[0].metadata.benefitId, "pro-hosted-v1");
  assert.equal(orderBenefits({ ...snapshot, benefitSnapshot: { ...editions[0], domains: 100 } }), undefined);
  assert.ok(matchesBenefits({ ...snapshot, benefitSnapshot: null }, { version: "0.1.0" }));
  assert.equal(checkoutAmount(offer, user.id), 1234);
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
    mode: "test", storeId, eventType: "order.completed", eventId: "PAY_4444444444444444444444",
    data: { paymentId: "PAY_4444444444444444444444", orderId: "ORD_1234567890123456789012", orderStatus: "completed", paymentStatus: "succeeded",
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
  assert.equal(await wrong("PAY_benefits", { orderMetadata: { ...event.data.orderMetadata, benefitId: "business-hosted-v1" } }), 409);
  assert.equal(await wrong("PAY_price", { chargedAmount: "0.01" }), 409);
  assert.deepEqual(await status(), { status: "PENDING" });
  const base = { ...event, timestamp: new Date().toISOString() };
  assert.deepEqual(await Promise.all([notify(base), notify(base)]), [200, 200]);
  const checkDays = async (id, days) => {
    const grants = await db.entitlement.findMany({ where: { orderId: id } });
    assert.equal(grants.length, 7);
    assert.ok(grants.every(g => +g.expiresAt - +g.startsAt === days * 86400000));
  };
  await checkDays(a.orderId, 30);
  assert.equal((await status()).status, "PAID");
  assert.deepEqual(await pay(), { orderId: a.orderId });
  const approved = await db.paymentEvent.findFirstOrThrow({ where: { ...merchant, eventType: "order.completed", processedAt: { not: null } } });
  assert.equal(await replayGrants(a.orderId, approved.id, actorId, randomUUID(), "核对"), "replayUnchanged");
  const filed = { ...base, eventType: "chargeback.filed", eventId: "CHB_fixture", data: {
    ...base.data, chargeback: { chargebackId: "CHB_fixture", status: "OPEN", currency: "USD", disputedAmount: "12.34" } } };
  assert.equal(await notify(filed), 200);
  const dispute = await db.dispute.findFirstOrThrow({ where: merchant });
  assert.equal(await reviewPeriod(a.orderId, dispute.providerId, dispute.updatedAt.toISOString(), "HOLD_PERIOD", actorId, randomUUID(), "复核"), "periodHeld");
  assert.equal((await grantsFor(user.id, a.orderId)).length, 0);
  host = "checkout.waffo.ai";
  offer.sku = "business-v1";
  offer.period = "days365";
  offer.benefits = editions[1];
  const pending = await pay();
  const unpaid = { id: "ORD_2222222222222222222222", storeId, testMode: true, status: "pending",
    merchantProvidedBuyerIdentity: user.id, orderMerchantExternalId: pending.orderId, currency: "USD",
    onetimeProduct: { id: productId }, metadata: JSON.stringify(requests.at(-1).metadata), createdAt: new Date() };
  inquiry = { onetimeOrders: [unpaid], payments: [] };
  const expired = new Date(Date.now() - 31 * 60000);
  await db.order.update({ where: { id: pending.orderId }, data: { createdAt: expired } });
  assert.equal(await reconcile(pending.orderId, user.id), "orderWaiting");
  unpaid.createdAt = expired;
  assert.equal(await reconcile(pending.orderId, user.id), "orderClosed");
  const annual = await pay();
  assert.notEqual(annual.orderId, pending.orderId);
  const ended = new Date(Date.now() - 60000);
  const started = new Date(+ended - 365 * 86400000);
  const old = await db.order.create({ data: { userId: user.id, environment: "SANDBOX", merchantId, sku: "business-v1",
    status: "PAID", billingPeriod: "days365", termsVersion: "test", priceVersion: "old", amountMinor: 4900, currency: "USD",
    payments: { create: { status: "SUCCEEDED", periodNumber: 1, periodStart: started, periodEnd: ended } },
    entitlements: { create: { resource: "snow", version: "0.1.0", period: "1", startsAt: started, expiresAt: ended } },
    sites: { create: { slot: 1, domain: "paused.example.com", verifiedAt: started, revision: 1, paused: true,
      releases: { create: { revision: 1, effect: "snow", version: "0.1.0", path: "/blog" } } } },
  }, include: { sites: true } });
  const business = { ...base, eventId: "PAY_business", data: { ...base.data, paymentId: "PAY_business",
    orderId: "ORD_business", orderMerchantExternalId: annual.orderId, orderMetadata: requests.at(-1).metadata } };
  const refund = (id, value) => ({ ...business, eventType: "refund.succeeded", eventId: id, data: {
    ...business.data, refundStatus: "succeeded", originalChargedAmount: "12.34", refundedAmount: value } });
  assert.equal(await notify(refund("REF_1", "2.34")), 200);
  assert.equal(await notify(business), 200);
  await checkDays(annual.orderId, 365);
  const retained = await db.effectSite.findUniqueOrThrow({ where: { key: old.sites[0].key }, include: { releases: true } });
  assert.equal(retained.orderId, annual.orderId);
  assert.equal(retained.paused, true);
  assert.equal(retained.releases[0].path, "/blog");
  assert.equal(await notify(refund("REF_1", "2.34")), 200);
  assert.equal(await notify(refund("REF_2", "10.00")), 200);
  assert.equal(await db.entitlement.count({ where: { orderId: annual.orderId, revokedAt: null } }), 0);
  assert.equal(await notify(business), 200);
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: annual.orderId } })).status, "REFUNDED");
  offer.sku = "pro-v1";
  offer.period = "days30";
  offer.benefits = editions[0];
  const retryOffer = { ...offer };
  const paid = { id: base.data.paymentId, testMode: true, status: "succeeded" };
  const remote = { storeId, merchantProvidedBuyerIdentity: user.id, currency: "USD", onetimeProduct: { id: productId } };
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
  assert.equal(mail.length, 1);
  const receiptState = async id => (await db.order.findUniqueOrThrow({ where: { id } })).receiptStatus;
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
  assert.equal(await notify(base), 401);
  assert.equal(await liveNotify(base), 403);
  assert.equal(await liveNotify({ ...base, mode: "prod" }), 409);
  assert.equal(await reconcile(a.orderId, user.id), "orderReview");
  offer.period = "days30";
  const source = (origin, host) => billingOrigin(new Request(origin, { headers: { origin, host } }));
  assert.equal(source(origin, "localhost:4000"), null);
  assert.equal(source("https://starrudder.cc", "other.test"), null);
  assert.equal(source("https://starrudder.cc", "starrudder.cc"), "https://starrudder.cc");
  process.env.NEXT_PUBLIC_SITE_URL = "https://starrudder.cc";
  process.env.EFFECT_HOSTING_ENABLED = "false";
  assert.equal(checkoutEnabled(), false);
  process.env.EFFECT_HOSTING_ENABLED = "true";
  delete process.env.CHECKOUT_ENABLED;
  assert.equal(checkoutEnabled(), false);
  process.env.CHECKOUT_ENABLED = "true";
  assert.equal(checkoutEnabled(), true);
  const resultUrl = "https://starrudder.cc/checkout/result";
  await assert.rejects(checkout(retryOffer, user.id, resultUrl), /Invalid merchant or offer/);
  const plan = { id: offer.planId, revision: 3, domains: 1, hosting: true, clientSites: false, seoScans: null, effects: true, syncState: "synced", productId,
    period: "days30", amountMinor: 1900, remoteState: "active", checkedAt: new Date() };
  const findPlan = db.paidPlan.findUnique;
  db.paidPlan.findUnique = async () => plan;
  t.after(() => { db.paidPlan.findUnique = findPlan; });
  assert.equal(await transactionOffer(), null);
  plan.liveState = "active";
  plan.differences = "生产差异";
  assert.equal(await transactionOffer(), null);
  plan.differences = null;
  plan.domains = 3;
  assert.equal(await transactionOffer(), null);
  plan.domains = 1;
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
  assert.equal(checkoutAmount({ ...liveOffer, sku: "business-v1", period: "days365", amountMinor: 4900 }, user.id), 4900);
  assert.equal(checkoutAmount(liveOffer, user.id), 100);
  const specialQuote = purchaseQuote(liveOffer, user.id);
  assert.notEqual(specialQuote, purchaseQuote(liveOffer, ordinary));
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
  assert.notEqual(purchaseQuote(liveOffer, user.id), specialQuote);
  assert.deepEqual(await liveCheckout(), { orderId });
  const metadata = requests.at(-1).metadata;
  const liveOrder = { ...merchant, environment: "LIVE", id: orderId };
  assert.equal((await db.order.findFirstOrThrow({ where: liveOrder })).status, "PENDING");
  assert.equal((await db.order.findFirstOrThrow({ where: liveOrder })).amountMinor, 100);
  process.env.CHECKOUT_ENABLED = "false";
  await assert.rejects(liveCheckout(), /Checkout paused/);
  const liveEvent = payload => ({ ...payload, mode: "prod", data: { ...payload.data,
    orderMerchantExternalId: orderId, orderMetadata: metadata } });
  const liveCharge = liveEvent(base);
  liveCharge.data.chargedAmount = "1.00";
  liveCharge.data.listPrice = { total: "1.00" };
  assert.equal(await liveNotify(liveCharge), 200);
  assert.equal(await liveNotify(liveCharge), 200);
  await checkDays(orderId, 30);
  const purchase = { ...remote, id: event.data.orderId, testMode: false, status: "completed",
    orderMerchantExternalId: orderId, metadata: JSON.stringify(metadata) };
  const payment = { ...paid, orderId: purchase.id, orderMerchantExternalId: orderId,
    amount: { display: "1.00", currency: "USD" }, pspAmountDetails: { amount: "1.00", currency: "USD" },
    snapshotAmountDetails: { total: "1.00" },
    refundedAmount: { display: "0.00" }, refunds: [] };
  inquiry = { onetimeOrders: [purchase], payments: [payment] };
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
  assert.equal((await maintainOrders()).checked, 0);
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
  assert.equal(mail.length, beforeLive + 2);
  for (const message of mail.slice(beforeLive)) {
    assert.equal(message.to, user.email);
    assert.ok(message.text.includes(resultUrl + "?order=" + orderId));
    assert.doesNotMatch(message.subject + message.text, /test|测试|未实际扣款/i);
  }
  assert.equal(await requestRefund(base.data.orderMetadata.requestId, actorId, "12.34", "跨环境"), "refundInvalid");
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
  payment.refundedAmount.display = "1.00";
  payment.refunds.push({ id: "REF_1111111111111111111111", status: "succeeded", paymentId: payment.id,
    orderMerchantExternalId: orderId, refundTicketMerchantExternalId: reservation.refundRequestId,
    amount: payment.amount, pspAmountDetails: payment.pspAmountDetails });
  assert.equal(await reconcile(orderId, user.id), "orderRefund");
  assert.equal(await reconcile(orderId, user.id), "orderChecked");
  assert.equal(await db.entitlement.count({ where: { orderId, revokedAt: null } }), 0);
  assert.equal((await db.refund.findUniqueOrThrow({ where: { refundRequestId: reservation.refundRequestId } })).status, "SUCCEEDED");
  process.env.NODE_ENV = "test";
  process.env.WAFFO_ENV = "test";
  assert.equal(await notify({ ...liveCharge, mode: "test" }), 409);
  assert.equal(await reconcile(orderId, user.id), "orderReview");
});
