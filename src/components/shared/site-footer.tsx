import { SiteConsent } from "@/components/shared/site-consent";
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
      <div className="page-shell">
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
            {(["privacy", "terms"] as const).map(key => (
              <Link key={key} href={localizePath(locale, "/" + key)} className="text-muted-foreground hover:text-foreground">
                {messages.legal[key].title}
              </Link>
            ))}
            <a className="text-muted-foreground hover:text-foreground" href={"mailto:" + siteConfig.contact}>{messages.legal.contact}</a>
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
            <SiteConsent labels={messages.siteConsent} />
            <SupportCreator locale={locale} labels={messages.support} />
          </nav>
        </div>
      </div>
    </footer>
  );
}
