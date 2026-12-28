import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { base, restrictStorage, withChrome } from "./chrome.mjs";
import { db } from "../src/lib/db.ts";
import { digest } from "../src/features/account/server/auth.ts";
import { proBundle, sandboxMerchant, transactionOffer } from "../src/features/billing/pancake.ts";
import { siteConfig } from "../src/config/site.ts";

assert.ok(sandboxMerchant() && base.port === "4000", "Start the local Test server on port 4000");
const token = randomUUID();
const user = await db.user.create({ data: {
  email: randomUUID() + "@example.invalid", termsVersion: "test", quota: { create: {} },
  sessions: { create: { digest: digest(token), expiresAt: new Date(Date.now() + 600000) } },
} });
try {
  await withChrome(async send => {
    async function evaluate(expression) {
      const response = await send("Runtime.evaluate", { expression, returnByValue: true });
      if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
      return response.result.value;
    }
    async function ready(expression) {
      for (let n = 0; n < 200; n++) {
        if (await evaluate(expression)) return;
        await wait(100);
      }
      const state = await evaluate(`({path:location.pathname, ready:document.readyState, buttons:document.querySelectorAll("main button").length,
        visible:!!window.plan?.("StarRudder"), loaded:typeof window.plan?.("StarRudder")?.onclick, attempts:window.attempts?.length})`);
      throw Error("Timed out waiting for " + expression + " " + JSON.stringify(state));
    }
    await send("Network.enable");
    await send("Network.setBlockedURLs", { urls: ["*/api/billing/checkout*", "*://*.waffo.ai/*"] });
    await send("Network.setCookie", { url: base.origin, name: "sr-session", value: token, httpOnly: true });
    await send("Page.enable");
    await restrictStorage(send);
    await send("Page.addScriptToEvaluateOnNewDocument", { source: `
      const original = window.fetch;
      window.confirm = message => { window.question = message; return !!window.accept; };
      window.attempts = [];
      window.fetch = (url, options) => {
        if (url !== "/api/billing/checkout") return original(url, options);
        attempts.push(JSON.parse(options.body));
        return new Promise(resolve => { window.respond = status => resolve(Response.json({orderId:"${randomUUID()}"}, {status})); });
      };
      window.plan = name => [...document.querySelectorAll("main button")].find(button =>
        button.getClientRects().length && button.innerText.startsWith(name + " ·"));
    ` });
    for (const [locale, width, name, sku] of [["en", 1366, "StarRudder", "all-access-v1"], ["zh", 390, "StarRudder", "all-access-v1"]]) {
      const prefix = locale === "zh" ? "/zh" : "";
      const button = 'plan("' + name + '")';
      await send("Emulation.setDeviceMetricsOverride", { width, height: 844, mobile: width === 390, deviceScaleFactor: 1 });
      await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
      await send("Page.navigate", { url: base.origin + prefix + "/dashboard/orders" });
      await ready('location.pathname === "' + prefix + '/dashboard/orders" && document.readyState === "complete" && !!window.plan && typeof ' + button + '?.onclick === "function"');
      await evaluate('document.querySelector("[data-testid=theme-toggle]").click()');
      await ready('document.documentElement.classList.contains("dark")');
      assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth"));
      const { nodes } = await send("Accessibility.getFullAXTree");
      assert.ok(nodes.some(node => node.role?.value === "button" && node.name?.value.startsWith(name + " ·")));
      await evaluate(button + ".click()");
      assert.match(await evaluate("question"), /one-time|pay once|一次性/i);
      assert.deepEqual(await evaluate("attempts"), []);
      await evaluate("window.accept = true");
      for (const status of [503, 200]) {
        assert.ok(await evaluate(button + ".focus(); document.activeElement === " + button));
        for (const type of ["keyDown", "keyUp"]) {
          await send("Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: type === "keyDown" ? "\r" : "" });
        }
        await ready(button + ".disabled");
        await evaluate(button + ".click()");
        const acceptPurchase = await evaluate("attempts[0].acceptPurchase");
        assert.ok(acceptPurchase.startsWith("SANDBOX/" + sku + "/"));
        assert.deepEqual(await evaluate("attempts"), Array(status === 503 ? 1 : 2).fill({ sku, locale, acceptPurchase }));
        await evaluate("respond(" + status + ")");
        if (status === 503) await ready('document.querySelector("main [role=alert]") && !' + button + ".disabled");
      }
      await ready('location.pathname === "' + prefix + '/checkout/result" && document.querySelector("main h2")');
      console.log("PASS", locale, width, name, "keyboard, busy state, retry, result");
    }
    assert.equal(await db.order.count({ where: { userId: user.id } }), 0);
    const otherToken = randomUUID();
    const orderId = randomUUID();
    const offer = await transactionOffer();
    assert.ok(offer?.active);
    const other = await db.user.create({ data: {
      email: randomUUID() + "@example.invalid", termsVersion: "test", quota: { create: {} },
      sessions: { create: { digest: digest(otherToken), expiresAt: new Date(Date.now() + 600000) } },
      orders: { create: { id: orderId, sku: offer.sku, benefitSnapshot: offer.benefits, billingPeriod: offer.period, environment: offer.environment,
        merchantId: offer.merchantId, termsVersion: siteConfig.termsVersion, priceVersion: offer.productId,
        planRevision: offer.planRevision, amountMinor: offer.amountMinor, currency: offer.currency,
        payments: { create: { periodNumber: 1 } } } },
    } });
    const where = { orderId };
    try {
      async function check(kind, session = otherToken) {
        const response = await fetch(new URL("/api/me?plans=1", base), { headers: { cookie: "sr-session=" + session } });
        assert.match(response.headers.get("cache-control"), /private, no-store/);
        assert.deepEqual((await response.json()).user.plans, { "all-access-v1": kind });
      }
      const update = data => db.order.update({ where: { id: orderId }, data });
      await check("resume");
      await check("buy", token);
      await update({ amountMinor: offer.amountMinor + 1 });
      await check("review");
      await update({ createdAt: new Date(Date.now() - 3600000) });
      await check("checkRetry");
      await update({ status: "FAILED" });
      await check("retry");
      const startsAt = new Date(Date.now() - 60000);
      const expiresAt = new Date(Date.now() + 3600000);
      await update({ status: "PAID", amountMinor: offer.amountMinor, payments: { updateMany: {
        where: {}, data: { status: "SUCCEEDED", periodStart: startsAt, periodEnd: expiresAt },
      } } });
      await check("review");
      await update({ entitlements: { create: { resource: proBundle.resources[0], version: proBundle.version,
        period: "1", startsAt, expiresAt } } });
      await check("owned");
      for (const prefix of ["/zh", ""]) {
        await send("Network.setCookie", { url: base.origin, name: "sr-session", value: otherToken, httpOnly: true });
        await send("Page.navigate", { url: base.origin + prefix + "/pricing" });
        const link = 'document.querySelector(\'main a[href$="/dashboard/orders#all-access-v1"]\')';
        await ready(link + '?.innerText.includes("' + (prefix ? "已购买" : "Purchased") + '")');
        await evaluate(link + ".click()");
        await ready('location.hash === "#all-access-v1" && document.getElementById("all-access-v1")?.href?.endsWith("?order=' + orderId + '")');
        assert.ok(!await evaluate('plan("StarRudder")'));
        await evaluate('document.getElementById("all-access-v1").click()');
        await ready('location.pathname.endsWith("/checkout/result")');
        await ready('document.querySelector("main")?.innerText.includes("' + orderId + '") && document.readyState === "complete"');
        await send("Network.setCookie", { url: base.origin, name: "sr-session", value: token, httpOnly: true });
        await evaluate('new BroadcastChannel("starrudder-session").postMessage("changed")');
        await ready('location.pathname === "' + prefix + '/dashboard/orders" && !!window.plan?.("StarRudder")');
        assert.equal(await evaluate("location.search"), "");
        assert.ok(!await evaluate('document.body.innerText.includes("' + orderId + '")'));
      }
      await db.entitlement.updateMany({ where, data: { suspended: true } });
      await check("review");
      const end = new Date(Date.now() - 1000);
      await db.entitlement.updateMany({ where, data: { suspended: false, expiresAt: end } });
      await db.payment.updateMany({ where, data: { periodEnd: end } });
      await check("buy");
      console.log("PASS account switch clears the previous order and keeps the language");
    } finally {
      await db.entitlement.deleteMany({ where });
      await db.payment.deleteMany({ where });
      await db.order.delete({ where: { id: orderId } });
      await db.user.delete({ where: { id: other.id } });
    }
  });
  assert.equal(await db.order.count({ where: { userId: user.id } }), 0);
} finally {
  await db.user.delete({ where: { id: user.id } });
  await db.$disconnect();
}
