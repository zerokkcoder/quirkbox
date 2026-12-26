import type { Category, ParsedPage } from "./types.ts";
import { schemaTypeSets } from "./schema.ts";

export const siteTypeNames = {
  en: { auto: "Auto-detect", general: "General page", directory: "Directory", tool: "Online tool", saas: "SaaS", business: "Business", local: "Local business", ecommerce: "Product", content: "Article / blog", docs: "Documentation", landing: "Landing page", news: "News", profile: "Profile / portfolio", forum: "Forum / Q&A", course: "Course", video: "Video" },
  zh: { auto: "自动识别", general: "通用页面", directory: "目录 / 导航", tool: "在线工具", saas: "SaaS 产品", business: "企业", local: "本地商家", ecommerce: "商品详情", content: "文章 / 博客", docs: "技术文档", landing: "营销落地页", news: "新闻", profile: "个人 / 作品集", forum: "论坛 / 问答", course: "课程", video: "视频" },
};
export type Selection = keyof typeof siteTypeNames.en;
export type SiteType = Exclude<Selection, "auto">;

export const categoryOrder: Category[] = ["technical", "crawl", "meta", "content", "schema", "trust"];
const weights: Record<SiteType, number[]> = {
  general:   [15, 20, 15, 20, 15, 15],
  business:  [15, 20, 15, 15, 15, 20],
  local:     [10, 15, 15, 15, 20, 25],
  ecommerce: [20, 15, 10, 15, 25, 15],
  content:   [10, 15, 10, 35, 15, 15],
  directory: [20, 25, 15, 20, 10, 10],
  tool:      [25, 20, 15, 15, 15, 10],
  saas:      [20, 15, 15, 15, 20, 15],
  docs:      [15, 20, 10, 35, 10, 10],
  landing:   [25, 15, 20, 15, 10, 15],
  news:      [15, 20, 10, 20, 15, 20],
  profile:   [10, 15, 15, 20, 20, 20],
  forum:     [15, 20, 10, 25, 20, 10],
  course:    [15, 15, 15, 20, 20, 15],
  video:     [20, 15, 15, 15, 25, 10],
};

export function weightsFor(type: SiteType) {
  return Object.fromEntries(categoryOrder.map((key, i) => [key, weights[type][i] / 100])) as Record<Category, number>;
}

export function detectType(page: ParsedPage, types: string[], path: string): SiteType {
  const has = (...names: string[]) => names.some(name => types.includes(name));
  if (has("NewsArticle")) return "news";
  if (has("TechArticle", "APIReference") || /\/(docs|documentation|reference)(\/|$)/i.test(path)) return "docs";
  if (has("QAPage", "DiscussionForumPosting")) return "forum";
  if (has("Course")) return "course";
  if (has("ProfilePage")) return "profile";
  if (has("Article", "BlogPosting", "ScholarlyArticle", "Report")) return "content";
  const links = new Set(page.anchors.map(a => a.href.split(/[?#]/)[0]).filter(h => /\/tools\/[^/]+\/?$/i.test(h)));
  if (has("CollectionPage") || links.size >= 5 && !/\/tools\/[^/]+\/?$/i.test(path)) return "directory";
  if (has("Product")) return "ecommerce";
  if (has("SoftwareApplication", "WebApplication") || /\/tools\/[^/]+\/?$/i.test(path)) {
    return /\bsaas\b|\/pricing\b/i.test(path + " " + page.title) ? "saas" : "tool";
  }
  if (types.some(type => schemaTypeSets.localBusinessTypes.has(type))) return "local";
  if (has("VideoObject")) return "video";
  if (has("ItemList") && page.anchors.length >= 5) return "directory";
  if (/\/(blog|articles)\/.+/i.test(path) || page.meta.some(m => m.key === "og:type" && m.content === "article")) return "content";
  if (/\/pricing\/?$/i.test(path)) return "saas";
  if (/\/(campaign|landing|promo)\//i.test(path)) return "landing";
  if (has("Organization", "Corporation", "OnlineBusiness")) return "business";
  return "general";
}
