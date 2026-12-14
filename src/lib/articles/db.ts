import "server-only";

import type { Prisma } from "@prisma/client";
import type { Locale } from "@/config/site";
import { prisma } from "@/lib/nav/db";

export type PublicArticle = {
  id: number;
  slug: string;
  title: string;
  title_en: string;
  summary: string;
  summary_en: string;
  content: string;
  content_en: string | null;
  source_url: string;
  category_id: number | null;
  published_at: Date | null;
  updated_at: Date;
  category: { id: number; name: string; name_en: string; slug: string } | null;
};

export type PublicArticleDetail = PublicArticle & {
  content: string;
};

export type PublicCategory = {
  id: number;
  name: string;
  name_en: string;
  slug: string;
  article_count: number;
};

const listSelect = {
  id: true,
  slug: true,
  title: true,
  title_en: true,
  summary: true,
  summary_en: true,
  content: true,
  content_en: true,
  source_url: true,
  category_id: true,
  published_at: true,
  updated_at: true,
  category: { select: { id: true, name: true, name_en: true, slug: true } },
} satisfies Prisma.ArticleSelect;

export function localizedTitle(article: PublicArticle, locale: Locale) {
  return locale === "en" && article.title_en ? article.title_en : article.title;
}

export function localizedSummary(article: PublicArticle, locale: Locale) {
  return locale === "en" && article.summary_en ? article.summary_en : article.summary;
}

export function localizedContent(article: PublicArticleDetail, locale: Locale) {
  return locale === "en" ? article.content_en || article.content : article.content;
}

export function localizedCategoryName(
  category: PublicArticle["category"],
  locale: Locale
) {
  if (!category) return "";
  return locale === "en" && category.name_en ? category.name_en : category.name;
}

export async function listPublishedArticles({
  categorySlug,
  page = 1,
  pageSize = 12,
}: {
  categorySlug?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  const where: Prisma.ArticleWhereInput = { status: "published" };
  if (categorySlug) where.category = { slug: categorySlug };

  const [items, total] = await Promise.all([
    prisma.article.findMany({
      where,
      orderBy: [{ published_at: "desc" }, { id: "desc" }],
      skip: (Math.max(1, page) - 1) * pageSize,
      take: pageSize,
      select: listSelect,
    }),
    prisma.article.count({ where }),
  ]);

  return { items, total };
}

export async function getLatestArticles(limit = 6) {
  return prisma.article.findMany({
    where: { status: "published" },
    orderBy: [{ published_at: "desc" }, { id: "desc" }],
    take: limit,
    select: listSelect,
  });
}

export async function getPublishedArticleBySlug(slug: string) {
  return prisma.article.findFirst({
    where: { slug, status: "published" },
    select: { ...listSelect, content: true, content_en: true },
  });
}

export async function listPublicCategories(): Promise<PublicCategory[]> {
  const rows = await prisma.articleCategory.findMany({
    where: { articles: { some: { status: "published" } } },
    orderBy: [{ sort_order: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      name_en: true,
      slug: true,
      _count: { select: { articles: { where: { status: "published" } } } },
    },
  });
  return rows.map(({ _count, ...row }) => ({
    ...row,
    article_count: _count.articles,
  }));
}

export async function getRelatedArticles(categoryId: number, excludeId: number, limit = 3) {
  return prisma.article.findMany({
    where: { status: "published", category_id: categoryId, id: { not: excludeId } },
    orderBy: [{ published_at: "desc" }, { id: "desc" }],
    take: limit,
    select: listSelect,
  });
}

export async function getArticleSitemapEntries() {
  return prisma.article.findMany({
    where: { status: "published" },
    orderBy: { id: "asc" },
    select: { slug: true, updated_at: true, content: true, content_en: true },
  });
}
