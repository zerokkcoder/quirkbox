import { describe, expect, it } from "vitest";
import { analyzeResume, extractKeywords, tokenize } from "./ats";

describe("tokenize", () => {
  it("extracts Latin words, keeping technical tokens and dropping stop words", () => {
    const tokens = tokenize("I work with React and Node.js, but the team uses C++.");
    expect(tokens).toContain("react");
    expect(tokens).toContain("node.js");
    expect(tokens).toContain("c++");
    expect(tokens).not.toContain("and");
    expect(tokens).not.toContain("the");
  });

  it("produces single characters and 2-grams for Chinese", () => {
    const tokens = tokenize("熟悉前端开发，负责产品设计");
    expect(tokens).toContain("前");
    expect(tokens).toContain("前端");
    expect(tokens).toContain("端开");
  });
});

describe("extractKeywords", () => {
  it("ranks frequent terms first and caps the list", () => {
    const jd = "React React React Node TypeScript React Node Python SQL Docker AWS Git";
    const keywords = extractKeywords(jd, 5);
    expect(keywords[0]).toBe("react");
    expect(keywords).toHaveLength(5);
  });
});

describe("analyzeResume", () => {
  it("reports matched and missing keywords with coverage", () => {
    const jd = "We need React, Node.js and Docker. Python is a plus.";
    const resume = "Built apps with React and Node.js at work.";
    const result = analyzeResume(resume, jd);
    expect(result.totalKeywords).toBeGreaterThan(0);
    expect(result.matched).toContain("react");
    expect(result.matched).toContain("node.js");
    expect(result.missing).toContain("docker");
    expect(result.coverage).toBeGreaterThan(0);
    expect(result.coverage).toBeLessThan(1);
  });

  it("gives full coverage when every keyword appears", () => {
    const jd = "React Node Docker";
    const result = analyzeResume("react node docker", jd);
    expect(result.coverage).toBe(1);
    expect(result.missing).toEqual([]);
  });

  it("flags words repeated more than three times", () => {
    const result = analyzeResume("react react react react react node docker", "node docker");
    expect(result.repeated.some((item) => item.word === "react" && item.count === 5)).toBe(true);
  });

  it("handles empty inputs without dividing by zero", () => {
    const result = analyzeResume("", "");
    expect(result.totalKeywords).toBe(0);
    expect(result.coverage).toBe(0);
    expect(result.resumeWords).toBe(0);
  });
});
