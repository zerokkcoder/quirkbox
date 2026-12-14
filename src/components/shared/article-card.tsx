import Link from "next/link";
import { ArrowUpRightIcon } from "lucide-react";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";
import {
  localizedCategoryName,
  localizedSummary,
  localizedTitle,
  type PublicArticle,
} from "@/lib/articles/db";

export function readingMinutes(text: string) {
  return Math.max(1, Math.round(text.replace(/\s/g, "").length / 400));
}

export function formatArticleDate(value: Date | string | null | undefined, locale: Locale) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

export function ArticleCard({
  article,
  locale,
  labels,
}: {
  article: PublicArticle;
  locale: Locale;
  labels: Messages["articles"];
}) {
  const title = localizedTitle(article, locale);
  const summary = localizedSummary(article, locale);
  const category = localizedCategoryName(article.category, locale);
  const body = locale === "en" ? article.content_en || article.content : article.content;
  const date = formatArticleDate(article.published_at ?? article.updated_at, locale);

  return (
    <Link
      href={localizePath(locale, `/articles/${article.slug}`)}
      className="group/card flex h-full flex-col gap-3 rounded-2xl border border-border/70 bg-card/60 p-5 transition-[transform,border-color,box-shadow] duration-200 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_18px_40px_-28px_var(--color-primary)] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.99]"
    >
      {category ? (
        <span className="w-fit rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium tracking-wide text-primary uppercase">
          {category}
        </span>
      ) : null}
      <h3 className="font-heading text-lg leading-7 font-semibold tracking-tight text-balance transition-colors group-hover/card:text-primary">
        {title}
      </h3>
      {summary ? (
        <p className="line-clamp-3 text-sm leading-6 text-muted-foreground">{summary}</p>
      ) : null}
      <div className="mt-auto flex items-center justify-between gap-3 pt-2 text-xs text-muted-foreground">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {date ? <span>{date}</span> : null}
          <span aria-hidden>·</span>
          <span>{labels.minRead.replace("{count}", String(readingMinutes(body)))}</span>
        </span>
        <ArrowUpRightIcon className="size-4 shrink-0 text-primary transition-transform group-hover/card:translate-x-0.5 group-hover/card:-translate-y-0.5" />
      </div>
    </Link>
  );
}

/** Vertical list row used by the article index: date, category, title, summary, reading time. */
export function ArticleListItem({
  article,
  locale,
  labels,
}: {
  article: PublicArticle;
  locale: Locale;
  labels: Messages["articles"];
}) {
  const title = localizedTitle(article, locale);
  const summary = localizedSummary(article, locale);
  const category = localizedCategoryName(article.category, locale);
  const body = locale === "en" ? article.content_en || article.content : article.content;
  const date = formatArticleDate(article.published_at ?? article.updated_at, locale);

  return (
    <li className="border-b border-border/60 last:border-b-0">
      <Link
        href={localizePath(locale, `/articles/${article.slug}`)}
        className="group/row flex flex-col gap-2 px-1 py-6 transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:flex-row sm:items-baseline sm:gap-6"
      >
        <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs text-muted-foreground sm:w-40 sm:flex-col sm:items-start sm:gap-1">
          {date ? <time>{date}</time> : null}
          {category ? <span className="text-primary">{category}</span> : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h3 className="font-heading text-lg leading-7 font-semibold tracking-tight text-balance transition-colors group-hover/row:text-primary">
            {title}
          </h3>
          {summary ? (
            <p className="line-clamp-2 text-sm leading-6 text-muted-foreground">{summary}</p>
          ) : null}
          <span className="text-xs text-muted-foreground">
            {labels.minRead.replace("{count}", String(readingMinutes(body)))}
          </span>
        </div>
      </Link>
    </li>
  );
}
