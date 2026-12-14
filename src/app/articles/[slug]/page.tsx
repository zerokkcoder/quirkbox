import { notFound } from "next/navigation";
import { ArticlePage } from "@/components/sections/article-page";
import {
  getPublishedArticleBySlug,
  getRelatedArticles,
  localizedCategoryName,
  localizedSummary,
  localizedTitle,
} from "@/lib/articles/db";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

export const instant = false;

const messages = getMessages("en");

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const article = await getPublishedArticleBySlug((await params).slug);
  if (!article) return {};
  const category = localizedCategoryName(article.category, "en");
  return buildMetadata({
    locale: "en",
    title: localizedTitle(article, "en"),
    description: localizedSummary(article, "en") || messages.articles.description,
    pathname: `/articles/${article.slug}`,
    keywords: category ? [category] : [],
  });
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const article = await getPublishedArticleBySlug((await params).slug);
  if (!article) notFound();

  const related = article.category_id
    ? await getRelatedArticles(article.category_id, article.id)
    : [];

  return <ArticlePage locale="en" messages={messages} article={article} related={related} />;
}
