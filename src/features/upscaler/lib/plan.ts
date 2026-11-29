import {
  defaultState,
  maxMobileEdge,
  maxPasses,
  presetEdges,
  scalePerPass,
  type Preset,
  type UpscalePlan,
  type UpscalerState,
  type PlanError,
} from "./types";

function integer(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(parsed as number)));
}

export function parseUpscalerState(
  params: Record<string, string | string[] | undefined>
): UpscalerState {
  const first = (key: string) => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const preset = first("preset");
  const format = first("format");

  return {
    preset: preset === "4k" || preset === "8k" || preset === "16k" ? preset : defaultState.preset,
    hq: first("hq") === "1",
    ultra: first("ultra") === "1",
    format: format === "png" || format === "jpeg" || format === "webp" ? format : defaultState.format,
    quality: integer(first("quality"), defaultState.quality, 1, 100),
    denoise: integer(first("denoise"), defaultState.denoise, 0, 100),
    sharpen: integer(first("sharpen"), defaultState.sharpen, 0, 100),
  };
}

export function stateToParams(state: UpscalerState): Record<string, string | undefined> {
  return {
    preset: state.preset === defaultState.preset ? undefined : state.preset,
    hq: state.hq ? "1" : undefined,
    ultra: state.hq && state.ultra ? "1" : undefined,
    format: state.format === defaultState.format ? undefined : state.format,
    quality: state.quality === defaultState.quality ? undefined : String(state.quality),
    denoise: state.hq && state.denoise > 0 ? String(state.denoise) : undefined,
    sharpen: state.hq && state.sharpen > 0 ? String(state.sharpen) : undefined,
  };
}

export function targetEdge(state: UpscalerState, mobile: boolean): number {
  const requested = presetEdges[state.preset];
  return Math.min(requested, mobile ? maxMobileEdge : requested);
}

/**
 * Fast mode resamples directly to the target with the browser's high-quality
 * filter. High-quality mode runs 4× model passes and samples down afterwards.
 */
export function planUpscale(
  sourceWidth: number,
  sourceHeight: number,
  state: UpscalerState,
  mobile: boolean
): { plan?: UpscalePlan; error?: PlanError } {
  if (!Number.isFinite(sourceWidth) || !Number.isFinite(sourceHeight) || sourceWidth < 1 || sourceHeight < 1) {
    return { error: "invalidSize" };
  }

  const edge = targetEdge(state, mobile);
  const longEdge = Math.max(sourceWidth, sourceHeight);
  const factor = edge / longEdge;
  // Fast mode has no model passes, so any source size is valid.
  if (state.hq && factor > scalePerPass ** maxPasses) return { error: "sourceTooSmall" };

  const passes = state.hq ? Math.max(1, Math.ceil(factor / scalePerPass)) : 0;
  const multiplier = passes === 0 ? 1 : scalePerPass ** passes;
  const outputWidth = Math.max(2, Math.round(sourceWidth * factor / 2) * 2);
  const outputHeight = Math.max(2, Math.round(sourceHeight * factor / 2) * 2);

  return {
    plan: {
      sourceWidth,
      sourceHeight,
      runWidth: sourceWidth * multiplier,
      runHeight: sourceHeight * multiplier,
      outputWidth,
      outputHeight,
      passes,
      outputBytes: outputWidth * outputHeight * 4,
    },
  };
}

/**
 * Rough ETA. Fast mode scales with the OUTPUT pixel count (mostly canvas work
 * and encoding); model mode scales with the input pixel count.
 */
export function estimateSeconds(
  pixels: number,
  webgpu: boolean,
  passes: number,
  ultra: boolean
): number {
  const megapixels = pixels / 1_000_000;
  if (passes === 0) return Math.max(1, Math.round(megapixels * 0.04 + 0.5));

  // Only x4plus on WebGPU is slow; the compact model is ~13× cheaper.
  const coefficient = webgpu ? (ultra ? 23 : 1.75) : 200;
  return Math.max(1, Math.round(megapixels * coefficient * (1 + (passes - 1) * 0.6)));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes >= 100 * 1024 * 1024 ? 0 : 1)} MB`;
}

export function isPreset(value: string | undefined): value is Preset {
  return value === "4k" || value === "8k" || value === "16k";
}
