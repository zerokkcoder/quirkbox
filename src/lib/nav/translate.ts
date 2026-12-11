import "server-only";

import type { Locale } from "@/config/site";
import type { NavDomain, NavLinkDetail } from "@/lib/nav/db";

const cache = new Map<string, string>();

async function translateEnglish(texts: string[]): Promise<string[]> {
  const unique = [...new Set(texts.filter((text) => text.trim().length > 0))];
  const missing = unique.filter((text) => !cache.has(text));
  if (missing.length > 0) {
    const params = new URLSearchParams({
      client: "gtx",
      sl: "zh-CN",
      tl: "en",
      dt: "t",
    });
    for (const text of missing) params.append("q", text);

    try {
      const response = await fetch(
        `https://translate.googleapis.com/translate_a/single?${params.toString()}`,
        { signal: AbortSignal.timeout(2500) }
      );
      if (response.ok) {
        const data = (await response.json()) as unknown;
        const groups = Array.isArray(data) ? (data[0] as unknown[]) : [];
        if (groups.length === missing.length) {
          missing.forEach((text, index) => {
            const group = groups[index];
            const first = Array.isArray(group) ? (group[0] as unknown[]) : [];
            const translated = Array.isArray(first) ? first[0] : null;
            if (typeof translated === "string" && translated) cache.set(text, translated);
          });
        }
      }
    } catch {
      // Translation is best-effort; keep the original Chinese when offline.
    }
    for (const text of missing) if (!cache.has(text)) cache.set(text, text);
  }
  return texts.map((text) => cache.get(text) ?? text);
}

export async function translateTexts(texts: string[], locale: Locale): Promise<string[]> {
  if (locale === "zh-Hant") return texts;
  return translateEnglish(texts);
}

export async function localizeNavTree(tree: NavDomain[], locale: Locale): Promise<NavDomain[]> {
  const names = tree.flatMap((domain) => [
    domain.name,
    ...domain.categories.flatMap((category) => [
      category.name,
      ...category.links.flatMap((link) => [link.name, link.description]),
    ]),
  ]);
  const translated = await translateTexts(names, locale);
  let cursor = 0;
  const next = () => translated[cursor++] ?? "";

  return tree.map((domain) => ({
    ...domain,
    name: next(),
    categories: domain.categories.map((category) => ({
      ...category,
      name: next(),
      links: category.links.map((link) => ({
        ...link,
        name: next(),
        description: next(),
      })),
    })),
  }));
}

export async function localizeLinkDetail(
  link: NavLinkDetail,
  locale: Locale
): Promise<NavLinkDetail> {
  const [name, description, details, category, domain] = await translateTexts(
    [link.name, link.description, link.details ?? "", link.category, link.domain],
    locale
  );
  return { ...link, name, description, details, category, domain };
}
