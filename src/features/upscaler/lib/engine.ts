import * as ort from "onnxruntime-web/webgpu";

export type Provider = "webgpu" | "wasm";
export type ModelKey = "standard" | "ultra";

const modelFiles: Record<ModelKey, string> = {
  standard: "/upscale/realesr-general-x4v3-fp16.onnx",
  ultra: "/upscale/realesrgan-x4plus-fp16.onnx",
};

const sessions = new Map<ModelKey, Promise<SessionInfo>>();

export type SessionInfo = {
  session: ort.InferenceSession;
  provider: Provider;
  model: ModelKey;
};

let configured = false;
function configure() {
  if (configured) return;
  // The threaded jsep runtime already ships for the OCR tool; reuse it here.
  ort.env.wasm.wasmPaths = "/ocr/";
  ort.env.wasm.numThreads = 1;
  configured = true;
}

/** The 34 MB model only runs on WebGPU; everything else uses the compact one. */
export function selectModel(provider: Provider, ultra: boolean): ModelKey {
  return provider === "webgpu" && ultra ? "ultra" : "standard";
}

export function getSession(model: ModelKey, preferred: Provider): Promise<SessionInfo> {
  let pending = sessions.get(model);
  if (!pending) {
    pending = create(model, preferred).catch((error: unknown) => {
      sessions.delete(model);
      throw error;
    });
    sessions.set(model, pending);
  }
  return pending;
}

async function create(model: ModelKey, preferred: Provider): Promise<SessionInfo> {
  configure();
  // A failed WebGPU session must fall back to the small model, not re-run the
  // 34 MB model on WASM (measured at ~90 minutes for a 1080p input).
  const attempts: { model: ModelKey; provider: Provider }[] = preferred === "webgpu"
    ? [{ model, provider: "webgpu" }, { model: "standard", provider: "wasm" }]
    : [{ model: "standard", provider: "wasm" }];
  let lastError: unknown = null;

  for (const attempt of attempts) {
    try {
      const session = await ort.InferenceSession.create(modelFiles[attempt.model], {
        executionProviders: [attempt.provider],
        graphOptimizationLevel: "all",
      });
      return { session, provider: attempt.provider, model: attempt.model };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError ?? new Error("No execution provider available");
}

/** Drop cached sessions after a WebGPU kernel failure so the next run retries cleanly. */
export function clearSessions(): void {
  sessions.clear();
}

export function makeTensor(
  rgba: Uint8ClampedArray,
  sourceWidth: number,
  x: number,
  y: number,
  width: number,
  height: number
): ort.Tensor {
  const plane = width * height;
  const data = new Float32Array(plane * 3);
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const source = ((y + row) * sourceWidth + x + column) * 4;
      const index = row * width + column;
      data[index] = rgba[source] / 255;
      data[plane + index] = rgba[source + 1] / 255;
      data[plane * 2 + index] = rgba[source + 2] / 255;
    }
  }
  return new ort.Tensor("float32", data, [1, 3, height, width]);
}

export type TileRegion = {
  x: number;
  y: number;
  left: number;
  top: number;
  width: number;
  height: number;
};

/** Stack tiles of identical padded size into one batch to amortise WebGPU launches. */
export function makeBatchTensor(
  rgba: Uint8ClampedArray,
  sourceWidth: number,
  tiles: TileRegion[],
  slots: number
): ort.Tensor {
  const { width, height } = tiles[0];
  const plane = width * height;
  const data = new Float32Array(slots * 3 * plane);

  for (let slot = 0; slot < slots; slot += 1) {
    const tile = tiles[Math.min(slot, tiles.length - 1)];
    const offset = slot * 3 * plane;
    for (let row = 0; row < height; row += 1) {
      for (let column = 0; column < width; column += 1) {
        const source = ((tile.top + row) * sourceWidth + tile.left + column) * 4;
        const index = row * width + column;
        data[offset + index] = rgba[source] / 255;
        data[offset + plane + index] = rgba[source + 1] / 255;
        data[offset + plane * 2 + index] = rgba[source + 2] / 255;
      }
    }
  }
  return new ort.Tensor("float32", data, [slots, 3, height, width]);
}

export function tensorName(info: SessionInfo): string {
  return info.session.inputNames[0];
}

export function outputName(info: SessionInfo): string {
  return info.session.outputNames[0];
}
