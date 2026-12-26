import test from "node:test";
import assert from "node:assert/strict";
import { estimate, readHar, swdRate } from "../src/features/website-carbon-calculator/lib/carbon.ts";

test("decimal GB, both factors, reduction and zero traffic", () => {
  const base = estimate(2.5, 10000, swdRate, 50);
  assert.equal(base.annual, 44460);
  assert.equal(base.saved, 22230);
  assert.equal(base.savedGB, 150);
  assert.equal(estimate(2.5, 10000, 358, 50).annual, 107400);
  assert.equal(estimate(1, 0, 358, 50).annual, 0);
  assert.equal(estimate(1, 1, 100, 100).target, 0);
  assert.equal(estimate(1, 1, 100, 0).saved, 0);
  for (const input of [[0, 1, 1, 1], [1, 1.5, 1, 1], [1, 1, Infinity, 1], [1, 1, 1, 101]]) {
    assert.equal(estimate(...input), null);
  }
});

test("HAR keeps aggregates only, respects zero transfer and ignores decoded size", () => {
  const result = readHar(JSON.stringify({ log: { entries: [
    { request: { url: "private" }, response: { _transferSize: 123, content: { mimeType: "image/png", size: 1000 } } },
    { response: { _transferSize: 0, bodySize: 123 } },
    { response: { bodySize: 45, headersSize: 5, content: { mimeType: "text/javascript" } } },
    { response: { bodySize: -1, content: { size: 123 } } },
  ] } }));
  assert.equal(result.total, 173);
  assert.equal(result.sizes.scripts, 50);
  assert.equal(result.sizes.images, 123);
  assert.equal(result.approximate, 1);
  assert.equal(result.skipped, 1);
  assert.equal(result.requests, 3);
  assert(!JSON.stringify(result).includes("private"));
  for (const raw of ["{}", "{", '{"log":{"entries":[null]}}']) assert.throws(() => readHar(raw));
});
