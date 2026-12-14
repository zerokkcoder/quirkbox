import Link from "next/link";
import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react";
import {
  ArticleCard,
  formatArticleDate,
  readingMinutes,
} from "@/components/shared/article-card";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { SiteShell } from "@/components/shared/site-shell";
import { buttonVariants } from "@/components/ui/button";
import { siteConfig, type Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";
import {
  localizedCategoryName,
  localizedContent,
  localizedSummary,
  localizedTitle,
  type PublicArticle,
  type PublicArticleDetail,
} from "@/lib/articles/db";
import { absoluteUrl } from "@/lib/seo";

export function ArticlePage({
  locale,
  messages,
  article,
  related,
}: {
  locale: Locale;
  messages: Messages;
  article: PublicArticleDetail;
  related: PublicArticle[];
}) {
  const labels = messages.articles;
  const brand = locale === "zh-Hant" ? siteConfig.nameZh : siteConfig.name;
  const title = localizedTitle(article, locale);
  const summary = localizedSummary(article, locale);
  const content = localizedContent(article, locale);
  const category = localizedCategoryName(article.category, locale);
  const published = formatArticleDate(article.published_at ?? article.updated_at, locale);
  const articleUrl = absoluteUrl(localizePath(locale, `/articles/${article.slug}`));
  const body = content.replace(/\s/g, "");

  const breadcrumbItems = [
    { name: brand, url: absoluteUrl(localizePath(locale, "/")) },
    { name: labels.title, url: absoluteUrl(localizePath(locale, "/articles")) },
    ...(article.category && category
      ? [
          {
            name: category,
            url: absoluteUrl(
              localizePath(locale, `/articles?category=${encodeURIComponent(article.category.slug)}`)
            ),
          },
        ]
      : []),
    { name: title, url: articleUrl },
  ];

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: title,
      description: summary,
      datePublished: article.published_at?.toISOString() ?? article.updated_at.toISOString(),
      dateModified: article.updated_at.toISOString(),
      author: { "@type": "Organization", name: brand, url: siteConfig.url },
      publisher: { "@type": "Organization", name: brand, url: siteConfig.url },
      mainEntityOfPage: articleUrl,
      url: articleUrl,
      inLanguage: locale === "en" ? "en" : "zh-CN",
      articleSection: category || undefined,
      keywords: category || undefined,
      wordCount: body.length,
      image: [absoluteUrl("/opengraph-image")],
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: breadcrumbItems.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        item: item.url,
      })),
    },
  ];

  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, `/articles/${article.slug}`)}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <article className="mx-auto flex max-w-3xl flex-col gap-8">
        <nav aria-label={labels.title} className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Link href={localizePath(locale, "/")} className="hover:text-primary">
            {brand}
          </Link>
          <span aria-hidden>/</span>
          <Link href={localizePath(locale, "/articles")} className="hover:text-primary">
            {labels.title}
          </Link>
          {article.category && category ? (
            <>
              <span aria-hidden>/</span>
              <Link
                href={localizePath(
                  locale,
                  `/articles?category=${encodeURIComponent(article.category.slug)}`
                )}
                className="hover:text-primary"
              >
                {category}
              </Link>
            </>
          ) : null}
        </nav>

        <header className="flex flex-col gap-4">
          {category ? (
            <span className="w-fit rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium tracking-wide text-primary uppercase">
              {labels.byCategory.replace("{category}", category)}
            </span>
          ) : null}
          <h1 className="font-heading text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
            {title}
          </h1>
          {summary ? (
            <p className="text-lg leading-8 text-muted-foreground">{summary}</p>
          ) : null}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {published ? <span>{labels.published.replace("{date}", published)}</span> : null}
            <span aria-hidden>·</span>
            <span>{labels.minRead.replace("{count}", String(readingMinutes(content)))}</span>
            {article.source_url ? (
              <>
                <span aria-hidden>·</span>
                <a
                  href={article.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-primary underline underline-offset-2"
                >
                  {labels.source}
                  <ExternalLinkIcon className="size-3" />
                </a>
              </>
            ) : null}
          </div>
        </header>

        <div className="rounded-2xl border border-border/70 bg-card/50 px-5 py-6 sm:px-8 sm:py-8">
          <MarkdownContent source={content} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-5">
          <Link
            href={localizePath(locale, "/articles")}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeftIcon />
            {labels.backToList}
          </Link>
          <Link
            href={localizePath(locale, "/tools")}
            className={buttonVariants({ variant: "link", size: "sm" })}
          >
            {messages.nav.tools}
            <ExternalLinkIcon />
          </Link>
        </div>
      </article>

      {related.length > 0 ? (
        <section className="mx-auto mt-14 flex max-w-5xl flex-col gap-5 border-t border-border/70 pt-10">
          <h2 className="font-heading text-xl font-semibold tracking-tight">{labels.relatedTitle}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <ArticleCard key={item.id} article={item} locale={locale} labels={labels} />
            ))}
          </div>
        </section>
      ) : null}
    </SiteShell>
  );
}
