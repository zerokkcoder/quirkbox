/// <reference lib="webworker" />

import {
  clearSessions,
  makeBatchTensor,
  outputName,
  selectModel,
  getSession,
  tensorName,
  type SessionInfo,
  type TileRegion,
} from "./engine";
import { denoise, sharpen } from "./filters";
import { scalePerPass, wasmBatch, webgpuBatch } from "./types";
import type { RunRequest, WorkerEvent } from "./messages";

const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<RunRequest>) => void) | null;
  postMessage: (message: WorkerEvent, transfer?: Transferable[]) => void;
};

const clamp = (value: number) => (value <= 0 ? 0 : value >= 255 ? 255 : value | 0);

function post(message: WorkerEvent, transfer?: Transferable[]) {
  scope.postMessage(message, transfer);
}

async function runPass(
  source: Uint8ClampedArray,
  sourceWidth: number,
  sourceHeight: number,
  tile: number,
  overlap: number,
  batch: number,
  info: SessionInfo,
  onTile: () => void
): Promise<{ rgba: Uint8ClampedArray; width: number; height: number }> {
  const width = sourceWidth * scalePerPass;
  const height = sourceHeight * scalePerPass;
  const output = new Uint8ClampedArray(width * height * 4);

  const tiles: TileRegion[] = [];
  for (let y = 0; y < sourceHeight; y += tile) {
    for (let x = 0; x < sourceWidth; x += tile) {
      tiles.push({
        x,
        y,
        left: Math.max(0, x - overlap),
        top: Math.max(0, y - overlap),
        width: Math.min(sourceWidth, x + tile + overlap) - Math.max(0, x - overlap),
        height: Math.min(sourceHeight, y + tile + overlap) - Math.max(0, y - overlap),
      });
    }
  }

  // Edge tiles have different padded sizes; group them so every batch has one shape.
  const groups = new Map<string, TileRegion[]>();
  for (const item of tiles) {
    const key = `${item.width}x${item.height}`;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }

  for (const group of groups.values()) {
    const slots = Math.min(batch, group.length);
    for (let start = 0; start < group.length; start += slots) {
      const chunk = group.slice(start, start + slots);
      const input = makeBatchTensor(source, sourceWidth, chunk, slots);
      const result = await info.session.run({ [tensorName(info)]: input });
      const values = result[outputName(info)].data as Float32Array;

      const paddedWidth = chunk[0].width * scalePerPass;
      const paddedHeight = chunk[0].height * scalePerPass;
      const plane = paddedWidth * paddedHeight;

      for (let index = 0; index < chunk.length; index += 1) {
        const item = chunk[index];
        const coreLeft = (item.x - item.left) * scalePerPass;
        const coreTop = (item.y - item.top) * scalePerPass;
        const coreWidth = Math.min(tile, sourceWidth - item.x) * scalePerPass;
        const coreHeight = Math.min(tile, sourceHeight - item.y) * scalePerPass;

        for (let row = 0; row < coreHeight; row += 1) {
          for (let column = 0; column < coreWidth; column += 1) {
            const sample = index * 3 * plane + (coreTop + row) * paddedWidth + coreLeft + column;
            const destination = ((item.y * scalePerPass + row) * width + item.x * scalePerPass + column) * 4;
            output[destination] = clamp(values[sample] * 255);
            output[destination + 1] = clamp(values[plane + sample] * 255);
            output[destination + 2] = clamp(values[plane * 2 + sample] * 255);
            output[destination + 3] = source[((item.y + (row >> 2)) * sourceWidth + item.x + (column >> 2)) * 4 + 3];
          }
        }
        onTile();
      }
    }
  }

  return { rgba: output, width, height };
}

async function execute(request: RunRequest, info: SessionInfo) {
  let source = denoise(
    new Uint8ClampedArray(request.rgba),
    request.srcW,
    request.srcH,
    request.denoise
  );

  let width = request.srcW;
  let height = request.srcH;
  let totalTiles = 0;
  for (let pass = 0; pass < request.passes; pass += 1) {
    totalTiles += Math.ceil(height / request.tile) * Math.ceil(width / request.tile);
    width *= scalePerPass;
    height *= scalePerPass;
  }

  const batch = info.provider === "webgpu" ? webgpuBatch : wasmBatch;
  let currentWidth = request.srcW;
  let currentHeight = request.srcH;
  let done = 0;

  for (let pass = 0; pass < request.passes; pass += 1) {
    const result = await runPass(source, currentWidth, currentHeight,
      request.tile, request.overlap, batch, info, () => {
        done += 1;
        post({ type: "progress", id: request.id, done, total: totalTiles });
      });
    source = result.rgba;
    currentWidth = result.width;
    currentHeight = result.height;
  }

  return {
    rgba: sharpen(source, currentWidth, currentHeight, request.sharpen),
    width: currentWidth,
    height: currentHeight,
  };
}

scope.onmessage = (event) => {
  const request = event.data;
  if (request.type !== "run") return;

  void (async () => {
    const started = performance.now();
    try {
      let active = await getSession(selectModel(request.preferred, request.ultra), request.preferred);
      post({ type: "ready", id: request.id, provider: active.provider, model: active.model });

      let result;
      try {
        result = await execute(request, active);
      } catch (error) {
        // WebGPU kernels can fail on buffers that exceed a driver's binding
        // limit even after the session was created. Retry on the small model.
        if (active.provider !== "webgpu") throw error;
        clearSessions();
        active = await getSession("standard", "wasm");
        post({ type: "ready", id: request.id, provider: active.provider, model: active.model });
        result = await execute(request, active);
      }

      post({
        type: "done",
        id: request.id,
        rgba: result.rgba.buffer as ArrayBuffer,
        width: result.width,
        height: result.height,
        provider: active.provider,
        model: active.model,
        ms: Math.round(performance.now() - started),
      }, [result.rgba.buffer as ArrayBuffer]);
    } catch (error) {
      post({
        type: "error",
        id: request.id,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  })();
};
