import "server-only";

import mysql from "mysql2/promise";
import Redis from "ioredis";
import { siteConfig } from "@/config/site";
import type { Locale } from "@/config/site";

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST ?? "127.0.0.1",
  port: Number(process.env.MYSQL_PORT ?? 3306),
  user: process.env.MYSQL_USER ?? "star_rudder",
  password: process.env.MYSQL_PASSWORD ?? "star_rudder",
  database: process.env.MYSQL_DATABASE ?? "star_rudder",
  waitForConnections: true,
  connectionLimit: 10,
});

const redis = new Redis({
  host: process.env.REDIS_HOST ?? "127.0.0.1",
  port: Number(process.env.REDIS_PORT ?? 6379),
  password: process.env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
  lazyConnect: true,
});

const CACHE_PREFIX = "nav:tree:v2:";
let redisReady: Promise<void> | null = null;

function pickText(alias: string, column: string, suffix: string) {
  return `COALESCE(NULLIF(${alias}.${column}${suffix}, ''), ${alias}.${column})`;
}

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

  const suffix = locale === "en" ? "_en" : "";
  const [domains] = await pool.query(
    `SELECT d.id, ${pickText("d", "name", suffix)} AS name, d.slug, d.icon
     FROM nav_domains d ORDER BY d.sort_order, d.id`
  );
  const [categories] = await pool.query(
    `SELECT c.id, c.domain_id, ${pickText("c", "name", suffix)} AS name
     FROM nav_categories c ORDER BY c.sort_order, c.id`
  );
  const [links] = await pool.query(
    `SELECT l.id, l.category_id, l.name, l.url,
       ${pickText("l", "description", suffix)} AS description
     FROM nav_links l
     ORDER BY l.pinned DESC, l.click_count DESC, l.sort_order, l.id`
  );

  type CategoryRow = { id: number; domain_id: number; name: string };
  type LinkRow = { id: number; category_id: number; name: string; url: string; description: string };

  const tree = (domains as Pick<NavDomain, "id" | "name" | "slug" | "icon">[]).map((d) => ({
    ...d,
    categories: (categories as CategoryRow[])
      .filter((c) => c.domain_id === d.id)
      .map((c) => ({
        id: c.id,
        name: c.name,
        links: (links as LinkRow[])
          .filter((l) => l.category_id === c.id)
          .map((l) => ({ id: l.id, name: l.name, url: l.url, description: l.description })),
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
  const suffix = locale === "en" ? "_en" : "";
  const [rows] = await pool.query(
    `SELECT l.id, l.name, l.url,
       ${pickText("l", "description", suffix)} AS description,
       ${pickText("l", "details", suffix)} AS details,
       ${pickText("c", "name", suffix)} AS category,
       ${pickText("d", "name", suffix)} AS domain
     FROM nav_links l
     JOIN nav_categories c ON c.id = l.category_id
     JOIN nav_domains d ON d.id = c.domain_id
     WHERE l.id = ?`,
    [id]
  );
  return ((rows as NavLinkDetail[])[0] ?? null);
}

export async function getNavLastModified(): Promise<Date> {
  const [rows] = await pool.query(
    `SELECT MAX(updated_at) AS last_modified FROM (
       SELECT MAX(updated_at) AS updated_at FROM nav_domains
       UNION ALL SELECT MAX(updated_at) FROM nav_categories
       UNION ALL SELECT MAX(updated_at) FROM nav_links
     ) AS t`
  );
  const value = (rows as { last_modified: Date | null }[])[0]?.last_modified;
  return value ?? new Date(0);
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

export { pool };
