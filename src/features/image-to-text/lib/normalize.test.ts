import { describe, expect, it } from "vitest";
import { normalizeCjkSpacing } from "./normalize";

describe("normalizeCjkSpacing", () => {
  it("joins spaced Chinese characters", () => {
    expect(normalizeCjkSpacing("測 試 中 文")).toBe("測試中文");
    expect(normalizeCjkSpacing("你好  世界")).toBe("你好世界");
  });

  it("also removes gaps around full-width and curly punctuation", () => {
    expect(normalizeCjkSpacing("你 好 ， 世 界 ！")).toBe("你好，世界！");
    expect(normalizeCjkSpacing("“ 测 试 ” 文 字")).toBe("“测试”文字");
  });

  it("keeps Latin word spacing and CJK/Latin boundaries", () => {
    expect(normalizeCjkSpacing("Hello world")).toBe("Hello world");
    expect(normalizeCjkSpacing("Hello 中文 世界 test")).toBe("Hello 中文世界 test");
  });

  it("preserves line breaks and tabs outside CJK pairs", () => {
    expect(normalizeCjkSpacing("測 試\n中 文")).toBe("測試\n中文");
    expect(normalizeCjkSpacing("a\tb")).toBe("a\tb");
  });
});
