export const siteConfig = {
  name: "StarRudder",
  nameZh: "星舵工坊",
  title: "StarRudder — Free Browser Tools",
  description:
    "Free tools that run locally in your browser: names, images, JSON, timestamps, calculators and more. No signup, no uploads.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://starrudder.cc",
  defaultLocale: "en",
  locales: ["en", "zh-Hant"] as const,
} as const;

export type Locale = (typeof siteConfig.locales)[number];
