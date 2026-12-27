import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { clearAccountHistory, guestHistoryKey, loginDestination } from "../src/features/account/session-sync.ts";
import { trackEvent } from "../src/lib/analytics.ts";
import { findVoice } from "../src/features/random-name/lib/speech.ts";
import { loadFx } from "../src/features/landed-cost-calculator/lib/fx-cache.ts";
import { loadRates } from "../src/features/token-cost-calculator/lib/cache.ts";
import { consentKey, readChoice, saveChoice, themeStorageKey, ratesCacheKey, fxCacheKey } from "../src/lib/site-consent.ts";

test("only opt-in caches persist and withdrawing preserves user documents", async t => {
  const previous = globalThis.window;
  t.after(() => { globalThis.window = previous; });
  const store = new Map([["pomodoro:timer", "running"]]);
  globalThis.window = { localStorage: {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: key => store.delete(key),
  } };
  const opts = { today: "2026-12-25", fetchMock: async path => new Response(readFileSync("public" + path)) };
  store.set(consentKey, "{bad");
  assert.equal(readChoice(), null);
  store.set(consentKey, JSON.stringify({ until: 1, cache: true, theme: true }));
  assert.equal(readChoice(), null);
  await loadFx(opts);
  await loadRates(opts);
  assert(!store.has(fxCacheKey) && !store.has(ratesCacheKey));
  saveChoice({ cache: true, theme: true }, "dark");
  await loadFx(opts);
  await loadRates(opts);
  assert.equal((await loadFx(opts)).source, "cache");
  assert.equal((await loadRates(opts)).source, "cache");
  assert.equal(store.get(themeStorageKey), "dark");
  saveChoice({ cache: false, theme: false }, "dark");
  assert.deepEqual([...store.keys()], ["pomodoro:timer", consentKey]);
});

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

test("sign-out clears only the current account's scan history", t => {
  const previous = globalThis.window;
  t.after(() => { globalThis.window = previous; });
  const keys = new Set([guestHistoryKey, guestHistoryKey + ".a", guestHistoryKey + ".b", "pomodoro:timer"]);
  globalThis.window = { localStorage: { removeItem: key => keys.delete(key) } };
  clearAccountHistory();
  clearAccountHistory("a");
  assert.deepEqual([...keys], [guestHistoryKey, guestHistoryKey + ".b", "pomodoro:timer"]);
  globalThis.window = { get localStorage() { throw new Error("blocked"); } };
  assert.doesNotThrow(() => clearAccountHistory("b"));
});

test("login returns only to local tool and account paths without user input", () => {
  const fallback = "/zh/dashboard";
  for (const path of ["/zh/tools/seo-scan", "/tools/json-toolkit", "/dashboard/security", "/zh/dashboard/billing", "/pricing", "/zh/pricing", "/dashboard/orders", "/zh/dashboard/sites", "/dashboard/sites", "/dashboard/analytics", "/zh/dashboard/analytics", "/zh/dashboard/licenses", "/zh/dashboard/downloads"]) {
    assert.equal(loginDestination(path, fallback), path);
  }
  for (const path of ["/effects/snow", "/zh/effects/glass-rain"]) {
    assert.equal(loginDestination(path, fallback), process.env.NEXT_PUBLIC_EFFECTS_GALLERY === "false" ? fallback : path);
  }
  for (const path of [null, "//example.org", "https://example.org", "/tools/../login", "/tools/a?url=b", "/tools/a#html", "/tools/%2f", "/effects/fake", "/effects/snow#html", "/zh/effects/../admin"]) {
    assert.equal(loginDestination(path, fallback), fallback);
  }
});
