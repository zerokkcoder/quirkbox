import { describe, expect, it } from "vitest";
import { maxImageBytes, validateImage } from "./validate";

function file(type: string, size = 1024): File {
  return new File([new Uint8Array(size)], "shot.png", { type });
}

describe("validateImage", () => {
  it("accepts PNG, JPEG and WebP below the size cap", () => {
    for (const type of ["image/png", "image/jpeg", "image/webp"]) {
      expect(validateImage(file(type, 1024))).toBeNull();
    }
  });

  it("rejects files above 10 MB", () => {
    const big = { type: "image/png", size: maxImageBytes + 1 } as File;
    expect(validateImage(big)).toBe("tooLarge");
  });

  it("rejects unsupported types and empty files", () => {
    expect(validateImage(file("application/pdf", 100))).toBe("unsupported");
    expect(validateImage(null)).toBe("empty");
    expect(validateImage(file("image/png", 0))).toBe("empty");
  });
});
