import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { ArticleListItem } from "@/components/shared/article-card";
import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";
import { localizedTitle, type PublicArticle, type PublicCategory } from "@/lib/articles/db";
import { absoluteUrl } from "@/lib/seo";

const PAGE_SIZE = 12;

export function ArticlesPage({
  locale,
  messages,
  items,
  categories,
  total,
  page,
  categorySlug,
}: {
  locale: Locale;
  messages: Messages;
  items: PublicArticle[];
  categories: PublicCategory[];
  total: number;
  page: number;
  categorySlug?: string;
}) {
  const labels = messages.articles;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (categorySlug) params.set("category", categorySlug);
    if (target > 1) params.set("page", String(target));
    const query = params.toString();
    return localizePath(locale, `/articles${query ? `?${query}` : ""}`);
  };

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: labels.title,
    description: labels.description,
    url: absoluteUrl(localizePath(locale, "/articles")),
    inLanguage: locale === "en" ? "en" : "zh-CN",
    mainEntity: {
      "@type": "ItemList",
      itemListElement: items.map((article, index) => ({
        "@type": "ListItem",
        position: (page - 1) * PAGE_SIZE + index + 1,
        name: localizedTitle(article, locale),
        url: absoluteUrl(localizePath(locale, `/articles/${article.slug}`)),
      })),
    },
  };

  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/articles")}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <div className="flex flex-col gap-8">
        <PageHeader
          eyebrow={labels.title}
          title={labels.title}
          description={labels.description}
        />

        {categories.length > 0 ? (
          <nav aria-label={labels.allCategories} className="flex flex-wrap gap-2">
            <Link
              href={localizePath(locale, "/articles")}
              className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                !categorySlug
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border/70 bg-card/60 text-muted-foreground hover:border-primary/40 hover:text-foreground"
              }`}
            >
              {labels.allCategories}
            </Link>
            {categories.map((category) => {
              const active = categorySlug === category.slug;
              return (
                <Link
                  key={category.id}
                  href={localizePath(locale, `/articles?category=${encodeURIComponent(category.slug)}`)}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border/70 bg-card/60 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  {locale === "en" && category.name_en ? category.name_en : category.name}
                </Link>
              );
            })}
          </nav>
        ) : null}

        {items.length > 0 ? (
          <ul className="flex flex-col border-t border-border/60">
            {items.map((article) => (
              <ArticleListItem key={article.id} article={article} locale={locale} labels={labels} />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-border/70 bg-card/60 px-5 py-12 text-center text-sm text-muted-foreground">
            {labels.empty}
          </p>
        )}

        {totalPages > 1 ? (
          <nav aria-label={labels.pageInfo} className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {labels.pageInfo
                .replace("{current}", String(page))
                .replace("{total}", String(totalPages))}
            </p>
            <div className="flex gap-2">
              <Link
                href={pageHref(page - 1)}
                aria-disabled={page <= 1}
                tabIndex={page <= 1 ? -1 : undefined}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ChevronLeftIcon />
                {labels.prev}
              </Link>
              <Link
                href={pageHref(page + 1)}
                aria-disabled={page >= totalPages}
                tabIndex={page >= totalPages ? -1 : undefined}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                {labels.next}
                <ChevronRightIcon />
              </Link>
            </div>
          </nav>
        ) : null}
      </div>
    </SiteShell>
  );
}
