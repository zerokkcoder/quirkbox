"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MenuIcon, UserRoundIcon, XIcon } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { siteConfig, type Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { cn } from "@/lib/utils";

export function SiteHeader({
  locale,
  messages,
  pathname,
}: {
  locale: Locale;
  messages: Messages;
  pathname: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/me", { cache: "no-store", signal: controller.signal })
      .then(r => r.ok ? r.json() : null)
      .then(data => setSignedIn(Boolean(data?.user)))
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const next = pathname.includes("/tools/") ? "?next=" + encodeURIComponent(pathname) : "";
  const accountLabel = signedIn ? messages.account.dashboard : messages.account.login;
  const links = [
    { href: "/tools", label: messages.nav.tools },
    { href: "/about", label: messages.nav.about },
  ];

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header className="header-scroll sticky top-0 z-20 border-b border-border/60 bg-card/95 backdrop-blur-md">
      <div className="page-shell">
        <div className="flex min-h-16 items-center justify-between gap-2 sm:gap-4">
          <Link
            href={localizePath(locale, "/")}
            onClick={() => setMenuOpen(false)}
            aria-label={siteConfig.name}
            className="flex items-center gap-3 text-foreground hover:text-primary active:scale-[0.98]"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <BrandMark size={22} />
            </span>
            <span className="hidden font-heading text-xl font-bold tracking-tight md:inline">
              {siteConfig.name}
            </span>
          </Link>
          <nav aria-label={messages.nav.main} className="me-auto ms-4 hidden items-center gap-1 text-sm sm:flex">
            {links.map((item) => {
              const href = localizePath(locale, item.href);
              const active = isActive(href);

              return (
                <Link
                  key={item.href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-lg px-3 py-1.5 font-medium transition-colors duration-150 ease-[var(--ease-out)] active:scale-[0.97]",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-hover hover:text-foreground"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle
              labels={{
                label: messages.nav.theme,
                light: messages.nav.themeLight,
                dark: messages.nav.themeDark,
                system: messages.nav.themeSystem,
              }}
            />
            <LanguageSwitcher locale={locale} pathname={pathname} label={messages.nav.language} />
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              aria-label={messages.nav.menu}
              onClick={() => setMenuOpen((open) => !open)}
              className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border/70 bg-background/70 text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-95 sm:hidden"
            >
              {menuOpen ? <XIcon aria-hidden className="size-4" /> : <MenuIcon aria-hidden className="size-4" />}
            </button>
            <Link
              href={localizePath(locale, signedIn ? "/dashboard" : "/login" + next)}
              prefetch={false}
              aria-label={accountLabel}
              onClick={() => setMenuOpen(false)}
              className="inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full bg-primary px-2 text-sm font-semibold whitespace-nowrap text-primary-foreground transition-colors hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:px-4"
            >
              <UserRoundIcon aria-hidden className="size-4 min-[380px]:hidden sm:block" />
              <span className="hidden min-[380px]:inline">{accountLabel}</span>
            </Link>
          </div>
        </div>
        {menuOpen ? (
          <nav
            id="mobile-nav"
            aria-label={messages.nav.main}
            className="flex flex-col gap-1 border-t border-border/60 py-3 sm:hidden"
          >
            {links.map((item) => {
              const href = localizePath(locale, item.href);
              const active = isActive(href);

              return (
                <Link
                  key={item.href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={cn(
                    "rounded-lg px-3 py-2 font-medium transition-colors duration-150 ease-[var(--ease-out)]",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-hover hover:text-foreground"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        ) : null}
      </div>
    </header>
  );
}
