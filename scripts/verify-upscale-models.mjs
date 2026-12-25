/**
 * Verify the shipped super-resolution models against public/upscale/manifest.json.
 *
 *   node scripts/verify-upscale-models.mjs
 *
 * Used before a release and by CI so a replaced or truncated .onnx is caught
 * before it reaches a browser cache.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const directory = join(root, "public", "upscale");
const manifest = JSON.parse(await readFile(join(directory, "manifest.json"), "utf8"));

for (const key of ["standard", "ultra"]) assert(manifest.models[key], `Missing model: ${key}`);
let failed = false;
for (const [name, model] of Object.entries(manifest.models)) {
  const bytes = await readFile(join(directory, model.file));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const sizeOk = bytes.length === model.bytes;
  const hashOk = sha256 === model.sha256;
  if (!sizeOk || !hashOk) failed = true;
  console.log(
    `${hashOk && sizeOk ? "OK  " : "FAIL"} ${name.padEnd(13)} ${String(bytes.length).padStart(9)} bytes  ${sha256}`
  );
}

if (failed) process.exitCode = 1;
