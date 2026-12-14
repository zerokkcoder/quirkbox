import { ArticlesPage } from "@/components/sections/articles-page";
import { listPublicCategories, listPublishedArticles } from "@/lib/articles/db";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

export const instant = false;

const messages = getMessages("en");

export const metadata = buildMetadata({
  locale: "en",
  title: messages.articles.title,
  description: messages.articles.description,
  pathname: "/articles",
  keywords: ["tech articles", "open source", "AI applications", "engineering"],
});

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; page?: string }>;
}) {
  const params = await searchParams;
  const categorySlug =
    typeof params.category === "string" && /^[a-z0-9-]+$/i.test(params.category)
      ? params.category
      : undefined;
  const page = Math.max(1, Number(params.page) || 1);

  const [data, categories] = await Promise.all([
    listPublishedArticles({ categorySlug, page }),
    listPublicCategories(),
  ]);

  return (
    <ArticlesPage
      locale="en"
      messages={messages}
      items={data.items}
      categories={categories}
      total={data.total}
      page={page}
      categorySlug={categorySlug}
    />
  );
}
