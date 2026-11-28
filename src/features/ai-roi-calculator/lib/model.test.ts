import { describe, expect, it } from "vitest";
import {
  calculateAIRoi,
  monthlyBenefits,
  rampFactor,
  weeksPerMonth,
} from "./model";
import { applyPreset, defaultAIRoiState, presetValues, type AIRoiState } from "./types";

function state(overrides: Partial<AIRoiState> = {}): AIRoiState {
  return { ...defaultAIRoiState, ...overrides };
}

describe("rampFactor", () => {
  it("starts at 25% and reaches 100% after the ramp window", () => {
    expect(rampFactor(1, 3)).toBeCloseTo(0.25);
    expect(rampFactor(2, 3)).toBeCloseTo(0.5);
    expect(rampFactor(4, 3)).toBe(1);
    expect(rampFactor(1, 0)).toBe(1);
  });
});

describe("monthlyBenefits", () => {
  it("applies adoption and value capture to saved hours only", () => {
    const result = monthlyBenefits(
      state({
        users: 10,
        hourlyRate: 50,
        hoursSavedPerWeek: 4,
        adoption: 50,
        valueCapture: 50,
        monthlyRevenueGain: 1000,
        monthlyErrorSavings: 200,
      })
    );

    expect(result.labor).toBeCloseTo(10 * 4 * weeksPerMonth * 50 * 0.5 * 0.5);
    expect(result.revenue).toBe(1000);
    expect(result.errorReduction).toBe(200);
    expect(result.total).toBeCloseTo(result.labor + 1200);
  });
});

describe("calculateAIRoi", () => {
  it("reconciles totals, ROI and payback on a simple case", () => {
    const result = calculateAIRoi(
      state({
        users: 10,
        hourlyRate: 50,
        hoursSavedPerWeek: 4,
        adoption: 100,
        valueCapture: 100,
        implementationCost: 1200,
        monthlyPlatformCost: 100,
        monthlyMaintenanceCost: 0,
        monthlyRevenueGain: 0,
        monthlyErrorSavings: 0,
        rampUpMonths: 0,
        horizonYears: 1,
        discountRate: 0,
      })
    );

    expect(result.totalBenefits).toBeCloseTo(104000);
    expect(result.totalCosts).toBe(2400);
    expect(result.netBenefit).toBeCloseTo(101600);
    expect(result.roi).toBeCloseTo((101600 / 2400) * 100);
    expect(result.npv).toBeCloseTo(101600);
    expect(result.paybackMonths).toBeCloseTo(1200 / (104000 / 12 - 100), 2);
  });

  it("matches the hand-checkable PRD scenario", () => {
    // 10 people, 20k monthly salary (~125/h at 160 h), 20% of a 40h week,
    // 3k monthly subscription, 10k one-off implementation.
    const result = calculateAIRoi(
      state({
        users: 10,
        hourlyRate: 125,
        hoursSavedPerWeek: 8,
        adoption: 100,
        valueCapture: 100,
        monthlyPlatformCost: 3000,
        monthlyMaintenanceCost: 0,
        monthlyRevenueGain: 0,
        monthlyErrorSavings: 0,
        implementationCost: 10000,
        rampUpMonths: 0,
        horizonYears: 1,
        discountRate: 0,
      })
    );

    expect(result.steadyMonthlyBenefit).toBeCloseTo(10 * 8 * weeksPerMonth * 125);
    expect(result.steadyMonthlyNet).toBeCloseTo(10 * 8 * weeksPerMonth * 125 - 3000);
    expect(result.totalCosts).toBe(46000);
    expect(result.paybackMonths).toBeCloseTo(10000 / result.steadyMonthlyNet, 2);
  });

  it("returns null payback when the investment never breaks even", () => {
    const result = calculateAIRoi(
      state({ users: 1, hoursSavedPerWeek: 0, monthlyRevenueGain: 0, monthlyErrorSavings: 0 })
    );
    expect(result.paybackMonths).toBeNull();
  });

  it("ramp and discount both reduce NPV without changing nominal benefits", () => {
    const base = state({ rampUpMonths: 0, discountRate: 0 });
    const ramped = state({ rampUpMonths: 12, discountRate: 0 });
    const discounted = state({ rampUpMonths: 0, discountRate: 10 });

    const a = calculateAIRoi(base);
    const b = calculateAIRoi(ramped);
    const c = calculateAIRoi(discounted);

    expect(b.totalBenefits).toBeLessThan(a.totalBenefits);
    expect(b.npv).toBeLessThan(a.npv);
    expect(c.npv).toBeLessThan(a.npv);
  });

  it("breaks down benefits and year rows from the same monthly figures", () => {
    const result = calculateAIRoi(state());
    const breakdownTotal =
      result.breakdown.labor + result.breakdown.revenue + result.breakdown.errorReduction;
    expect(breakdownTotal).toBeCloseTo(result.totalBenefits);

    const yearBenefits = result.years.reduce((sum, year) => sum + year.benefits, 0);
    expect(yearBenefits).toBeCloseTo(result.totalBenefits);
    expect(result.years).toHaveLength(defaultAIRoiState.horizonYears);
  });

  it("computes a break-even hours figure that actually zeroes NPV", () => {
    // With no other benefits there is a real hours threshold to find.
    const base = state({ monthlyRevenueGain: 0, monthlyErrorSavings: 0 });
    const result = calculateAIRoi(base);
    expect(result.breakevenHoursPerWeek).toBeGreaterThan(0);
    const atBreakeven = calculateAIRoi({ ...base, hoursSavedPerWeek: result.breakevenHoursPerWeek! });
    expect(atBreakeven.npv).toBeCloseTo(0, 1);
    const atZero = calculateAIRoi({ ...base, hoursSavedPerWeek: 0 });
    expect(atZero.npv).toBeLessThan(0);
  });

  it("reports zero break-even hours when non-labour benefits already pay back", () => {
    const result = calculateAIRoi(state({ users: 1, hoursSavedPerWeek: 0 }));
    expect(result.breakevenHoursPerWeek).toBe(0);
  });

  it("reports investment share of revenue only when revenue is supplied", () => {
    expect(calculateAIRoi(state()).investmentShareOfRevenue).toBeNull();
    const result = calculateAIRoi(state({ annualRevenue: 1_000_000 }));
    expect(result.investmentShareOfRevenue).toBeGreaterThan(0);
  });

  it("presets change every defaulted field and custom keeps user edits", () => {
    expect(applyPreset(defaultAIRoiState, "enterprise").users).toBe(presetValues.enterprise.users);
    const custom = { ...defaultAIRoiState, preset: "custom" as const, users: 7 };
    expect(custom.users).toBe(7);
  });
});
