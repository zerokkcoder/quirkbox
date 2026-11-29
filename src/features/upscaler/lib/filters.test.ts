import { describe, expect, it } from "vitest";
import { denoise, sharpen } from "./filters";

function image(width: number, height: number, fill: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = fill;
    data[i * 4 + 1] = fill;
    data[i * 4 + 2] = fill;
    data[i * 4 + 3] = 255;
  }
  return data;
}

describe("filters", () => {
  it("returns the same buffer when strength is zero", () => {
    const source = image(4, 4, 100);
    expect(denoise(source, 4, 4, 0)).toBe(source);
    expect(sharpen(source, 4, 4, 0)).toBe(source);
  });

  it("keeps flat colours and alpha intact", () => {
    const source = image(8, 8, 120);
    const cleaned = denoise(source, 8, 8, 50);
    const sharpened = sharpen(source, 8, 8, 50);
    expect(cleaned[0]).toBe(120);
    expect(sharpened[0]).toBe(120);
    expect(cleaned[3]).toBe(255);
    expect(sharpened[3]).toBe(255);
  });

  it("softens small noise while preserving hard edges", () => {
    const source = image(4, 4, 120);
    const noisy = (0 * 4 + 1) * 4;
    source[noisy] = 140;
    source[noisy + 1] = 140;
    source[noisy + 2] = 140;

    const cleaned = denoise(source, 4, 4, 100);
    expect(cleaned.length).toBe(source.length);
    expect(cleaned[noisy]).toBeLessThan(140);
    expect(cleaned[noisy]).toBeGreaterThan(120);
    expect(cleaned[noisy + 3]).toBe(255);
  });
});
