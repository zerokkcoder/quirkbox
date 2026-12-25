import assert from "node:assert/strict";
import { test } from "node:test";
import { createZip } from "../src/features/image-studio/lib/zip.ts";

test("ZIP reserves original names and keeps each payload under its own name", () => {
  for (const [names, expected] of [
    [["SKU7.webp", "SKU7.webp", "SKU7-2.webp"], ["SKU7.webp", "SKU7-3.webp", "SKU7-2.webp"]],
    [["a-2.png", "a.png", "a.png", "A.png"], ["a-2.png", "a.png", "a-3.png", "A-4.png"]],
    [["图.v1.png", "图.v1.png"], ["图.v1.png", "图.v1-2.png"]],
    [["é", "e\u0301"], ["é", "e\u0301-2"]],
  ]) {
    const zip = createZip(names.map((name, i) => ({ name, data: Uint8Array.of(i) })));
    const view = new DataView(zip.buffer);
    const read = (start, size) => new TextDecoder().decode(zip.subarray(start, start + size));
    let central = view.getUint32(zip.length - 6, true);
    for (const [i, name] of expected.entries()) {
      const length = view.getUint16(central + 28, true);
      const local = view.getUint32(central + 42, true);
      assert.equal(read(central + 46, length), name);
      assert.equal(read(local + 30, length), name);
      assert.equal(zip[local + 30 + length], i);
      central += 46 + length;
    }
    assert.equal(central, zip.length - 22);
  }
});
