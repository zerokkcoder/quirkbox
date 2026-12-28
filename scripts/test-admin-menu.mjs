import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { base, withChrome } from "./chrome.mjs";
import { views } from "../src/features/admin/views.ts";
import labels from "../src/features/admin/labels.json" with { type: "json" };

const now = Date.now();
const reference = "sample-".repeat(6);
const order = { kind: "order", id: reference, createdAt: now, canReconcile: true, sku: "pro-v1",
  environment: "LIVE", status: "PAID", statusLabel: "已付款", user: { email: "buyer@example.invalid" },
  amountMinor: 100, currency: "USD", sites: [], reminders: [], nextCheckAt: now,
  payments: [{ status: "SUCCEEDED", paymentRequestId: reference, periodNumber: 1, providerId: "fixture",
    events: [], refunds: [], disputes: [], grants: Array.from({ length: 7 }, (_, i) => ({ resource: "权益" + i, state: "有效" })) }] };
const quota = { kind: "quota", reference, grants: [], used: 1, expiresAt: now };
const fixtures = {
  sites: [{ kind: "site", key: reference, orderId: reference, domain: "shop.example.invalid", revision: 2,
    paused: false, verifiedAt: now, connectedAt: now, order: { ...order, payments: [{ periodEnd: now + 600000 }] },
    releases: [{ revision: 2, effect: "snow" }, { revision: 1, effect: "fireworks" }] }],
  orders: [order, { ...order, id: "second", payments: [{ ...order.payments[0], events: [
    { id: 1, eventType: "reconcile.review", eventId: "review:test", providerStatus: "identity", receivedAt: now, amountMinor: null },
  ] }] }],
  users: [{ ...quota, user: { id: reference, createdAt: now, email: order.user.email, _count: { sessions: 1 } } }],
  guests: [quota], grants: [{ kind: "grant", id: 1, reference, source: "MANUAL", createdAt: now, expiresAt: now + 600000 }],
  usage: [{ kind: "usage", reference, createdAt: now }], admins: [{ kind: "admin", username: "preview", id: reference, createdAt: now }],
  audit: [{ kind: "audit", action: "GRANT", reference, actorId: reference, createdAt: now, id: 1 }],
  plans: [{ kind: "plan", name: "StarRudder", billing: "永久买断 · USD 19.98", status: "已同步", features: [], plan: { productId: reference, revision: 8, liveState: "active" } }],
  effects: [{ kind: "effect", slug: "snow", name: { zh: "飘雪" }, version: "0.1.0", defaults: {}, tier: "free" }],
};

