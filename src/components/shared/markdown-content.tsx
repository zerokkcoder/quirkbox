import type { ReactNode } from "react";

const inlinePattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;

function inline(text: string): ReactNode[] {
  return text.split(inlinePattern).filter(Boolean).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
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
    if (link) {
      const href = link[2];
      try {
        const protocol = new URL(href, "https://example.com").protocol;
        if (protocol === "http:" || protocol === "https:") {
          return (
            <a key={index} href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
              {link[1]}
            </a>
          );
        }
      } catch {
        // render as plain text
      }
    }
    return <span key={index}>{part}</span>;
  });
}

/** Minimal Markdown subset: headings, bullet lists, bold, italic, code and safe links. */
export function MarkdownContent({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let list: string[] = [];

  const flush = () => {
    if (list.length === 0) return;
    blocks.push(
      <ul key={`list-${blocks.length}`} className="ml-5 list-disc space-y-1">
        {list.map((item, index) => (
          <li key={index}>{inline(item)}</li>
        ))}
      </ul>
    );
    list = [];
  };

  lines.forEach((line, index) => {
    const text = line.trim();
    if (!text) {
      flush();
      return;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(text);
    if (heading) {
      flush();
      const level = heading[1].length;
      const content = inline(heading[2]);
      if (level === 1) blocks.push(<h2 key={index} className="font-heading text-xl font-semibold">{content}</h2>);
      else if (level === 2) blocks.push(<h3 key={index} className="font-heading text-lg font-semibold">{content}</h3>);
      else blocks.push(<h4 key={index} className="font-heading text-base font-semibold">{content}</h4>);
      return;
    }
    const bullet = /^[-*]\s+(.*)$/.exec(text);
    if (bullet) {
      list.push(bullet[1]);
      return;
    }
    flush();
    blocks.push(<p key={index}>{inline(text)}</p>);
  });
  flush();

  return <div className="space-y-3 leading-7 text-muted-foreground">{blocks}</div>;
}
