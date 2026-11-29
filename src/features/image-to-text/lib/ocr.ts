import type * as Ort from "onnxruntime-web";
import { normalizeCjkSpacing } from "./normalize";

/**
 * PP-OCR (PaddleOCR) recognition running fully in the browser. Screenshots are
 * split into horizontal text lines by ink projection, then each line is read
 * by the LSTM model with CTC decoding — the same model family used by
 * mainstream "recognize text in screenshot" features.
 */
const recHeight = 48;
const darkPixel = 190;
const minInkRatio = 0.003;
const smoothRadius = 2;
const mergeGap = 12;

let sessionPromise: Promise<Ort.InferenceSession> | null = null;
let dictionaryPromise: Promise<string[]> | null = null;
let progressHandler: (progress: number, status: string) => void = () => {};

/** Set by the mounted component; keeps the logger callback independent of renders. */
export function setOcrProgressHandler(handler: (progress: number, status: string) => void) {
  progressHandler = handler;
}

function report(progress: number) {
  progressHandler(progress, "ocr");
}

async function getSession(): Promise<Ort.InferenceSession> {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      report(0.1);
      const ort = await import("onnxruntime-web");
      ort.env.wasm.wasmPaths = "/ocr/";
      ort.env.wasm.numThreads = 1;
      const session = await ort.InferenceSession.create("/ocr/rec.onnx", {
        executionProviders: ["wasm"],
      });
      report(0.4);
      return session;
    })().catch((error: unknown) => {
      sessionPromise = null;
      throw error;
    });
  }
  return sessionPromise;
}

function getDictionary(): Promise<string[]> {
  if (!dictionaryPromise) {
    dictionaryPromise = fetch("/ocr/ppocr_keys_v1.txt")
      .then((response) => response.text())
      .then((text) => text.split(/\r?\n/).filter((line) => line.length > 0));
  }
  return dictionaryPromise;
}

type GrayImage = { canvas: HTMLCanvasElement; data: Uint8ClampedArray; width: number; height: number };

async function toGrayImage(file: File): Promise<GrayImage> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.max(1, Math.min(4, 3600 / Math.max(bitmap.width, bitmap.height)));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas is unavailable");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
  return { canvas, data, width: canvas.width, height: canvas.height };
}

/** Find horizontal bands of dark pixels; screenshots are overwhelmingly horizontal. */
function findLineBands(image: GrayImage): { top: number; bottom: number }[] {
  const { data, width, height } = image;
  const ink = new Float32Array(height);
  for (let y = 0; y < height; y += 1) {
    let dark = 0;
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      if ((data[i] + data[i + 1] + data[i + 2]) / 3 < darkPixel) dark += 1;
    }
    ink[y] = dark / width;
  }

  // Smooth away rows with naturally little ink (e.g. a line containing "一").
  const smooth = new Float32Array(height);
  for (let y = 0; y < height; y += 1) {
    let total = 0;
    let count = 0;
    for (let offset = -smoothRadius; offset <= smoothRadius; offset += 1) {
      const row = y + offset;
      if (row < 0 || row >= height) continue;
      total += ink[row];
      count += 1;
    }
    smooth[y] = total / count;
  }

  const bands: { top: number; bottom: number }[] = [];
  let start = -1;
  let lastHit = -1;
  for (let y = 0; y < height; y += 1) {
    if (smooth[y] >= minInkRatio) {
      if (start < 0) start = y;
      lastHit = y;
    } else if (start >= 0 && y - lastHit > mergeGap) {
      bands.push({ top: start, bottom: lastHit });
      start = -1;
    }
  }
  if (start >= 0) bands.push({ top: start, bottom: lastHit });

  return bands
    .filter((band) => band.bottom - band.top >= 8)
    .map((band) => ({ top: Math.max(0, band.top - 9), bottom: Math.min(height, band.bottom + 10) }));
}

function horizontalBounds(image: GrayImage, top: number, bottom: number) {
  const { data, width } = image;
  let left = width;
  let right = 0;
  for (let y = top; y < bottom; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      if ((data[i] + data[i + 1] + data[i + 2]) / 3 < darkPixel) {
        if (x < left) left = x;
        if (x > right) right = x;
      }
    }
  }
  if (right <= left) return { left: 0, right: width };
  return { left: Math.max(0, left - 12), right: Math.min(width, right + 13) };
}

type Crop = { left: number; right: number; top: number; bottom: number };

