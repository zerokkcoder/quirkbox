import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeVisitPath, utcDay, visitPathHash, visitorHash } from "../src/features/analytics/lib/traffic.ts";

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
