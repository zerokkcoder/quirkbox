import { describe, expect, it } from "vitest";
import { evaluate } from "./expression";

describe("evaluate", () => {
  it("parses a plain number, including decimals and negatives", () => {
    expect(evaluate("42")).toBe(42);
    expect(evaluate("-3.5")).toBe(-3.5);
    expect(evaluate("1e3")).toBe(1000);
  });

  it("honours precedence and parentheses", () => {
    expect(evaluate("1 + 2 * 3")).toBe(7);
    expect(evaluate("(1 + 2) * 3")).toBe(9);
    expect(evaluate("10 / 2 + 3")).toBe(8);
  });

  it("supports the four operators and whitespace", () => {
    expect(evaluate(" 8 - 3 ")).toBe(5);
    expect(evaluate("2 * 3 * 4")).toBe(24);
    expect(evaluate("100 / 4 / 5")).toBe(5);
  });

  it("rejects invalid, incomplete and dividing-by-zero expressions", () => {
    expect(evaluate("")).toBeNull();
    expect(evaluate("1 +")).toBeNull();
    expect(evaluate("(1 + 2")).toBeNull();
    expect(evaluate("1 / 0")).toBeNull();
    expect(evaluate("2 ** 3")).toBeNull();
    expect(evaluate("abc")).toBeNull();
  });

  it("rejects a runaway result that cannot be displayed", () => {
    expect(evaluate("1e308 * 10")).toBeNull();
  });
});
