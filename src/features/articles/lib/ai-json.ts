export type AiArticlePayload = {
  title?: string;
  title_en?: string;
  summary?: string;
  summary_en?: string;
  content?: string;
  content_en?: string;
  slug?: string;
};

const PAYLOAD_KEYS = ["title", "title_en", "summary", "summary_en", "content", "content_en", "slug"] as const;

export const AI_SUMMARY_LIMIT = 100;

const AI_META_LINE =
  /^(标题|来源|选题|选题来源|原始标题|来源链接|核心摘要|事实核查清单|依据清单|探究对象|评测对象|事实底稿来源)\s*[:：]/;

function escapeRawNewlinesInStrings(text: string) {
  let result = "";
  let inString = false;
  let escaped = false;
  for (const char of text) {
    if (escaped) {
      result += char;
      escaped = false;
      continue;
    }
    if (char === "\\" && inString) {
      result += char;
      escaped = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      result += char;
      continue;
    }
    if ((char === "\n" || char === "\r") && inString) {
      result += char === "\n" ? "\\n" : "";
      continue;
    }
    result += char;
  }
  return result;
}

export function parseAiJson(raw: string): AiArticlePayload {
  let cleaned = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(cleaned);
  if (fenced) cleaned = fenced[1].trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start >= 0 && end > start) cleaned = cleaned.slice(start, end + 1);

  const parsed = JSON.parse(escapeRawNewlinesInStrings(cleaned)) as Record<string, unknown>;
  const payload: AiArticlePayload = {};
  for (const key of PAYLOAD_KEYS) {
    const value = parsed[key];
    if (typeof value === "string" && value.trim()) payload[key] = value.trim();
  }
  return payload;
}

function limitChars(value: string, max: number) {
  const chars = Array.from(value);
  return chars.length <= max ? value : `${chars.slice(0, max - 1).join("")}…`;
}

export function stripAiMeta(content: string) {
  return content
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((line) => !AI_META_LINE.test(line.trim()))
    .join("\n")
    .trim();
}

export function normalizeAiPayload(payload: AiArticlePayload): AiArticlePayload {
  const next = { ...payload };
  if (next.summary) next.summary = limitChars(next.summary, AI_SUMMARY_LIMIT);
  if (next.content) next.content = stripAiMeta(next.content);
  return next;
}
