export type ScanLocale = "en" | "zh";
import type { SiteType } from "./profiles.ts";
export type { SiteType } from "./profiles.ts";
export type Category = "technical" | "crawl" | "meta" | "content" | "schema" | "trust";
export type Discipline = "seo" | "geo" | "aeo";
export type CheckStatus = "pass" | "warn" | "fail" | "na";

export type RedirectHop = { url: string; status: number; ms: number };

export type NetworkInfo = {
  status: number;
  statusText: string;
  httpVersion: string;
  ttfbMs: number;
  totalMs: number;
  transferBytes: number;
  decodedBytes: number;
  headers: Record<string, string>;
  redirects: RedirectHop[];
};

export type RobotsFile = { url: string; status?: number; text?: string; error?: string };
export type SitemapFile = { url: string; status?: number; text?: string; error?: string; source?: "robots" | "default" };
export type LlmsFile = { url: string; status?: number; text?: string; error?: string };

export type ScanInput = {
  mode: "url" | "html";
  requestedUrl?: string;
  finalUrl?: string;
  baseUrl?: string;
  network?: NetworkInfo;
  html: string;
  robots?: RobotsFile;
  sitemap?: SitemapFile;
  llms?: LlmsFile;
  fetchedAt: string;
};

export type Heading = { level: number; text: string };
export type ImageInfo = {
  src: string;
  alt: string | null;
  width: string | null;
  height: string | null;
  loading: string | null;
};
export type LinkTag = { rel: string; href: string; hreflang: string | null };
export type RawAnchor = { href: string; text: string; rel: string };
export type Block = { tag: string; text: string; main: boolean };
export type JsonLdBlock = { raw: string; value?: unknown; error?: string; valid: boolean };
export type MicrodataInfo = { types: string[]; props: string[] };
export type ScriptInfo = {
  src: string | null;
  type: string;
  inHead: boolean;
  async: boolean;
  defer: boolean;
  inlineLength: number;
};
export type StylesheetInfo = { href: string; media: string; inHead: boolean };
export type RawMeta = { key: string; content: string };

export type ParsedPage = {
  doctype: string | null;
  htmlLang: string | null;
  title: string | null;
  titleCount: number;
  meta: RawMeta[];
  links: LinkTag[];
  anchors: RawAnchor[];
  headings: Heading[];
  blocks: Block[];
  images: ImageInfo[];
  scripts: ScriptInfo[];
  stylesheets: StylesheetInfo[];
  inlineStyleCount: number;
  jsonLd: JsonLdBlock[];
  microdata: MicrodataInfo;
  landmarks: Record<string, number>;
  tables: number;
  lists: number;
  iframes: number;
  videos: number;
  times: string[];
  metaAuthor: string | null;
  baseHref: string | null;
  visibleText: string;
};

export type CheckResult = {
  id: string;
  category: Category;
  disciplines: Discipline[];
  weight: number;
  status: CheckStatus;
  title: string;
  summary: string;
  advice?: string;
  evidence?: string[];
};

export type CategoryScore = {
  id: Category;
  score: number;
  weight: number;
  counts: Record<CheckStatus, number>;
};

export type TopFix = {
  id: string;
  category: Category;
  status: CheckStatus;
  title: string;
  summary: string;
  advice: string;
  impact: number;
};

export type BotResult = {
  key: string;
  ua: string;
  vendor: string;
  purpose: "search" | "user" | "training";
  allowed: boolean;
  rule: string;
  matchedAgent: string | null;
};

export type RobotsPreview = {
  status: string;
  groups: number;
  sitemaps: string[];
  googlebotAllowed: boolean | null;
  bots: BotResult[];
};

export type SitemapPreview = {
  found: boolean;
  url: string | null;
  urls: number;
  isIndex: boolean;
  listed: boolean | null;
  valid: boolean;
  source: string | null;
};

export type QaItem = { heading: string; answered: boolean; answer: string };

export type SchemaEntityView = {
  type: string;
  fields: string[];
  missingCore: string[];
  missingRecommended: string[];
  issues: string[];
};

export type Preview = {
  url: string | null;
  title: string | null;
  titleLength: number;
  description: string | null;
  descriptionLength: number;
  canonical: string | null;
  robotsMeta: string | null;
  viewport: string | null;
  lang: string | null;
  charset: string | null;
  keywords: string | null;
  hreflang: { lang: string; href: string }[];
  og: {
    title: string | null;
    description: string | null;
    image: string | null;
    url: string | null;
    type: string | null;
    siteName: string | null;
  };
  twitter: {
    card: string | null;
    title: string | null;
    description: string | null;
    image: string | null;
  };
  headings: Heading[];
  words: number;
  textRatio: number;
  readingEase: number | null;
  readingMode: "latin" | "cjk" | "none";
  questions: QaItem[];
  counts: {
    anchors: number;
    internal: number;
    external: number;
    genericAnchors: number;
    images: number;
    missingAlt: number;
    imagesWithDimensions: number;
    lazyImages: number;
    subheadings: number;
  };
  dates: { published: string | null; modified: string | null };
  schema: {
    blocks: { valid: boolean; error?: string; raw: string; types: string[] }[];
    types: string[];
    entities: SchemaEntityView[];
    microdataTypes: string[];
  };
  robots: RobotsPreview | null;
  sitemap: SitemapPreview | null;
  llms: { found: boolean; url: string | null; bytes: number };
  network: NetworkInfo | null;
  headers: { name: string; value: string }[];
  sources: { robotsUrl?: string; sitemapUrl?: string; llmsUrl?: string };
};

export type ScanReport = {
  version: 1;
  mode: "url" | "html";
  siteType: SiteType;
  detectedType: SiteType;
  locale: ScanLocale;
  url: string | null;
  scannedAt: string;
  fetchedAt: string;
  score: number;
  grade: string;
  categories: CategoryScore[];
  disciplines: { id: Discipline; score: number; applicable: number }[];
  checks: CheckResult[];
  topFixes: TopFix[];
  preview: Preview;
  counts: Record<CheckStatus, number>;
  applicable: number;
};

export type StoredScan = {
  url: string;
  siteType?: SiteType;
  ts: number;
  score: number;
  checks: Record<string, CheckStatus>;
};
