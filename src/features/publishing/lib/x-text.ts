export const X_TEXT_LIMIT = 25_000;

export function countChars(value: string) {
  return Array.from(value).length;
}

function truncate(value: string, max: number) {
  const chars = Array.from(value);
  if (chars.length <= max) return value;
  if (max <= 1) return chars.slice(0, Math.max(0, max)).join("");
  return `${chars.slice(0, max - 1).join("")}…`;
}

export function stripMarkdown(source: string) {
  return source
    .replace(/\r\n/g, "\n")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    .replace(/^\s{0,3}[-*+]\s+/gm, "")
    .replace(/^\s{0,3}\d+\.\s+/gm, "")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/(\*\*|~~|`|\*)/g, "")
    .replace(/^\s*\|.*\|\s*$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function buildXSingleText(input: {
  title: string;
  summary: string;
  content: string;
}) {
  const title = input.title.trim();
  const rawBody = stripMarkdown(input.content) || input.summary.trim();
  const overhead = countChars(title) + 2;
  const body = truncate(rawBody, Math.max(0, X_TEXT_LIMIT - overhead));
  const text = [title, body].filter(Boolean).join("\n\n");
  return countChars(text) <= X_TEXT_LIMIT ? text : truncate(text, X_TEXT_LIMIT);
}

// X Articles is a long-form draft box with no per-post char cap, so keep the whole body.
export function buildXArticleText(input: { title: string; content: string }) {
  return [input.title.trim(), stripMarkdown(input.content)].filter(Boolean).join("\n\n");
}
