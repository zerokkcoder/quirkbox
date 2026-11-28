import { describe, expect, it } from "vitest";
import { buildSearchString } from "@/lib/url-state";
import { parseAIRoiState, stateToParams } from "./settings";
import { defaultAIRoiState, presetValues } from "./types";

describe("parseAIRoiState", () => {
  it("uses the default preset when the URL is empty", () => {
    expect(parseAIRoiState(new URLSearchParams())).toEqual(defaultAIRoiState);
  });

  it("loads preset defaults and applies explicit overrides", () => {
    const state = parseAIRoiState(new URLSearchParams("p=enterprise&u=30&dr=8"));
    expect(state.users).toBe(30);
    expect(state.discountRate).toBe(8);
    expect(state.monthlyPlatformCost).toBe(presetValues.enterprise.monthlyPlatformCost);
  });

  it("clamps hostile values instead of crashing", () => {
    const state = parseAIRoiState(
      new URLSearchParams("u=-5&hr=NaN&h=999&ad=500&hy=99&ic=not-a-number")
    );
    expect(state.users).toBeGreaterThanOrEqual(1);
    expect(state.hourlyRate).toBe(presetValues.team.hourlyRate);
    expect(state.hoursSavedPerWeek).toBeLessThanOrEqual(40);
    expect(state.adoption).toBeLessThanOrEqual(100);
    expect(state.horizonYears).toBeLessThanOrEqual(10);
    expect(state.implementationCost).toBe(presetValues.team.implementationCost);
  });

  it("accepts both URLSearchParams and Next.js searchParams objects", () => {
    const fromObject = parseAIRoiState({ u: ["42"], p: "solo" });
    expect(fromObject.users).toBe(42);
    expect(fromObject.monthlyPlatformCost).toBe(presetValues.solo.monthlyPlatformCost);
  });
});

describe("stateToParams", () => {
  it("round-trips non-default settings through the URL", () => {
    const original = { ...defaultAIRoiState, users: 7, monthlyPlatformCost: 1234, adoption: 40 };
    const query = buildSearchString(new URLSearchParams(), stateToParams(original));
    const restored = parseAIRoiState(new URLSearchParams(query));
    expect(restored.users).toBe(7);
    expect(restored.monthlyPlatformCost).toBe(1234);
    expect(restored.adoption).toBe(40);
  });

  it("omits default values so a pristine share URL stays short", () => {
    const params = stateToParams(defaultAIRoiState);
    expect(Object.values(params).every((value) => value === undefined)).toBe(true);
  });
});
