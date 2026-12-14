import "server-only";

import { PrismaClient } from "@prisma/client";
import Redis from "ioredis";
import { siteConfig } from "@/config/site";
import type { Locale } from "@/config/site";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const prisma = globalForPrisma.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

const redis = new Redis({
  host: process.env.REDIS_HOST ?? "127.0.0.1",
  port: Number(process.env.REDIS_PORT ?? 6379),
  password: process.env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
  lazyConnect: true,
});

// Redis is a best-effort cache; a reset or outage must not surface as an unhandled error.
redis.on("error", () => {});

const CACHE_PREFIX = "nav:tree:v2:";
let redisReady: Promise<void> | null = null;

function readyRedis() {
  if (!redisReady) {
    redisReady = redis.connect().catch(() => {
      redis.disconnect();
    });
  }
  return redisReady;
}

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
  const cache = await readyRedis().then(async () => {
    try {
      return await redis.get(cacheKey);
    } catch {
      return null;
    }
  });

  if (cache) {
    try {
      return JSON.parse(cache) as NavDomain[];
    } catch {
      // fall through to the database
    }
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

  await readyRedis().then(async () => {
    try {
      await redis.set(cacheKey, JSON.stringify(tree), "EX", 300);
    } catch {
      // cache is best-effort; the database remains the source of truth
    }
  });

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
  await readyRedis().then(async () => {
    try {
      await redis.del("nav:tree:v1", ...siteConfig.locales.map((locale) => `${CACHE_PREFIX}${locale}`));
    } catch {
      // nothing to invalidate when Redis is down
    }
  });
}

export { prisma };
