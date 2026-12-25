import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const base = new URL(process.argv[2] ?? "http://127.0.0.1:4000");
if (!["localhost", "127.0.0.1"].includes(base.hostname)) throw new Error("Use a local test server");
const chrome = process.env.CHROME_PATH || ({
  win32: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
})[process.platform] || "google-chrome";
const profile = mkdtempSync(join(tmpdir(), "starrudder-test-"));
const browser = spawn(chrome, [
  "--headless=new", "--no-first-run", "--disable-extensions", "--disable-background-networking",
  "--remote-debugging-port=0", "--window-size=1366,900", "--user-data-dir=" + profile, "about:blank",
], { windowsHide: true, stdio: "ignore" });

try {
  await once(browser, "spawn");
  const file = join(profile, "DevToolsActivePort");
  for (let n = 0; n < 150 && !existsSync(file); n++) await wait(100);
  const port = readFileSync(file, "utf8").split("\n")[0].trim();
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const socket = new WebSocket(tabs.find(tab => tab.type === "page").webSocketDebuggerUrl);
  await once(socket, "open");
  let id = 0;
  // One request at a time on this process's disposable Chrome tab.
  async function send(method, params) {
    const signal = AbortSignal.timeout(35000);
    socket.send(JSON.stringify({ id: ++id, method, params }));
    while (true) {
      const [event] = await once(socket, "message", { signal });
      const message = JSON.parse(event.data);
      if (message.id !== id) continue;
      if (message.error) throw new Error(message.error.message);
      return message.result;
    }
  }
  const tools = readdirSync("src/app/tools", { withFileTypes: true }).filter(item => item.isDirectory());
  const slugs = tools.map(tool => tool.name);
  let passed = 0;
  for (const name of [...slugs, "trial.html"]) {
    try {
      const trial = name === "trial.html";
      const url = trial ? new URL("./trial.html", import.meta.url).href : new URL("/tools/" + name, base).href;
      await send("Page.navigate", { url });
      for (let i = 0; i < 100; i++) {
        await wait(100);
        const ready = await send("Runtime.evaluate", {
          expression: `location.href === ${JSON.stringify(url)} && document.readyState === "complete"`,
        });
        if (ready.result.value) break;
        if (i === 99) throw new Error("Page did not load");
      }
      await wait(600);
      const result = await send("Runtime.evaluate", {
        expression: trial ? `(${testTrial})(${JSON.stringify(slugs)})` : `(${smoke})(${JSON.stringify(name)})`,
        awaitPromise: true, userGesture: true,
      });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || "Page error");
      console.log("PASS", name);
      if (!trial) passed++;
    } catch (error) {
      process.exitCode = 1;
      console.error("FAIL", name, error.message);
    }
  }
  console.log(`${passed}/${tools.length} tools passed`);
  if (passed !== tools.length || passed < 20) process.exitCode = 1;
  await send("Browser.close");
  socket.close();
} finally {
  if (browser.pid && browser.exitCode === null) {
    const exit = once(browser, "exit");
    const timer = setTimeout(() => browser.kill(), 3000);
    await exit;
    clearTimeout(timer);
  }
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}

function testTrial(slugs) {
  const form = document.querySelector("form");
  const { tool, outcome, error, exportTriggered } = form.elements;
  const rows = document.querySelector("tbody").rows;
  const options = [...tool.options].map(option => option.value).filter(Boolean);
  if (options.sort().join() !== slugs.sort().join()) throw new Error("Trial tool list out of sync");
  function record(result, firstError, exported) {
    outcome.value = result;
    error.value = firstError;
    exportTriggered.checked = exported;
    form.requestSubmit();
  }
  tool.value = "image-converter";
  record("failed", "none", false);
  record("partial", "export", false);
  if (rows.length) throw new Error("Invalid task counted");
  record("success", "none", true);
  record("partial", "processing", true);
  record("failed", "processing", false);
  record("cancelled", "none", false);
  form.requestSubmit();
  tool.value = "json-toolkit";
  record("failed", "input", false);
  const cells = [...rows[0].cells].map(cell => cell.textContent);
  if (rows.length !== 2 || cells.slice(1).join() !== "4,1,1,1,1,2,处理失败 × 2" || rows[1].cells[4].textContent !== "1") {
    throw new Error("Wrong per-tool counts: " + cells);
  }
  window.confirm = () => true;
  document.querySelector("#clear").click();
  if (rows.length || tool.value) throw new Error("Trial reset failed");
}

