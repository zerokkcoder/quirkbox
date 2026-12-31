import assert from "node:assert/strict";
import { test } from "node:test";
import { lookupIpLocation, normalizeVisitPath, parseIpLocation, utcDay, visitPathHash, visitorHash } from "../src/features/analytics/lib/traffic.ts";

test("visit paths keep public page routes and discard query strings", () => {
  assert.equal(normalizeVisitPath("/zh/tools/snake-game?from=home#play"), "/zh/tools/snake-game");
  assert.equal(normalizeVisitPath("/pricing/"), "/pricing");
  assert.equal(normalizeVisitPath("/"), "/");
  for (const path of ["/admin?view=visits", "/api/visit", "/dashboard", "/login", "/checkout/result", "//example.com", "https://example.com", "/tools with space"]) {
    assert.equal(normalizeVisitPath(path), null, String(path));
  }
});

test("traffic days use UTC calendar boundaries", () => {
  assert.equal(utcDay(new Date("2027-01-02T23:59:59.999-08:00")).toISOString(), "2027-01-03T00:00:00.000Z");
});

test("path hashes support long paths without oversized MySQL indexes", () => {
  const path = "/" + "长路径".repeat(80);
  const hash = visitPathHash(path);
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(hash, visitPathHash(path));
  assert.notEqual(hash, visitPathHash(path + "x"));
});

test("daily visitor hashes are stable for one day and rotate across days", () => {
  const first = utcDay(new Date("2027-01-02T10:00:00Z"));
  const second = utcDay(new Date("2027-01-03T10:00:00Z"));
  const a = visitorHash(first, "203.0.113.4", "Browser A", "secret");
  assert.match(a, /^[a-f0-9]{64}$/);
  assert.equal(a, visitorHash(first, "203.0.113.4", "Browser A", "secret"));
  assert.notEqual(a, visitorHash(second, "203.0.113.4", "Browser A", "secret"));
  assert.notEqual(a, visitorHash(first, "203.0.113.4", "Browser A", "other-secret"));
});

test("IP location lookup keeps only the approximate fields", async t => {
  assert.deepEqual(parseIpLocation({ success: true, country_code: "us", region: " California ", city: "San Jose" }), {
    country: "US", region: "California", city: "San Jose",
  });
  assert.equal(parseIpLocation({ success: false, country_code: "US" }), null);
  const previous = globalThis.fetch;
  t.after(() => { globalThis.fetch = previous; });
  let requests = 0;
  globalThis.fetch = async (input, init) => {
    requests++;
    assert.match(String(input), /^https:\/\/ipwho\.is\/8\.8\.8\.8\?fields=/u);
    assert.ok(init?.signal);
    return Response.json({ success: true, country_code: "US", region: "California", city: "San Jose" });
  };
  assert.deepEqual(await lookupIpLocation("8.8.8.8"), { country: "US", region: "California", city: "San Jose" });
  assert.equal(await lookupIpLocation("local"), null);
  assert.equal(requests, 1);
});
