"use client";

import { useState, type CSSProperties } from "react";
import harbor from "@/app/harbor.svg";
import { LayoutGridIcon, SearchIcon } from "lucide-react";
import { ToolCard } from "@/components/shared/tool-card";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { toolGroups } from "@/lib/tools-catalog";

export function ToolsDirectory({
  locale,
  messages,
  heading,
}: {
  locale: Locale;
  messages: Messages;
  heading: Messages["home"];
}) {
  const labels = messages.tools;
  const groups = toolGroups(messages);
  const [selected, setSelected] = useState("all");
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const filters = [
    { id: "all", title: labels.all, icon: <LayoutGridIcon /> },
    ...groups.map(({ id, icon }) => ({ id, title: labels.groups[id].title, icon })),
  ];
  const results = groups
    .filter(({ id }) => selected === "all" || selected === id)
    .flatMap(({ categories }) => categories)
    .flatMap(({ id, tools }) =>
      tools
        .filter(({ title, summary, href }) =>
          [title, summary, href.slice(7).replaceAll("-", " "), labels.categories[id].title]
            .some((value) => value.toLowerCase().includes(term))
        )
        .map((tool, index) => ({ tool, anchor: index === 0 ? `category-${id}` : undefined }))
    );

  return (
    <div className="page-shell pb-8">
      <header
        className="harbor mt-6 rounded-3xl border border-primary/10 px-5 py-7 sm:px-9 sm:py-10 lg:px-12 lg:py-12"
        style={{
          "--harbor": `url("${harbor.src}")`,
          // Turbopack strips SVG fragments from CSS url() imports.
          "--harbor-still": `url("${harbor.src}#still")`,
        } as CSSProperties}
      >
        <h1 className="text-3xl font-bold tracking-[-0.045em] sm:text-4xl md:max-lg:max-w-[50%] lg:text-[2.75rem] xl:text-5xl">{heading.title}</h1>
        <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground md:max-lg:max-w-[48%] lg:text-base">{heading.description}</p>
        <label className="mt-6 flex max-w-lg md:max-lg:max-w-[48%] items-center gap-3 rounded-xl border bg-card px-4 shadow-sm focus-within:ring-2 focus-within:ring-primary">
          <SearchIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
          <input
            type="search"
            aria-label={labels.search}
            placeholder={labels.search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-12 min-w-0 grow bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
          />
        </label>
      </header>

      <div className="mt-4 mb-5 flex items-center justify-between gap-4 border-b sm:mt-7">
        <div role="group" aria-label={labels.categoriesLabel} className="grid w-full grid-cols-3 gap-x-1 sm:flex sm:flex-wrap sm:gap-x-5 lg:gap-x-7">
          {filters.map(({ id, icon, title }) => (
            <button
              key={id}
              type="button"
              aria-pressed={selected === id}
              onClick={() => setSelected(id)}
              className="flex shrink-0 cursor-pointer items-center justify-center gap-1 border-b-2 sm:gap-2 border-transparent px-0.5 py-3 text-xs font-medium sm:text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 aria-pressed:border-primary aria-pressed:text-primary"
            >
              <span aria-hidden className="hidden min-[385px]:block [&_svg]:size-4">{icon}</span>
              {title}
            </button>
          ))}
        </div>
        <span role="status" className="sr-only shrink-0 text-sm text-muted-foreground md:not-sr-only">
          {(results.length === 1 ? labels.toolCountOne : labels.toolCountMany).replace("{count}", String(results.length))}
        </span>
      </div>

      <ul className="tool-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {results.map(({ tool, anchor }) => (
          <li key={tool.href} id={anchor} className="scroll-mt-24">
            <ToolCard locale={locale} tool={tool} />
          </li>
        ))}
      </ul>
      {results.length === 0 && (
        <div className="py-12 text-center">
          <p className="font-semibold">{labels.empty}</p>
          <button
            type="button"
            className="mt-3 cursor-pointer text-sm text-primary underline underline-offset-4"
            onClick={() => { setSelected("all"); setQuery(""); }}
          >
            {labels.reset}
          </button>
        </div>
      )}
    </div>
  );
}
