"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ToolCard } from "@/components/shared/tool-card";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { toolGroups } from "@/lib/tools-catalog";

const STORAGE_KEY = "star-rudder:tools-menu-open";
const ACTIVE_KEY = "star-rudder:tools-menu-active";

function toolAnchor(href: string) {
  return `tool-${href.slice(href.lastIndexOf("/") + 1)}`;
}

export function ToolsDirectory({
  locale,
  messages,
  intro,
}: {
  locale: Locale;
  messages: Messages;
  intro?: ReactNode;
}) {
  const groups = toolGroups(messages);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let saved: Record<string, boolean> = {};
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, boolean>;
    } catch {
      // ignore malformed saved state
    }
    navRef.current?.querySelectorAll<HTMLDetailsElement>("details[data-group]").forEach((element) => {
      const id = element.dataset.group;
      if (id && saved[id]) element.open = true;
    });

    const active = localStorage.getItem(ACTIVE_KEY);
    if (active) {
      navRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-category]").forEach((element) => {
        if (element.dataset.category === active) element.classList.add("is-active");
      });
    }
  }, []);

  function selectCategory(id: string) {
    localStorage.setItem(ACTIVE_KEY, id);
    navRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-category]").forEach((element) => {
      element.classList.toggle("is-active", element.dataset.category === id);
    });
  }

  function toggle(id: string, value: boolean) {
    let saved: Record<string, boolean> = {};
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, boolean>;
    } catch {
      // ignore malformed saved state
    }
    saved[id] = value;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  }

  return (
    <div className="grid lg:grid-cols-[10rem_minmax(0,1fr)]">
      <nav
        ref={navRef}
        aria-label={messages.tools.categoriesLabel}
        className="scrollbar-hidden border-b border-border/60 lg:sticky lg:top-16 lg:h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:border-r lg:border-b-0"
      >
        <ul className="flex gap-1 overflow-x-auto px-3 py-3 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:px-2 lg:py-4">
          {groups.map((group) => (
            <li key={group.id} className="shrink-0 lg:w-full">
              <details
                data-group={group.id}
                onToggle={(event) => toggle(group.id, event.currentTarget.open)}
              >
                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium whitespace-nowrap text-foreground transition-colors duration-150 ease-[var(--ease-out)] hover:bg-hover focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                  <span aria-hidden className="flex size-4 shrink-0 items-center justify-center text-primary [&_svg]:size-4">
                    {group.icon}
                  </span>
                  <span className="lg:truncate">{messages.tools.groups[group.id].title}</span>
                </summary>
                <ul className="flex flex-wrap gap-1 py-1 pl-4 lg:flex-col lg:flex-nowrap lg:pl-6">
                  {group.categories.map((category) => (
                    <li key={category.id}>
                      <a
                        href={`#category-${category.id}`}
                        data-category={category.id}
                        onClick={() => selectCategory(category.id)}
                        className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover:bg-hover hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&.is-active]:bg-primary/10 [&.is-active]:font-medium [&.is-active]:text-primary"
                      >
                        <span className="truncate">{messages.tools.categories[category.id].title}</span>
                        {category.tools.length === 0 ? (
                          <span className="shrink-0 text-[10px] text-muted-foreground/70">
                            · {messages.tools.pending}
                          </span>
                        ) : null}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex min-w-0 flex-col gap-12 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
        {intro}
        <div className="flex flex-col gap-12">
          {groups.flatMap((group) => group.categories).map((category) => {
            const copy = messages.tools.categories[category.id];
            return (
              <section key={category.id} id={`category-${category.id}`} className="flex scroll-mt-24 flex-col gap-5">
                <header className="flex flex-col gap-1">
                  <h2 className="font-heading text-xl font-semibold tracking-tight">{copy.title}</h2>
                  <p className="text-sm leading-6 text-muted-foreground">{copy.description}</p>
                </header>
                {category.tools.length > 0 ? (
                  <div className="flex flex-wrap gap-x-8 gap-y-7">
                    {category.tools.map((tool) => (
                      <div key={tool.href} id={toolAnchor(tool.href)} className="w-24 scroll-mt-24 sm:w-28">
                        <ToolCard locale={locale} icon={tool.icon} title={tool.title} href={tool.href} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">{messages.tools.pending}</p>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
