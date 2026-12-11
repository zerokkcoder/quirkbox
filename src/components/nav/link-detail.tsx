import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { SiteFavicon } from "@/components/shared/site-favicon";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { SiteShell } from "@/components/shared/site-shell";
import { LinkRedirect } from "@/components/nav/link-redirect";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";
import { getNavLinkById } from "@/lib/nav/db";
import { localizeLinkDetail } from "@/lib/nav/translate";
import { absoluteUrl } from "@/lib/seo";

export async function LinkDetail({
  id,
  locale,
  messages,
}: {
  id: number;
  locale: Locale;
  messages: Messages;
}) {
  const stored = await getNavLinkById(id);
  const link = stored ? await localizeLinkDetail(stored, locale) : null;
  if (!link) notFound();

  const pathname = localizePath(locale, `/go/${id}`);
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: messages.directory.title,
        item: absoluteUrl(localizePath(locale, "/")),
      },
      { "@type": "ListItem", position: 2, name: `${link.domain} / ${link.category}` },
      { "@type": "ListItem", position: 3, name: link.name, item: absoluteUrl(pathname) },
    ],
  };

  return (
    <SiteShell locale={locale} messages={messages} pathname={pathname}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumb).replace(/</g, "\\u003c"),
        }}
      />
      <article className="mx-auto flex max-w-4xl flex-col gap-6">
        <Link
          href={localizePath(locale, "/")}
          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-border/70 bg-card/70 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          <ArrowLeftIcon className="size-3.5" />
          {messages.detail.back}
        </Link>

        <header className="relative overflow-hidden rounded-3xl border border-border/70 bg-card p-6 shadow-[0_30px_80px_-60px_var(--color-primary)] sm:p-8">
          <span className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                {link.domain}
              </span>
              <span className="text-xs text-muted-foreground">/</span>
              <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
                {link.category}
              </span>
            </div>
            <div className="flex items-start gap-4">
              <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-border/70 bg-background shadow-sm">
                <SiteFavicon url={link.url} className="size-10" />
              </span>
              <div className="min-w-0 flex flex-col gap-2">
                <h1 className="font-heading text-3xl font-semibold tracking-tight break-words sm:text-4xl">
                  {link.name}
                </h1>
                <p className="text-sm leading-7 text-muted-foreground">{link.description}</p>
              </div>
            </div>
          </div>
        </header>

        <LinkRedirect url={link.url} name={link.name} labels={messages.detail} />

        <section className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card p-6 shadow-sm">
          <h2 className="font-heading text-lg font-semibold tracking-tight">{messages.detail.intro}</h2>
          {link.details ? (
            <MarkdownContent source={link.details} />
          ) : (
            <p className="text-sm leading-7 text-muted-foreground">{messages.directory.emptyDetails}</p>
          )}
        </section>
      </article>
    </SiteShell>
  );
}
