import {
  defaultPreset,
  normalizeAIRoiState,
  presetIds,
  presetValues,
  type AIRoiState,
} from "./types";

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

/** Query params (not the fragment): assumptions are shareable, not sensitive. */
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

function numberParam(value: number, fallback: number): string | undefined {
  return value === fallback ? undefined : String(value);
}

export function stateToParams(state: AIRoiState): Record<string, string | undefined> {
  const base = presetValues[defaultPreset];
  return {
    p: state.preset === defaultPreset ? undefined : state.preset,
    u: numberParam(state.users, base.users),
    hr: numberParam(state.hourlyRate, base.hourlyRate),
    h: numberParam(state.hoursSavedPerWeek, base.hoursSavedPerWeek),
    vc: numberParam(state.valueCapture, base.valueCapture),
    ad: numberParam(state.adoption, base.adoption),
    ic: numberParam(state.implementationCost, base.implementationCost),
    pf: numberParam(state.monthlyPlatformCost, base.monthlyPlatformCost),
    mc: numberParam(state.monthlyMaintenanceCost, base.monthlyMaintenanceCost),
    rg: numberParam(state.monthlyRevenueGain, base.monthlyRevenueGain),
    es: numberParam(state.monthlyErrorSavings, base.monthlyErrorSavings),
    ru: numberParam(state.rampUpMonths, base.rampUpMonths),
    hy: numberParam(state.horizonYears, base.horizonYears),
    dr: numberParam(state.discountRate, base.discountRate),
    rv: numberParam(state.annualRevenue, base.annualRevenue),
  };
}
