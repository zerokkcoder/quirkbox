import { NextRequest, NextResponse } from "next/server";
import { fetchHotTopics, type HotCacheEntry, type HotTopic } from "@/features/articles/lib/hot-topics";
import { isAuthenticated } from "@/lib/nav/auth";
import { prisma } from "@/lib/nav/db";
import { getJson, setJson } from "@/lib/redis";

const CACHE_TTL_SECONDS = 60 * 60 * 24;
const REFRESH_COOLDOWN_MS = 10 * 60 * 1000;
const memory = new Map<string, HotCacheEntry>();

// "Today" follows the audience time zone, not the server's.
function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

function cacheKey(date: string) {
  return `hot:topics:v3:${date}`;
}

async function markUsed(entry: HotCacheEntry, date: string, refreshed: boolean, stale = false) {
  let used = new Set<string>();
  try {
    const rows = await prisma.article.findMany({
      where: { source_url: { in: entry.items.map((item) => item.url) } },
      select: { source_url: true },
      distinct: ["source_url"],
    });
    used = new Set(rows.map((row) => row.source_url));
  } catch {
    // the article table is optional for rendering the hot list
  }

  return NextResponse.json({
    date,
    fetchedAt: entry.fetchedAt,
    refreshed,
    stale,
    items: entry.items.map((item) => ({ ...item, used: used.has(item.url) })),
  });
}

function remember(key: string, entry: HotCacheEntry) {
  for (const existing of memory.keys()) {
    if (existing !== key) memory.delete(existing);
  }
  memory.set(key, entry);
}

export async function GET(request: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const date = today();
  const key = cacheKey(date);
  const cached = (await getJson<HotCacheEntry>(key)) ?? memory.get(key) ?? null;
  const wantsRefresh = request.nextUrl.searchParams.get("refresh") === "1";
  const recentlyFetched =
    cached !== null && Date.now() - new Date(cached.fetchedAt).getTime() < REFRESH_COOLDOWN_MS;

  if (cached && (!wantsRefresh || recentlyFetched)) {
    return markUsed(cached, date, false);
  }

  try {
    const items: HotTopic[] = await fetchHotTopics();
    if (items.length === 0) throw new Error("No hot topics available");
    const entry: HotCacheEntry = { fetchedAt: new Date().toISOString(), items };
    await setJson(key, entry, CACHE_TTL_SECONDS);
    remember(key, entry);
    return markUsed(entry, date, true);
  } catch {
    if (cached) return markUsed(cached, date, false, true);
    return NextResponse.json({ error: "Hot topics unavailable" }, { status: 502 });
  }
}
