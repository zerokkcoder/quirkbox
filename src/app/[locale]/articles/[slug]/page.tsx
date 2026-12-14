import { notFound } from "next/navigation";
import { ArticlePage } from "@/components/sections/article-page";
import {
  getPublishedArticleBySlug,
  getRelatedArticles,
  localizedCategoryName,
  localizedSummary,
  localizedTitle,
} from "@/lib/articles/db";
import { assertPrefixedLocale, getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const resolved = await params;
  const locale = assertPrefixedLocale(resolved.locale);
  if (!locale) return {};
  const article = await getPublishedArticleBySlug(resolved.slug);
  if (!article) return {};
  const category = localizedCategoryName(article.category, locale);
  return buildMetadata({
    locale,
    title: localizedTitle(article, locale),
    description: localizedSummary(article, locale) || getMessages(locale).articles.description,
    pathname: `/articles/${article.slug}`,
    keywords: category ? [category] : [],
  });
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const resolved = await params;
  const locale = assertPrefixedLocale(resolved.locale);
  if (!locale) notFound();

  const article = await getPublishedArticleBySlug(resolved.slug);
  if (!article) notFound();

  const related = article.category_id
    ? await getRelatedArticles(article.category_id, article.id)
    : [];

  return (
    <ArticlePage
      locale={locale}
      messages={getMessages(locale)}
      article={article}
      related={related}
    />
  );
}
