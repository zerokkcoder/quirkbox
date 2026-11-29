import { describe, expect, it } from "vitest";
import {
  percentAmount,
  percentChange,
  percentOf,
  reversePercent,
  stackDiscounts,
  tipAmount,
} from "./percent";

describe("percentOf", () => {
  it("computes what percent one number is of another", () => {
    expect(percentOf(25, 200)).toBe(12.5);
    expect(percentOf(3, 3)).toBe(100);
    expect(percentOf(0, 50)).toBe(0);
  });

  it("rejects a zero denominator", () => {
    expect(percentOf(10, 0)).toBeNull();
  });
});

describe("percentChange", () => {
  it("handles increases and decreases", () => {
    expect(percentChange(50, 75)).toBe(50);
    expect(percentChange(100, 80)).toBe(-20);
  });

  it("rejects a zero starting value", () => {
    expect(percentChange(0, 50)).toBeNull();
  });
});

describe("reversePercent", () => {
  it("finds the original before a percentage was applied", () => {
    expect(reversePercent(20, 30)).toBeCloseTo(150, 10);
    expect(reversePercent(50, 25)).toBe(50);
  });

  it("rejects a zero percentage", () => {
    expect(reversePercent(0, 100)).toBeNull();
  });
});

describe("percentAmount", () => {
  it("finds a percentage of a value", () => {
    expect(percentAmount(200, 15)).toBe(30);
    expect(percentAmount(50, 100)).toBe(50);
  });
});

describe("stackDiscounts", () => {
  it("applies discounts multiplicatively, not additively", () => {
    expect(stackDiscounts(100, [20, 10])).toBeCloseTo(72, 10);
    expect(stackDiscounts(200, [50, 50])).toBe(50);
    expect(stackDiscounts(100, [])).toBe(100);
  });

  it("rejects out-of-range discounts", () => {
    expect(stackDiscounts(100, [110])).toBeNull();
    expect(stackDiscounts(100, [-5])).toBeNull();
  });
});

describe("tipAmount", () => {
  it("computes tip, total and split", () => {
    expect(tipAmount(100, 15)).toEqual({ tip: 15, total: 115, perPerson: 115 });
    expect(tipAmount(90, 10, 3)).toEqual({ tip: 9, total: 99, perPerson: 33 });
  });

  it("rejects invalid people counts", () => {
    expect(tipAmount(100, 15, 0)).toBeNull();
    expect(tipAmount(100, 15, 2.5)).toBeNull();
  });
});
