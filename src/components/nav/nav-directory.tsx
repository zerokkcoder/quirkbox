"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRightIcon, CompassIcon } from "lucide-react";
import { SiteFavicon } from "@/components/shared/site-favicon";
import type { NavDomain } from "@/lib/nav/db";
import { navIcons } from "@/lib/nav/icons";
import { cn } from "@/lib/utils";

export function NavDirectory({
  domains,
  label,
  emptyLabel,
  goPrefix,
}: {
  domains: NavDomain[];
  label: string;
  emptyLabel: string;
  goPrefix: string;
}) {
  const [active, setActive] = useState(0);
  const [categoryIndex, setCategoryIndex] = useState(0);
  const tabsRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const domain = domains[active] ?? domains[0];
  const category = domain?.categories[categoryIndex] ?? domain?.categories[0];

  useEffect(() => {
    const tabs = tabsRef.current;
    const indicator = indicatorRef.current;
    const activeButton = tabs?.querySelector<HTMLButtonElement>(`[data-domain-index="${active}"]`);
    if (!tabs || !indicator || !activeButton) return;

    const position = () => {
      indicator.style.width = `${activeButton.offsetWidth}px`;
      indicator.style.transform = `translateX(${activeButton.offsetLeft}px)`;
    };
    position();
    tabs.scrollTo({
      left: activeButton.offsetLeft - (tabs.clientWidth - activeButton.offsetWidth) / 2,
      behavior: "smooth",
    });
    window.addEventListener("resize", position);
    return () => window.removeEventListener("resize", position);
  }, [active, domains]);

  if (!domain) return null;

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <h1 className="sr-only">{label}</h1>
      <div className="border-b border-border/60 bg-muted/30 px-4 py-3 sm:px-6">
        <div role="group" aria-label={label}>
          <div
            ref={tabsRef}
            className="relative flex gap-1 overflow-x-auto rounded-2xl border border-border/70 bg-card p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <span
              ref={indicatorRef}
              aria-hidden
              className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-xl bg-primary/10 shadow-sm transition-[transform,width] duration-300 ease-[var(--ease-out)]"
            />
            {domains.map((item, index) => {
              const Icon = navIcons[item.icon] ?? CompassIcon;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-domain-index={index}
                  aria-current={index === active ? "true" : undefined}
                  onClick={() => {
                    setActive(index);
                    setCategoryIndex(0);
                  }}
                  className={cn(
                    "relative z-1 flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm whitespace-nowrap transition-[color,transform] duration-200 active:scale-95",
                    index === active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4.5 transition-transform duration-300 ease-[var(--ease-out)]",
                      index === active && "scale-110"
                    )}
                  />
                  <span>{item.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid flex-1 lg:grid-cols-[13rem_1fr]">
        <aside className="flex flex-col gap-3 border-b border-border/60 bg-muted/30 px-4 py-4 lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:border-r lg:border-b-0 lg:py-6">
          <nav aria-label={domain.name} className="flex flex-wrap gap-2 lg:flex-col">
            {domain.categories.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-current={index === categoryIndex ? "true" : undefined}
                onClick={() => setCategoryIndex(index)}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                  index === categoryIndex
                    ? "bg-primary/10 font-medium text-primary"
                    : "text-muted-foreground hover:bg-hover hover:text-foreground"
                )}
              >
                <span>{item.name}</span>
                <span className="text-xs opacity-60">{item.links.length}</span>
              </button>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 p-4 sm:p-6">
          {category ? (
            <section className="flex flex-col gap-4">
              <h2 className="font-heading text-lg font-semibold tracking-tight">
                {domain.name} · {category.name}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 xl:grid-cols-8">
                {category.links.map((link) => (
                  <Link
                    key={link.id}
                    href={`${goPrefix}/${link.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative flex h-32 min-w-0 flex-col gap-2 overflow-hidden rounded-2xl border border-border/70 bg-card p-3.5 transition-[transform,border-color,box-shadow] hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_20px_40px_-35px_var(--color-primary)]"
                  >
                    <span className="flex min-w-0 items-center gap-2 pr-4 text-sm font-semibold tracking-tight">
                      <SiteFavicon url={link.url} />
                      <span className="truncate">{link.name}</span>
                    </span>
                    <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                      {link.description}
                    </span>
                    <ArrowUpRightIcon className="absolute top-3.5 right-3.5 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                  </Link>
                ))}
              </div>
            </section>
          ) : (
            <p className="text-sm text-muted-foreground">{emptyLabel}</p>
          )}
        </div>
      </div>
    </div>
  );
}
