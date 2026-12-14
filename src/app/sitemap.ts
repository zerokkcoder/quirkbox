import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { getNavLastModified, getNavTree } from "@/lib/nav/db";
import { absoluteUrl } from "@/lib/seo";

const routes = [
  // The homepage is noindex while it is rebuilt, so keep it out of the sitemap too.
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
  const [tree, lastModified] = await Promise.all([getNavTree("en"), getNavLastModified()]);
  const linkRoutes = tree
    .flatMap((domain) =>
      domain.categories.flatMap((category) => category.links.map((link) => `/go/${link.id}`))
    )
    // Sorted by id so pinned/click ordering never reshuffles the sitemap.
    .sort((a, b) => Number(a.slice(4)) - Number(b.slice(4)));

  return [...routes, ...linkRoutes]
    .flatMap((route) => {
      const changeFrequency =
        route === "/nav" || route === "/tools" ? ("weekly" as const) : ("monthly" as const);
      const priority =
        route === "/nav" || route === "/tools"
          ? 0.9
          : route.startsWith("/tools/")
            ? 0.7
            : route.startsWith("/go/")
              ? 0.6
              : 0.4;
      // Only nav-backed pages have a trustworthy modification time; tool pages
      // change with the build, so they omit lastmod instead of inheriting this one.
      const navBacked = route === "/nav" || route.startsWith("/go/");

      // Page metadata already carries hreflang alternates. Sitemap alternates are
      // omitted because Chromium's XML viewer drops tags for xhtml:link documents.
      return siteConfig.locales.map((locale) => ({
        url: absoluteUrl(localizePath(locale, route)),
        ...(navBacked ? { lastModified } : {}),
        changeFrequency,
        priority,
      }));
    })
    .sort((a, b) => a.url.localeCompare(b.url));
}
