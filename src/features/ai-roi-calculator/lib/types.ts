export const presetIds = ["solo", "team", "enterprise"] as const;
export type PresetId = (typeof presetIds)[number] | "custom";

export type AIRoiState = {
  preset: PresetId;
  /** Named seats that will actually use the AI workflow. */
  users: number;
  /** Fully loaded hourly cost of one user, in USD. */
  hourlyRate: number;
  /** Hours saved per user per week before adoption / value-capture adjustments. */
  hoursSavedPerWeek: number;
  /** Share of saved hours that turns into real capacity or avoided cost. */
  valueCapture: number;
  /** Share of the team that actually adopts the workflow. */
  adoption: number;
  /** Consulting, development, integration and training, paid once. */
  implementationCost: number;
  /** Monthly platform, API or subscription fees. */
  monthlyPlatformCost: number;
  /** Monthly monitoring, optimisation and support. */
  monthlyMaintenanceCost: number;
  /** Incremental revenue attributable to the workflow, per month. */
  monthlyRevenueGain: number;
  /** Avoided rework, errors and waste, per month. */
  monthlyErrorSavings: number;
  /** Months until benefits reach 100% (they start at 25%). */
  rampUpMonths: number;
  horizonYears: number;
  /** Annual discount rate, percent. */
  discountRate: number;
  /** Optional, for the "investment as share of revenue" metric. */
  annualRevenue: number;
};

type Preset = Omit<AIRoiState, "preset">;

/**
 * Defaults come from the market scan: 15–40% workflow time savings, a 3-year
 * horizon, 10% discount rate and a 6–18 month payback target. They are
 * deliberately conservative so a first visit produces a credible number.
 */
export const presetValues: Record<(typeof presetIds)[number], Preset> = {
  solo: {
    users: 1,
    hourlyRate: 60,
    hoursSavedPerWeek: 6,
    valueCapture: 70,
    adoption: 80,
    implementationCost: 1500,
    monthlyPlatformCost: 60,
    monthlyMaintenanceCost: 20,
    monthlyRevenueGain: 500,
    monthlyErrorSavings: 100,
    rampUpMonths: 1,
    horizonYears: 3,
    discountRate: 10,
    annualRevenue: 0,
  },
  team: {
    users: 20,
    hourlyRate: 55,
    hoursSavedPerWeek: 5,
    valueCapture: 70,
    adoption: 65,
    implementationCost: 25000,
    monthlyPlatformCost: 800,
    monthlyMaintenanceCost: 300,
    monthlyRevenueGain: 3000,
    monthlyErrorSavings: 1500,
    rampUpMonths: 3,
    horizonYears: 3,
    discountRate: 10,
    annualRevenue: 0,
  },
  enterprise: {
    users: 200,
    hourlyRate: 75,
    hoursSavedPerWeek: 4,
    valueCapture: 70,
    adoption: 50,
    implementationCost: 250000,
    monthlyPlatformCost: 8000,
    monthlyMaintenanceCost: 4000,
    monthlyRevenueGain: 50000,
    monthlyErrorSavings: 20000,
    rampUpMonths: 6,
    horizonYears: 5,
    discountRate: 10,
    annualRevenue: 0,
  },
};

export const defaultPreset: (typeof presetIds)[number] = "team";
export const defaultAIRoiState: AIRoiState = { preset: defaultPreset, ...presetValues[defaultPreset] };

function clamp(value: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export function normalizeAIRoiState(raw: Partial<AIRoiState> | null | undefined): AIRoiState {
  const preset = presetIds.includes(raw?.preset as (typeof presetIds)[number])
    ? (raw!.preset as (typeof presetIds)[number])
    : defaultPreset;
  const base = presetValues[preset];

  return {
    preset: raw?.preset === "custom" ? "custom" : preset,
    users: Math.round(clamp(raw?.users ?? base.users, 1, 100_000, base.users)),
    hourlyRate: clamp(raw?.hourlyRate ?? base.hourlyRate, 1, 5000, base.hourlyRate),
    hoursSavedPerWeek: clamp(raw?.hoursSavedPerWeek ?? base.hoursSavedPerWeek, 0, 40, base.hoursSavedPerWeek),
    valueCapture: clamp(raw?.valueCapture ?? base.valueCapture, 0, 100, base.valueCapture),
    adoption: clamp(raw?.adoption ?? base.adoption, 0, 100, base.adoption),
    implementationCost: clamp(raw?.implementationCost ?? base.implementationCost, 0, 1e9, base.implementationCost),
    monthlyPlatformCost: clamp(raw?.monthlyPlatformCost ?? base.monthlyPlatformCost, 0, 1e9, base.monthlyPlatformCost),
    monthlyMaintenanceCost: clamp(raw?.monthlyMaintenanceCost ?? base.monthlyMaintenanceCost, 0, 1e9, base.monthlyMaintenanceCost),
    monthlyRevenueGain: clamp(raw?.monthlyRevenueGain ?? base.monthlyRevenueGain, 0, 1e9, base.monthlyRevenueGain),
    monthlyErrorSavings: clamp(raw?.monthlyErrorSavings ?? base.monthlyErrorSavings, 0, 1e9, base.monthlyErrorSavings),
    rampUpMonths: Math.round(clamp(raw?.rampUpMonths ?? base.rampUpMonths, 0, 36, base.rampUpMonths)),
    horizonYears: Math.round(clamp(raw?.horizonYears ?? base.horizonYears, 1, 10, base.horizonYears)),
    discountRate: clamp(raw?.discountRate ?? base.discountRate, 0, 50, base.discountRate),
    annualRevenue: clamp(raw?.annualRevenue ?? base.annualRevenue, 0, 1e12, base.annualRevenue),
  };
}

export function applyPreset(state: AIRoiState, preset: (typeof presetIds)[number]): AIRoiState {
  return { ...state, ...presetValues[preset], preset };
}
