import type { AIRoiState } from "./types";

/** 52 weeks / 12 months — keeps monthly labour figures consistent with weekly inputs. */
export const weeksPerMonth = 52 / 12;

export type PeriodRow = {
  /** 0 is the upfront payment; 1..N are operating months. */
  index: number;
  benefits: number;
  costs: number;
  net: number;
  cumulative: number;
  discountedNet: number;
};

export type YearRow = {
  year: number;
  benefits: number;
  costs: number;
  net: number;
  cumulative: number;
  discountedNet: number;
};

export type BenefitBreakdown = {
  labor: number;
  revenue: number;
  errorReduction: number;
};

export type AIRoiResult = {
  totalBenefits: number;
  totalCosts: number;
  upfrontCost: number;
  recurringCost: number;
  netBenefit: number;
  roi: number;
  npv: number;
  paybackMonths: number | null;
  /** Hours per user per week needed for NPV = 0, holding everything else fixed. */
  breakevenHoursPerWeek: number | null;
  investmentShareOfRevenue: number | null;
  steadyMonthlyBenefit: number;
  steadyMonthlyCost: number;
  steadyMonthlyNet: number;
  breakdown: BenefitBreakdown;
  months: PeriodRow[];
  years: YearRow[];
};

/** Benefits start at 25% and ramp linearly to 100% over the ramp-up window. */
export function rampFactor(month: number, rampUpMonths: number): number {
  if (rampUpMonths <= 0) return 1;
  return Math.min(1, 0.25 + (0.75 * (month - 1)) / rampUpMonths);
}

export function monthlyBenefits(state: AIRoiState) {
  const labor =
    state.users *
    state.hoursSavedPerWeek *
    weeksPerMonth *
    state.hourlyRate *
    (state.adoption / 100) *
    (state.valueCapture / 100);

  return {
    labor,
    revenue: state.monthlyRevenueGain,
    errorReduction: state.monthlyErrorSavings,
    total: labor + state.monthlyRevenueGain + state.monthlyErrorSavings,
  };
}

function monthlyRate(annualPercent: number): number {
  return Math.pow(1 + annualPercent / 100, 1 / 12) - 1;
}

function buildRows(state: AIRoiState) {
  const steady = monthlyBenefits(state);
  const cost = state.monthlyPlatformCost + state.monthlyMaintenanceCost;
  const rate = monthlyRate(state.discountRate);
  const monthCount = state.horizonYears * 12;

  let cumulative = -state.implementationCost;
  const months: PeriodRow[] = [
    {
      index: 0,
      benefits: 0,
      costs: state.implementationCost,
      net: -state.implementationCost,
      cumulative,
      discountedNet: -state.implementationCost,
    },
  ];

  for (let month = 1; month <= monthCount; month += 1) {
    const factor = rampFactor(month, state.rampUpMonths);
    const benefits = steady.total * factor;
    const net = benefits - cost;
    cumulative += net;
    months.push({
      index: month,
      benefits,
      costs: cost,
      net,
      cumulative,
      discountedNet: net / Math.pow(1 + rate, month),
    });
  }

  return { months, steady, cost };
}

function paybackFrom(months: PeriodRow[]): number | null {
  for (let i = 1; i < months.length; i += 1) {
    const previous = months[i - 1];
    const current = months[i];
    if (previous.cumulative < 0 && current.cumulative >= 0 && current.net > 0) {
      return (i - 1) + -previous.cumulative / current.net;
    }
  }
  return null;
}

function npvFor(state: AIRoiState, hoursPerWeek: number): number {
  const rate = monthlyRate(state.discountRate);
  const labor =
    state.users *
    hoursPerWeek *
    weeksPerMonth *
    state.hourlyRate *
    (state.adoption / 100) *
    (state.valueCapture / 100);
  const steady = labor + state.monthlyRevenueGain + state.monthlyErrorSavings;
  const cost = state.monthlyPlatformCost + state.monthlyMaintenanceCost;
  let npv = -state.implementationCost;

  for (let month = 1; month <= state.horizonYears * 12; month += 1) {
    const net = steady * rampFactor(month, state.rampUpMonths) - cost;
    npv += net / Math.pow(1 + rate, month);
  }
  return npv;
}

/** Binary search keeps this exact and cheap even for large user counts. */
function breakevenHours(state: AIRoiState): number | null {
  if (npvFor(state, 0) >= 0) return 0;
  let low = 0;
  let high = 1;
  while (npvFor(state, high) < 0 && high < 1_000_000) high *= 2;
  if (npvFor(state, high) < 0) return null;

  for (let i = 0; i < 60; i += 1) {
    const middle = (low + high) / 2;
    if (npvFor(state, middle) < 0) low = middle;
    else high = middle;
  }
  // Keep full precision; the UI rounds for display only.
  return high;
}

function yearlyRows(months: PeriodRow[]): YearRow[] {
  const years: YearRow[] = [];
  let cumulative = -(months[0]?.costs ?? 0);
  let offset = 1;

  while (offset < months.length) {
    const chunk = months.slice(offset, offset + 12);
    const sum = (key: keyof PeriodRow) => chunk.reduce((total, row) => total + (row[key] as number), 0);
    const benefits = sum("benefits");
    const costs = sum("costs");
    const net = sum("net");
    const discountedNet = sum("discountedNet");
    cumulative += net;
    years.push({
      year: years.length + 1,
      benefits,
      costs,
      net,
      cumulative,
      discountedNet,
    });
    offset += 12;
  }
  return years;
}

export function calculateAIRoi(state: AIRoiState): AIRoiResult {
  const { months, steady, cost } = buildRows(state);
  const monthCount = months.length - 1;
  const totalBenefits = months.reduce((sum, row) => sum + row.benefits, 0);
  const totalCosts = months.reduce((sum, row) => sum + row.costs, 0);
  const npv = months.reduce((sum, row) => sum + row.discountedNet, 0);
  const factorTotal = Array.from({ length: monthCount }, (_, index) =>
    rampFactor(index + 1, state.rampUpMonths)
  ).reduce((sum, factor) => sum + factor, 0);

  const annualInvestment = state.implementationCost / Math.max(state.horizonYears, 1) + cost * 12;

  return {
    totalBenefits,
    totalCosts,
    upfrontCost: state.implementationCost,
    recurringCost: cost * monthCount,
    netBenefit: totalBenefits - totalCosts,
    roi: totalCosts > 0 ? ((totalBenefits - totalCosts) / totalCosts) * 100 : 0,
    npv,
    paybackMonths: paybackFrom(months),
    breakevenHoursPerWeek: breakevenHours(state),
    investmentShareOfRevenue: state.annualRevenue > 0 ? (annualInvestment / state.annualRevenue) * 100 : null,
    steadyMonthlyBenefit: steady.total,
    steadyMonthlyCost: cost,
    steadyMonthlyNet: steady.total - cost,
    breakdown: {
      labor: steady.labor * factorTotal,
      revenue: steady.revenue * factorTotal,
      errorReduction: steady.errorReduction * factorTotal,
    },
    months,
    years: yearlyRows(months),
  };
}
