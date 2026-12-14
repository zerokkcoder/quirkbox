import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { getArticleSitemapEntries } from "@/lib/articles/db";
import { getNavLastModified, getNavTree } from "@/lib/nav/db";
import { absoluteUrl } from "@/lib/seo";

const routes = [
  "/",
  "/articles",
  "/nav",
  "/tools",
  "/tools/random-name",
  "/tools/pixel-avatar",
  "/tools/emoji-wallpaper",
  "/tools/travel-footprint",
  "/tools/color-palette-generator",
  "/tools/image-converter",
  "/tools/image-upscaler",
  "/tools/qr-code-generator",
  "/tools/gradient-wallpaper-generator",
  "/tools/ascii-art-generator",
  "/tools/json-toolkit",
  "/tools/password-generator",
  "/tools/unix-timestamp-converter",
  "/tools/token-cost-calculator",
  "/tools/ai-roi-calculator",
  "/tools/image-to-text",
  "/tools/unit-converter",
  "/tools/percentage-calculator",
  "/tools/landed-cost-calculator",
  "/tools/resume-ats-checker",
  "/about",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Stable between admin edits; updated_at columns change on insert/update.
  const [tree, lastModified, articles] = await Promise.all([
    getNavTree("en"),
    getNavLastModified(),
    getArticleSitemapEntries(),
  ]);
  const linkRoutes = tree
    .flatMap((domain) =>
      domain.categories.flatMap((category) => category.links.map((link) => `/go/${link.id}`))
    )
    // Sorted by id so pinned/click ordering never reshuffles the sitemap.
    .sort((a, b) => Number(a.slice(4)) - Number(b.slice(4)));

  // Both locales are emitted because published articles always carry English copy.
  const articleRoutes = articles
    .filter((article) => article.slug && article.content.trim() && article.content_en?.trim())
    .map((article) => `/articles/${article.slug}`);
  const articleModified = new Map(
    articles.map((article) => [`/articles/${article.slug}`, article.updated_at])
  );

  return [...routes, ...articleRoutes, ...linkRoutes]
    .flatMap((route) => {
      const changeFrequency =
        route === "/" || route === "/nav" || route === "/articles" || route === "/tools"
          ? ("weekly" as const)
          : ("monthly" as const);
      const priority =
        route === "/"
          ? 1
          : route === "/articles" || route.startsWith("/articles/")
            ? 0.8
            : route === "/nav" || route === "/tools"
              ? 0.9
              : route.startsWith("/tools/")
                ? 0.7
                : route.startsWith("/go/")
                  ? 0.6
                  : 0.4;
      // Only nav- and article-backed pages have a trustworthy modification time.
      const navBacked = route === "/nav" || route.startsWith("/go/");
      const articleLastModified = articleModified.get(route);

      // Page metadata already carries hreflang alternates. Sitemap alternates are
      // omitted because Chromium's XML viewer drops tags for xhtml:link documents.
      return siteConfig.locales.map((locale) => ({
        url: absoluteUrl(localizePath(locale, route)),
        ...(navBacked ? { lastModified } : articleLastModified ? { lastModified: articleLastModified } : {}),
        changeFrequency,
        priority,
      }));
    })
    .sort((a, b) => a.url.localeCompare(b.url));
}
