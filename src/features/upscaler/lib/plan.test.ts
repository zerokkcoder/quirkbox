import { describe, expect, it } from "vitest";
import {
  estimateSeconds,
  parseUpscalerState,
  planUpscale,
  stateToParams,
  targetEdge,
} from "./plan";
import { defaultState, type UpscalerState } from "./types";

const withPreset = (preset: UpscalerState["preset"], hq = false): UpscalerState => ({
  ...defaultState,
  preset,
  hq,
});

describe("parseUpscalerState", () => {
  it("falls back to defaults for unknown values and clamps numbers", () => {
    const parsed = parseUpscalerState({ preset: "nope", mode: "x", format: "x", quality: "999" });
    expect(parsed.preset).toBe("4k");
    expect(parsed.format).toBe("webp");
    expect(parsed.quality).toBe(100);
    expect(parsed.hq).toBe(false);
  });

  it("reads 16K and the high-quality switch", () => {
    const parsed = parseUpscalerState({ preset: "16k", hq: "1" });
    expect(parsed.preset).toBe("16k");
    expect(parsed.hq).toBe(true);
  });

  it("round-trips through params", () => {
    const state: UpscalerState = {
      ...defaultState,
      preset: "16k",
      hq: true,
      ultra: true,
      sharpen: 30,
    };
    expect(parseUpscalerState(stateToParams(state))).toEqual(state);
  });
});

describe("targetEdge", () => {
  it("caps at 4K on mobile", () => {
    expect(targetEdge(withPreset("16k"), false)).toBe(15360);
    expect(targetEdge(withPreset("16k"), true)).toBe(3840);
  });
});

describe("planUpscale", () => {
  it("uses no model pass in fast mode", () => {
    const { plan, error } = planUpscale(1920, 1080, withPreset("8k"), false);
    expect(error).toBeUndefined();
    expect(plan).toMatchObject({ outputWidth: 7680, outputHeight: 4320, passes: 0 });
  });

  it("uses one model pass for 1080p to 8K in high-quality mode", () => {
    const { plan } = planUpscale(1920, 1080, withPreset("8k", true), false);
    expect(plan).toMatchObject({ outputWidth: 7680, outputHeight: 4320, passes: 1 });
  });

  it("uses two passes when the factor exceeds four", () => {
    const { plan } = planUpscale(640, 360, withPreset("4k", true), false);
    expect(plan).toMatchObject({ outputWidth: 3840, outputHeight: 2160, passes: 2, runWidth: 10240 });
  });

  it("lets tiny sources reach 16K in fast mode", () => {
    const { plan, error } = planUpscale(100, 100, withPreset("16k"), false);
    expect(error).toBeUndefined();
    expect(plan?.outputWidth).toBe(15360);
    expect(plan?.passes).toBe(0);
  });

  it("rejects sources that are far too small in high-quality mode", () => {
    expect(planUpscale(100, 100, withPreset("16k", true), false).error).toBe("sourceTooSmall");
  });

  it("rejects invalid dimensions", () => {
    expect(planUpscale(0, 0, defaultState, false).error).toBe("invalidSize");
  });
});

describe("estimateSeconds", () => {
  it("is much faster in fast mode and scales with output pixels", () => {
    const fast4k = estimateSeconds(3840 * 2160, true, 0, false);
    const fast16k = estimateSeconds(15360 * 8640, true, 0, false);
    const hq = estimateSeconds(2_000_000, true, 1, false);
    const ultra = estimateSeconds(2_000_000, true, 1, true);
    expect(fast4k).toBeLessThan(fast16k);
    expect(hq).toBeLessThan(ultra);
    expect(fast16k).toBeLessThan(ultra);
    expect(fast16k).toBeGreaterThan(0);
  });
});
