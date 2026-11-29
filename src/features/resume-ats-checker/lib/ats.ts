export type AtsResult = {
  totalKeywords: number;
  matched: string[];
  missing: string[];
  coverage: number;
  repeated: { word: string; count: number }[];
  resumeWords: number;
};

const STOP_WORDS_EN = new Set([
  "and", "or", "the", "a", "an", "of", "to", "in", "for", "with", "on", "at", "by", "from",
  "as", "is", "are", "was", "were", "be", "been", "being", "this", "that", "these", "those",
  "it", "its", "we", "you", "your", "our", "will", "would", "can", "could", "should", "have",
  "has", "had", "do", "does", "did", "not", "but", "if", "then", "than", "so", "very", "also",
  "about", "into", "over", "under", "more", "most", "other", "some", "such", "only", "own",
  "same", "all", "any", "each", "few", "per", "via", "etc", "years", "year", "role", "team",
]);

const STOP_WORDS_ZH = new Set([
  "的", "了", "和", "与", "及", "在", "是", "有", "为", "以", "对", "从", "等", "并", "或",
  "一个", "我们", "你", "负责", "工作", "公司", "岗位", "职位", "经验", "能力", "相关",
]);

function isCjk(char: string): boolean {
  return /[\u4e00-\u9fff]/.test(char);
}

/** Tokenizes into lowercase words (Latin) and single CJK characters/2-grams. */
export function tokenize(text: string): string[] {
  const normalized = text.toLowerCase().replace(/[’']/g, "");
  // A dot is kept only between alphanumerics (node.js), not as a trailing
  // sentence mark (Docker. → docker), otherwise keywords never match.
  const latin = normalized.match(/[a-z0-9+#]+(?:\.[a-z0-9+#]+)*/g) ?? [];
  const words = latin.filter((w) => w.length >= 2 && !STOP_WORDS_EN.has(w));

  const cjkRuns = normalized.match(/[\u4e00-\u9fff]+/g) ?? [];
  const cjkTokens: string[] = [];
  for (const run of cjkRuns) {
    for (let i = 0; i < run.length; i += 1) {
      const char = run[i];
      if (!STOP_WORDS_ZH.has(char)) cjkTokens.push(char);
      if (i + 1 < run.length) {
        const pair = run.slice(i, i + 2);
        if (!Array.from(pair).some((c) => STOP_WORDS_ZH.has(c))) cjkTokens.push(pair);
      }
    }
  }
  return [...words, ...cjkTokens];
}

/**
 * Extracts weighted keywords from a job description: terms that appear more
 * often rank first, capped to keep the report readable.
 */
export function extractKeywords(jd: string, limit = 30): string[] {
  const counts = new Map<string, number>();
  for (const token of tokenize(jd)) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, limit)
    .map(([word]) => word);
}

/** Compares a resume against JD keywords entirely in memory. */
export function analyzeResume(resume: string, jd: string): AtsResult {
  const resumeTokens = tokenize(resume);
  const resumeSet = new Set(resumeTokens);
  const keywords = extractKeywords(jd);
  const matched = keywords.filter((word) => resumeSet.has(word));
  const missing = keywords.filter((word) => !resumeSet.has(word));

  const repeatedCounts = new Map<string, number>();
  for (const token of resumeTokens) {
    if (isCjk(token) && token.length === 1) continue; // single CJK chars repeat naturally
    repeatedCounts.set(token, (repeatedCounts.get(token) ?? 0) + 1);
  }
  const repeated = [...repeatedCounts.entries()]
    .filter(([, count]) => count > 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word, count]) => ({ word, count }));

  return {
    totalKeywords: keywords.length,
    matched,
    missing,
    coverage: keywords.length === 0 ? 0 : matched.length / keywords.length,
    repeated,
    resumeWords: resumeTokens.length,
  };
}
