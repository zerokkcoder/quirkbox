import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { base, withChrome } from "./chrome.mjs";
import { views } from "../src/features/admin/views.ts";
import labels from "../src/features/admin/labels.json" with { type: "json" };

await withChrome(async send => {
  await send("Page.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `
    const original = window.fetch;
    window.requests = [];
    window.fetch = async (url, options) => {
      if (url !== "/api/admin") return original(url, options);
      const { view } = JSON.parse(options.body);
      requests.push(view);
      if (sessionStorage.staff && view === "orders") return Response.json({ error: "denied" }, {status:403});
      return Response.json({ identity: { username: "preview", superAdmin: !sessionStorage.staff, remainingMs: 600000 },
        ...(view === "dashboard" ? {stats:{users:0, sessions:0, pro:0, scans:0},updatedAt:Date.now()} : {rows:[]}) });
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
  for (const view of [...views.slice(1), "dashboard"]) {
    await read(`menu("${labels[view]}").click()`);
    await active(view);
    assert.equal(await read("location.pathname + location.search"), view === "dashboard" ? "/admin/dashboard" : "/admin?view=" + view);
    await read("window.beforeRefresh = true");
    await send("Page.reload");
    for (let i = 0; i < 180 && await read("window.beforeRefresh"); i++) await wait(100);
    await active(view);
    assert.equal(await read("requests[0]"), view);
    console.log("PASS", view);
  }
  await read('sessionStorage.staff = "1"');
  await send("Page.navigate", { url: origin + "/admin?view=orders" });
  for (let i = 0; i < 180 && !(await read('window.requests?.includes("orders")')); i++) await wait(100);
  await active("dashboard");
  assert.equal(await read('requests[0]'), "orders");
  assert.equal(await read('!!menu("订单与收款")'), false);
});
