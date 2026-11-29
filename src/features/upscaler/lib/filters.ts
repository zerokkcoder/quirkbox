/**
 * Lightweight image filters used before/after inference. Neither needs a model
 * or an extra library, and both run inside the inference worker.
 */

const clamp = (value: number) => (value < 0 ? 0 : value > 255 ? 255 : value | 0);

/** Edge-preserving 3×3 smoothing: nearby pixels only contribute if colours are close. */
export function denoise(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  strength: number
): Uint8ClampedArray {
  if (strength <= 0) return rgba;
  const mix = Math.min(1, strength / 100);
  const output = new Uint8ClampedArray(rgba.length);
  const sigma = 40 + (1 - mix) * 80;
  const inv = 1 / (2 * sigma * sigma);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const center = (y * width + x) * 4;
      const cr = rgba[center];
      const cg = rgba[center + 1];
      const cb = rgba[center + 2];
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let total = 0;

      for (let dy = -1; dy <= 1; dy += 1) {
        const row = y + dy;
        if (row < 0 || row >= height) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          const column = x + dx;
          if (column < 0 || column >= width) continue;
          const source = (row * width + column) * 4;
          const difference =
            (rgba[source] - cr) ** 2 + (rgba[source + 1] - cg) ** 2 + (rgba[source + 2] - cb) ** 2;
          const weight = Math.exp(-difference * inv);
          sumR += rgba[source] * weight;
          sumG += rgba[source + 1] * weight;
          sumB += rgba[source + 2] * weight;
          total += weight;
        }
      }

      output[center] = clamp(rgba[center] * (1 - mix) + (sumR / total) * mix);
      output[center + 1] = clamp(rgba[center + 1] * (1 - mix) + (sumG / total) * mix);
      output[center + 2] = clamp(rgba[center + 2] * (1 - mix) + (sumB / total) * mix);
      output[center + 3] = rgba[center + 3];
    }
  }
  return output;
}

/** Unsharp mask; keeps alpha untouched. */
export function sharpen(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  strength: number
): Uint8ClampedArray {
  if (strength <= 0) return rgba;
  const amount = Math.min(1, strength / 100) * 1.4;
  const output = new Uint8ClampedArray(rgba.length);
  const weights = [1, 2, 1, 2, 4, 2, 1, 2, 1];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const center = (y * width + x) * 4;
      let blurR = 0;
      let blurG = 0;
      let blurB = 0;
      let total = 0;

      for (let dy = -1; dy <= 1; dy += 1) {
        const row = y + dy;
        if (row < 0 || row >= height) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          const column = x + dx;
          if (column < 0 || column >= width) continue;
          const source = (row * width + column) * 4;
          const weight = weights[(dy + 1) * 3 + (dx + 1)];
          blurR += rgba[source] * weight;
          blurG += rgba[source + 1] * weight;
          blurB += rgba[source + 2] * weight;
          total += weight;
        }
      }

      output[center] = clamp(rgba[center] + (rgba[center] - blurR / total) * amount);
      output[center + 1] = clamp(rgba[center + 1] + (rgba[center + 1] - blurG / total) * amount);
      output[center + 2] = clamp(rgba[center + 2] + (rgba[center + 2] - blurB / total) * amount);
      output[center + 3] = rgba[center + 3];
    }
  }
  return output;
}
