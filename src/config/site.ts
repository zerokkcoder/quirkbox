export const siteConfig = {
  name: "StarRudder",
  nameZh: "星舵工坊",
  title: "StarRudder — Deep Tech Articles & Free Browser Tools",
  description:
    "Deep dives on open source, AI applications, engineering and indie making, plus free browser tools that run locally. No signup, no uploads.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://starrudder.cc",
  defaultLocale: "en",
  locales: ["en", "zh-Hant"] as const,
} as const;

export type Locale = (typeof siteConfig.locales)[number];
