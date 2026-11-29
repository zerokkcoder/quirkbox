import { describe, expect, it } from "vitest";
import { convert, convertAll, formatValue, isBelowAbsoluteZero } from "./convert";
import { categories, type CategoryId } from "./types";

describe("convert", () => {
  it("converts metric length through the base unit", () => {
    expect(convert(1, "km", "m", "length")).toBe(1000);
    expect(convert(100, "cm", "m", "length")).toBe(1);
    expect(convert(1, "in", "cm", "length")).toBeCloseTo(2.54, 10);
  });

  it("handles imperial mass with the exact pound definition", () => {
    expect(convert(1, "lb", "kg", "weight")).toBeCloseTo(0.45359237, 10);
    expect(convert(1000, "g", "kg", "weight")).toBe(1);
  });

  it("uses affine conversion for temperature, including negatives", () => {
    expect(convert(0, "c", "f", "temperature")).toBe(32);
    expect(convert(100, "c", "f", "temperature")).toBe(212);
    expect(convert(-40, "c", "f", "temperature")).toBe(-40);
    expect(convert(273.15, "k", "c", "temperature")).toBeCloseTo(0, 10);
    expect(convert(32, "f", "k", "temperature")).toBeCloseTo(273.15, 10);
  });

  it("distinguishes decimal and binary data units", () => {
    expect(convert(1, "gb", "mb", "data")).toBe(1000);
    expect(convert(1, "gib", "mib", "data")).toBe(1024);
    expect(convert(1, "gib", "mb", "data")).toBeCloseTo(1073.741824, 6);
  });

  it("returns null for unknown units or non-finite numbers", () => {
    expect(convert(1, "parsec", "m", "length")).toBeNull();
    expect(convert(1, "m", "parsec", "length")).toBeNull();
    expect(convert(Number.NaN, "m", "cm", "length")).toBeNull();
  });
});

describe("convertAll", () => {
  it("includes the source unit unchanged and every other unit", () => {
    const result = convertAll(1, "m", "length");
    expect(result.find((row) => row.unitId === "m")?.value).toBe(1);
    expect(result.find((row) => row.unitId === "cm")?.value).toBeCloseTo(100, 10);
    expect(result).toHaveLength(categories.find((c) => c.id === "length")!.units.length);
  });

  it("converts in the other direction too", () => {
    const result = convertAll(100, "cm", "length");
    expect(result.find((row) => row.unitId === "m")?.value).toBeCloseTo(1, 10);
  });

  it("returns an empty list for invalid input", () => {
    expect(convertAll(1, "nope", "length")).toEqual([]);
    expect(convertAll(Number.POSITIVE_INFINITY, "m", "length")).toEqual([]);
  });
});

describe("isBelowAbsoluteZero", () => {
  it("guards each supported temperature scale", () => {
    expect(isBelowAbsoluteZero(-1, "k")).toBe(true);
    expect(isBelowAbsoluteZero(-274, "c")).toBe(true);
    expect(isBelowAbsoluteZero(-460, "f")).toBe(true);
    expect(isBelowAbsoluteZero(0, "k")).toBe(false);
    expect(isBelowAbsoluteZero(20, "c")).toBe(false);
  });
});

describe("formatValue", () => {
  it("keeps exact integers and trims floating-point noise", () => {
    expect(formatValue(0)).toBe("0");
    expect(formatValue(100)).toBe("100");
    expect(formatValue(0.1 + 0.2)).toBe("0.3");
  });

  it("uses exponential notation outside the readable range", () => {
    expect(formatValue(1e15)).toContain("e");
    expect(formatValue(1e-9)).toContain("e");
    expect(formatValue(Number.NaN)).toBe("—");
  });
});

describe("category table", () => {
  it("uses unique unit ids inside each category", () => {
    for (const category of categories) {
      const ids = category.units.map((unit) => unit.id);
      expect(new Set(ids).size, category.id).toBe(ids.length);
    }
  });

  it("has a positive factor for every linear unit", () => {
    const linear = categories.filter((category) => category.kind === "factor") as {
      id: CategoryId;
      units: { id: string; factor: number }[];
    }[];
    for (const category of linear) {
      for (const unit of category.units) {
        expect(unit.factor, `${category.id}/${unit.id}`).toBeGreaterThan(0);
      }
    }
  });
});
