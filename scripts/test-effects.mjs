import assert from "node:assert/strict";
import test from "node:test";
import { effects, ranges } from "../src/features/effects/catalog.ts";

test("effects have unique routes, localized names and valid defaults", () => {
  assert.equal(new Set(effects.map(item => item.slug)).size, effects.length);
  assert.equal(effects.filter(item => item.tier === "free").length, 4);
  assert.equal(effects.filter(item => item.tier === "pro").length, 2);
  for (const { slug, name, defaults, preview, version } of effects) {
    assert.match(slug, /^[a-z]+(?:-[a-z]+)*$/);
    assert.match(version, /^\d+\.\d+\.\d+$/);
    assert.ok(name.en.trim() && name.zh.trim());
    for (const color of [defaults.color, preview]) assert.match(color, /^#[a-f0-9]{6}$/i);
    for (const [key, [min, max]] of Object.entries(ranges)) {
      assert.ok(Number.isInteger(defaults[key]) && defaults[key] >= min && defaults[key] <= max, slug + "." + key);
    }
  }
});
