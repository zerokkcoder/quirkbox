export const presets = ["4k", "8k", "16k"] as const;
export type Preset = (typeof presets)[number];

export const formats = ["png", "jpeg", "webp"] as const;
export type OutputFormat = (typeof formats)[number];

export const scalePerPass = 4;
/** WebGPU storage-buffer binding limits; batched tiles stay under ~128 MB. */
export const webgpuTile = 128;
/** WASM has no such limit and is faster with larger tiles. */
export const wasmTile = 384;
export const overlap = 16;
export const maxMobileEdge = 3840;
export const maxPasses = 2;

/** Batch several tiles into one inference call to amortise kernel launches. */
export const webgpuBatch = 4;
export const wasmBatch = 2;

export const presetEdges: Record<Preset, number> = {
  "4k": 3840,
  "8k": 7680,
  "16k": 15360,
};

export type UpscalerState = {
  preset: Preset;
  /** When false, use browser-native resampling — no model download, seconds even at 16K. */
  hq: boolean;
  /** 34 MB x4plus model in high-quality mode; much slower but sharper. */
  ultra: boolean;
  format: OutputFormat;
  quality: number;
  denoise: number;
  sharpen: number;
};

export const defaultState: UpscalerState = {
  preset: "4k",
  hq: false,
  ultra: false,
  format: "webp",
  quality: 85,
  denoise: 0,
  sharpen: 15,
};

export type PlanError = "sourceTooSmall" | "invalidSize";

export type UpscalePlan = {
  sourceWidth: number;
  sourceHeight: number;
  /** Size fed into the model; equals the output size in fast mode. */
  runWidth: number;
  runHeight: number;
  outputWidth: number;
  outputHeight: number;
  passes: number;
  outputBytes: number;
};
