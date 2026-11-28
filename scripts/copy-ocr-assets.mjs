/**
 * Copy Tesseract.js v7 assets into public/ so the OCR tool never requests a CDN.
 * Only the LSTM cores and the small `best_int` language packs are copied —
 * together they are ~18 MB instead of the ~80 MB full package set.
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

// Emscripten embeds the wasm binary inside each .wasm.js file; no extra .wasm
// files are needed. Keep all three builds so SIMD / relaxed-SIMD / fallback work.
for (const core of [
  "tesseract-core-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm.js",
  "tesseract-core-relaxedsimd-lstm.wasm.js",
]) {
  copy(from("tesseract.js-core", core), to("core", core));
}

for (const lang of ["eng", "chi_sim", "chi_tra"]) {
  copy(
    from("@tesseract.js-data", lang, "4.0.0_best_int", `${lang}.traineddata.gz`),
    to("lang-data", `${lang}.traineddata.gz`)
  );
}

const files = readdirSync(to("lang-data"));
console.log(`Done: ${files.length} language packs ready.`);
