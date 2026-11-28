/**
 * Tesseract inserts spaces between individual CJK glyphs. Remove only the
 * horizontal whitespace sitting between two CJK characters (or full-width
 * punctuation) — Latin word spacing and line breaks stay untouched.
 */
const cjk =
  "\\u3400-\\u4DBF\\u4E00-\\u9FFF\\uF900-\\uFAFF\\u3001-\\u303F\\uFF01-\\uFF65" +
  "\\u2018-\\u201F\\u2026\\u2014\\u2013";
const betweenCjk = new RegExp(`([${cjk}])[ \\t\\u3000]+(?=[${cjk}])`, "g");

export function normalizeCjkSpacing(text: string): string {
  return text.replace(betweenCjk, "$1");
}
