import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { base, restrictStorage, withChrome } from "./chrome.mjs";
import { db } from "../src/lib/db.ts";
import { digest } from "../src/features/account/server/auth.ts";
import { sandboxMerchant } from "../src/features/billing/pancake.ts";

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
        visible:!!window.plan?.("Pro"), loaded:typeof window.plan?.("Pro")?.onclick, attempts:window.attempts?.length})`);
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
    for (const [locale, width, name, sku] of [["en", 1366, "Pro", "pro-v1"], ["zh", 390, "Business", "business-v1"]]) {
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
      assert.match(await evaluate("question"), /automatic renewal|自动续费/);
      assert.deepEqual(await evaluate("attempts"), []);
      await evaluate("window.accept = true");
      for (const status of [503, 200]) {
        assert.ok(await evaluate(button + ".focus(); document.activeElement === " + button));
        for (const type of ["keyDown", "keyUp"]) {
          await send("Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: type === "keyDown" ? "\r" : "" });
        }
        await ready(button + ".disabled");
        await evaluate(button + ".click()");
        const acceptRenewal = await evaluate("attempts[0].acceptRenewal");
        assert.ok(acceptRenewal.startsWith("SANDBOX/" + sku + "/"));
        assert.deepEqual(await evaluate("attempts"), Array(status === 503 ? 1 : 2).fill({ sku, locale, acceptRenewal }));
        await evaluate("respond(" + status + ")");
        if (status === 503) await ready('document.querySelector("main [role=alert]") && !' + button + ".disabled");
      }
      await ready('location.pathname === "' + prefix + '/checkout/result" && document.querySelector("main h2")');
      console.log("PASS", locale, width, name, "keyboard, busy state, retry, result");
    }
    assert.equal(await db.order.count({ where: { userId: user.id } }), 0);
    const otherToken = randomUUID();
    const orderId = randomUUID();
    const other = await db.user.create({ data: {
      email: randomUUID() + "@example.invalid", termsVersion: "test", quota: { create: {} },
      sessions: { create: { digest: digest(otherToken), expiresAt: new Date(Date.now() + 600000) } },
      orders: { create: { id: orderId, sku: "fixture", status: "CANCELLED", environment: "SANDBOX",
        merchantId: randomUUID(), termsVersion: "test", priceVersion: "test", amountMinor: 1900, currency: "USD" } },
    } });
    try {
      for (const prefix of ["/zh", ""]) {
        await send("Network.setCookie", { url: base.origin, name: "sr-session", value: otherToken, httpOnly: true });
        await send("Page.navigate", { url: base.origin + prefix + "/checkout/result?order=" + orderId });
        await ready('document.querySelector("main")?.innerText.includes("' + orderId + '") && document.readyState === "complete"');
        await send("Network.setCookie", { url: base.origin, name: "sr-session", value: token, httpOnly: true });
        await evaluate('new BroadcastChannel("starrudder-session").postMessage("changed")');
        await ready('location.pathname === "' + prefix + '/dashboard/orders" && !!window.plan?.("Pro")');
        assert.equal(await evaluate("location.search"), "");
        assert.ok(!await evaluate('document.body.innerText.includes("' + orderId + '")'));
      }
      console.log("PASS account switch clears the previous order and keeps the language");
    } finally {
      await db.order.delete({ where: { id: orderId } });
      await db.user.delete({ where: { id: other.id } });
    }
  });
  assert.equal(await db.order.count({ where: { userId: user.id } }), 0);
} finally {
  await db.user.delete({ where: { id: user.id } });
  await db.$disconnect();
}
