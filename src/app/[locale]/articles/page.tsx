import { notFound } from "next/navigation";
import { ArticlesPage } from "@/components/sections/articles-page";
import { listPublicCategories, listPublishedArticles } from "@/lib/articles/db";
import { assertPrefixedLocale, getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) return {};
  const messages = getMessages(locale);
  return buildMetadata({
    locale,
    title: messages.articles.title,
    description: messages.articles.description,
    pathname: "/articles",
    keywords: ["tech articles", "open source", "AI applications", "engineering"],
  });
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string; page?: string }>;
}) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) notFound();

  const query = await searchParams;
  const categorySlug =
    typeof query.category === "string" && /^[a-z0-9-]+$/i.test(query.category)
      ? query.category
      : undefined;
  const page = Math.max(1, Number(query.page) || 1);

  const [data, categories] = await Promise.all([
    listPublishedArticles({ categorySlug, page }),
    listPublicCategories(),
  ]);

  return (
    <ArticlesPage
      locale={locale}
      messages={getMessages(locale)}
      items={data.items}
      categories={categories}
      total={data.total}
      page={page}
      categorySlug={categorySlug}
    />
  );
}
