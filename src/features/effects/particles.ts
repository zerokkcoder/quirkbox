import { ranges } from "./catalog.ts";

export function particles(seed: number) {
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: ranges.density[1] }, () => ({
    x: random(), y: random(), depth: 0.3 + random() ** 2 * 0.7, phase: random() * Math.PI * 2,
  }));
}
