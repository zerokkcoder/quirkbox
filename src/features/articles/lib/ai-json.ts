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

/** Shared response contract for every AI action, so the editor can fill the whole form at once. */
export const AI_JSON_RULES = [
  "只输出一个合法的 JSON 对象，不要输出 Markdown 代码块标记、解释文字或多余前后缀。",
  'JSON 必须包含这些键：{"title":"","title_en":"","summary":"","summary_en":"","content":"","content_en":"","slug":""}',
  "不需要的字段留空字符串。Markdown 正文里的换行必须写成 \\n。",
].join("\n");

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
