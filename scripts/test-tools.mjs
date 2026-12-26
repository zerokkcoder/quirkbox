import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { rm } from "node:fs/promises";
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
  "--headless=new", "--no-first-run", "--disable-extensions", "--disable-background-networking", "--disable-background-mode",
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
  console.log((await send("Browser.getVersion")).product);
  const tools = readdirSync("src/app/tools", { withFileTypes: true })
    .filter(item => item.isDirectory() && existsSync(join("src/app/tools", item.name, "page.tsx")));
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
      await wait(1100);
      const result = await send("Runtime.evaluate", {
        expression: trial ? `(${testTrial})(${JSON.stringify(slugs)})` : `(${smoke})(${JSON.stringify(name)})`,
        awaitPromise: true, userGesture: true,
      });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || "Page error");
      console.log("PASS", name, result.result.value ?? "");
      if (!trial) passed++;
    } catch (error) {
      process.exitCode = 1;
      console.error("FAIL", name, error.message);
    }
  }
  console.log(`${passed}/${tools.length} tools passed`);
  if (passed !== tools.length || passed < 20) process.exitCode = 1;
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 1 });
  let mobile = 0;
  for (const slug of slugs) {
    const path = "/zh/tools/" + slug;
    await send("Page.navigate", { url: new URL(path, base).href });
    for (let attempt = 0; attempt < 60; attempt++) {
      await wait(200);
      const ready = await send("Runtime.evaluate", {
        expression: `location.pathname === "${path}" && document.readyState === "complete" &&
          document.documentElement.lang === "zh" &&
          (location.pathname !== "/zh/tools/system-information" || !!document.querySelector("[data-testid=si-refresh]")) &&
          (location.pathname !== "/zh/tools/emoji-favicon-generator" || !!document.querySelector("[data-testid=ef-search]")) &&
          (() => {
            document.querySelector('[data-testid=tool-how-to] summary')?.focus();
            return document.activeElement.tagName === "SUMMARY";
          })()`,
      });
      if (ready.result.value) break;
    }
    for (const type of ["keyDown", "keyUp"]) {
      await send("Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: type === "keyDown" ? "\r" : "" });
    }
    await wait(300);
    const opened = await send("Runtime.evaluate", {
      expression: `location.pathname === "${path}" && document.documentElement.lang === "zh" &&
        document.documentElement.scrollWidth <= 390 && !!document.querySelector('[data-testid=tool-how-to][open] dt')`,
    });
    await send("Runtime.evaluate", { expression: "document.querySelector('[data-testid=tool-how-to]').open = false" });
    for (const type of ["keyDown", "keyUp"]) {
      await send("Input.dispatchKeyEvent", { type, key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    }
    const entered = await send("Runtime.evaluate", {
      expression: "!!document.activeElement.closest('main') && !document.activeElement.closest('details[data-testid=tool-how-to]')",
    });
    if (opened.result.value && entered.result.value) mobile++;
    else console.error("FAIL mobile layout or keyboard", slug);
  }
  console.log(`${mobile}/${slugs.length} Chinese mobile FAQ keyboard checks passed`);
  if (mobile !== slugs.length) process.exitCode = 1;
  await send("Browser.close");
  socket.close();
} finally {
  if (browser.pid && browser.exitCode === null) {
    const exit = once(browser, "exit");
    const timer = setTimeout(() => browser.kill(), 3000);
    await exit;
    clearTimeout(timer);
  }
  // Edge helpers can retain Windows file handles after the main process exits.
  await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 });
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
  async function fill(target, value, delay = 180) {
    const el = typeof target === "string" ? by(target) : target;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    await pause(delay);
  }
  async function images(count = 1, label = "HELLO 123") {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 640, 360);
    ctx.font = "bold 56px Arial";
    ctx.fillStyle = "black";
    ctx.fillText(label, 30, 88);
    ctx.clearRect(0, 300, 100, 60);
    const blob = await new Promise(resolve => canvas.toBlob(resolve));
    const data = new DataTransfer();
    for (let i = 0; i < count; i++) data.items.add(new File([blob], i + ".png", { type: "image/png" }));
    return data;
  }
  async function upload(id, count, label) {
    const data = await images(count, label);
    if (count === 0) data.items.add(new File(["broken"], "broken.png", { type: "image/png" }));
    by(id).files = data.files;
    by(id).dispatchEvent(new Event("change", { bubbles: true }));
    await pause(400);
  }
  let copied, download;
  async function denyCopy(target, message) {
    navigator.clipboard.writeText = async () => { throw new DOMException("Denied", "NotAllowedError"); };
    await click(target);
    await until(() => q("main").innerText.includes(message));
  }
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
    case "countdown-timer-generator": {
      await until(() => by("cd-copy"));
      await fill("cd-url", "javascript:void(0)");
      check(by("cd-copy").disabled, "Unsafe URL accepted");
      await fill("cd-url", "/event");
      await click("cd-personal");
      const key = "countdown:v1:" + by("cd-id").value;
      const code = by("cd-code").value;
      await click("cd-test");
      await click("cd-copy");
      check(copied === code && !localStorage.getItem(key), "Preview changed campaign");
      const frame = document.createElement("iframe");
      frame.srcdoc = await (await exportFile("cd-download")).text();
      document.body.append(frame);
      const root = () => frame.contentDocument.querySelector("main > div")?.shadowRoot;
      await until(() => root()?.querySelector(".clock"));
      check(root().querySelectorAll("b").length === 4 && localStorage.getItem(key), "Missing timer");
      const earlier = String(Date.now() - 10 * 60000);
      localStorage.setItem(key, earlier);
      const previous = root();
      frame.srcdoc = frame.srcdoc;
      await until(() => root() !== previous && root()?.querySelector(".clock"));
      check(localStorage.getItem(key) === earlier && Number(root().querySelectorAll("b")[2].firstChild.nodeValue) <= 20, "Visit reset");
      frame.contentWindow.Date.now = () => Date.now() + 3600000;
      frame.contentDocument.dispatchEvent(new Event("visibilitychange"));
      check(!root().querySelector(".clock") && root().querySelector("h2").textContent === by("cd-message").value, "Expiry failed");
      frame.remove();
      localStorage.removeItem(key);
      break;
    }
    case "cookie-banner-generator": {
      const key = "starrudder:consent:v1";
      check(by("site-notice") && !localStorage.getItem(key), "Expected first visit notice");
      await click("site-manage");
      check(!by("site-theme").checked && !by("site-cache").checked, "Optional settings enabled by default");
      await click("site-theme");
      await click("site-save");
      const saved = JSON.parse(localStorage.getItem(key));
      check(saved.theme && !saved.cache && localStorage.getItem("starrudder-theme"), "Granular consent failed");
      await click("site-settings");
      await click("site-reject");
      check(!localStorage.getItem("starrudder-theme") && !by("site-notice"), "Theme not revoked");
      const decision = localStorage.getItem(key);
      await fill("cb-url", "javascript:void(0)");
      check(by("cb-invalid") && by("cb-copy").disabled, "Unsafe policy address accepted");
      await fill("cb-url", "/privacy");
      await fill("cb-heading", "A </script> & B");
      await click("cb-google");
      await click("cb-copy");
      check(copied === by("cb-code").value && !copied.includes("A </script>"), "Invalid script serialization");
      check((await (await exportFile("cb-download")).text()).includes(copied), "Export mismatch");
      const frame = document.createElement("iframe");
      frame.srcdoc = copied + '<script type="text/plain" data-consent="analytics">window.testActivated=true</script>';
      document.body.append(frame);
      const root = () => frame.contentDocument.querySelector("body > div")?.shadowRoot;
      await until(() => root()?.querySelector("section"));
      const signals = () => frame.contentWindow.dataLayer.at(-1)[2];
      check(!frame.contentWindow.testActivated && signals().analytics_storage === "denied", "Tracking before consent");
      const actions = root().querySelectorAll("section div button");
      await click(actions[0]);
      check(!frame.contentWindow.testActivated && signals().ad_storage === "denied", "Tracking after rejection");
      await click(root().querySelector(".reopen"));
      await click(actions[1]);
      check(frame.contentWindow.testActivated && signals().analytics_storage === "granted" &&
        signals().ad_personalization === "denied", "Wrong category grants");
      check(localStorage.getItem(key) === decision, "Example affected site consent");
      frame.remove();
      localStorage.removeItem("cookie-choice:v1");
      break;
    }
    case "random-name": {
      const name = () => q("main p.text-4xl")?.textContent;
      const before = name();
      const original = window.fetch;
      window.fetch = async () => Response.json({}, { status: 503 });
      await click(button("Another name"));
      await until(() => q("main [role=alert]") && name() === before);
      window.fetch = original;
      await click(button("Another name"));
      await until(() => name() && name() !== before && !q("main [role=alert]"));
      break;
    }
    case "pixel-avatar": {
      const input = q("#pixel-avatar-seed");
      const seed = input.value;
      const canvas = q("main canvas");
      await until(() => !button("Download PNG").disabled);
      const first = canvas.toDataURL();
      await click(button("Shuffle"));
      await until(() => input.value !== seed && !button("Download PNG").disabled && canvas.toDataURL() !== first);
      await fill(input, seed);
      await until(() => !button("Download PNG").disabled && canvas.toDataURL() === first);
      await fill(input, "changed", 10);
      check(button("Download PNG").disabled, "Stale avatar available for export");
      await until(() => !button("Download PNG").disabled);
      await image(button("Download PNG"), 512, 512);
      break;
    }
    case "emoji-favicon-generator": {
      await until(() => by("ef-search"));
      const preview = by("ef-preview");
      const first = preview.toDataURL();
      await fill("ef-search", "🤝");
      await click(q('[data-emoji="🤝"]'));
      check(by("ef-variants").children.length === 26, "Missing mixed skin tones");
      await click(q('[data-emoji="🫱🏼‍🫲🏻"]'));
      check(preview.toDataURL() !== first, "Unchanged icon");
      await click(button("Transparent"));
      for (const emoji of ["🇨🇳", "🫫", "👩🏽‍🚀"]) {
        await fill("ef-search", emoji);
        await click(q('[data-emoji="' + emoji + '"]'));
        const pixels = preview.getContext("2d").getImageData(0, 0, 512, 512).data;
        check(pixels[3] === 0 && pixels.some((v, i) => i % 4 === 0 && v > 50), "Missing color glyph " + emoji);
      }
      await click("ef-copy");
      check(copied.includes("data:image/png;base64,"), "Invalid HTML");
      await image("ef-png", 512, 512);
      const ico = new Uint8Array(await (await exportFile("ef-ico")).arrayBuffer());
      check(ico[2] === 1 && ico[6] === 48 && ico[22] === 137, "Invalid ICO");
      const zip = await (await exportFile("ef-zip")).text();
      check(zip.startsWith("PK") && ["favicon.ico", "head.html", "apple-touch-icon.png", "site.webmanifest",
        "favicon-16.png", "favicon-32.png", "favicon-48.png", "favicon-192.png", "favicon-512.png"]
        .every(name => zip.includes(name)), "Incomplete kit");
      break;
    }
    case "emoji-wallpaper":
      await click(button("Browse emoji"));
      await fill(q("[data-testid=emoji-library] input"), "zzzzmissingemoji");
      await until(() => text("emoji-library").includes("No emoji found"));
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
        if (queries === 1) return Promise.reject(new TypeError("Offline"));
        return Promise.resolve(Response.json({ features: [{
          geometry: { type: "Point", coordinates: [120, 35] },
          properties: { name: "Demo City", osm_id: 51, osm_type: "N" },
        }] }));
      };
      await fill(q("input[role=combobox]"), "Demo City");
      await pause(400);
      check(!queries, "Unsubmitted query sent");
      await click(button("Search"));
      await until(() => q("main").innerText.includes("Place search is unavailable"));
      await fill(q("input[role=combobox]"), "Demo City retry");
      await click(button("Search"));
      await click(q("[role=listbox] [role=option]"));
      const { state } = JSON.parse(await (await exportFile(button("Export data"))).text());
      check(queries === 2 && state.home.longitude === 120 && state.home.latitude === 35, "Wrong home");
      break;
    }
    case "color-palette-generator":
      await click("palette-preset-nature");
      await click("palette-harmony-triadic");
      const swatch = by("palette-swatch-0");
      const channels = swatch.style.backgroundColor.match(/\d+/g).map(n => Number(n) / 255);
      const luminance = channels.reduce((sum, c, i) =>
        sum + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), 0);
      for (const ratio of [1.05 / (luminance + 0.05), (luminance + 0.05) / 0.05]) {
        check(swatch.textContent.includes(ratio.toFixed(1) + ":1"), "Incorrect contrast");
      }
      await click(button("Copy CSS"));
      check(/--palette-1: #[a-f0-9]{6}/i.test(copied), "Missing CSS color");
      await image(button("Download PNG"), 1200, 420);
      await denyCopy(button("Copy CSS"), "Copy failed");
      break;
    case "gradient-wallpaper-generator":
      await fill("gradient-angle", "90");
      await click(button("Copy CSS"));
      check(copied === "background-image: " + text("gradient-css") + ";" && copied.includes("90deg"), "Wrong CSS");
      await image(button("Download PNG"), 2160, 3840);
      await denyCopy(button("Copy CSS"), "Could not access the clipboard");
      break;
    case "image-converter": {
      await upload("image-file-input", 2);
      await click("image-format-webp");
      await click("image-convert-all");
      await until(() => !by("image-download-all")?.disabled && text("image-jobs")?.match(/Done/g)?.length === 2);
      const zip = await (await exportFile("image-download-all")).text();
      check(zip.startsWith("PK") && zip.includes("0-webp.webp") && zip.includes("1-webp.webp"), "Missing ZIP entry");
      const bitmap = await createImageBitmap(await exportFile("image-preview-download"));
      const ctx = new OffscreenCanvas(640, 360).getContext("2d");
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      check(ctx.getImageData(10, 310, 1, 1).data[3] === 0 && ctx.getImageData(10, 10, 1, 1).data[3] === 255, "WebP alpha lost");
      await upload("image-file-input", 0);
      await click("image-convert-all");
      await until(() => text("image-jobs").includes("Failed") && text("image-jobs").match(/Done/g)?.length === 2);
      await click("image-format-gif");
      await until(() => by("image-preview-download") && !by("image-preview-download").disabled);
      const gif = await exportFile("image-preview-download");
      const decoder = new ImageDecoder({ type: "image/gif", data: await gif.arrayBuffer() });
      await decoder.tracks.ready;
      check(decoder.tracks.selectedTrack.frameCount === 1, "Expected one GIF frame");
      decoder.close();
      break;
    }
    case "image-upscaler": {
      const dataTransfer = await images(2);
      by("upscaler-input").nextElementSibling.firstElementChild.dispatchEvent(
        new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer })
      );
      await until(() => q("main [role=alert]")?.textContent.includes("one image"));
      await upload("upscaler-input");
      await click("upscaler-hq");
      const WorkerClass = window.Worker;
      window.Worker = class { constructor() { throw new DOMException("Unavailable"); } };
      await click("upscaler-run");
      await until(() => q("main [role=alert]")?.textContent.includes("switch to Fast"));
      window.Worker = WorkerClass;
      await click("upscaler-fast");
      await click("upscaler-run");
      await until(() => by("upscaler-download") && !by("upscaler-download").disabled);
      await image("upscaler-download", 3840, 2160);
      break;
    }
    case "image-to-text": {
      const start = performance.now();
      await upload("itt-file");
      await until(() => by("itt-text")?.value.trim() === "HELLO 123");
      const repeat = performance.now();
      await upload("itt-file", 1, "海洋帆船");
      await until(() => by("itt-text")?.value.trim() === "海洋帆船");
      const end = performance.now();
      await click("itt-copy");
      check(copied.trim() === "海洋帆船", "Wrong OCR clipboard");
      await upload("itt-file", 0);
      await until(() => text("itt-error"));
      return `OCR first/repeat (ms) ${Math.round(repeat - start)}/${Math.round(end - repeat)}`;
    }
    case "qr-code-generator":
      await fill("qr-text", "Hello-123");
      await click("qr-size-256");
      check((await (await exportFile("qr-download-svg")).text()).includes("<svg"), "Invalid SVG");
      await image("qr-download-png", 256, 256);
      await upload("qr-logo-input");
      await until(() => by("qr-logo-remove"));
      await image("qr-download-png", 256, 256);
      await fill("qr-foreground-hex", "#FFFFFF");
      await until(() => text("qr-warning"));
      await fill("qr-text", "海".repeat(3000));
      await until(() => by("qr-download-png").disabled && by("qr-download-svg").disabled);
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
      await fill("ascii-text", "");
      await until(() => by("ascii-copy").disabled && by("ascii-download").disabled);
      break;
    }
    case "json-toolkit":
      await fill("json-input", '{"id":9007199254740993}');
      await click("json-minify");
      await click("json-copy");
      check(copied === by("json-input").value, "Rounded ID");
      await click("json-tab-convert");
      check(text("json-output") === "id\n'9007199254740993", "Unprotected CSV");
      await fill("json-input", '{"broken":');
      await until(() => by("json-copy").disabled && by("json-download").disabled);
      break;
    case "password-generator": {
      const before = text("pw-result-0");
      await click("pw-regenerate");
      await until(() => text("pw-result-0") && text("pw-result-0") !== before);
      await click("pw-preset-pin");
      await until(() => /^\d+$/.test(text("pw-result-0")));
      await denyCopy("pw-copy-0", "Could not access the clipboard");
      break;
    }
    case "unix-timestamp-converter":
      await fill("ts-input", "-1");
      await until(() => text("ts-value-utc") === "1969-12-31 23:59:59 UTC");
      await fill("ts-zone-search", "America/New_York");
      await click("ts-zone-option");
      await fill("ts-input", "1710053999");
      await until(() => text("ts-value-local")?.includes("01:59:59"));
      await fill("ts-input", "1710054000");
      await until(() => text("ts-value-local")?.includes("03:00:00"));
      await fill("ts-input", "invalid");
      await until(() => text("ts-error") && !by("ts-value-utc"));
      break;
    case "unit-converter":
      await fill("uc-input", "(3+2)/2");
      check(text("uc-value-cm") === "250", "Wrong length");
      const cm = text("uc-value-cm");
      await click("uc-swap-cm");
      await fill("uc-input", cm);
      await until(() => text("uc-value-m") === "2.5");
      await fill("uc-input", "1/0");
      check(text("uc-error"), "Division by zero accepted");
      break;
    case "website-carbon-calculator": {
      check(text("wc-annual") === "44.46 kg", "Unexpected SWD annual footprint");
      await fill("wc-model", "baseline");
      check(text("wc-saved") === "53.7 kg CO₂e", "Unexpected comparison");
      await fill("wc-unit", "KB");
      check(by("wc-size").value === "2500", "Unit conversion changed page weight");
      await fill("wc-views", "-1");
      check(by("wc-error") && !by("wc-annual"), "Bad input accepted");
      await click("wc-reset");
      const data = new DataTransfer();
      const json = JSON.stringify({ log: { entries: [{ request: { url: "secret" },
        response: { _transferSize: 1000000, content: { mimeType: "image/png" } } }] } });
      data.items.add(new File([json], "private.har"));
      by("wc-file").files = data.files;
      by("wc-file").dispatchEvent(new Event("change", { bubbles: true }));
      await until(() => text("wc-breakdown")?.includes("Images"));
      check(text("wc-annual") === "17.784 kg", "HAR weight not applied");
      await click("wc-copy");
      check(copied.includes("17.784 kg") && !copied.includes("secret"), "Invalid report");
      check(await (await exportFile("wc-download")).text() === copied, "Report mismatch");
      break;
    }
    case "system-information": {
      await until(() => by("si-copy"));
      await click("si-expand");
      check(document.querySelectorAll("main details[open] dl").length === 8, "Missing device details");
      await click("si-copy");
      check(copied.includes("Logical processors") && copied.includes("WebGL"), "Incomplete report");
      check(await (await exportFile("si-txt")).text() === copied, "TXT differs from copied snapshot");
      const { sections } = JSON.parse(await (await exportFile("si-json")).text());
      check(sections.cpu.threads === navigator.hardwareConcurrency && sections.display.ratio === devicePixelRatio, "Wrong specs");
      await click("si-image");
      const card = await createImageBitmap(await exportFile("si-save"));
      await click("si-full");
      const full = await createImageBitmap(await exportFile("si-save"));
      check(card.width === 1200 && full.width === 1200 && full.height > card.height, "Wrong PNG dimensions");
      card.close();
      full.close();
      q("dialog[open]").close();
      const context = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        return kind.startsWith("webgl") ? null : context.call(this, kind, ...args);
      };
      await click("si-refresh");
      await until(() => by("si-copy"));
      const fallback = JSON.parse(await (await exportFile("si-json")).text());
      check(fallback.sections.gpu.WebGL === null && fallback.sections.cpu.threads === sections.cpu.threads,
        "Unavailable WebGL should not block the report");
      HTMLCanvasElement.prototype.getContext = context;
      break;
    }
    case "pomodoro-timer": {
      check(text("pom-time") === "25:00", "Wrong initial duration");
      await click("pom-settings");
      await fill(q('dialog input[name="focus"]'), "1");
      await click("pom-save");
      check(text("pom-time") === "01:00", "Settings not applied");
      await click("pom-toggle");
      await until(() => document.title.includes("00:59"));
      await click("pom-toggle");
      check(text("pom-toggle") === "Resume", "Failed to pause");
      await click("pom-reset");
      await click("pom-skip");
      check(text("pom-count") === "0" && text("pom-time") === "05:00", "Skip counted");
      await click("pom-focus");
      await click("pom-toggle");
      const now = Date.now;
      try {
        Date.now = () => now() + 61000;
        await until(() => text("pom-count") === "1" && text("pom-time") === "05:00");
      } finally {
        Date.now = now;
      }
      break;
    }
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
      check(text("roi-net-benefit").includes("463,774"), "Wrong three-year cash flow");
      await fill("roi-implementation", "-100");
      check(text("roi-total-costs").includes("39,600"), "Negative cost accepted");
      break;
    case "token-cost-calculator": {
      check((text("tcc-updated") || text("tcc-stale")) && text("tcc-blend-note").includes("3 × input"), "Missing rate context");
      const snapshot = await (await fetch("/data/rates.json")).json();
      const low = snapshot.llmPricing.filter(row => row.confidence === "low");
      await click("tcc-select-all");
      const warnings = [...document.querySelectorAll("[data-testid=tcc-low-confidence]")];
      check(warnings.length === low.length && low.every(row => warnings.some(note =>
        note.textContent.includes(row.source || "Source unavailable"))), "Missing price source warning");
      await click("tcc-clear");
      check(by("tcc-empty"), "Expected empty selection");
      await click(q("[data-testid^=tcc-check]"));
      await until(() => text("tcc-card") && text("tcc-lowest"));
      break;
    }
    case "resume-ats-checker":
      await fill("ats-resume", "React TypeScript SQL React");
      await fill("ats-jd", "React TypeScript SQL Python");
      await until(() => text("ats-coverage") === "75%" && text("ats-missing")?.includes("python"));
      await fill("ats-resume", "   ");
      await until(() => by("ats-empty") && !by("ats-coverage"));
      break;
    case "seo-scan": {
      await click("seo-mode-html");
      const sample = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Acme Widgets - Built for Modern Teams</title>
<meta name="description" content="Acme Widgets helps operations teams track orders, cut delays and keep every warehouse moving with clear real-time dashboards.">
<link rel="canonical" href="https://example.com/widgets">
<meta property="og:title" content="Acme Widgets"><meta property="og:description" content="Widgets for ops teams."><meta property="og:image" content="https://example.com/og.png">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Organization","name":"Acme","url":"https://example.com","logo":"https://example.com/logo.png","sameAs":["https://github.com/acme"]},{"@type":"WebSite","name":"Acme","url":"https://example.com","potentialAction":{"@type":"SearchAction","target":{"@type":"EntryPoint","urlTemplate":"https://example.com/search?q={q}"},"query-input":"required name=q"}},{"@type":"FAQPage","mainEntity":[{"@type":"Question","name":"How do widgets work?","acceptedAnswer":{"@type":"Answer","text":"Widgets sync orders to your dashboard."}}]}]}</script>
</head><body><header><nav><a href="/">Home</a><a href="/about">About</a><a href="/contact">Contact</a><a href="/privacy">Privacy</a></nav></header>
<main><article><h1>Acme Widgets for operations teams</h1><p>Acme Widgets gives operations teams live order tracking, fewer delays and clear dashboards that show every warehouse at a glance.</p>
<h2>How do widgets work?</h2><p>Widgets connect to your order system and display live status updates on one shared dashboard for every team.</p>
<h2>Why choose Acme?</h2><p>Teams switch because setup takes minutes and the dashboards are easy to read without training.</p>
<img src="/shot.png" alt="Dashboard screenshot" width="1200" height="630"><p><a href="https://example.com/pricing">Pricing</a> and <a href="https://example.com/docs">Documentation</a>.</p></article></main>
<footer><p><a href="mailto:hello@example.com">hello@example.com</a></p></footer></body></html>`;
      await fill("seo-html", sample);
      await click("seo-scan");
      await until(() => by("seo-score") && by("seo-grade"));
      check(!by("seo-error") && Number(by("seo-score").textContent) >= 0, "Missing score");
      check(by("seo-check-title")?.dataset.status === "pass", "Title check should pass");
      await click("seo-tab-preview");
      check(text("seo-search-title") === "Acme Widgets - Built for Modern Teams", "Search preview used social metadata");
      await click("seo-tab-checks");
      await click("seo-filter-issues");
      check(!by("seo-check-title"), "Issue filter included passing checks");
      await click("seo-copy");
      await until(() => copied?.includes("Acme Widgets"));
      check(copied.includes("# SEO, GEO & AEO scan report"), "Missing report heading");
      check(await (await exportFile("seo-md")).text() === copied, "Markdown differs from copied report");
      const json = JSON.parse(await (await exportFile("seo-json")).text());
      check(json.version === 1 && json.checks.find(item => item.id === "http-status")?.status === "na", "Unexpected JSON report");
      await fill("seo-html", sample.replace(/<meta name="description"[^>]*>/, ""));
      await click("seo-scan");
      await until(() => q("[data-testid^=seo-history-compare-]"));
      await click("seo-tab-history");
      await click(q("[data-testid^=seo-history-compare-]"));
      await until(() => text("seo-compare")?.includes("Regressed"));
      await fill("seo-html", " ");
      await click("seo-scan");
      await until(() => by("seo-error") && !by("seo-score"));
      break;
    }
    default:
      throw new Error("Missing test for " + slug);
  }
}
