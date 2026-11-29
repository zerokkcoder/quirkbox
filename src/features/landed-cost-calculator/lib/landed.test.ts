import { describe, expect, it } from "vitest";
import { calculateLanded } from "./landed";

const base = {
  price: 100,
  currency: "USD" as const,
  rate: 7,
  discountPercent: 0,
  shipping: 0,
  shippingCurrency: "USD" as const,
  shippingRate: 7,
  taxPercent: 0,
  quantity: 1,
};

describe("calculateLanded", () => {
  it("converts the goods at the given rate with no extras", () => {
    const result = calculateLanded(base);
    expect(result).not.toBeNull();
    expect(result!.goodsCny).toBe(700);
    expect(result!.totalCny).toBe(700);
  });

  it("applies the discount before tax", () => {
    const result = calculateLanded({ ...base, discountPercent: 20, taxPercent: 10 });
    expect(result!.goodsCny).toBeCloseTo(560, 10);
    expect(result!.taxCny).toBeCloseTo(56, 10);
    expect(result!.totalCny).toBeCloseTo(616, 10);
  });

  it("taxes goods plus shipping, and splits per unit", () => {
    const result = calculateLanded({
      ...base,
      shipping: 20,
      taxPercent: 10,
      quantity: 2,
    });
    // goods 700 + shipping 140 = 840, tax 84, total 924, each 462.
    expect(result!.shippingCny).toBeCloseTo(140, 10);
    expect(result!.taxCny).toBeCloseTo(84, 10);
    expect(result!.totalCny).toBeCloseTo(924, 10);
    expect(result!.eachCny).toBeCloseTo(462, 10);
  });

  it("uses the shipping-specific rate when currencies differ", () => {
    const result = calculateLanded({
      ...base,
      shipping: 10,
      shippingCurrency: "JPY",
      shippingRate: 0.05,
    });
    expect(result!.shippingCny).toBeCloseTo(0.5, 10);
  });

  it("uses the goods rate for shipping when currencies match", () => {
    const result = calculateLanded({ ...base, shipping: 10 });
    expect(result!.shippingCny).toBeCloseTo(70, 10);
  });

  it("rejects invalid values rather than showing a wrong price", () => {
    expect(calculateLanded({ ...base, price: -1 })).toBeNull();
    expect(calculateLanded({ ...base, rate: 0 })).toBeNull();
    expect(calculateLanded({ ...base, discountPercent: 101 })).toBeNull();
    expect(calculateLanded({ ...base, quantity: 0 })).toBeNull();
    expect(calculateLanded({ ...base, quantity: 1.5 })).toBeNull();
    expect(calculateLanded({ ...base, price: Number.NaN })).toBeNull();
  });
});
