import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { effects } from "../src/features/effects/catalog.ts";
import { base, withChrome } from "./chrome.mjs";

await withChrome(async send => {
  const read = async expression => {
    const response = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (response.exceptionDetails) throw Error(response.exceptionDetails.exception.description);
    return response.result.value;
  };
  await send("Page.enable");
  for (const width of [390, 1366]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: 844, deviceScaleFactor: width === 390 ? 2 : 1, mobile: width === 390 });
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    for (const { slug } of effects.filter(e => e.tier === "pro")) {
      const path = (width === 390 ? "/zh" : "") + "/effects/" + slug;
      await send("Page.navigate", { url: base.origin + path });
      for (let i = 0; i < 300; i++) {
        if (await read('location.pathname === "' + path + '" && document.querySelector("#customize canvas")?.width > 0')) break;
        await wait(100);
      }
      const play = width === 390 ? "播放" : "Play";
      assert.ok(await read('document.querySelector("#customize")?.innerText.includes("' + play + '")'), path);
      assert.equal(await read('document.querySelectorAll("#customize textarea").length'), 0, path);
      assert.ok(await read("document.documentElement.scrollWidth <= innerWidth"), path);
      if (slug === "sticky-buy-bar") {
        assert.ok(await read(`(() => {
          const frame = document.querySelector("#customize [data-sr-demo] > div");
          const pane = frame.shadowRoot.querySelector("section > div");
          return getComputedStyle(pane).scrollbarWidth === "none" && pane.scrollWidth === pane.clientWidth && pane.scrollHeight > pane.clientHeight;
        })()`), path);
      }
      const fps = await read(`(async () => {
        const root = document.querySelector("#customize");
        const c = root.querySelector("canvas");
        const before = c.toDataURL();
        const toggle = [...root.querySelectorAll("button")].find(b => b.innerText.trim() === "${play}");
        toggle.click();
        const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
        await frame();
        await new Promise(resolve => setTimeout(resolve, 350));
        const start = await frame();
        let end = start, n = 0;
        while (end - start < 1300) { end = await frame(); n++; }
        toggle.click();
        await frame();
        const after = c.toDataURL();
        await frame();
        if (before === after || c.toDataURL() !== after) throw Error("Play or pause failed");
        const color = root.querySelector("input[type=color]");
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(color, color.value === "#d73d8b" ? "#12d9a9" : "#d73d8b");
        color.dispatchEvent(new Event("input", { bubbles: true }));
        await frame();
        await frame();
        if (c.toDataURL() === after) throw Error("Color change had no effect");
        return Math.round(n * 1000 / (end-start));
      })()`);
      console.log("PASS", path, width, fps, "fps");
    }
  }
});
