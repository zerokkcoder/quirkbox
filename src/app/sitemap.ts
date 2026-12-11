import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { getNavTree } from "@/lib/nav/db";

// A fresh Date() on every request makes lastmod change on every crawl and
// Google ends up ignoring it. Bump this constant when published content changes.
const lastModified = new Date("2026-11-29T11:30:00.000Z");

const routes = [
  "/",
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
  const tree = await getNavTree();
  const linkRoutes = tree.flatMap((domain) =>
    domain.categories.flatMap((category) => category.links.map((link) => `/go/${link.id}`))
  );

  return [...routes, ...linkRoutes].flatMap((route) =>
    siteConfig.locales.map((locale) => ({
      url: new URL(localizePath(locale, route), siteConfig.url).toString(),
      lastModified,
    }))
  );
}
