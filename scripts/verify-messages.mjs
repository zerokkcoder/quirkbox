import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

function messageKeys(locale) {
  const keys = [];
  function visit(value, path) {
    if (Array.isArray(value)) {
      // Keyword lists can have different lengths across languages.
      assert(value.length && value.every(item => typeof item === "string" && item.trim()), path);
      keys.push(path + "[]");
    } else if (value && typeof value === "object") {
      assert(Object.keys(value).length, path);
      for (const [key, child] of Object.entries(value)) visit(child, path + "." + key);
    } else {
      assert(typeof value === "string" && value.trim(), locale + path);
      keys.push(path);
    }
  }
  visit(JSON.parse(readFileSync(`messages/${locale}.json`, "utf8")), "");
  return keys.sort();
}

const english = messageKeys("en");
assert.deepEqual(messageKeys("zh"), english);
console.log(english.length, "message keys verified per locale");
