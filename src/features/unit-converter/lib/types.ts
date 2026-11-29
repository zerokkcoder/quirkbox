export type CategoryId =
  | "length"
  | "weight"
  | "temperature"
  | "area"
  | "volume"
  | "pressure"
  | "data"
  | "cooking";

export type CategoryKind = "factor" | "temperature";

export type UnitDefinition = {
  id: string;
  factor: number;
  featured?: boolean;
};

export type CategoryDefinition = {
  id: CategoryId;
  kind: CategoryKind;
  units: UnitDefinition[];
};

export const categories: CategoryDefinition[] = [
  {
    id: "length",
    kind: "factor",
    units: [
      { id: "mm", factor: 0.001 },
      { id: "cm", factor: 0.01, featured: true },
      { id: "m", factor: 1, featured: true },
      { id: "km", factor: 1000, featured: true },
      { id: "in", factor: 0.0254, featured: true },
      { id: "ft", factor: 0.3048, featured: true },
      { id: "yd", factor: 0.9144 },
      { id: "mi", factor: 1609.344, featured: true },
      { id: "nmi", factor: 1852 },
    ],
  },
  {
    id: "weight",
    kind: "factor",
    units: [
      { id: "mg", factor: 1e-6 },
      { id: "g", factor: 0.001, featured: true },
      { id: "kg", factor: 1, featured: true },
      { id: "t", factor: 1000, featured: true },
      { id: "oz", factor: 0.028349523125, featured: true },
      { id: "lb", factor: 0.45359237, featured: true },
      { id: "st", factor: 6.35029318 },
    ],
  },
  {
    id: "temperature",
    kind: "temperature",
    units: [
      { id: "c", factor: 1, featured: true },
      { id: "f", factor: 1, featured: true },
      { id: "k", factor: 1, featured: true },
    ],
  },
  {
    id: "area",
    kind: "factor",
    units: [
      { id: "cm2", factor: 1e-4 },
      { id: "m2", factor: 1, featured: true },
      { id: "km2", factor: 1e6, featured: true },
      { id: "ha", factor: 1e4, featured: true },
      { id: "acre", factor: 4046.8564224, featured: true },
      { id: "ft2", factor: 0.09290304 },
      { id: "mi2", factor: 2_589_988.110336 },
    ],
  },
  {
    id: "volume",
    kind: "factor",
    units: [
      { id: "ml", factor: 0.001, featured: true },
      { id: "l", factor: 1, featured: true },
      { id: "m3", factor: 1000, featured: true },
      { id: "floz", factor: 0.0295735295625 },
      { id: "tsp", factor: 0.00492892159375 },
      { id: "tbsp", factor: 0.01478676478125 },
      { id: "cup", factor: 0.2365882365 },
      { id: "pt", factor: 0.473176473 },
      { id: "qt", factor: 0.946352946 },
      { id: "gal", factor: 3.785411784, featured: true },
    ],
  },
  {
    id: "pressure",
    kind: "factor",
    units: [
      { id: "pa", factor: 1 },
      { id: "kpa", factor: 1000, featured: true },
      { id: "mpa", factor: 1e6, featured: true },
      { id: "bar", factor: 1e5, featured: true },
      { id: "atm", factor: 101325, featured: true },
      { id: "psi", factor: 6894.757293168, featured: true },
      { id: "mmhg", factor: 133.322387415 },
    ],
  },
  {
    id: "data",
    kind: "factor",
    units: [
      { id: "b", factor: 1 },
      { id: "kb", factor: 1000, featured: true },
      { id: "mb", factor: 1e6, featured: true },
      { id: "gb", factor: 1e9, featured: true },
      { id: "tb", factor: 1e12, featured: true },
      { id: "kib", factor: 1024, featured: true },
      { id: "mib", factor: 1048576, featured: true },
      { id: "gib", factor: 1073741824, featured: true },
      { id: "tib", factor: 1099511627776, featured: true },
    ],
  },
  {
    id: "cooking",
    kind: "factor",
    units: [
      { id: "ml", factor: 0.001, featured: true },
      { id: "l", factor: 1, featured: true },
      { id: "tsp", factor: 0.00492892159375, featured: true },
      { id: "tbsp", factor: 0.01478676478125, featured: true },
      { id: "cup", factor: 0.2365882365, featured: true },
      { id: "floz", factor: 0.0295735295625, featured: true },
      { id: "pt", factor: 0.473176473 },
      { id: "qt", factor: 0.946352946 },
      { id: "gal", factor: 3.785411784 },
    ],
  },
];

export const categoryIds = categories.map((category) => category.id);

export function getCategory(id: CategoryId): CategoryDefinition {
  const found = categories.find((category) => category.id === id);
  if (!found) throw new Error(`Unknown category: ${id}`);
  return found;
}
