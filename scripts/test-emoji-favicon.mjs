import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { catalog, matches } from "../src/features/emoji-favicon-generator/lib/library.ts";

const load = locale => JSON.parse(readFileSync(`public/emoji-data/${locale}/data.json`, "utf8"));
const en = load("en");
const zh = load("zh");
const { rows, families } = catalog(en, zh);

test("Unicode 18 includes all 3963 fully qualified emoji and 9 components", () => {
  assert.equal(rows.length, 3972);
  assert.equal(new Set(rows.map(e => e.emoji)).size, 3972);
  assert.equal(rows.filter(e => e.group === 2).length, 9);
  assert.deepEqual(rows.map(e => e.emoji), catalog(zh, en).rows.map(e => e.emoji));
  assert.equal(families.get("🤝").length, 26);
  assert.equal(matches(rows, "🫱🏼‍🫲🏻", -1)[0].base, "🤝");
  assert.ok(matches(rows, "🇨🇳", 9).length);
  assert.equal(matches(rows, "U+1FAEB", -1)[0].label, "cracking face");
});

test("names, bilingual tags, symbols and category filters", () => {
  for (const q of ["🚀", "Rocket", "火箭", "U+1F680"]) {
    assert.ok(matches(rows, q, -1).some(item => item.emoji === "🚀"));
  }
  assert.ok(matches(rows, "❤", -1).some(item => item.emoji === "❤️"));
  assert.equal(matches(rows, "🚀", 9).length, 0);
  assert.equal(matches(rows, "", -1).length, families.size);
});
