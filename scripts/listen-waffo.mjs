import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { createInterface } from "node:readline";
import { sandboxMerchant, storeId } from "../src/features/billing/pancake.ts";
import { deliverReceipts } from "../src/features/billing/delivery.ts";
import { receive } from "../src/features/billing/webhook.ts";

const merchant = sandboxMerchant();
if (!merchant) throw Error("Waffo Test configuration required");
const bin = "node_modules/@waffo/pancake-cli/dist/index.js";
// Listen requires the CLI's own browser login. Never pass merchant keys to it.
const env = {};
for (const key of ["SystemRoot", "USERPROFILE", "HOME", "TEMP", "TMP", "PATH", "APPDATA", "LOCALAPPDATA"]) {
  if (process.env[key]) env[key] = process.env[key];
}
const identity = spawnSync(process.execPath, [bin, "whoami", "--json"], { env, encoding: "utf8", windowsHide: true });
const { ok, data, meta } = JSON.parse(identity.stdout || "{}");
if (!ok || !meta.environmentVerified || meta.actualEnvironment !== "test" || data.merchantId !== merchant) {
  throw Error("Sign in to the matching Test merchant using pancake login");
}

let ready = false;
const server = createServer(async (req, res) => {
  if (!ready || req.method !== "POST" || req.url !== "/api/waffo/webhook") return res.writeHead(404).end();
  let status = 503;
  try {
    const request = new Request(url, { method: "POST", headers: req.headers, body: req, duplex: "half" });
    status = await receive(request);
  } catch {
    status = 503;
  }
  console.log("Test webhook HTTP", status);
  res.writeHead(status, { "Cache-Control": "no-store" }).end();
  if (status === 200) void deliverReceipts().catch(() => console.error("Receipt queue unavailable"));
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const url = "http://127.0.0.1:" + server.address().port + "/api/waffo/webhook";
const events = "subscription.activated,subscription.payment_succeeded,subscription.renewed,subscription.canceling,subscription.uncanceled,subscription.canceled,subscription.recovered,subscription.past_due,refund.succeeded,refund.failed";
const listener = spawn(process.execPath, [bin, "listen", "--store-id", storeId, "--forward-to", url, "--events", events, "--json"],
  { env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
listener.stderr.resume();
process.on("SIGINT", () => listener.kill("SIGINT"));
listener.on("exit", code => {
  server.close();
  process.exitCode = code ?? 0;
});
for await (const line of createInterface({ input: listener.stdout })) {
  const record = JSON.parse(line);
  const event = record.data;
  if (event?.type === "ready" && event.environment === "test" && event.listenerProtocol === 2 && event.signingPublicKey) {
    process.env.WAFFO_WEBHOOK_TEST_PUBLIC_KEY = event.signingPublicKey;
    ready = true;
    console.log("Waffo Test listener ready");
  } else if (!record.ok) console.error("Listener error", record.error?.code);
}
