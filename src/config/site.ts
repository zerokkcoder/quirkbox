export const siteConfig = {
  name: "StarRudder",
  effectsGallery: process.env.NEXT_PUBLIC_EFFECTS_GALLERY !== "false",
  termsVersion: "2026-12-28.3",
  contact: "huanggz0315@gmail.com",
  nameZh: "星舵工坊",
  title: "StarRudder — Free Browser Tools",
  description:
    "Free browser tools for images, JSON, names, maps and calculations. No signup. Image processing runs on your device.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://starrudder.cc",
  defaultLocale: "en",
  locales: ["en", "zh"] as const,
} as const;

export type Locale = (typeof siteConfig.locales)[number];