await withChrome(async send => {
  await send("Page.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `
    const original = window.fetch;
    const interval = window.setInterval;
    window.setInterval = (fn, ms, ...args) => {
      if (ms === 60000) window.pollDashboard = fn;
      return interval(fn, ms, ...args);
    };
    window.requests = [];
    window.fetch = async (url, options) => {
      if (url !== "/api/admin") return original(url, options);
      const { view, query } = JSON.parse(options.body);
      window.lastQuery = query;
      requests.push(view);
      if (window.offline) throw new TypeError("Offline");
      if (sessionStorage.staff && view === "orders") return Response.json({ error: "denied" }, {status:403});
      return Response.json({ identity: { username: "preview", superAdmin: !sessionStorage.staff, remainingMs: 600000 },
        ...(view === "dashboard" ? {stats:{users:0, sessions:0, pro:0, scans:0},updatedAt:Date.now(),
          alerts: sessionStorage.staff ? undefined : {orders: {"权益缺失": 2}, failures:{signature:3}, start: Date.now()}} : {rows:(${JSON.stringify(fixtures)})[view] ?? []}) });
    };
    window.menu = name => [...document.querySelectorAll("nav button")].find(b => b.ariaLabel === name && b.offsetWidth);
  ` });
  const read = async expression => (await send("Runtime.evaluate", { expression, returnByValue: true })).result.value;
  async function active(view) {
    for (let i = 0; i < 180; i++) {
      if (await read(`window.menu?.("${labels[view]}")?.getAttribute("aria-current") === "page" && !menu("${labels[view]}").disabled`)) return;
      await wait(100);
    }
    throw Error("Missing selected menu " + view);
  }
  const origin = process.argv[2] ? base.origin : "http://localhost:4000";
  await send("Page.navigate", { url: origin + "/admin" });
  await active("dashboard");
  for (const width of [390, 1366]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: 844, mobile: width === 390, deviceScaleFactor: 1 });
    await wait(300);
    assert.ok(await read('document.querySelector("main").scrollWidth <= document.querySelector("main").clientWidth'));
    assert.ok(await read('document.querySelector("main").innerText.includes("签名缺失或无效")'));
  }
  for (const offline of [true, false]) {
    await read(`window.offline = ${offline}; pollDashboard()`);
    for (let i = 0; i < 50 && await read('document.querySelector("main").innerText.includes("订单预警")') === offline; i++) await wait(100);
    assert.equal(await read('document.querySelector("main").innerText.includes("订单预警")'), !offline);
  }
  await read('[...document.querySelectorAll("main button")].find(b=>b.textContent.includes("权益缺失")).click()');
  await active("orders");
  assert.equal(await read("lastQuery"), "权益缺失");
  for (const view of [...views.slice(1), "dashboard"]) {
    await read(`menu("${labels[view]}").click()`);
    await active(view);
    assert.equal(await read("location.pathname + location.search"), view === "dashboard" ? "/admin/dashboard" : "/admin?view=" + view);
    await read("window.beforeRefresh = true");
    await send("Page.reload");
    for (let i = 0; i < 180 && await read("window.beforeRefresh"); i++) await wait(100);
    await active(view);
    assert.equal(await read("requests[0]"), view);
    if (view !== "dashboard") {
      for (const width of [320, 1366]) {
        await send("Emulation.setDeviceMetricsOverride", { width, height: 844, mobile: false, deviceScaleFactor: 1 });
        await wait(100);
        if (width === 320 && view === "orders") {
          await read('const pick = document.querySelector("select[aria-label=筛选订单]"); pick.value="付款失败"; pick.dispatchEvent(new Event("change", {bubbles:true}))');
          assert.equal(await read("lastQuery"), "付款失败");
        }
        assert.ok(await read('document.querySelector("main").scrollWidth <= document.querySelector("main").clientWidth'), view + " " + width);
      }
      assert.ok(await read('!!document.querySelector("main input[type=search]")'));
    }
    if (view === "sites") {
      await read('document.querySelector("main summary").click()');
      assert.match(await read('document.querySelector("main details").innerText'), /已连接[\s\S]*回滚发布/);
      await read('[...document.querySelectorAll("main button")].find(b=>b.textContent==="解绑网站").click()');
      await wait(200);
      assert.match(await read('document.querySelector("dialog[open]").innerText'), /shop.example.invalid[\s\S]*永久删除/);
      assert.equal(await read('document.querySelector("form[name=REMOVE_SITE]").checkValidity()'), false);
      await read('document.querySelector("dialog[open]").requestClose()');
    }
    if (view === "orders") {
      const first = 'document.querySelector("main details")';
      assert.match(await read(first + ".innerText"), /已付款[\s\S]*有效权益 7 项/);
      assert.doesNotMatch(await read(first + ".innerText"), /对账差异|手动同步|下次自动核对|申请退款/);
      assert.match(await read('document.querySelectorAll("main details.group")[1].innerText'), /对账差异/);
      await read(first + '.querySelector("summary").click()');
      assert.match(await read(first + ".innerText"), /手动同步订单/);
      assert.doesNotMatch(await read(first + ".innerText"), /下次自动核对/);
      await read('document.querySelector("form[role=search] input").value = "buyer@example.invalid"; document.querySelector("form[role=search]").requestSubmit()');
      await active(view);
      assert.equal(await read("lastQuery"), "buyer@example.invalid");
    }
    console.log("PASS", view);
  }
  await read('sessionStorage.staff = "1"');
  await send("Page.navigate", { url: origin + "/admin?view=orders" });
  for (let i = 0; i < 180 && !(await read('window.requests?.includes("orders")')); i++) await wait(100);
  await active("dashboard");
  assert.equal(await read('requests[0]'), "orders");
  assert.equal(await read('!!menu("订单与收款")'), false);
  assert.equal(await read('!!menu("网站管理")'), false);
  assert.equal(await read('document.querySelector("main").innerText.includes("订单预警")'), false);
});
