import Link from "next/link";
import { BrandMark } from "@/components/shared/brand-mark";
import { SupportCreator } from "@/components/shared/support-creator";
import { siteConfig, type Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function SiteFooter({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Messages;
}) {
  return (
    <footer className="mt-8 border-t border-border/60">
      <div className="px-4 sm:px-6">
        <div className="flex flex-col gap-4 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BrandMark size={16} />
            </span>
            <span className="font-heading text-sm font-semibold tracking-tight">
              {siteConfig.name}
            </span>
          </div>
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm sm:gap-6">
            <Link
              href={localizePath(locale, "/articles")}
              className="text-muted-foreground hover:text-foreground active:scale-[0.97]"
            >
              {messages.nav.articles}
            </Link>
            <Link
              href={localizePath(locale, "/nav")}
              className="text-muted-foreground hover:text-foreground active:scale-[0.97]"
            >
              {messages.nav.directory}
            </Link>
            <Link
              href={localizePath(locale, "/tools")}
              className="text-muted-foreground hover:text-foreground active:scale-[0.97]"
            >
              {messages.nav.tools}
            </Link>
            <Link
              href={localizePath(locale, "/about")}
              className="text-muted-foreground hover:text-foreground active:scale-[0.97]"
            >
              {messages.nav.about}
            </Link>
            <a
              href="/sitemap.xml"
              className="text-muted-foreground hover:text-foreground active:scale-[0.97]"
            >
              {messages.nav.sitemap}
            </a>
            <SupportCreator locale={locale} labels={messages.support} />
          </nav>
        </div>
      </div>
    </footer>
  );
}
