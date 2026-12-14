export const X_TEXT_LIMIT = 280;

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
  siteUrl: string;
  slug: string;
}) {
  const base = input.siteUrl.replace(/\/+$/, "");
  const url = `${base}/articles/${input.slug}`;
  const title = input.title.trim();
  const summary = input.summary.trim();
  const overhead = countChars(title) + countChars(url) + 4;
  const summaryMax = Math.max(0, X_TEXT_LIMIT - overhead);
  const body = summaryMax > 0 ? truncate(summary, summaryMax) : "";
  const text = [title, body, url].filter(Boolean).join("\n\n");
  return countChars(text) <= X_TEXT_LIMIT ? text : truncate(text, X_TEXT_LIMIT);
}

function splitIntoChunks(text: string, max: number) {
  const chunks: string[] = [];
  const paragraphs = text.split(/\n+/).filter(Boolean);
  for (const paragraph of paragraphs) {
    if (countChars(paragraph) <= max) {
      chunks.push(paragraph);
      continue;
    }
    const sentences = paragraph.split(/(?<=[。！？!?；;])/).filter(Boolean);
    let current = "";
    for (const sentence of sentences) {
      if (countChars(current + sentence) <= max) {
        current += sentence;
        continue;
      }
      if (current) chunks.push(current.trim());
      current = "";
      const chars = Array.from(sentence);
      for (let index = 0; index < chars.length; index += max) {
        chunks.push(chars.slice(index, index + max).join(""));
      }
    }
    if (current.trim()) chunks.push(current.trim());
  }
  return chunks.filter(Boolean);
}

export function buildXThread(input: {
  title: string;
  content: string;
  siteUrl: string;
  slug: string;
}) {
  const base = input.siteUrl.replace(/\/+$/, "");
  const url = `${base}/articles/${input.slug}`;
  const plain = stripMarkdown(input.content);
  if (!plain) return [buildXSingleText({ title: input.title, summary: "", siteUrl: input.siteUrl, slug: input.slug })];
  const raw = splitIntoChunks(plain, 220);
  const total = raw.length;
  const posts = raw.map((chunk, index) => {
    const prefix = `${index + 1}/${total} `;
    const isLast = index === total - 1;
    const maxBody = X_TEXT_LIMIT - countChars(prefix) - (isLast ? countChars(url) + 2 : 0);
    const body = truncate(chunk, Math.max(1, maxBody));
    return isLast ? `${prefix}${body}\n\n${url}` : `${prefix}${body}`;
  });
  return posts.filter((post) => countChars(post) <= X_TEXT_LIMIT);
}

export function buildXVariants(input: {
  title: string;
  summary: string;
  content: string;
  siteUrl: string;
  slug: string;
  thread: boolean;
}) {
  const single = buildXSingleText(input);
  const thread = input.thread
    ? buildXThread(input)
    : [];
  return { single, thread };
}
