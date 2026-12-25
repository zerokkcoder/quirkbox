import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSearchString, removeLegacyParams } from "../src/lib/url-state.ts";
import { parseQrState, stateToParams as qrParams } from "../src/features/qr-code-generator/lib/settings.ts";
import { logoLayout } from "../src/features/qr-code-generator/lib/types.ts";
import { parseAsciiState, stateToParams as asciiParams } from "../src/features/ascii-art-generator/lib/settings.ts";
import { parseAIRoiState } from "../src/features/ai-roi-calculator/lib/settings.ts";
import {
  clearTravelFootprintState, readTravelFootprintState, writeTravelFootprintState,
  travelFootprintStorageKey as key, legacyTravelFootprintStorageKey as legacy,
} from "../src/features/travel-footprint/lib/storage.ts";
import { parseTravelFootprintFile, serializeTravelFootprintState } from "../src/features/travel-footprint/lib/data-transfer.ts";

test("QR logo and plate fit the active matrix in both orientations", () => {
  for (const [w, h] of [[1, 1], [1, 10], [10, 1]]) {
    const { width, height, padding } = logoLayout(21, w, h);
    assert.ok(Math.max(width, height) + padding * 2 <= 21 / 5);
    assert.ok(Math.abs(width / height - w / h) < 1e-10);
  }
});

test("legacy text is decoded once and excluded from new URLs", () => {
  const text = Buffer.from("Sample-57").toString("base64url");
  for (const [parse, encode] of [[parseQrState, qrParams], [parseAsciiState, asciiParams]]) {
    const state = parse({ text });
    assert.equal(state.text, "Sample-57");
    const query = new URLSearchParams("text=old&text=duplicate&keep=1");
    assert.equal(buildSearchString(query, encode({ ...state, text: "changed" })), "keep=1");
  }
  assert.equal(parseAIRoiState({ u: "57" }).users, 57);
  const location = new URL("https://example.org/?u=57&u=12&keep=1#note");
  globalThis.window = { location, history: { replaceState: (_, __, url) => { location.href = url; } } };
  removeLegacyParams(["u"]);
  assert.equal(location.href, "https://example.org/?keep=1#note");
});

const spot = { id: "1", name: "Demo", longitude: 120, latitude: 30 };
const raw = JSON.stringify({ spots: [spot] });

test("migrate, export, restore and clear both keys without touching unrelated data", () => {
  const data = new Map([[legacy, raw], ["other", "keep"]]);
  globalThis.window = { localStorage: {
    getItem: k => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: k => data.delete(k),
  } };
  const { state, error } = readTravelFootprintState();
  assert.equal(error, null);
  assert.deepEqual(state.spots, [spot]);
  assert.equal(data.get(key), JSON.stringify(state));
  assert.deepEqual(parseTravelFootprintFile(serializeTravelFootprintState(state, "2026-12-25")), state);
  assert.equal(clearTravelFootprintState(), true);
  assert.deepEqual([...data], [["other", "keep"]]);
  assert.deepEqual(readTravelFootprintState().state.spots, []);
});

test("corrupt records remain recoverable and invalid imports cannot replace the map", () => {
  for (const invalid of ["{", "null", JSON.stringify({ spots: [spot, {}] }), JSON.stringify({ spots: Array(1001).fill(spot) })]) {
    globalThis.window = { localStorage: { getItem: () => invalid } };
    const saved = readTravelFootprintState();
    assert.equal(saved.error, "readFailed");
    assert.equal(saved.raw, invalid);
    assert.equal(parseTravelFootprintFile(invalid), null);
  }
});

test("blocked reads, failed migrations, quota and deletion failures are reported", () => {
  const fail = () => { throw new Error("blocked"); };
  globalThis.window = { localStorage: { getItem: fail, setItem: fail, removeItem: fail } };
  assert.equal(readTravelFootprintState().error, "readFailed");
  window.localStorage.getItem = k => k === legacy ? raw : null;
  const saved = readTravelFootprintState();
  assert.equal(saved.error, "writeFailed");
  assert.deepEqual(saved.state.spots, [spot]);
  assert.equal(writeTravelFootprintState(saved.state), false);
  assert.equal(clearTravelFootprintState(), false);
});
