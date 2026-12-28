import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { readFileSync } from "node:fs";
import { effectScript } from "../src/features/effects/export.ts";
import { effects } from "../src/features/effects/catalog.ts";
import { base, restrictStorage, withChrome } from "./chrome.mjs";

await withChrome(async send => {
  async function evaluate(expression) {
    const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception.description);
    return result.result.value;
  }
  async function ready(condition) {
    for (let n = 0; n < 180; n++) {
      if (await evaluate("Boolean(" + condition + ")")) return;
      await wait(100);
    }
    throw Error("Timed out waiting for " + condition);
  }
  async function visit(path, selector) {
    await send("Page.navigate", { url: base.origin + path });
    await ready(`location.pathname === "${path}" && document.readyState === "complete" && document.querySelector("${selector}")`);
    await wait(450);
  }

  await send("Page.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `
    const originalFetch = window.fetch;
    window.fetch = (url, options) => {
      if (url === "/api/auth/request-code" || url === "/api/auth/verify") return Promise.resolve(Response.json({ ok: true }));
      if (url === "/api/seo-scan") return Promise.resolve(Response.json({ signedIn: true }));
      return originalFetch(url, options);
    };
    window.control = label => [...document.querySelectorAll("main button")].find(b => b.innerText.trim() === label || b.ariaLabel === label);
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => {window.copied = text} } });
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function() {
      if (this.download) window.download = fetch(this.href).then(response => response.text());
      else click.call(this);
    };
  ` });
  await visit("/effects", "main article");
  await evaluate('document.querySelector("main input[type=checkbox]").click()');
  await ready('document.querySelectorAll("main article").length === 4');
  await evaluate('control("Nature").click()');
  await ready('document.querySelectorAll("main article").length === 2');
  assert.equal(await evaluate('document.querySelectorAll("main article button").length'), 0);
  await evaluate('document.querySelector("main article a").click()');
  await ready('location.pathname === "/effects/snow" && document.querySelector("main canvas")');
  assert.equal(await evaluate('!!document.querySelector("dialog[open]")'), false);

  for (const item of effects) {
    const path = "/effects/" + item.slug;
    await visit(path, "main canvas");
    assert.ok(await evaluate('document.querySelector("main #customize input[type=range]") !== null'));
    await evaluate('control("Phone").click(); control("Dark").click()');
    await ready('document.querySelector("canvas").clientWidth <= 240');
    await evaluate(`const slider = document.querySelector("input[type=range]");
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(slider,93);
      slider.dispatchEvent(new Event("input",{bubbles:true}))`);
    await ready('document.querySelector("main").innerText.includes("93")');
    if (item.slug === "bunting") {
      await evaluate(`const label = document.querySelector("main input[maxlength='16']");
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(label,"<生日快乐>");
        label.dispatchEvent(new Event("input",{bubbles:true}))`);
      await visit(path, "main canvas");
      await ready(`document.querySelector("main input[maxlength='16']")?.value === "生日快乐"`);
    }
    if (item.slug === "snow") {
      await evaluate('document.querySelector("header a[href^=\'/login\']").click()');
      await ready('location.pathname === "/login" && document.querySelector("main input[type=email]")');
      for (const [selector, value] of [["[type=email]", "editor@example.invalid"], ["[autocomplete=one-time-code]", "123456"]]) {
        await ready(`document.querySelector("main input${selector}")`);
        await evaluate(`{
          const input = document.querySelector("main input${selector}");
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(input,"${value}");
          input.dispatchEvent(new Event("input",{bubbles:true}));
          input.form.querySelector("input[type=checkbox]")?.click();
          input.form.requestSubmit();
        }`);
      }
      await ready(`location.pathname === "${path}" && document.querySelector("main input[type=range]")?.value === "93"`);
    }
    if (item.tier === "pro") {
      assert.equal(await evaluate('document.querySelector("main textarea")'), null);
      assert.equal(await evaluate('!!control("Download JS") && !!control("Download offline HTML")'), true);
      assert.equal(await evaluate('document.documentElement.innerHTML.includes("host.starRudderEffect = mount")'), false);
      if (item.slug === "winter") {
        await evaluate('control("Download JS").click()');
        await ready('location.pathname === "/login"');
        assert.equal(await evaluate('new URLSearchParams(location.search).get("next")'), path);
        await visit(path, "main canvas");
      }
      // The commerce suite covers authentication. Exercise the actual standalone bundle offline.
      const template = readFileSync("build/paid/" + item.slug + ".js", "utf8");
      const js = effectScript(item, template, { ...item.defaults, density: 93 }, "pro");
      await evaluate(`window.fetch = (url, options) => url === "/api/billing/downloads"
        ? Promise.resolve(new Response(${JSON.stringify(js)})) : originalFetch(url, options); true`);
    } else {
      await evaluate('control("Copy embed code").click()');
      await ready('window.copied && window.copied.includes(\'"density":93\')');
      await evaluate('navigator.clipboard.writeText=async()=>{throw Error()};control("Copy embed code").click()');
      await ready('document.querySelector("main details[open] textarea")?.value === window.copied');
      await evaluate('control("Download JS").click()');
      assert.ok(await evaluate("download.then(js => copied.includes(js) && !js.includes('glassRain') && !js.includes('fireworks'))"));
    }
    await evaluate('window.download = null; control("Download offline HTML").click(); window.demo=document.createElement("iframe"); document.body.append(demo); true');
    await ready("window.download !== null");
    await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    try {
      await evaluate("download.then(html => { demo.srcdoc = html })");
      await ready('demo.contentDocument.querySelector("canvas")');
      if (item.slug === "idle-screensaver") {
        assert.equal(await evaluate('demo.contentDocument.querySelector("canvas").getContext("2d").getImageData(0,0,1,1).data[3]'), 0);
        await wait(30600);
      }
      assert.ok(await evaluate(`(() => {
        const root = demo.contentDocument.querySelector("main");
        const canvas = root.querySelector("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx.getImageData(0,0,canvas.width,canvas.height).data.some((v,i) => i%4 === 3 && v)) return false;
        for (const type of ["pointermove","pointerdown"]) {
          root.dispatchEvent(new demo.contentWindow.PointerEvent(type, { isPrimary:true, pointerType:"touch", clientX:100, clientY:60 }));
        }
        return true;
      })()`), item.slug);
      assert.equal(await evaluate("demo.contentWindow.performance.getEntriesByType('resource').length"), 0);
      await evaluate('demo.contentDocument.querySelector("button").click()');
      await ready('demo.contentDocument.querySelector("button").textContent === "Play"');
    } finally {
      await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    }
    await visit("/zh" + path, "main canvas");
    assert.equal(await evaluate('document.querySelector("main input[type=range]").value'), "93");
    await evaluate('control("重置").click()');
    await ready('document.querySelector("main input[type=range]").value === "' + item.defaults.density + '"');
    console.log("PASS", item.slug);
  }

  await restrictStorage(send);
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 1 });
  await visit("/effects/snow", "main canvas");
  assert.ok(await evaluate('!!control("Play")'));
  await evaluate('control("Play").click()');
  await ready('control("Pause")');
  const { nodes } = await send("Accessibility.getFullAXTree");
  assert.ok(nodes.some(node => node.role?.value === "slider" && node.name?.value === "Density"));
  const density = 'document.querySelector("main input[type=range]")';
  await evaluate(density + ".focus()");
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "End", code: "End", windowsVirtualKeyCode: 35 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "End", code: "End", windowsVirtualKeyCode: 35 });
  await ready(density + ".value === " + density + ".max");
  await evaluate('control("Copy embed code").click()');
  await ready(`window.copied?.includes('"density":' + ${density}.max)`);
  await visit("/zh/effects/snow", "main canvas");
  assert.equal(await evaluate(density + ".valueAsNumber"), effects.find(item => item.slug === "snow").defaults.density);
  console.log("PASS keyboard edit, export and default settings without Web Storage");
});
