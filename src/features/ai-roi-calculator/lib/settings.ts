import {
  defaultPreset,
  normalizeAIRoiState,
  presetIds,
  presetValues,
  type AIRoiState,
} from "./types.ts";

export type ParamSource = URLSearchParams | Record<string, string | string[] | undefined>;

function readParam(source: ParamSource, key: string): string | undefined {
  if (source instanceof URLSearchParams) return source.get(key) ?? undefined;
  const value = source[key];
  return Array.isArray(value) ? value[0] : value;
}

function readNumber(source: ParamSource, key: string, fallback: number): number {
  const value = readParam(source, key);
  if (value === undefined || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Read assumptions from legacy links only. */
export function parseAIRoiState(source: ParamSource): AIRoiState {
  const presetParam = readParam(source, "p");
  const preset = presetIds.includes(presetParam as (typeof presetIds)[number])
    ? (presetParam as (typeof presetIds)[number])
    : defaultPreset;
  const base = presetValues[preset];

  return normalizeAIRoiState({
    preset: presetParam === "custom" ? "custom" : preset,
    users: readNumber(source, "u", base.users),
    hourlyRate: readNumber(source, "hr", base.hourlyRate),
    hoursSavedPerWeek: readNumber(source, "h", base.hoursSavedPerWeek),
    valueCapture: readNumber(source, "vc", base.valueCapture),
    adoption: readNumber(source, "ad", base.adoption),
    implementationCost: readNumber(source, "ic", base.implementationCost),
    monthlyPlatformCost: readNumber(source, "pf", base.monthlyPlatformCost),
    monthlyMaintenanceCost: readNumber(source, "mc", base.monthlyMaintenanceCost),
    monthlyRevenueGain: readNumber(source, "rg", base.monthlyRevenueGain),
    monthlyErrorSavings: readNumber(source, "es", base.monthlyErrorSavings),
    rampUpMonths: readNumber(source, "ru", base.rampUpMonths),
    horizonYears: readNumber(source, "hy", base.horizonYears),
    discountRate: readNumber(source, "dr", base.discountRate),
    annualRevenue: readNumber(source, "rv", base.annualRevenue),
  });
}
