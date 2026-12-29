import Link from "next/link";
import { ArrowUpRightIcon } from "lucide-react";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { CatalogTool } from "@/lib/tools-catalog";

export function ToolCard({ locale, tool }: { locale: Locale; tool: CatalogTool }) {
  return (
    <Link
      id={`tool-${tool.href.split("/").pop()}`}
      href={localizePath(locale, tool.href)}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex h-24 scroll-mt-24 items-start gap-4 rounded-2xl border bg-card p-4 shadow-[0_2px_5px_#10265405] transition hover:border-primary/50 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none motion-safe:hover:-translate-y-0.5"
    >
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-current/10 text-[var(--tile)] [&_svg]:size-[23px]">
        {tool.icon}
      </span>
      <div className="min-w-0 flex-1">
        <h2 title={tool.title} className="truncate block text-[15px] leading-5 font-bold tracking-tight [&:lang(zh)]:font-semibold [&:lang(zh)]:tracking-normal group-hover:text-primary">{tool.title}</h2>
        <span className="mt-1 line-clamp-2 block text-xs leading-4 text-muted-foreground">{tool.summary}</span>
      </div>
      <ArrowUpRightIcon aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground/65 group-hover:text-primary" />
    </Link>
  );
}
