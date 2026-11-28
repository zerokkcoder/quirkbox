import type { Worker } from "tesseract.js";
import { normalizeCjkSpacing } from "./normalize";

/** All three languages are loaded once so screenshots can be recognised without setup. */
export const ocrLanguages = ["eng", "chi_sim", "chi_tra"];

let workerPromise: Promise<Worker> | null = null;
let progressHandler: (progress: number, status: string) => void = () => {};

/** Set by the mounted component; keeps the logger callback independent of renders. */
export function setOcrProgressHandler(handler: (progress: number, status: string) => void) {
  progressHandler = handler;
}

function getWorker(): Promise<Worker> {
  if (workerPromise) return workerPromise;

  workerPromise = import("tesseract.js")
    .then(({ createWorker }) =>
      createWorker(ocrLanguages, 1, {
        workerPath: "/tesseract/worker.min.js",
        corePath: "/tesseract/core",
        langPath: "/tesseract/lang-data",
        // Language packs are same-origin static files; IndexedDB only caches
        // those assets, never the user's image or text.
        cacheMethod: "write",
        gzip: true,
        logger: ({ progress, status }) => progressHandler(progress, status),
      })
    )
    .catch((error: unknown) => {
      workerPromise = null;
      throw error;
    });

  return workerPromise;
}

export async function recognizeImage(file: File): Promise<string> {
  const worker = await getWorker();
  const { data } = await worker.recognize(file);
  return normalizeCjkSpacing(data.text);
}

/** Terminate the worker so a cleared page holds no image data in memory. */
export async function releaseOcrWorker(): Promise<void> {
  const pending = workerPromise;
  workerPromise = null;
  if (!pending) return;
  try {
    const worker = await pending;
    await worker.terminate();
  } catch {
    // A worker that failed to initialise has nothing to release.
  }
}
