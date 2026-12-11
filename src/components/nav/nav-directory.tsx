"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRightIcon, ChevronDownIcon } from "lucide-react";
import { SiteFavicon } from "@/components/shared/site-favicon";
import type { NavDomain } from "@/lib/nav/db";
import { cn } from "@/lib/utils";

export function NavDirectory({
  domains,
  label,
  goPrefix,
}: {
  domains: NavDomain[];
  label: string;
  goPrefix: string;
}) {
  const [active, setActive] = useState(0);
  const [categoryIndex, setCategoryIndex] = useState(0);
  const domain = domains[active] ?? domains[0];
  const category = domain?.categories[categoryIndex] ?? domain?.categories[0];

  if (!domain) return null;

  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-[16rem_1fr]">
      <aside className="flex flex-col gap-3 border-b border-border/60 bg-muted/30 px-4 py-4 lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:border-r lg:border-b-0 lg:py-6">
          <div className="relative">
            <select
              aria-label={label}
              value={active}
              onChange={(event) => {
                setActive(Number(event.target.value));
                setCategoryIndex(0);
              }}
              className="h-10 w-full appearance-none rounded-xl border border-border/70 bg-card pr-9 pl-3 text-sm font-medium outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {domains.map((item, index) => (
                <option key={item.id} value={index}>
                  {item.name}
                </option>
              ))}
            </select>
            <ChevronDownIcon className="pointer-events-none absolute top-2.5 right-3 size-5 text-muted-foreground" />
          </div>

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
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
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
            <p className="text-sm text-muted-foreground">暂无网址</p>
          )}
        </div>
    </div>
  );
}
