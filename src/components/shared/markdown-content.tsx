import type { ReactNode } from "react";
import { isTableSeparator, splitTableRow, tableAlignments } from "@/lib/markdown-table";

const inlinePattern =
  /(!\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;

function safeHttpUrl(value: string) {
  try {
    const protocol = new URL(value, "https://example.com").protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

function inline(text: string): ReactNode[] {
  return text.split(inlinePattern).filter(Boolean).map((part, index) => {
    if (part.startsWith("![")) {
      const image = /^!\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
      if (image && safeHttpUrl(image[2])) {
        return (
          // eslint-disable-next-line @next/next/no-img-element -- remote Markdown images are author-provided content
          <img
            key={index}
            src={image[2]}
            alt={image[1]}
            className="my-2 max-w-full rounded-lg border border-border/70"
          />
        );
      }
      return <span key={index}>{part}</span>;
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("~~") && part.endsWith("~~")) {
      return <del key={index}>{part.slice(2, -2)}</del>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={index} className="rounded bg-muted px-1 py-0.5 text-[0.9em]">
          {part.slice(1, -1)}
        </code>
      );
    }
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link && safeHttpUrl(link[2])) {
      return (
        <a
          key={index}
          href={link[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline underline-offset-2"
        >
          {link[1]}
        </a>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

/** Minimal GFM subset: tables, headings, lists, quotes, fenced code, rules, images and common inline markup. */
export function MarkdownContent({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  let numbered: string[] = [];
  let quote: string[] = [];
  let codeFence: string[] | null = null;

  const flushList = () => {
    if (list.length === 0) return;
    blocks.push(
      <ul key={`ul-${blocks.length}`} className="ml-5 list-disc space-y-1">
        {list.map((item, index) => (
          <li key={index}>{inline(item)}</li>
        ))}
      </ul>
    );
    list = [];
  };

  const flushNumbered = () => {
    if (numbered.length === 0) return;
    blocks.push(
      <ol key={`ol-${blocks.length}`} className="ml-5 list-decimal space-y-1">
        {numbered.map((item, index) => (
          <li key={index}>{inline(item)}</li>
        ))}
      </ol>
    );
    numbered = [];
  };

  const flushQuote = () => {
    if (quote.length === 0) return;
    blocks.push(
      <blockquote
        key={`quote-${blocks.length}`}
        className="border-l-2 border-primary/60 pl-3 text-sm italic text-muted-foreground"
      >
        {quote.map((item, index) => (
          <p key={index}>{inline(item)}</p>
        ))}
      </blockquote>
    );
    quote = [];
  };

  const flush = () => {
    flushList();
    flushNumbered();
    flushQuote();
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      if (codeFence === null) {
        flush();
        codeFence = [];
      } else {
        blocks.push(
          <pre
            key={`code-${blocks.length}`}
            className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs leading-6 text-foreground"
          >
            <code>{codeFence.join("\n")}</code>
          </pre>
        );
        codeFence = null;
      }
      continue;
    }
    if (codeFence !== null) {
      codeFence.push(line);
      continue;
    }
    if (!trimmed) {
      flush();
      continue;
    }

    if (trimmed.startsWith("|") && index + 1 < lines.length && isTableSeparator(lines[index + 1])) {
      flush();
      const headers = splitTableRow(trimmed);
      const alignments = tableAlignments(lines[index + 1]);
      const rows: string[][] = [];
      let cursor = index + 2;
      while (cursor < lines.length && lines[cursor].trim().startsWith("|")) {
        rows.push(splitTableRow(lines[cursor]));
        cursor += 1;
      }
      const alignClass = (column: number) => {
        if (alignments[column] === "center") return "text-center";
        if (alignments[column] === "right") return "text-right";
        return "text-left";
      };
      blocks.push(
        <div key={`table-${index}`} className="overflow-x-auto rounded-lg border border-border/70">
          <table className="w-full border-collapse text-sm">
            <thead className="bg-muted text-xs tracking-wide text-muted-foreground uppercase">
              <tr>
                {headers.map((cell, column) => (
                  <th key={column} className={`px-3 py-2 whitespace-nowrap ${alignClass(column)}`}>
                    {inline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {headers.map((_, column) => (
                    <td key={column} className={`px-3 py-2 ${alignClass(column)}`}>
                      {inline(row[column] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      index = cursor - 1;
      continue;
    }

    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flush();
      blocks.push(<hr key={`hr-${index}`} className="border-border/70" />);
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed);
    if (heading) {
      flush();
      const level = heading[1].length;
      const content = inline(heading[2]);
      if (level === 1) blocks.push(<h2 key={index} className="font-heading text-xl font-semibold text-foreground">{content}</h2>);
      else if (level === 2) blocks.push(<h3 key={index} className="font-heading text-lg font-semibold text-foreground">{content}</h3>);
      else if (level === 3) blocks.push(<h4 key={index} className="font-heading text-base font-semibold text-foreground">{content}</h4>);
      else blocks.push(<h5 key={index} className="font-heading text-sm font-semibold text-foreground">{content}</h5>);
      continue;
    }

    const blockquote = /^>\s?(.*)$/.exec(trimmed);
    if (blockquote) {
      flushList();
      flushNumbered();
      quote.push(blockquote[1]);
      continue;
    }

    const bullet = /^[-*]\s+(.*)$/.exec(trimmed);
    if (bullet) {
      flushNumbered();
      flushQuote();
      list.push(bullet[1]);
      continue;
    }

    const numberedItem = /^\d+[.)]\s+(.*)$/.exec(trimmed);
    if (numberedItem) {
      flushList();
      flushQuote();
      numbered.push(numberedItem[1]);
      continue;
    }

    flush();
    blocks.push(<p key={index}>{inline(trimmed)}</p>);
  }

  if (codeFence !== null) {
    blocks.push(
      <pre
        key={`code-${blocks.length}`}
        className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs leading-6 text-foreground"
      >
        <code>{codeFence.join("\n")}</code>
      </pre>
    );
  }
  flush();

  return <div className="space-y-3 leading-7 text-muted-foreground">{blocks}</div>;
}
