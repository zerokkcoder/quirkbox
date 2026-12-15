import {
  isTableSeparator,
  splitTableRow,
  tableAlignments,
} from "../../../lib/markdown-table.ts";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHttpUrl(value: string) {
  try {
    const protocol = new URL(value, "https://example.com").protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

const inlinePattern =
  /(!\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|~~[^~]+~~|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;

function inline(text: string) {
  return text.split(inlinePattern).filter(Boolean).map((part) => {
    if (part.startsWith("![")) {
      const image = /^!\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
      if (image && safeHttpUrl(image[2])) {
        return `<img src="${escapeHtml(image[2])}" alt="${escapeHtml(image[1])}" style="max-width:100%;height:auto;border-radius:6px;" />`;
      }
      return escapeHtml(part);
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return `<strong>${escapeHtml(part.slice(2, -2))}</strong>`;
    }
    if (part.startsWith("~~") && part.endsWith("~~")) {
      return `<del>${escapeHtml(part.slice(2, -2))}</del>`;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return `<code style="background:#f5f5f5;padding:1px 4px;border-radius:3px;font-family:monospace;">${escapeHtml(part.slice(1, -1))}</code>`;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return `<em>${escapeHtml(part.slice(1, -1))}</em>`;
    }
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link && safeHttpUrl(link[2])) {
      return `${escapeHtml(link[1])}（${escapeHtml(link[2])}）`;
    }
    return escapeHtml(part);
  }).join("");
}

export function publishCoverUrl(siteUrl: string) {
  return `${siteUrl.replace(/\/+$/, "")}/publish-cover.png`;
}

export function publicArticleUrl(siteUrl: string, slug: string) {
  try {
    const url = new URL(`/articles/${slug}`, siteUrl);
    const host = url.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "::1" ||
      /^(127|10|192\.168)\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return "";
    }
    return url.toString();
  } catch {
    return "";
  }
}

const paragraphStyle = "margin:0 0 16px;font-size:16px;line-height:1.75;color:#333;";

export function markdownToWeChatHtml(source: string) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const output: string[] = [];
  let paragraph: string[] = [];
  let code: string[] | null = null;
  let list: { ordered: boolean; items: string[] } | null = null;
  let quote: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    output.push(`<p style="${paragraphStyle}">${inline(paragraph.join(" "))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    const tag = list.ordered ? "ol" : "ul";
    const items = list.items
      .map((item) => `<li style="margin:0 0 8px;line-height:1.75;">${inline(item)}</li>`)
      .join("");
    output.push(`<${tag} style="margin:0 0 16px;padding-left:24px;font-size:16px;color:#333;">${items}</${tag}>`);
    list = null;
  };
  const flushQuote = () => {
    if (quote.length === 0) return;
    output.push(
      `<blockquote style="margin:0 0 16px;padding:12px 16px;background:#f7f7f7;border-left:4px solid #d0d0d0;color:#555;font-size:15px;line-height:1.75;">${inline(quote.join(" "))}</blockquote>`
    );
    quote = [];
  };
  const flushAll = () => {
    flushParagraph();
    flushList();
    flushQuote();
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      if (code) {
        output.push(
          `<pre style="margin:0 0 16px;padding:12px;background:#282c34;color:#abb2bf;border-radius:6px;white-space:pre-wrap;word-break:break-word;font-size:13px;line-height:1.6;">${escapeHtml(code.join("\n"))}</pre>`
        );
        code = null;
      } else {
        flushAll();
        code = [];
      }
      continue;
    }
    if (code) {
      code.push(line);
      continue;
    }
    if (!trimmed) {
      flushAll();
      continue;
    }

    const heading = /^(#{2,4})\s+(.+)$/.exec(trimmed);
    if (heading) {
      flushAll();
      const level = heading[1].length;
      const size = level === 2 ? 20 : level === 3 ? 18 : 16;
      output.push(
        `<h${level} style="margin:24px 0 12px;padding-left:10px;border-left:4px solid #3b5fa8;font-size:${size}px;line-height:1.5;color:#222;">${inline(heading[2])}</h${level}>`
      );
      continue;
    }

    if (trimmed.startsWith("> ")) {
      flushParagraph();
      flushList();
      quote.push(trimmed.slice(2));
      continue;
    }
    flushQuote();

    const bullet = /^[-*]\s+(.+)$/.exec(trimmed);
    const numbered = /^\d+\.\s+(.+)$/.exec(trimmed);
    if (bullet || numbered) {
      flushParagraph();
      const ordered = Boolean(numbered);
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? numbered)![1]);
      continue;
    }
    flushList();

    if (trimmed.includes("|") && index + 1 < lines.length && isTableSeparator(lines[index + 1])) {
      flushParagraph();
      const header = splitTableRow(trimmed);
      const alignments = tableAlignments(lines[index + 1]);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].trim().includes("|")) {
        rows.push(splitTableRow(lines[index]));
        index += 1;
      }
      index -= 1;
      const align = (position: number) => alignments[position] ?? "left";
      const renderRow = (cells: string[], tag: "th" | "td") =>
        cells
          .map(
            (cell, position) =>
              `<${tag} style="border:1px solid #ddd;padding:6px 8px;text-align:${align(position)};">${inline(cell)}</${tag}>`
          )
          .join("");
      output.push(
        `<table style="width:100%;border-collapse:collapse;margin:0 0 16px;font-size:14px;color:#333;"><thead><tr>${renderRow(header, "th")}</tr></thead><tbody>${rows
          .map((row) => `<tr>${renderRow(row, "td")}</tr>`)
          .join("")}</tbody></table>`
      );
      continue;
    }

    paragraph.push(trimmed);
  }

  flushAll();
  return output.join("");
}