async function cropTensor(image: GrayImage, crop: Crop): Promise<Ort.Tensor> {
  const { left, right, top, bottom } = crop;
  const sourceWidth = right - left;
  const sourceHeight = bottom - top;
  const width = Math.min(960, Math.max(8, Math.round((sourceWidth * recHeight) / sourceHeight)));

  const cropCanvas = document.createElement("canvas");
  cropCanvas.width = width;
  cropCanvas.height = recHeight;
  const context = cropCanvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas is unavailable");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, recHeight);
  context.imageSmoothingQuality = "high";
  context.drawImage(image.canvas, left, top, sourceWidth, sourceHeight, 0, 0, width, recHeight);

  const rgba = context.getImageData(0, 0, width, recHeight).data;
  const values = new Float32Array(3 * recHeight * width);
  for (let i = 0; i < recHeight * width; i += 1) {
    const gray = (rgba[i * 4] + rgba[i * 4 + 1] + rgba[i * 4 + 2]) / 3;
    const value = (gray / 255 - 0.5) / 0.5;
    values[i] = value;
    values[recHeight * width + i] = value;
    values[2 * recHeight * width + i] = value;
  }

  const ort = await import("onnxruntime-web");
  return new ort.Tensor("float32", values, [1, 3, recHeight, width]);
}

function decodeCtc(output: Ort.Tensor, dictionary: string[]): string {
  const dims = output.dims;
  const data = output.data as Float32Array;
  const time = dims.length === 3 ? dims[1] : dims[0];
  const classes = dims.length === 3 ? dims[2] : dims[1];
  // Class 0 is CTC blank; character classes are shifted by one because of it.
  let previous = -1;
  let text = "";

  for (let step = 0; step < time; step += 1) {
    let best = 0;
    let bestValue = -Infinity;
    const offset = step * classes;
    for (let index = 0; index < classes; index += 1) {
      const value = data[offset + index];
      if (value > bestValue) {
        bestValue = value;
        best = index;
      }
    }
    if (best === 0 || best > dictionary.length) {
      previous = -1;
      continue;
    }
    if (best !== previous) text += dictionary[best - 1] ?? "";
    previous = best;
  }
  return text;
}

/** Split a long line at blank columns so each crop keeps a readable aspect ratio. */
function splitCrops(image: GrayImage, band: { top: number; bottom: number }): Crop[] {
  const bounds = horizontalBounds(image, band.top, band.bottom);
  const height = band.bottom - band.top;
  const width = bounds.right - bounds.left;
  const maxWidth = Math.max(100, height * 12);
  if (width <= maxWidth) return [{ ...bounds, ...band }];

  const ink = new Uint8Array(image.width);
  for (let y = band.top; y < band.bottom; y += 1) {
    for (let x = bounds.left; x < bounds.right; x += 1) {
      const i = (y * image.width + x) * 4;
      if ((image.data[i] + image.data[i + 1] + image.data[i + 2]) / 3 < darkPixel) {
        ink[x] = 1;
      }
    }
  }

  const gaps: { start: number; end: number }[] = [];
  let runStart = -1;
  for (let x = bounds.left; x <= bounds.right; x += 1) {
    const blank = x === bounds.right || ink[x] === 0;
    if (blank && runStart < 0) runStart = x;
    if (!blank && runStart >= 0) {
      if (x - runStart >= 4) gaps.push({ start: runStart, end: x });
      runStart = -1;
    }
  }

  const crops: Crop[] = [];
  let start = bounds.left;
  let target = bounds.left + maxWidth;
  while (target < bounds.right - 40) {
    let best = -1;
    let bestDistance = Infinity;
    for (const gap of gaps) {
      const middle = (gap.start + gap.end) / 2;
      if (middle <= start + 40 || middle >= bounds.right - 40) continue;
      const distance = Math.abs(middle - target);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = middle;
      }
    }
    if (best < 0) best = target;
    crops.push({ left: start, right: best, ...band });
    start = best;
    target += maxWidth;
  }
  crops.push({ left: start, right: bounds.right, ...band });
  return crops;
}

const wordChar = /[A-Za-z0-9]/;

function joinCrops(left: string, right: string): string {
  if (!left || !right) return left || right;
  return wordChar.test(left.slice(-1)) && wordChar.test(right.slice(0, 1))
    ? `${left} ${right}`
    : left + right;
}

export async function recognizeImage(file: File): Promise<string> {
  const image = await toGrayImage(file);
  const bands = findLineBands(image);
  const lines = bands.length > 0
    ? bands
    : [{ top: 0, bottom: image.height }];

  const [session, dictionary] = await Promise.all([getSession(), getDictionary()]);
  const inputName = session.inputNames[0];
  const outputLines: string[] = [];
  const total = lines.length;

  for (let index = 0; index < total; index += 1) {
    const crops = splitCrops(image, lines[index]);
    let line = "";
    for (const crop of crops) {
      const tensor = await cropTensor(image, crop);
      const output = await session.run({ [inputName]: tensor });
      line = joinCrops(line, decodeCtc(Object.values(output)[0], dictionary));
    }
    if (line.trim().length > 0) outputLines.push(line);
    report(0.4 + (0.6 * (index + 1)) / total);
  }

  return normalizeCjkSpacing(outputLines.join("\n"));
}

export async function releaseOcrWorker(): Promise<void> {
  // ONNX sessions are shared across mounts — a single model is kept for the
  // tab lifetime. No user image or text is retained here.
}
