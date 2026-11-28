import type { Worker } from "tesseract.js";
import { normalizeCjkSpacing } from "./normalize";

export type OcrLanguage = "auto" | "simplified" | "traditional";

/** Common glyphs that exist only in one script — enough to choose the model. */
const simplifiedMarkers =
  /[们个这来时说国么务办东车马书见长门问间闻点击键为将级软关开发后样区域检查报启体台湾与]/g;
const traditionalMarkers =
  /[們個這來時說國麼務辦東車馬書見長門問間聞點擊鍵為將級軟關開發後樣區域檢查報啟體臺灣與]/g;

let workerPromise: Promise<Worker> | null = null;
let currentLanguages = "";
let progressHandler: (progress: number, status: string) => void = () => {};

/** Set by the mounted component; keeps the logger callback independent of renders. */
export function setOcrProgressHandler(handler: (progress: number, status: string) => void) {
  progressHandler = handler;
}

function workerOptions() {
  return {
    workerPath: "/tesseract/worker.min.js",
    corePath: "/tesseract/core",
    langPath: "/tesseract/lang-data",
    // Language packs are same-origin static files; IndexedDB only caches
    // those assets, never the user's image or text.
    cacheMethod: "write",
    gzip: true,
    logger: ({ progress, status }: { progress: number; status: string }) =>
      progressHandler(progress, status),
  };
}

async function workerWith(languages: readonly string[]): Promise<Worker> {
  const key = languages.join("+");
  if (!workerPromise) {
    workerPromise = import("tesseract.js")
      .then(async ({ createWorker }) => {
        const worker = await createWorker([...languages], 1, workerOptions());
        await worker.setParameters({ user_defined_dpi: "300" });
        return worker;
      })
      .catch((error: unknown) => {
        workerPromise = null;
        currentLanguages = "";
        throw error;
      });
    currentLanguages = key;
    return workerPromise;
  }

  const worker = await workerPromise;
  if (currentLanguages !== key) {
    await worker.reinitialize(languages.join("+"), 1);
    currentLanguages = key;
  }
  return worker;
}

/**
 * Small screenshot text is the main source of misreads. Upscale and normalise
 * contrast before handing the bitmap to Tesseract.
 */
async function prepareImage(file: File): Promise<File | HTMLCanvasElement> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.max(1, Math.min(2, 1000 / Math.max(bitmap.width, bitmap.height)));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) {
      bitmap.close();
      return file;
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    return canvas;
  } catch {
    return file;
  }
}

function looksTraditional(text: string): boolean {
  const simplified = (text.match(simplifiedMarkers) ?? []).length;
  const traditional = (text.match(traditionalMarkers) ?? []).length;
  return traditional > simplified;
}

export async function recognizeImage(
  file: File,
  language: OcrLanguage = "auto"
): Promise<string> {
  const image = await prepareImage(file);

  const simplifiedWorker = await workerWith(["chi_sim", "eng"]);
  const { data: simplified } = await simplifiedWorker.recognize(image);
  const firstText = simplified.text;

  if (language === "simplified") return normalizeCjkSpacing(firstText);

  if (language === "traditional" || looksTraditional(firstText)) {
    const traditionalWorker = await workerWith(["chi_tra", "eng"]);
    const { data: traditional } = await traditionalWorker.recognize(image);
    return normalizeCjkSpacing(traditional.text);
  }

  return normalizeCjkSpacing(firstText);
}

/** Terminate the worker so a cleared page holds no image data in memory. */
export async function releaseOcrWorker(): Promise<void> {
  const pending = workerPromise;
  workerPromise = null;
  currentLanguages = "";
  if (!pending) return;
  try {
    const worker = await pending;
    await worker.terminate();
  } catch {
    // A worker that failed to initialise has nothing to release.
  }
}
