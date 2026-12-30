"use client";

import { PricingContext, useSessionStatus } from "@/features/account/use-session-status";
import { useLayoutEffect, type ReactNode } from "react";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { LocaleProvider } from "@/components/shared/locale-provider";
import { SiteFooter } from "@/components/shared/site-footer";
import { SiteHeader } from "@/components/shared/site-header";
import { ToolSupportPrompt } from "@/components/shared/tool-support-prompt";
import { FeedbackWidget } from "@/features/feedback/components/feedback-widget";
import { VisitTracker } from "@/features/analytics/components/visit-tracker";

export function SiteShell({
  locale,
  messages,
  pathname,
  children,
  flush = false,
  accountEmail,
}: {
  locale: Locale;
  messages: Messages;
  pathname: string;
  children: ReactNode;
  flush?: boolean;
  accountEmail?: string;
}) {
  const { main, signedIn, loginEnabled, unavailable, purchases } = useSessionStatus(pathname, accountEmail);
  const normalizedPath = pathname.replace(/^\/zh(?=\/|$)/u, "");
  const toolSlug = /^\/tools\/([^/]+)$/u.exec(normalizedPath)?.[1];
  const showSupport = toolSlug === "countdown-timer-generator" || toolSlug === "cookie-banner-generator";
  useLayoutEffect(() => { document.documentElement.lang = locale; }, [locale]);
  return (
    <LocaleProvider locale={locale} messages={messages}>
      <div lang={locale} className="mesh-surface flex min-h-screen flex-col overflow-x-clip">
        <a
          href="#main"
          className="sr-only rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
        >
          {messages.nav.skipToContent}
        </a>
        <SiteHeader locale={locale} messages={messages} pathname={pathname} signedIn={signedIn} loginEnabled={loginEnabled} />
        {unavailable && <p role="alert" className="mx-auto mt-8 text-sm">
          {messages.account.unavailable} <button className="cursor-pointer text-primary underline" onClick={() => location.reload()}>{messages.account.retry}</button>
        </p>}
        {/* The sticky header is 4rem tall, so sticky tool previews dock just below it. */}
        <main
          ref={main}
          id="main"
          tabIndex={-1}
          className={
            flush
              ? "flex-1 [--tool-sticky-top:5rem]"
              : "page-shell py-7 sm:py-10 [--tool-sticky-top:5rem]"
          }
        >
          <PricingContext value={purchases}>
            {children}
            {showSupport ? <ToolSupportPrompt locale={locale} labels={messages.tools.support} /> : null}
          </PricingContext>
        </main>
        <SiteFooter locale={locale} messages={messages} />
        <FeedbackWidget locale={locale} labels={messages.feedbackWidget} />
        <VisitTracker pathname={pathname} />
      </div>
    </LocaleProvider>
  );
}
