import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cpus } from "node:os";
import { setTimeout as wait } from "node:timers/promises";
import { gzipSync } from "node:zlib";
import ts from "typescript";
import { effects } from "../src/features/effects/catalog.ts";
import { base, withChrome } from "./chrome.mjs";
import { rendererDependencies } from "./renderer-name.mjs";

function modules(item) {
  const pro = item.tier === "pro";
  const names = ["catalog", "particles", "runtime", ...rendererDependencies(item), ...(pro ? [item.slug, "index"] : [item.slug === "snow" ? "snow" : "free"])];
  return Object.fromEntries(names.map(name => {
    const source = pro ? readFileSync(`build/effects/${item.slug}/${item.version}/${name}.js`, "utf8") :
      ts.transpileModule(readFileSync(`src/features/effects/${name}.ts`, "utf8"), {
        compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, rewriteRelativeImportExtensions: true },
      }).outputText;
    return [name, source];
  }));
}

// Resolve the local modules in memory. No private file server is needed.
async function setup(item, sources) {
  const urls = {};
  for (const [name, source] of Object.entries(sources)) {
    const code = source.replace(/"\.\/(.+?)\.js"/g, (_, key) => JSON.stringify(urls[key]));
    urls[name] = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
  }
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:100";
  document.body.append(host);
  let mount;
  if (urls.index) {
    const pro = await import(urls.index);
    mount = () => pro.mount(host);
  } else {
    const runtime = await import(urls.runtime);
    const library = await import(urls.snow || urls.free);
    const name = { snow: "snowfall", "cherry-blossoms": "cherryBlossoms", confetti: "confetti", "star-trail": "starTrail" }[item.slug];
    mount = () => runtime.mount(host, library[name](), item.defaults);
  }
  Object.values(urls).forEach(url => URL.revokeObjectURL(url));
  for (let i = 0; i < 20; i++) {
    const instance = mount();
    if (host.childElementCount !== 1) throw Error("Unexpected canvas count");
    instance.destroy();
    if (host.childElementCount) throw Error("Detached effect left a canvas");
  }
  window.layer = mount();
  return host.firstChild.width;
}

await withChrome(async send => {
  console.log(cpus()[0].model, process.platform, process.arch);
  await send("Performance.enable");
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
  async function evaluate(expression) {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
  async function heap() {
    await send("HeapProfiler.collectGarbage");
    return (await send("Runtime.getHeapUsage")).usedSize;
  }
  async function taskTime() {
    return (await send("Performance.getMetrics")).metrics.find(m => m.name === "TaskDuration").value;
  }
  console.log("width page effect gzipBytes fps taskMsPerSec liveHeapDeltaKiB");
  for (const [width, height, deviceScaleFactor] of [[1366, 900, 1], [390, 844, 2]]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor, mobile: width === 390 });
    for (const url of ["about:blank", new URL("/zh/pricing", base).href]) {
      for (const item of [null, ...effects]) {
        await send("Page.navigate", { url });
        for (let i = 0; i < 200; i++) {
          if (await evaluate(`location.href===${JSON.stringify(url)} && document.readyState==="complete"`)) break;
          await wait(100);
        }
        await wait(500);
        assert.equal(await evaluate("location.href"), url);
        if (url === "about:blank") {
          await evaluate('document.head.innerHTML = \'<meta name="viewport" content="width=device-width,initial-scale=1">\'');
        } else assert.equal(await evaluate('document.querySelectorAll("#effects article").length'), effects.length);
        assert.equal(await evaluate("innerWidth"), width);
        const sources = item ? modules(item) : {};
        const bytes = Object.values(sources).reduce((n, source) => n + gzipSync(source).length, 0);
        const before = await heap();
        if (item) assert.ok(await evaluate(`(${setup})(${JSON.stringify(item)},${JSON.stringify(sources)})`));
        await wait(300);
        const start = await taskTime();
        const [frames, ms] = await evaluate(`new Promise(resolve => {
          let n = 0;
          requestAnimationFrame(begin => requestAnimationFrame(function frame(t) {
            n++;
            if (t - begin >= 3200) resolve([n, t - begin]);
            else requestAnimationFrame(frame);
          }));
        })`);
        const busy = (await taskTime()) - start;
        const memory = await heap() - before;
        if (item) await evaluate("layer.destroy()");
        console.log(width, url === "about:blank" ? "blank" : "pricing", item?.slug ?? "baseline", bytes,
          (frames * 1000 / ms).toFixed(1), Math.round(busy * 1e6 / ms), Math.round(memory / 1024));
      }
    }
  }
});
