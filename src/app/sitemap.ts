import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { absoluteUrl } from "@/lib/seo";
import { effects } from "@/features/effects/catalog";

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
  "/tools/photo-metadata-remover",
  "/tools/remove-ai-label",
  "/tools/remove-location-from-photos",
  "/tools/snake-game",
  "/tools/tetris-game",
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
  "/tools/pomodoro-timer",
  "/tools/system-information",
  "/tools/website-carbon-calculator",
  "/tools/emoji-favicon-generator",
  "/tools/cookie-banner-generator",
  "/tools/countdown-timer-generator",
  "/tools/landed-cost-calculator",
  "/tools/resume-ats-checker",
  "/tools/seo-scan",
  "/pricing",
  ...(siteConfig.effectsGallery ? ["/effects", ...effects.map(item => "/effects/" + item.slug)] : []),
  "/docs",
  "/about",
  "/privacy",
  "/terms",
];

export default function sitemap(): MetadataRoute.Sitemap {
  // Page metadata already carries hreflang alternates. Sitemap alternates are
  // omitted because Chromium's XML viewer drops tags for xhtml:link documents.
  return routes
    .flatMap((route) =>
      siteConfig.locales.map((locale) => ({
        url: absoluteUrl(localizePath(locale, route)),
        changeFrequency: route === "/" || route === "/tools" ? ("weekly" as const) : ("monthly" as const),
        priority: route === "/" ? 1 : route === "/tools" ? 0.9 : route.startsWith("/tools/") ? 0.7 : 0.4,
      }))
    )
    .sort((a, b) => a.url.localeCompare(b.url));
}
