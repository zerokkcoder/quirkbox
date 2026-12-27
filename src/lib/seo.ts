import type { Metadata } from "next";
import { siteConfig, type Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";

type MetadataInput = {
  locale: Locale;
  title: string;
  description: string;
  pathname: string;
  keywords?: string[];
};

const keywordsByLocale: Record<Locale, string[]> = {
  en: ["browser tools", "free online tools", "website directory", "no signup", "privacy tools"],
  "zh": ["浏览器工具", "网址导航", "免费在线工具", "免注册", "本地运行"],
};

export function siteKeywords(locale: Locale) {
  return keywordsByLocale[locale];
}

export function absoluteUrl(pathname: string) {
  return new URL(pathname, siteConfig.url).toString();
}

/** File-based OG images live on the unprefixed routes; point localized pages at them. */
function socialImagePath(pathname: string) {
  if (pathname === "/about") return "/about/opengraph-image";
  if (pathname.startsWith("/effects/")) return "/data/scenes/" + pathname.slice(9) + "-preview.webp";
  if (/^\/tools\/[^/]+$/.test(pathname)) return `${pathname}/opengraph-image`;
  return "/opengraph-image";
}

export function buildMetadata({
  locale,
  title,
  description,
  pathname,
  keywords = [],
}: MetadataInput): Metadata {
  const canonical = localizePath(locale, pathname);
  const zhAlternate = localizePath("zh", pathname);
  const brand = locale === "zh" ? siteConfig.nameZh : siteConfig.name;
  const images = [{ url: socialImagePath(pathname), ...(pathname.startsWith("/effects/") ?
    { width: 800, height: 400 } : { width: 1200, height: 630 }), alt: title }];

  return {
    title: title.includes(brand) ? title : `${title} | ${brand}`,
    description,
    keywords: [...new Set([...siteKeywords(locale), ...keywords])],
    alternates: {
      canonical,
      languages: {
        en: pathname,
        "zh": zhAlternate,
        "x-default": pathname,
      },
    },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: absoluteUrl(canonical),
      siteName: brand,
      locale: locale === "zh" ? "zh_CN" : "en_US",
      type: "website",
      images,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images,
    },
  };
}
