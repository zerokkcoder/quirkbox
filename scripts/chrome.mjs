import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

export const base = new URL(process.argv[2] ?? "http://127.0.0.1:4000");
if (!["localhost", "127.0.0.1"].includes(base.hostname)) throw new Error("Use a local test server");
const chrome = process.env.CHROME_PATH || ({
  win32: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
})[process.platform] || "google-chrome";

export async function restrictStorage(send) {
  await send("Network.setCookieControls", {
    enableThirdPartyCookieRestriction: true,
    disableThirdPartyCookieMetadata: true,
    disableThirdPartyCookieHeuristics: true,
  });
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `
    for (const key of ["localStorage", "sessionStorage"]) {
      Object.defineProperty(window, key, { get() { throw new DOMException("Storage blocked", "SecurityError"); } });
    }
  ` });
}

export async function withChrome(run) {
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
    await run(send);
    // Chrome can close the CDP socket before acknowledging Browser.close. Await process exit below.
    socket.send(JSON.stringify({ id: ++id, method: "Browser.close" }));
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
}
