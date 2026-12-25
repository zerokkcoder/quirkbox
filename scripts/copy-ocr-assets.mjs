/**
 * Copy the local PP-OCR recognition assets into public/ so OCR never contacts
 * a CDN: a ~10 MB PaddleOCR LSTM recognition model, its 6.6k-character
 * dictionary, and the ONNX Runtime WebAssembly runtime (~11 MB).
 */
import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const from = (...parts) => join(root, "node_modules", ...parts);
const to = (...parts) => join(root, "public", "ocr", ...parts);

const check = process.argv.includes("--check");
if (!check) mkdirSync(to(), { recursive: true });

function copy(source, destination) {
  if (!existsSync(source)) throw new Error(`Missing OCR asset: ${source}`);
  if (check) {
    assert(readFileSync(source).equals(readFileSync(destination)), `Outdated OCR asset: ${destination}`);
  } else {
    copyFileSync(source, destination);
  }
  console.log(`${(statSync(destination).size / 1024 / 1024).toFixed(2)} MB  ${destination.slice(root.length + 1)}`);
}

// PP-OCRv5 handles Simplified, Traditional and Latin text in one model.
copy(
  from("pdfmarkdown-ppocrv5-models", "recognition", "PP-OCRv5_mobile_rec_infer.onnx"),
  to("rec.onnx")
);
copy(
  from("pdfmarkdown-ppocrv5-models", "recognition", "ppocrv5_dict.txt"),
  to("ppocr_keys_v1.txt")
);
// ORT's wasm provider loads the JSEP build by default; the plain build is unused.
copy(from("onnxruntime-web", "dist", "ort-wasm-simd-threaded.jsep.mjs"), to("ort-wasm-simd-threaded.jsep.mjs"));
copy(from("onnxruntime-web", "dist", "ort-wasm-simd-threaded.jsep.wasm"), to("ort-wasm-simd-threaded.jsep.wasm"));
