import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { getNavLastModified, getNavTree } from "@/lib/nav/db";
import { absoluteUrl } from "@/lib/seo";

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
  // Stable between admin edits; updated_at columns change on insert/update.
  const [tree, lastModified] = await Promise.all([getNavTree("en"), getNavLastModified()]);
  const linkRoutes = tree.flatMap((domain) =>
    domain.categories.flatMap((category) => category.links.map((link) => `/go/${link.id}`))
  );

  return [...routes, ...linkRoutes].flatMap((route) => {
    const changeFrequency = route === "/" || route === "/tools" ? ("weekly" as const) : ("monthly" as const);
    const priority =
      route === "/"
        ? 1
        : route === "/tools"
          ? 0.9
          : route.startsWith("/tools/")
            ? 0.7
            : route.startsWith("/go/")
              ? 0.6
              : 0.4;
    const alternates = {
      languages: {
        en: absoluteUrl(route),
        "zh-Hant": absoluteUrl(localizePath("zh-Hant", route)),
      },
    };

    return siteConfig.locales.map((locale) => ({
      url: absoluteUrl(localizePath(locale, route)),
      lastModified,
      changeFrequency,
      priority,
      alternates,
    }));
  });
}
