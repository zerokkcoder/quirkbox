/**
 * Copy Tesseract.js v7 assets into public/ so the OCR tool never requests a CDN.
 * Simplified Chinese uses the full 4.0.0 LSTM model (higher accuracy than the
 * quantized best_int build); the other packs stay small. Total ~35 MB.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const from = (...parts) => join(root, "node_modules", ...parts);
const to = (...parts) => join(root, "public", "tesseract", ...parts);

function ensure(dir) {
  mkdirSync(dir, { recursive: true });
}

function copy(source, destination) {
  if (!existsSync(source)) throw new Error(`Missing OCR asset: ${source}`);
  ensure(dirname(destination));
  copyFileSync(source, destination);
  console.log(`${(statSync(destination).size / 1024 / 1024).toFixed(2)} MB  ${destination.slice(root.length + 1)}`);
}

ensure(to("core"));
ensure(to("lang-data"));

copy(from("tesseract.js", "dist", "worker.min.js"), to("worker.min.js"));

// Emscripten embeds the wasm binary inside each .wasm.js file. Keep all three
// builds: Tesseract feature-detects relaxed SIMD and 404s if it is missing.
for (const core of [
  "tesseract-core-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm.js",
  "tesseract-core-relaxedsimd-lstm.wasm.js",
]) {
  copy(from("tesseract.js-core", core), to("core", core));
}

/** Full model for the language users hit most; quantized packs elsewhere. */
const packs = [
  ["eng", "4.0.0_best_int"],
  ["chi_sim", "4.0.0"],
  ["chi_tra", "4.0.0_best_int"],
];
for (const [lang, variant] of packs) {
  copy(
    from("@tesseract.js-data", lang, variant, `${lang}.traineddata.gz`),
    to("lang-data", `${lang}.traineddata.gz`)
  );
}

const files = readdirSync(to("lang-data"));
console.log(`Done: ${files.length} language packs ready.`);
