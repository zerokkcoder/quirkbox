import {
  getCategory,
  type CategoryDefinition,
  type CategoryId,
  type UnitDefinition,
} from "./types";

const ABSOLUTE_ZERO_C = -273.15;

function unitOf(category: CategoryDefinition, id: string): UnitDefinition | null {
  return category.units.find((unit) => unit.id === id) ?? null;
}

/** All categories convert through a linear base except temperature. */
function toBase(category: CategoryDefinition, value: number, from: string): number {
  if (category.kind === "temperature") {
    if (from === "f") return ((value - 32) * 5) / 9;
    if (from === "k") return value + ABSOLUTE_ZERO_C;
    return value;
  }
  const unit = unitOf(category, from);
  return unit ? value * unit.factor : Number.NaN;
}

function fromBase(category: CategoryDefinition, base: number, to: string): number {
  const unit = unitOf(category, to);
  return unit ? base / unit.factor : Number.NaN;
}

/** Temperature is affine, so it needs its own pair of functions. */
function convertTemperature(value: number, from: string, to: string): number {
  const celsius =
    from === "f" ? ((value - 32) * 5) / 9 : from === "k" ? value + ABSOLUTE_ZERO_C : value;
  if (to === "f") return (celsius * 9) / 5 + 32;
  if (to === "k") return celsius - ABSOLUTE_ZERO_C;
  return celsius;
}

export type Conversion = {
  unitId: string;
  value: number;
};

/**
 * Converts one value into every unit in a category. Invalid units or
 * non-finite input yield an empty list, never a wrong number.
 */
export function convertAll(
  value: number,
  from: string,
  categoryId: CategoryId
): Conversion[] {
  if (!Number.isFinite(value)) return [];
  const category = getCategory(categoryId);
  if (!unitOf(category, from)) return [];

  return category.units.map((unit) => ({
    unitId: unit.id,
    value:
      category.kind === "temperature"
        ? convertTemperature(value, from, unit.id)
        : fromBase(category, toBase(category, value, from), unit.id),
  }));
}

/** Converts a value between two units; returns null when either is unknown. */
export function convert(
  value: number,
  from: string,
  to: string,
  categoryId: CategoryId
): number | null {
  if (!Number.isFinite(value)) return null;
  const category = getCategory(categoryId);
  if (!unitOf(category, from) || !unitOf(category, to)) return null;
  if (category.kind === "temperature") return convertTemperature(value, from, to);

  const base = toBase(category, value, from);
  return fromBase(category, base, to);
}

/** Below absolute zero there is no physical temperature to display. */
export function isBelowAbsoluteZero(value: number, from: string): boolean {
  if (!Number.isFinite(value)) return false;
  const celsius =
    from === "f" ? ((value - 32) * 5) / 9 : from === "k" ? value + ABSOLUTE_ZERO_C : value;
  return celsius < ABSOLUTE_ZERO_C;
}

/**
 * Formats for display without pretending to more precision than the input.
 * Very large and very small numbers switch to exponential notation.
 */
export function formatValue(value: number): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  const magnitude = Math.abs(value);
  if (magnitude >= 1e12 || magnitude < 1e-6) {
    return value.toExponential(6).replace(/\.?0+e/, "e");
  }
  return Number(value.toPrecision(12)).toString();
}
