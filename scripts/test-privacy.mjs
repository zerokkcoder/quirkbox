import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { trackEvent } from "../src/lib/analytics.ts";
import { findVoice } from "../src/features/random-name/lib/speech.ts";
import { loadFx } from "../src/features/landed-cost-calculator/lib/fx-cache.ts";
import { loadRates } from "../src/features/token-cost-calculator/lib/cache.ts";

test("disabled analytics discards events without reading fields or sending requests", t => {
  const fetchMock = t.mock.method(globalThis, "fetch", () => {});
  const read = t.mock.fn();
  trackEvent(new Proxy({ name: "timestamp_copied" }, { get: read }));
  assert.equal(read.mock.callCount(), 0);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("pronunciation requires a matching local voice even if a network voice matches exactly", () => {
  const remote = { lang: "en-US", localService: false };
  const local = { lang: "en_GB", localService: true };
  assert.equal(findVoice([remote], "en-US"), undefined);
  assert.equal(findVoice([remote, local], "en-US"), local);
  assert.equal(findVoice([local], "zh-CN"), undefined);
});

test("denied localStorage still allows same-origin price and FX snapshots", async () => {
  globalThis.window = { get localStorage() { throw new Error("Access denied"); } };
  const requests = [];
  const fetchMock = async path => {
    requests.push(path);
    return new Response(readFileSync("public" + path));
  };
  for (const load of [loadRates, loadFx]) {
    const result = await load({ today: "2026-12-25", fetchMock });
    assert.equal(result.source, "network");
  }
  assert.deepEqual(requests, ["/data/rates.json", "/data/fx-rates.json"]);
});
