import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { siteKeywords } from "@/lib/seo";

export const rootMetadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: siteConfig.title,
  description: siteConfig.description,
  applicationName: siteConfig.name,
  keywords: siteKeywords("en"),
  robots: { index: true, follow: true },
  alternates: {
    canonical: "/",
    languages: { en: "/", "zh": "/zh" },
  },
  openGraph: {
    title: siteConfig.title,
    description: siteConfig.description,
    url: siteConfig.url,
    siteName: siteConfig.name,
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.title,
    description: siteConfig.description,
  },
};
