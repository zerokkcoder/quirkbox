import { fetchSourceText, MIN_SOURCE_CHARS } from "./source-text.ts";

export type HotSource =
  | "juejin"
  | "sspai"
  | "oschina"
  | "hn"
  | "github"
  | "showhn"
  | "techcrunch"
  | "ars"
  | "mittr";

export type HotTopic = {
  id: string;
  source: HotSource;
  title: string;
  url: string;
  discussionUrl?: string;
  summary: string;
  score: number;
  comments: number;
  publishedAt: string;
  category?: string;
};

export type HotCacheEntry = {
  fetchedAt: string;
  items: HotTopic[];
};

const HOT_LIMIT = 50;
const JUEJIN_LIMIT = 12;
const SSPAI_LIMIT = 10;
const OSCHINA_LIMIT = 10;
const HN_LIMIT = 15;
const GITHUB_LIMIT = 10;
const SHOW_HN_LIMIT = 8;
const FEED_LIMIT = 15;
const TIMEOUT_MS = 8000;
const BODY_CHECK_LIMIT = 40;
const BODY_CHECK_BATCH = 6;
const MAX_AGE_MS = 48 * 60 * 60 * 1000;

const FEEDS = {
  techcrunch: "https://techcrunch.com/feed/",
  ars: "https://feeds.arstechnica.com/arstechnica/index",
  mittr: "https://www.technologyreview.com/feed/",
} as const;

/** Minimum score per source; sources without a comparable score (RSS) rely on their own ranking. */
const MIN_HEAT: Partial<Record<HotSource, number>> = { hn: 50, showhn: 45, juejin: 500, sspai: 20 };

/** Categories each source may feed. A topic is kept only if one of them matches its keywords. */
const SOURCE_CATEGORIES: Record<HotSource, string[]> = {
  juejin: ["programming", "ai-apps"],
  sspai: ["side-hustle", "commentary", "tech-news"],
  oschina: ["open-source", "programming"],
  hn: ["tech-news", "commentary", "ai-apps", "programming", "side-hustle"],
  showhn: ["open-source", "ai-apps", "side-hustle"],
  github: ["open-source", "ai-apps"],
  techcrunch: ["tech-news", "commentary", "ai-apps", "side-hustle"],
  ars: ["tech-news", "commentary", "programming", "ai-apps"],
  mittr: ["ai-apps", "tech-news", "commentary"],
};

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  programming: ["编程", "开发", "架构", "性能", "框架", "数据库", "api", "rust", "python", "typescript", "golang", "kubernetes", "linux", "compiler", "database", "framework", "debug", "refactor"],
  "open-source": ["开源", "open source", "github", "repo", "library", "工具", "tool", "license"],
  "ai-apps": ["ai", "llm", "gpt", "claude", "gemini", "agent", "模型", "大模型", "推理", "token", "copilot", "chatbot"],
  "side-hustle": ["副业", "独立开发", "indie", "solo", "saas", "revenue", "变现", "一人公司", "bootstrap", "出海", "subscription", "startup"],
  commentary: ["争议", "监管", "裁员", "诉讼", "政策", "regulat", "lawsuit", "layoff", "ban", "backlash", "privacy", "隐私", "伦理", "ethic"],
  "tech-news": ["发布", "上线", "推出", "收购", "融资", "launch", "release", "announce", "acquire", "funding", "raises", "unveil", "ipo"],
};

type HnHit = {
  objectID?: string;
  title?: string;
  url?: string;
  points?: number;
  num_comments?: number;
  created_at?: string;
};

type JuejinRow = {
  content?: {
    content_id?: string;
    title?: string;
    brief?: string;
    ctime?: number;
  };
  content_counter?: {
    hot_rank?: number;
    like?: number;
    collect?: number;
    comment_count?: number;
  };
};

type SspaiRow = {
  id?: number;
  title?: string;
  summary?: string;
  like_count?: number;
  comment_count?: number;
  released_time?: number;
};

