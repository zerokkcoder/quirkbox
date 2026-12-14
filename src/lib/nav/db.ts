import "server-only";

import { PrismaClient } from "@prisma/client";
import { siteConfig } from "@/config/site";
import type { Locale } from "@/config/site";
import { deleteKeys, getJson, setJson } from "@/lib/redis";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const prisma = globalForPrisma.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

const CACHE_PREFIX = "nav:tree:v2:";

export type NavLink = {
  id: number;
  name: string;
  url: string;
  description: string;
  details?: string | null;
};
export type NavLinkDetail = {
  id: number;
  name: string;
  url: string;
  description: string;
  details: string | null;
  category: string;
  domain: string;
};
export type NavCategory = { id: number; name: string; links: NavLink[] };
export type NavDomain = {
  id: number;
  name: string;
  slug: string;
  icon: string;
  categories: NavCategory[];
};

export async function getNavTree(locale: Locale): Promise<NavDomain[]> {
  const cacheKey = `${CACHE_PREFIX}${locale}`;
  const cache = await getJson<NavDomain[]>(cacheKey);

  if (cache) {
    return cache;
  }

  const [domains, categories, links] = await Promise.all([
    prisma.navDomain.findMany({
      orderBy: [{ sort_order: "asc" }, { id: "asc" }],
      select: { id: true, name: true, name_en: true, slug: true, icon: true },
    }),
    prisma.navCategory.findMany({
      orderBy: [{ sort_order: "asc" }, { id: "asc" }],
      select: { id: true, domain_id: true, name: true, name_en: true },
    }),
    prisma.navLink.findMany({
      orderBy: [{ pinned: "desc" }, { click_count: "desc" }, { sort_order: "asc" }, { id: "asc" }],
      select: { id: true, category_id: true, name: true, url: true, description: true, description_en: true },
    }),
  ]);

  const en = locale === "en";
  const tree = domains.map((d) => ({
    id: d.id,
    name: en ? d.name_en || d.name : d.name,
    slug: d.slug,
    icon: d.icon,
    categories: categories
      .filter((c) => c.domain_id === d.id)
      .map((c) => ({
        id: c.id,
        name: en ? c.name_en || c.name : c.name,
        links: links
          .filter((l) => l.category_id === c.id)
          .map((l) => ({
            id: l.id,
            name: l.name,
            url: l.url,
            description: en ? l.description_en || l.description : l.description,
          })),
      })),
  }));

  await setJson(cacheKey, tree, 300);

  return tree;
}

export async function getNavLinkById(id: number, locale: Locale): Promise<NavLinkDetail | null> {
  const link = await prisma.navLink.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      url: true,
      description: true,
      description_en: true,
      details: true,
      details_en: true,
      nav_category: {
        select: {
          name: true,
          name_en: true,
          nav_domain: { select: { name: true, name_en: true } },
        },
      },
    },
  });
  if (!link) return null;

  const en = locale === "en";
  const category = link.nav_category;
  const domain = category.nav_domain;
  return {
    id: link.id,
    name: link.name,
    url: link.url,
    description: en ? link.description_en || link.description : link.description,
    details: (en ? link.details_en || link.details : link.details) ?? null,
    category: en ? category.name_en || category.name : category.name,
    domain: en ? domain.name_en || domain.name : domain.name,
  };
}

export async function getNavLastModified(): Promise<Date> {
  const [domains, categories, links] = await Promise.all([
    prisma.navDomain.aggregate({ _max: { updated_at: true } }),
    prisma.navCategory.aggregate({ _max: { updated_at: true } }),
    prisma.navLink.aggregate({ _max: { updated_at: true } }),
  ]);
  const values = [domains, categories, links]
    .map((result) => result._max.updated_at)
    .filter((value): value is Date => value !== null);
  return values.length > 0 ? new Date(Math.max(...values.map((value) => value.getTime()))) : new Date(0);
}

export async function clearNavCache() {
  await deleteKeys("nav:tree:v1", ...siteConfig.locales.map((locale) => `${CACHE_PREFIX}${locale}`));
}

export { prisma };