// Runs in the isolated browser. Capture downloads and clipboard writes in memory.
async function smoke(slug) {
  const q = selector => document.querySelector(selector);
  const by = id => q(`[data-testid="${id}"]`);
  const text = id => by(id)?.textContent;
  const button = label => [...document.querySelectorAll("main button")]
    .find(b => b.innerText.trim() === label || b.title === label);
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  async function until(condition) {
    for (let i = 0; i < 150; i++) {
      if (condition()) return;
      await pause(100);
    }
    throw new Error("Timed out waiting for " + condition);
  }
  async function click(target) {
    const el = typeof target === "string" ? by(target) : target;
    check(el && !el.disabled, "Unavailable control " + target);
    el.click();
    await pause(150);
  }
  async function fill(target, value) {
    const el = typeof target === "string" ? by(target) : target;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    await pause(180);
  }
  async function images(count = 1) {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 640, 360);
    ctx.font = "bold 56px Arial";
    ctx.fillStyle = "black";
    ctx.fillText("HELLO 123", 30, 88);
    const blob = await new Promise(resolve => canvas.toBlob(resolve));
    const data = new DataTransfer();
    for (let i = 0; i < count; i++) data.items.add(new File([blob], i + ".png", { type: "image/png" }));
    return data;
  }
  async function upload(id, count) {
    by(id).files = (await images(count)).files;
    by(id).dispatchEvent(new Event("change", { bubbles: true }));
    await pause(400);
  }
  let copied, download;
  navigator.clipboard.writeText = async value => { copied = value; };
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) download = fetch(this.href).then(response => response.blob());
  };
  async function exportFile(target) {
    download = undefined;
    await click(target);
    await until(() => download);
    return download;
  }
  async function image(target, width, height) {
    const bitmap = await createImageBitmap(await exportFile(target));
    check(bitmap.width === width && bitmap.height === height, `Unexpected size ${bitmap.width}×${bitmap.height}`);
    bitmap.close();
  }

  switch (slug) {
    case "random-name": {
      const name = () => q("main p.text-4xl")?.textContent;
      const before = name();
      await click(button("Another name"));
      await until(() => name() && name() !== before);
      break;
    }
    case "pixel-avatar": {
      const seed = q("main input").value;
      await click(button("Shuffle"));
      await until(() => q("main input").value !== seed);
      await image(button("Download PNG"), 512, 512);
      break;
    }
    case "emoji-wallpaper":
      await click(button("Shuffle"));
      await image(button("Download"), 2160, 3840);
      break;
    case "travel-footprint": {
      // Avoid sending sample queries to the public Photon server.
      const original = window.fetch;
      let queries = 0;
      window.fetch = (url, ...args) => {
        if (!String(url).startsWith("https://photon.komoot.io/")) return original(url, ...args);
        queries++;
        return Promise.resolve(Response.json({ features: [{
          geometry: { type: "Point", coordinates: [120, 35] },
          properties: { name: "Demo City", osm_id: 51, osm_type: "N" },
        }] }));
      };
      await fill(q("input[role=combobox]"), "Demo City");
      await pause(400);
      check(!queries, "Unsubmitted query sent");
      await click(button("Search"));
      await click(q("[role=listbox] [role=option]"));
      const { state } = JSON.parse(await (await exportFile(button("Export data"))).text());
      check(queries === 1 && state.home.longitude === 120 && state.home.latitude === 35, "Wrong home");
      break;
    }
    case "color-palette-generator":
      await click("palette-preset-nature");
      await click("palette-harmony-triadic");
      await click(button("Copy CSS"));
      check(/--palette-1: #[a-f0-9]{6}/i.test(copied), "Missing CSS color");
      await image(button("Download PNG"), 1200, 420);
      break;
    case "gradient-wallpaper-generator":
      await fill("gradient-angle", "90");
      await click(button("Copy CSS"));
      check(copied === "background-image: " + text("gradient-css") + ";" && copied.includes("90deg"), "Wrong CSS");
      await image(button("Download PNG"), 2160, 3840);
      break;
    case "image-converter": {
      await upload("image-file-input", 2);
      await click("image-format-webp");
      await click("image-convert-all");
      await until(() => !by("image-download-all")?.disabled && text("image-jobs")?.match(/Done/g)?.length === 2);
      const zip = await (await exportFile("image-download-all")).text();
      check(zip.startsWith("PK") && zip.includes("0-webp.webp") && zip.includes("1-webp.webp"), "Missing ZIP entry");
      break;
    }
    case "image-upscaler": {
      const dataTransfer = await images(2);
      by("upscaler-input").nextElementSibling.firstElementChild.dispatchEvent(
        new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer })
      );
      await until(() => q("main [role=alert]")?.textContent.includes("one image"));
      await upload("upscaler-input");
      await click("upscaler-fast");
      await click("upscaler-run");
      await until(() => by("upscaler-download") && !by("upscaler-download").disabled);
      await image("upscaler-download", 3840, 2160);
      break;
    }
    case "image-to-text":
      await upload("itt-file");
      await until(() => by("itt-text")?.value.trim() === "HELLO 123");
      break;
    case "qr-code-generator":
      await fill("qr-text", "Hello-123");
      await click("qr-size-256");
      check((await (await exportFile("qr-download-svg")).text()).includes("<svg"), "Invalid SVG");
      await image("qr-download-png", 256, 256);
      break;
    case "ascii-art-generator": {
      // Wait for interactive controls before dispatching a synthetic text edit.
      await until(() => {
        if (by("ascii-image-input")) return true;
        by("ascii-mode-image")?.click();
      });
      await click("ascii-mode-text");
      await until(() => by("ascii-text"));
      const before = text("ascii-preview");
      await fill("ascii-text", "TEST");
      await until(() => text("ascii-preview") && text("ascii-preview") !== before);
      await click("ascii-copy");
      check(copied === text("ascii-preview"), "Preview differs from copy");
      break;
    }
    case "json-toolkit":
      await fill("json-input", '{"id":9007199254740993}');
      await click("json-minify");
      await click("json-copy");
      check(copied === by("json-input").value, "Rounded ID");
      await click("json-tab-convert");
      check(text("json-output") === "id\n'9007199254740993", "Unprotected CSV");
      break;
    case "password-generator": {
      const before = text("pw-result-0");
      await click("pw-regenerate");
      await until(() => text("pw-result-0") && text("pw-result-0") !== before);
      await click("pw-preset-pin");
      await until(() => /^\d+$/.test(text("pw-result-0")));
      break;
    }
    case "unix-timestamp-converter":
      await fill("ts-input", "-1");
      await until(() => text("ts-value-utc") === "1969-12-31 23:59:59 UTC");
      break;
    case "unit-converter":
      await fill("uc-input", "(3+2)/2");
      check(text("uc-value-cm") === "250", "Wrong length");
      await fill("uc-input", "1/0");
      check(text("uc-error"), "Division by zero accepted");
      break;
    case "percentage-calculator":
      await fill("pc-a", "30");
      check(q("[data-testid^=pc-result]").textContent === "15%", "Wrong percentage");
      await fill("pc-b", "0");
      check(text("pc-error"), "Zero base accepted");
      break;
    case "landed-cost-calculator":
      await fill("lc-manual-rate", "7");
      await fill("lc-currency", "CNY");
      check(!by("lc-manual-rate").value, "Stale exchange rate");
      await fill("lc-price", "200");
      await fill("lc-tax", "10");
      await fill("lc-quantity", "2");
      check(text("lc-total").endsWith("440.00") && text("lc-each").endsWith("220.00"), "Wrong total");
      await fill("lc-discount", "10");
      await fill("lc-shipping-currency", "CNY");
      await fill("lc-shipping", "40");
      check(text("lc-goods").endsWith("360.00") && text("lc-total").endsWith("440.00"), "Wrong discount or shipping");
      await fill("lc-quantity", "1.5");
      check(!by("lc-total"), "Fractional quantity accepted");
      break;
    case "ai-roi-calculator":
      await fill("roi-implementation", "26000");
      check(text("roi-total-costs").includes("65,600") && !location.search, "Wrong three-year cost or leaked inputs");
      break;
    case "token-cost-calculator":
      await click("tcc-clear");
      check(by("tcc-empty"), "Expected empty selection");
      await click(q("[data-testid^=tcc-check]"));
      await until(() => text("tcc-card") && text("tcc-lowest"));
      break;
    case "resume-ats-checker":
      await fill("ats-resume", "React TypeScript SQL React");
      await fill("ats-jd", "React TypeScript SQL Python");
      await until(() => text("ats-coverage") === "75%" && text("ats-missing")?.includes("python"));
      break;
    default:
      throw new Error("Missing test for " + slug);
  }
}