function cleanText(value: unknown, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

function httpUrl(value: unknown) {
  try {
    const url = new URL(String(value ?? ""));
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

function decodeXml(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function tagOf(block: string, tag: string) {
  const match = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i").exec(block);
  return match ? decodeXml(match[1]).trim() : "";
}

function stripHtml(value: string) {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function unixToIso(seconds: unknown) {
  const num = Number(seconds);
  if (!Number.isFinite(num) || num <= 0) return "";
  return new Date(num * 1000).toISOString();
}

/** Front-page stories come from Algolia; Ask/Show posts with no outbound URL fall back to the HN thread. */
export function normalizeHn(hits: HnHit[], source: "hn" | "showhn" = "hn"): HotTopic[] {
  return hits.flatMap((hit) => {
    const title = cleanText(hit.title, 300);
    const discussionUrl = httpUrl(`https://news.ycombinator.com/item?id=${hit.objectID ?? ""}`);
    const url = httpUrl(hit.url) || discussionUrl;
    if (!title || !hit.objectID || !url) return [];
    return [
      {
        id: `${source}-${hit.objectID}`,
        source,
        title,
        url,
        discussionUrl,
        summary: "",
        score: Number(hit.points) || 0,
        comments: Number(hit.num_comments) || 0,
        publishedAt: cleanText(hit.created_at, 40),
      },
    ];
  });
}

export function normalizeJuejin(rows: JuejinRow[]): HotTopic[] {
  return rows.flatMap((row) => {
    const id = cleanText(row.content?.content_id, 40);
    const title = cleanText(row.content?.title, 300);
    const url = id ? `https://juejin.cn/post/${id}` : "";
    if (!id || !title || !url) return [];
    const counter = row.content_counter;
    const score =
      Number(counter?.hot_rank) ||
      (Number(counter?.like) || 0) + (Number(counter?.collect) || 0);
    return [
      {
        id: `juejin-${id}`,
        source: "juejin" as const,
        title,
        url,
        summary: cleanText(row.content?.brief, 300),
        score,
        comments: Number(counter?.comment_count) || 0,
        publishedAt: unixToIso(row.content?.ctime),
      },
    ];
  });
}

export function normalizeSspai(rows: SspaiRow[]): HotTopic[] {
  const items = rows.flatMap((row) => {
    const id = Number(row.id);
    const title = cleanText(row.title, 300);
    const url = id > 0 ? `https://sspai.com/post/${id}` : "";
    if (!id || !title || !url) return [];
    const summary = cleanText(
      String(row.summary ?? "")
        .replace(/^>.*$/gm, "")
        .replace(/下载少数派客户端[^\n]*/g, ""),
      300
    );
    return [
      {
        id: `sspai-${id}`,
        source: "sspai" as const,
        title,
        url,
        summary,
        score: Number(row.like_count) || 0,
        comments: Number(row.comment_count) || 0,
        publishedAt: unixToIso(row.released_time),
      },
    ];
  });
  items.sort((a, b) => b.score + b.comments * 2 - (a.score + a.comments * 2));
  return items;
}

export function parseGithubRss(xml: string, limit = GITHUB_LIMIT): HotTopic[] {
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
  return blocks
    .flatMap((block, index) => {
      const title = cleanText(tagOf(block, "title"), 300);
      const url = httpUrl(tagOf(block, "link"));
      if (!title || !url) return [];
      const description = tagOf(block, "description");
      const firstParagraph = /<p[^>]*>([\s\S]*?)<\/p>/i.exec(description)?.[1] ?? "";
      const summary = cleanText(stripHtml(firstParagraph), 300);
      return [
        {
          id: `github-${index}-${url}`,
          source: "github" as const,
          title,
          url,
          summary,
          score: 0,
          comments: 0,
          publishedAt: cleanText(tagOf(block, "pubDate"), 40),
        },
      ];
    })
    .slice(0, limit);
}

export function parseRssItems(xml: string, source: HotSource, limit = FEED_LIMIT): HotTopic[] {
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
  return blocks
    .flatMap((block, index) => {
      const title = cleanText(tagOf(block, "title"), 300);
      const url = httpUrl(tagOf(block, "link"));
      if (!title || !url) return [];
      const summary = cleanText(stripHtml(tagOf(block, "description")), 300);
      return [
        {
          id: `${source}-${index}-${url}`,
          source,
          title,
          url,
          summary,
          score: 0,
          comments: 0,
          publishedAt: cleanText(tagOf(block, "pubDate"), 40),
        },
      ];
    })
    .slice(0, limit);
}

export function parseOschinaRss(xml: string, limit = OSCHINA_LIMIT): HotTopic[] {
  return parseRssItems(xml, "oschina", limit);
}

/** Drops tracking params and trailing slashes so the same story is not listed twice. */
export function canonicalUrl(value: string) {
  try {
    const url = new URL(value);
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (key.startsWith("utm_") || key === "ref" || key === "source") url.searchParams.delete(key);
    }
    const path = url.pathname.replace(/\/+$/, "");
    return `${url.host}${path}${url.search}`.toLowerCase();
  } catch {
    return value.trim().toLowerCase();
  }
}

/** Round-robin across sources so no single feed floods the list. */
export function pickTopics(groups: HotTopic[][], limit = HOT_LIMIT): HotTopic[] {
  const seen = new Set<string>();
  const cursors = groups.map(() => 0);
  const picked: HotTopic[] = [];

  while (picked.length < limit) {
    let progressed = false;
    for (let group = 0; group < groups.length && picked.length < limit; group += 1) {
      const list = groups[group];
      while (cursors[group] < list.length) {
        const item = list[cursors[group]];
        cursors[group] += 1;
        const key = canonicalUrl(item.url);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        picked.push(item);
        progressed = true;
        break;
      }
    }
    if (!progressed) break;
  }

  return picked;
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; StarRudder/1.0)" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`GET ${url} -> ${response.status}`);
  return (await response.json()) as T;
}

async function fetchJuejin() {
  const payload = await fetchJson<{ data?: JuejinRow[] }>(
    "https://api.juejin.cn/content_api/v1/content/article_rank?category_id=1&type=hot"
  );
  return normalizeJuejin(payload.data ?? []).slice(0, JUEJIN_LIMIT);
}

async function fetchSspai() {
  const payload = await fetchJson<{ data?: SspaiRow[] }>(
    "https://sspai.com/api/v1/article/index/page/get?limit=25&offset=0&created_at=0"
  );
  return normalizeSspai(payload.data ?? []).slice(0, SSPAI_LIMIT);
}

async function fetchOschina() {
  const response = await fetch("https://www.oschina.net/news/rss", {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "user-agent": "Mozilla/5.0 (compatible; StarRudder/1.0)" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`GET oschina -> ${response.status}`);
  return parseOschinaRss(await response.text(), OSCHINA_LIMIT);
}

/** High-signal HN: 48h debated stories ranked by points + comments, with front_page fallback. */
async function fetchHnDebated() {
  const since = Math.floor(Date.now() / 1000) - 86400 * 2;
  const [debated, front] = await Promise.all([
    fetchJson<{ hits?: HnHit[] }>(
      `https://hn.algolia.com/api/v1/search?tags=story&numericFilters=created_at_i>${since},points>120,num_comments>50&hitsPerPage=${HN_LIMIT}`
    ).catch(() => ({ hits: [] })),
    fetchJson<{ hits?: HnHit[] }>(
      `https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=${HN_LIMIT}`
    ).catch(() => ({ hits: [] })),
  ]);
  const combined = [...normalizeHn(debated.hits ?? [], "hn"), ...normalizeHn(front.hits ?? [], "hn")];
  combined.sort((a, b) => b.score + b.comments * 2 - (a.score + a.comments * 2));
  return combined.slice(0, HN_LIMIT);
}

async function fetchShowHn() {
  const since = Math.floor(Date.now() / 1000) - 86400 * 5;
  const payload = await fetchJson<{ hits?: HnHit[] }>(
    `https://hn.algolia.com/api/v1/search?tags=show_hn&numericFilters=created_at_i>${since},points>45&hitsPerPage=${SHOW_HN_LIMIT}`
  );
  return normalizeHn(payload.hits ?? [], "showhn").slice(0, SHOW_HN_LIMIT);
}

async function fetchGithubTrending() {
  const response = await fetch("https://mshibanami.github.io/GitHubTrendingRSS/daily/all.xml", {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`GET github trending -> ${response.status}`);
  return parseGithubRss(await response.text());
}

async function fetchFeed(source: keyof typeof FEEDS) {
  const response = await fetch(FEEDS[source], {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "user-agent": "Mozilla/5.0 (compatible; StarRudder/1.0)" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`GET ${source} -> ${response.status}`);
  return parseRssItems(await response.text(), source);
}

async function safe(source: () => Promise<HotTopic[]>) {
  try {
    return await source();
  } catch {
    return [];
  }
}

function hasKeyword(text: string, keyword: string) {
  if (!/^[a-z0-9 ]+$/.test(keyword)) return text.includes(keyword);
  return new RegExp(`(^|[^a-z0-9])${keyword}([^a-z0-9]|$)`).test(text);
}

/** Keeps fresh, high-heat topics whose title or summary matches a category their source can feed. */
export function qualify(items: HotTopic[], now = Date.now()): HotTopic[] {
  return items.flatMap((item) => {
    const time = Date.parse(item.publishedAt);
    if (!Number.isFinite(time) || now - time > MAX_AGE_MS) return [];
    if (item.score < (MIN_HEAT[item.source] ?? 0)) return [];
    const text = `${item.title} ${item.summary}`.toLowerCase();
    const category = SOURCE_CATEGORIES[item.source].find((slug) =>
      CATEGORY_KEYWORDS[slug].some((keyword) => hasKeyword(text, keyword))
    );
    return category ? [{ ...item, category }] : [];
  });
}

/** Only a topic whose article text can be read enters the list, so the editor always has material. */
async function withSourceText(candidates: HotTopic[]) {
  const picked: HotTopic[] = [];
  for (let start = 0; start < candidates.length && picked.length < HOT_LIMIT; start += BODY_CHECK_BATCH) {
    const batch = candidates.slice(start, start + BODY_CHECK_BATCH);
    const texts = await Promise.all(batch.map((item) => fetchSourceText(item.url)));
    batch.forEach((item, index) => {
      if (texts[index].length >= MIN_SOURCE_CHARS && picked.length < HOT_LIMIT) picked.push(item);
    });
  }
  return picked;
}

export async function fetchHotTopics(): Promise<HotTopic[]> {
  const groups = await Promise.all([
    safe(fetchJuejin),
    safe(fetchHnDebated),
    safe(fetchGithubTrending),
    safe(fetchSspai),
    safe(fetchOschina),
    safe(fetchShowHn),
    safe(() => fetchFeed("techcrunch")),
    safe(() => fetchFeed("ars")),
    safe(() => fetchFeed("mittr")),
  ]);

  return withSourceText(pickTopics(groups.map((group) => qualify(group)), BODY_CHECK_LIMIT));
}
