import { parseHtml } from "./parse.ts";
import { crawlers, parseRobots, resolveRobots, type ParsedRobots } from "./robots.ts";
import { entityOfType, extractSchema, schemaTypeSets, type SchemaEntity } from "./schema.ts";
import type {
  Block,
  BotResult,
  Category,
  CategoryScore,
  CheckResult,
  CheckStatus,
  Discipline,
  Preview,
  QaItem,
  ScanInput,
  ScanLocale,
  ScanReport,
  SchemaEntityView,
  TopFix,
} from "./types.ts";

import { categoryOrder, detectType, weightsFor, type Selection } from "./profiles.ts";

const cjkChars = /[\u3400-\u9fff\uf900-\ufaff]/g;

function charLen(value: string) {
  return [...value].length;
}

function countWords(value: string) {
  const cjk = (value.match(cjkChars) || []).length;
  const latin = (value.replace(cjkChars, " ").match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length;
  return cjk + latin;
}

function readability(text: string): { mode: "latin" | "cjk" | "none"; value: number | null } {
  const cjk = (text.match(cjkChars) || []).length;
  const latinText = text.replace(cjkChars, " ");
  const latinWords = latinText.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || [];
  if (cjk > latinWords.length * 2 && cjk >= 40) {
    const sentences = Math.max(1, text.split(/[。！？!?]+/).filter((part) => part.trim().length > 0).length);
    return { mode: "cjk", value: Math.round((cjk / sentences) * 10) / 10 };
  }
  if (latinWords.length < 40 && cjk < 40) return { mode: "none", value: null };
  if (latinWords.length < 25) {
    const sentences = Math.max(1, text.split(/[。！？!?]+/).filter((part) => part.trim().length > 0).length);
    return { mode: "cjk", value: Math.round((cjk / sentences) * 10) / 10 };
  }
  const sentences = Math.max(1, (latinText.match(/[.!?]+(?:\s|$)/g) || []).length);
  const syllables = latinWords.reduce((sum, word) => sum + Math.max(1, (word.toLowerCase().match(/[aeiouy]+/g) || []).length), 0);
  const score = 206.835 - 1.015 * (latinWords.length / sentences) - 84.6 * (syllables / latinWords.length);
  return { mode: "latin", value: Math.max(0, Math.min(100, Math.round(score))) };
}

function isQuestion(text: string) {
  const trimmed = text.trim();
  if (/[?？]\s*$/.test(trimmed)) return true;
  if (/^(how|what|why|when|where|who|which|can|could|do|does|did|is|are|should|will|would|may|might|must)\b/i.test(trimmed)) return true;
  return /(如何|怎么|怎样|为什么|为何|什么|哪些|哪个|哪里|多少|是否|能否|可以|吗[？?]?\s*$|呢[？?]?\s*$)/.test(trimmed);
}

function normalizeUrlKey(url: URL) {
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  return `${url.protocol}//${url.host.toLowerCase()}${path}${url.search}`;
}

function tryUrl(value: string | null | undefined, base?: URL | null): URL | null {
  if (!value) return null;
  try {
    const url = base ? new URL(value, base) : new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

function parseSitemap(text: string) {
  const clean = text.trim();
  const isIndex = /<sitemapindex\b/i.test(clean);
  const isUrlset = /<urlset\b/i.test(clean);
  const locs = [...clean.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((match) => match[1].trim());
  return { isIndex, valid: isIndex || isUrlset, locs };
}

function parseIsoDate(value: string | undefined | null): string | null {
  if (!value) return null;
  const time = Date.parse(value.trim());
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function scoreCheck(check: CheckResult) {
  return check.status === "pass" ? 1 : check.status === "warn" ? 0.5 : 0;
}

function gradeFor(score: number) {
  if (score >= 90) return "A+";
  if (score >= 80) return "A";
  if (score >= 70) return "B";
  if (score >= 60) return "C";
  if (score >= 45) return "D";
  return "F";
}

const genericAnchors = new Set([
  "click here", "here", "read more", "more", "learn more", "this", "link", "see more",
  "点击这里", "点击", "这里", "更多", "了解更多", "阅读更多", "详情", "查看",
]);

const socialHosts = [
  "linkedin.com", "x.com", "twitter.com", "facebook.com", "instagram.com", "youtube.com", "youtu.be",
  "github.com", "tiktok.com", "pinterest.com", "threads.net", "weibo.com", "reddit.com", "medium.com",
];

const trustPatterns = {
  privacy: /privacy|privacybeleid|datenschutz|隐私|隱私|私隐/,
  terms: /terms|conditions|voorwaarden|条款|條款|服务协议|服務協議|使用条款/,
  about: /about|over-ons|over ons|关于|關於|公司介绍|關於我們|关于我们/,
  contact: /contact|contacteer|联系|聯繫|联络/,
};

/** Run every check and build a localized report. Pure: safe in browser and Node. */
export function analyze(input: ScanInput, options: { locale?: ScanLocale; siteType?: Selection; now?: number } = {}): ScanReport {
  const locale: ScanLocale = options.locale === "zh" ? "zh" : "en";

  const now = options.now ?? Date.now();
  const L = (en: string, zh: string) => (locale === "zh" ? zh : en);

  const page = parseHtml(input.html);
  const schema = extractSchema(page.jsonLd, page.microdata);
  const rawEntities = schema.rawEntities;
  const microdataTypes = page.microdata.types;
  const net = input.network ?? null;
  const robotsInfo = input.robots;
  const sitemapInfo = input.sitemap;
  const llmsInfo = input.llms;

  const title = page.title?.trim() || null;
  const titleLen = title ? charLen(title) : 0;
  const metaList = (key: string) => page.meta.filter((meta) => meta.key === key).map((meta) => meta.content.trim()).filter(Boolean);
  const metaOne = (key: string) => metaList(key)[0] ?? null;
  const description = metaOne("description");
  const descriptionLen = description ? charLen(description) : 0;
  const canonicalLinks = page.links.filter((link) => link.rel.split(/\s+/).includes("canonical")).map((link) => link.href.trim()).filter(Boolean);
  const canonicalRaw = canonicalLinks[0] ?? null;
  const hreflangLinks = page.links
    .filter((link) => link.rel.split(/\s+/).includes("alternate") && link.hreflang)
    .map((link) => ({ lang: (link.hreflang || "").trim(), href: link.href.trim() }));
  const header = (name: string) => net?.headers[name.toLowerCase()] ?? null;

  let base: URL | null = input.mode === "url" ? tryUrl(input.finalUrl) ?? tryUrl(input.requestedUrl) : tryUrl(input.baseUrl);
  if (page.baseHref) base = tryUrl(page.baseHref, base) ?? base;
  if (!base) base = tryUrl(canonicalRaw);
  const detectedType = detectType(page, schema.types, base?.pathname ?? "");
  const siteType = options.siteType && options.siteType !== "auto" ? options.siteType : detectedType;
  const categoryWeights = weightsFor(siteType);
  const editorial = siteType === "content" || siteType === "news";
  const utility = siteType === "directory" || siteType === "tool" || siteType === "saas";
  const knownHost = base ? base.hostname.toLowerCase().replace(/^www\./, "") : null;
  const robotsPath = base ? base.pathname + base.search : "/";

  const headings = page.headings;
  const h1s = headings.filter((heading) => heading.level === 1);
  const subheadings = headings.filter((heading) => heading.level === 2 || heading.level === 3).length;

  // Link analysis
  let internal = 0;
  let external = 0;
  let generic = 0;
  let socialCount = 0;
  let hasMailto = false;
  let hasTel = false;
  let privacyLink = false;
  let termsLink = false;
  let aboutLink = false;
  let contactLink = false;
  let relAuthor = false;
  for (const anchor of page.anchors) {
    const href = anchor.href.trim();
    const lowerHref = href.toLowerCase();
    const textLower = anchor.text.trim().toLowerCase();
    const rel = anchor.rel.toLowerCase();
    if (rel.includes("author")) relAuthor = true;
    if (lowerHref.startsWith("mailto:")) hasMailto = true;
    if (lowerHref.startsWith("tel:")) hasTel = true;
    const haystack = `${lowerHref} ${textLower}`;
    if (trustPatterns.privacy.test(haystack)) privacyLink = true;
    if (trustPatterns.terms.test(haystack)) termsLink = true;
    if (trustPatterns.about.test(haystack)) aboutLink = true;
    if (trustPatterns.contact.test(haystack)) contactLink = true;

    if (!href) {
      if (!anchor.text) generic++;
      continue;
    }
    if (href.startsWith("#") || lowerHref.startsWith("javascript:")) continue;
    if (lowerHref.startsWith("mailto:") || lowerHref.startsWith("tel:")) continue;

    const isAbsolute = /^https?:\/\//i.test(href);
    let url: URL | null = null;
    if (isAbsolute) url = tryUrl(href);
    else if (base) url = tryUrl(href, base);
    if (!url) {
      if (!/^[a-z][a-z0-9+.-]*:/i.test(href)) internal++;
      continue;
    }
    const resolvedHost = url.hostname.toLowerCase().replace(/^www\./, "");
    const isExternal = knownHost ? resolvedHost !== knownHost : isAbsolute;
    if (isExternal) {
      external++;
      if (socialHosts.some((host) => resolvedHost === host || resolvedHost.endsWith("." + host))) socialCount++;
    } else {
      internal++;
    }
    if (!anchor.text || genericAnchors.has(textLower)) generic++;
  }

  // Images and text stats
  const images = page.images;
  const missingAlt = images.filter((img) => img.alt === null).length;
  const imagesWithDimensions = images.filter((img) => img.width && img.height).length;
  const words = countWords(page.visibleText);
  const htmlLength = Math.max(1, input.html.length);
  const textRatio = page.visibleText.length / htmlLength;
  const read = readability(page.visibleText);

  // Question headings and direct answers
  const questions: QaItem[] = [];
  for (let index = 0; index < page.blocks.length; index++) {
    const block = page.blocks[index];
    if (!/^h[2-6]$/.test(block.tag) || !isQuestion(block.text)) continue;
    let answer = "";
    for (let next = index + 1; next < page.blocks.length; next++) {
      if (/^h[1-6]$/.test(page.blocks[next].tag)) break;
      answer = page.blocks[next].text;
      break;
    }
    questions.push({ heading: block.text, answered: answer.length >= 20 && countWords(answer) <= 180, answer });
  }
  const answeredQuestions = questions.filter((question) => question.answered).length;

  const mainBlocks: Block[] = page.blocks.some((block) => block.main) ? page.blocks.filter((block) => block.main) : page.blocks;
  let leadAnswer = "";
  const h1Index = mainBlocks.findIndex((block) => block.tag === "h1");
  for (let index = h1Index + 1; index < mainBlocks.length; index++) {
    if (!/^h[1-6]$/.test(mainBlocks[index].tag)) {
      leadAnswer = mainBlocks[index].text;
      break;
    }
  }
  if (!leadAnswer) {
    const first = mainBlocks.find((block) => !/^h[1-6]$/.test(block.tag) && block.text.length >= 30);
    leadAnswer = first?.text ?? "";
  }

  // Dates
  const publishedCandidates = [metaOne("article:published_time"), metaOne("datepublished"), metaOne("date"), ...page.times]
    .map((value) => parseIsoDate(value))
    .filter((value): value is string => Boolean(value));
  const modifiedCandidates = [metaOne("article:modified_time"), metaOne("og:updated_time"), metaOne("datemodified"), metaOne("last-modified"), ...page.times]
    .map((value) => parseIsoDate(value))
    .filter((value): value is string => Boolean(value));
  for (const entity of rawEntities) {
    const publishedDate = parseIsoDate(typeof entity.data.datePublished === "string" ? entity.data.datePublished : null);
    const modifiedDate = parseIsoDate(typeof entity.data.dateModified === "string" ? entity.data.dateModified : null);
    if (publishedDate) publishedCandidates.push(publishedDate);
    if (modifiedDate) modifiedCandidates.push(modifiedDate);
  }
  const published = publishedCandidates.sort()[0] ?? null;
  const modified = modifiedCandidates.sort().at(-1) ?? null;
  const latestDate = [published, modified].filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;

  // Robots.txt
  let robotsParsed: ParsedRobots | null = null;
  const robotsHasFile = Boolean(robotsInfo && robotsInfo.status && robotsInfo.status >= 200 && robotsInfo.status < 300 && robotsInfo.text);
  if (robotsHasFile && robotsInfo?.text) {
    const parsed = parseRobots(robotsInfo.text);
    if (!parsed.html) robotsParsed = parsed;
  }
  const resolveBot = (ua: string) => (robotsParsed ? resolveRobots(robotsParsed, ua, robotsPath) : { allowed: true, rule: "", matchedAgent: null });
  const rulesKnown = Boolean(robotsParsed) || robotsInfo?.status === 404 || robotsInfo?.status === 410;
  const unknownRules = L("Could not verify robots.txt rules.", "无法确认 robots.txt 的规则。");
  const botResults: BotResult[] = !rulesKnown ? [] : crawlers.map((bot) => {
    const verdict = resolveBot(bot.ua);
    return {
      key: bot.key,
      ua: bot.ua,
      vendor: bot.vendor,
      purpose: bot.purpose,
      allowed: verdict.allowed,
      rule: verdict.rule || (robotsParsed ? "Allow: / (default)" : "No robots.txt"),
      matchedAgent: verdict.matchedAgent,
    };
  });
  const aiAnswerKeys = ["oai-searchbot", "perplexitybot", "claude-searchbot", "chatgpt-user", "perplexity-user", "claude-user", "amazonbot"];
  const answerBots = botResults.filter((bot) => aiAnswerKeys.includes(bot.key));
  const blockedAnswerBots = answerBots.filter((bot) => !bot.allowed).map((bot) => bot.ua);
  const googlebotVerdict = resolveBot("Googlebot");
  const wildcardVerdict = resolveBot("*");

  // Sitemap and llms.txt
  let sitemapParsed: ReturnType<typeof parseSitemap> | null = null;
  const sitemapOk = Boolean(sitemapInfo && sitemapInfo.status && sitemapInfo.status >= 200 && sitemapInfo.status < 300 && sitemapInfo.text);
  if (sitemapOk && sitemapInfo?.text) {
    const parsed = parseSitemap(sitemapInfo.text);
    if (parsed.valid) sitemapParsed = parsed;
  }
  let sitemapListed: boolean | null = null;
  if (sitemapParsed && !sitemapParsed.isIndex && base) {
    const targetKey = normalizeUrlKey(base);
    sitemapListed = sitemapParsed.locs.some((loc) => {
      const url = tryUrl(loc);
      return url ? normalizeUrlKey(url) === targetKey : false;
    });
  }
  const llmsFound = Boolean(llmsInfo && llmsInfo.status && llmsInfo.status >= 200 && llmsInfo.status < 300 && llmsInfo.text && !/^\s*<(?:!doctype|html)/i.test(llmsInfo.text));

  // Schema entities
  const orgs = entityOfType(rawEntities, [...schemaTypeSets.organizationTypes]);
  const localEntities = entityOfType(rawEntities, [...schemaTypeSets.localBusinessTypes]);
  const articles = entityOfType(rawEntities, [...schemaTypeSets.articleTypes]);
  const faqs = entityOfType(rawEntities, ["FAQPage"]);
  const breadcrumbs = entityOfType(rawEntities, ["BreadcrumbList"]);
  const websites = entityOfType(rawEntities, ["WebSite"]);
  const products = entityOfType(rawEntities, ["Product"]);
  const howtos = entityOfType(rawEntities, ["HowTo"]);
  const videos = entityOfType(rawEntities, ["VideoObject"]);
  const ratingEntities = entityOfType(rawEntities, ["AggregateRating", "Review"]);
  const pickBest = (entities: SchemaEntity[]) =>
    [...entities].sort((a, b) => a.missingCore.length + a.issues.length - (b.missingCore.length + b.issues.length))[0] ?? null;
  const bestOrg = pickBest(orgs);
  const bestLocal = pickBest(localEntities);
  const bestArticle = pickBest(articles);
  const bestFaq = pickBest(faqs);
  const bestBreadcrumb = pickBest(breadcrumbs);
  const bestWebsite = pickBest(websites);
  const bestProduct = pickBest(products);
  const bestHowto = pickBest(howtos);
  const bestVideo = pickBest(videos);
  const sameAsLinks: string[] = [];
  for (const entity of [...orgs, ...entityOfType(rawEntities, ["Person"])]) {
    const value = entity.data.sameAs;
    const list = Array.isArray(value) ? value : value ? [value] : [];
    for (const item of list) {
      if (typeof item === "string" && /^https?:\/\//i.test(item) && !sameAsLinks.includes(item)) sameAsLinks.push(item);
    }
  }

  // Headers, social tags, canonical
  const headerPairs = net ? Object.entries(net.headers).map(([name, value]) => ({ name, value })) : [];
  const frameProtected = Boolean(header("x-frame-options") || (header("content-security-policy") || "").includes("frame-ancestors"));
  const securityCore = [header("content-security-policy"), header("x-content-type-options"), header("referrer-policy"), frameProtected ? "yes" : null].filter(Boolean).length;
  const og = {
    title: metaOne("og:title"),
    description: metaOne("og:description"),
    image: metaOne("og:image"),
    url: metaOne("og:url"),
    type: metaOne("og:type"),
    siteName: metaOne("og:site_name"),
  };
  const twitter = {
    card: metaOne("twitter:card"),
    title: metaOne("twitter:title"),
    description: metaOne("twitter:description"),
    image: metaOne("twitter:image") ?? metaOne("twitter:image:src"),
  };
  const canonicalResolved = canonicalRaw ? tryUrl(canonicalRaw, base) : null;
  const canonicalSelf = canonicalResolved && base ? normalizeUrlKey(canonicalResolved) === normalizeUrlKey(base) : null;
  const robotsMetaDirectives = [
    ...metaList("robots"),
    ...metaList("googlebot"),
    ...metaList("bingbot"),
    ...(header("x-robots-tag") ? [header("x-robots-tag") as string] : []),
  ];
  const robotsMetaTokens = robotsMetaDirectives.join(",").toLowerCase().split(/[,\s]+/).filter(Boolean);

  // ======================= CHECKS =======================
  const checks: CheckResult[] = [];
  const add = (
    id: string,
    category: Category,
    weight: number,
    disciplines: Discipline[],
    status: CheckStatus,
    title: string,
    summary: string,
    advice?: string,
    evidence?: string[]
  ) => {
    if ((utility && ["word-count","reading-ease","text-ratio","content-freshness","media"].includes(id)) ||
        (siteType === "directory" && id === "question-answers" && !questions.length) ||
        (id === "faq-schema" && !bestFaq && !questions.length)) {
      status = "na";
      summary = L("Not required for this page.", "此页面无需满足该项。");
      advice = undefined;
    }
    checks.push({ id, category, weight, disciplines, status, title, summary, advice, evidence: evidence && evidence.length ? evidence : undefined });
  };
  const liveOnly = L("Only available for live URL scans.", "仅在实时 URL 扫描时检测。");
  const seo: Discipline[] = ["seo"];
  const geo: Discipline[] = ["geo"];
  const allDisc: Discipline[] = ["seo", "geo", "aeo"];

  // --- Technical ---
  add("doctype", "technical", 1, seo, page.doctype === "html" ? "pass" : "warn", L("HTML5 doctype", "HTML5 文档类型"),
    page.doctype === "html" ? L("<!doctype html> is declared.", "已声明 <!doctype html>。") : L("No HTML5 doctype found; browsers may use quirks mode.", "未找到 HTML5 doctype，浏览器可能进入怪异模式。"),
    page.doctype === "html" ? undefined : L("Add <!doctype html> as the first line of the document.", "在文档第一行添加 <!doctype html>。"));

  if (!net) {
    add("http-status", "technical", 2, seo, "na", L("HTTP status", "HTTP 状态"), liveOnly);
    add("https", "technical", 2, seo, "na", L("HTTPS", "HTTPS 加密"), liveOnly);
    add("hsts", "technical", 1, seo, "na", L("HSTS header", "HSTS 响应头"), liveOnly);
    add("ttfb", "technical", 2, seo, "na", L("Server response time (TTFB)", "服务器响应时间（TTFB）"), liveOnly);
    add("redirect-chain", "technical", 1, seo, "na", L("Redirect chain", "重定向链"), liveOnly);
    add("compression", "technical", 1, seo, "na", L("HTML compression", "HTML 压缩"), liveOnly);
    add("response-size", "technical", 1, ["seo", "geo"], "na", L("HTML transfer size", "HTML 传输大小"), liveOnly);
    add("cache-control", "technical", 1, seo, "na", L("Cache-Control header", "Cache-Control 响应头"), liveOnly);
    add("security-headers", "technical", 2, seo, "na", L("Security headers", "安全响应头"), liveOnly);
  } else {
    const ok = net.status >= 200 && net.status < 300;
    add("http-status", "technical", 2, seo, ok ? "pass" : net.status >= 400 ? "fail" : "warn", L("HTTP status", "HTTP 状态"),
      L(`Page responded with ${net.status} ${net.statusText}.`, `页面返回 ${net.status} ${net.statusText}。`),
      ok ? undefined : L("Return a 200 status for pages that should rank, or fix the redirect or server error.", "应参与排名的页面请返回 200 状态，或修复重定向/服务器错误。"),
      [`${net.status} ${net.statusText}`]);

    const secure = base ? base.protocol === "https:" : (input.finalUrl || "").startsWith("https:");
    add("https", "technical", 2, seo, secure ? "pass" : "fail", L("HTTPS", "HTTPS 加密"),
      secure ? L("Served over HTTPS.", "已通过 HTTPS 提供。") : L("Served over plain HTTP.", "通过未加密的 HTTP 提供。"),
      secure ? undefined : L("Redirect all HTTP traffic to HTTPS with a 301 redirect.", "将所有 HTTP 流量以 301 重定向到 HTTPS。"));

    const hsts = header("strict-transport-security");
    const maxAge = hsts ? Number((hsts.match(/max-age=(\d+)/i) || [])[1] || 0) : 0;
    add("hsts", "technical", 1, seo, !hsts ? "fail" : maxAge >= 15552000 ? "pass" : "warn", L("HSTS header", "HSTS 响应头"),
      hsts ? L(`HSTS enabled with max-age ${maxAge}s.`, `已启用 HSTS，max-age=${maxAge} 秒。`) : L("Strict-Transport-Security header is missing.", "缺少 Strict-Transport-Security 响应头。"),
      !hsts ? L("Add Strict-Transport-Security: max-age=31536000; includeSubDomains after confirming HTTPS works everywhere.", "确认全站 HTTPS 正常后添加 Strict-Transport-Security: max-age=31536000; includeSubDomains。")
        : maxAge >= 15552000 ? undefined : L("Raise max-age to at least 15552000 (180 days).", "将 max-age 提升至至少 15552000（180 天）。"),
      hsts ? [hsts] : undefined);

    const ttfb = Math.round(net.ttfbMs);
    add("ttfb", "technical", 2, seo, ttfb <= 800 ? "pass" : ttfb <= 1800 ? "warn" : "fail", L("Server response time (TTFB)", "服务器响应时间（TTFB）"),
      L(`Server answered in ${ttfb} ms.`, `服务器在 ${ttfb} 毫秒内响应。`),
      ttfb <= 800 ? undefined : L("Use server caching/CDN and reduce backend work before the first byte; target under 800 ms.", "使用服务器缓存/CDN，减少首字节前的后端处理，目标 800 毫秒以内。"));

    const redirects = net.redirects.length;
    add("redirect-chain", "technical", 1, seo, redirects <= 1 ? "pass" : redirects === 2 ? "warn" : "fail", L("Redirect chain", "重定向链"),
      redirects === 0 ? L("No redirects.", "没有重定向。") : L(`The URL went through ${redirects} redirect${redirects === 1 ? "" : "s"}.`, `该 URL 经过 ${redirects} 次重定向。`),
      redirects <= 1 ? undefined : L("Link directly to the final URL and collapse multi-hop redirects.", "请直接链接最终 URL，合并多跳重定向。"),
      net.redirects.map((hop) => `${hop.status} → ${hop.url}`));

    const encoding = (header("content-encoding") || "").toLowerCase();
    const compressed = /gzip|br|deflate|zstd/.test(encoding);
    add("compression", "technical", 1, seo, compressed ? "pass" : "warn", L("HTML compression", "HTML 压缩"),
      compressed ? L(`HTML is compressed with ${encoding}.`, `HTML 已使用 ${encoding} 压缩。`) : L("HTML is served without gzip, Brotli or zstd compression.", "HTML 未启用 gzip、Brotli 或 zstd 压缩。"),
      compressed ? undefined : L("Enable Brotli or gzip compression on the server/CDN for text responses.", "在服务器/CDN 上为文本响应启用 Brotli 或 gzip 压缩。"),
      compressed ? [`Content-Encoding: ${encoding}`] : undefined);

    add("response-size", "technical", 1, ["seo", "geo"], net.transferBytes <= 150 * 1024 ? "pass" : net.transferBytes <= 500 * 1024 ? "warn" : "fail", L("HTML transfer size", "HTML 传输大小"),
      L(`The HTML document transferred ${(net.transferBytes / 1024).toFixed(1)} KB (${(net.decodedBytes / 1024).toFixed(1)} KB decoded).`, `HTML 文档传输 ${(net.transferBytes / 1024).toFixed(1)} KB（解码后 ${(net.decodedBytes / 1024).toFixed(1)} KB）。`),
      net.transferBytes <= 150 * 1024 ? undefined : L("Trim inline CSS/JS and markup; keep initial HTML under 150 KB.", "精简内联 CSS/JS 和标记，将初始 HTML 控制在 150 KB 以内。"));

    const cache = header("cache-control");
    add("cache-control", "technical", 1, seo, cache ? "pass" : "warn", L("Cache-Control header", "Cache-Control 响应头"),
      cache ? L(`Cache-Control: ${cache}`, `Cache-Control：${cache}`) : L("No Cache-Control header on the HTML response.", "HTML 响应未设置 Cache-Control 响应头。"),
      cache ? undefined : L("Set an explicit Cache-Control policy, e.g. public, s-maxage=3600, stale-while-revalidate=86400 or private, no-cache.", "设置明确的缓存策略，例如 public, s-maxage=3600, stale-while-revalidate=86400 或 private, no-cache。"));

    const securityPresent = ["content-security-policy", "x-content-type-options", "referrer-policy", "x-frame-options", "permissions-policy"].filter((name) => header(name));
    add("security-headers", "technical", 2, seo, securityCore >= 3 ? "pass" : securityCore >= 1 ? "warn" : "fail", L("Security headers", "安全响应头"),
      L(`${securityCore} of 4 core security headers found.`, `找到 ${securityCore}/4 个核心安全响应头。`),
      securityCore >= 3 ? undefined : L("Add CSP, X-Content-Type-Options: nosniff, Referrer-Policy, and X-Frame-Options or CSP frame-ancestors.", "添加 CSP、X-Content-Type-Options: nosniff、Referrer-Policy，以及 X-Frame-Options 或 CSP frame-ancestors。"),
      securityPresent);
  }

  const metaCharsetMatch = (metaOne("content-type") || "").match(/charset=([^;\s]+)/i);
  const headerCharsetMatch = (header("content-type") || "").match(/charset=([^;\s]+)/i);
  const charset = metaOne("charset") || metaCharsetMatch?.[1] || headerCharsetMatch?.[1] || null;
  add("charset", "technical", 1, seo, charset ? "pass" : "fail", L("Character encoding", "字符编码"),
    charset ? L(`Character encoding declared as ${charset}.`, `已声明字符编码 ${charset}。`) : L("No character encoding declared.", "未声明字符编码。"),
    charset ? undefined : L("Add <meta charset=\"utf-8\"> inside <head> as the first tag.", "在 <head> 内最前面添加 <meta charset=\"utf-8\">。"));

  const viewport = metaOne("viewport");
  add("viewport", "technical", 2, seo, viewport && /width\s*=\s*device-width/i.test(viewport) ? "pass" : viewport ? "warn" : "fail", L("Mobile viewport", "移动端 viewport"),
    viewport ? L(`Viewport meta: ${viewport}`, `viewport 元标签：${viewport}`) : L("No viewport meta tag; mobile browsers will zoom out the page.", "缺少 viewport 元标签，移动浏览器会缩小整个页面。"),
    viewport && /width\s*=\s*device-width/i.test(viewport) ? undefined : L("Use <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">.", "使用 <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">。"));

  add("lang", "technical", 1, ["seo", "aeo"], page.htmlLang && /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(page.htmlLang) ? "pass" : "fail", L("Page language", "页面语言"),
    page.htmlLang ? L(`<html lang="${page.htmlLang}">.`, `<html lang="${page.htmlLang}">。`) : L("The <html> tag has no lang attribute.", "<html> 标签缺少 lang 属性。"),
    page.htmlLang && /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(page.htmlLang) ? undefined : L("Set <html lang=\"en\"> (or your page language) for search engines, screen readers and translation.", "设置 <html lang=\"zh-CN\">（或页面实际语言），利于搜索引擎、读屏和翻译。"));

  const faviconCount = page.links.filter((link) => {
    const rel = link.rel.split(/\s+/);
    return rel.includes("icon") || rel.includes("apple-touch-icon") || (rel.includes("shortcut") && rel.includes("icon"));
  }).length;
  add("favicon", "technical", 1, seo, faviconCount > 0 ? "pass" : "warn", L("Favicon", "网站图标"),
    faviconCount > 0 ? L(`${faviconCount} favicon link${faviconCount === 1 ? "" : "s"} declared.`, `已声明 ${faviconCount} 个 favicon 链接。`) : L("No favicon declared in HTML.", "HTML 中未声明 favicon。"),
    faviconCount > 0 ? undefined : L("Add <link rel=\"icon\" href=\"/favicon.ico\"> or PNG/SVG icons in <head>.", "在 <head> 中添加 <link rel=\"icon\" href=\"/favicon.ico\"> 或 PNG/SVG 图标。"));

  const blockingScripts = page.scripts.filter((script) => script.inHead && !script.async && !script.defer && !script.type.includes("module") && !script.type.includes("ld+json") && !script.type.includes("application/json")).length;
  const blockingStyles = page.stylesheets.filter((sheet) => sheet.inHead && sheet.media !== "print" && !sheet.media.includes("print")).length;
  const blockingTotal = blockingScripts + blockingStyles;
  add("blocking-resources", "technical", 1, seo, blockingTotal <= 2 ? "pass" : blockingTotal <= 5 ? "warn" : "fail", L("Render-blocking head assets", "阻塞渲染的头部资源"),
    L(`${blockingScripts} blocking script(s) and ${blockingStyles} stylesheet(s) in <head>.`, `<head> 中有 ${blockingScripts} 个阻塞脚本和 ${blockingStyles} 个样式表。`),
    blockingTotal <= 2 ? undefined : L("Add defer/async or type=\"module\" to scripts, inline critical CSS and lazy-load non-critical styles.", "为脚本添加 defer/async 或 type=\"module\"，内联关键 CSS，非关键样式延迟加载。"));

  // --- Crawl & indexing ---
  if (!net || !robotsInfo) {
    for (const [id, titleEn, titleZh, weight, disc] of [
      ["robots-accessible", "robots.txt reachable", "robots.txt 可访问", 1, seo],
      ["robots-global", "No global crawler block", "未全局屏蔽爬虫", 3, allDisc],
      ["sitemap", "XML sitemap", "XML 站点地图", 2, seo],
      ["sitemap-in-robots", "Sitemap in robots.txt", "robots.txt 中的 Sitemap", 1, seo],
      ["ai-crawlers", "AI crawler access", "AI 爬虫访问", 3, ["seo", "geo", "aeo"]],
      ["llms-txt", "llms.txt", "llms.txt", 1, geo],
    ] as [string, string, string, number, Discipline[]][]) {
      add(id, "crawl", weight, disc, "na", L(titleEn, titleZh), liveOnly);
    }
  } else {
    const status = robotsInfo.status;
    if (status && status >= 200 && status < 300) {
      if (robotsParsed) {
        add("robots-accessible", "crawl", 1, seo, "pass", L("robots.txt reachable", "robots.txt 可访问"),
          L(`robots.txt loaded with ${robotsParsed.groups.length} user-agent group(s).`, `robots.txt 已加载，共 ${robotsParsed.groups.length} 个 User-Agent 分组。`), undefined, [robotsInfo.url]);
      } else {
        add("robots-accessible", "crawl", 1, seo, "warn", L("robots.txt reachable", "robots.txt 可访问"),
          L("robots.txt returned HTML or unreadable content.", "robots.txt 返回了 HTML 或无法解析的内容。"),
          L("Serve robots.txt as text/plain; it should only contain User-agent, Allow/Disallow and Sitemap lines.", "请以 text/plain 返回 robots.txt，其中只应包含 User-agent、Allow/Disallow 和 Sitemap 行。"), [robotsInfo.url]);
      }
    } else if (status === 404 || status === 410) {
      add("robots-accessible", "crawl", 1, seo, "pass", L("robots.txt reachable", "robots.txt 可访问"),
        L("No robots.txt (404); crawlers are allowed by default.", "没有 robots.txt（404），默认允许所有爬虫。"), undefined, [robotsInfo.url]);
    } else {
      add("robots-accessible", "crawl", 1, seo, "warn", L("robots.txt reachable", "robots.txt 可访问"),
        L("robots.txt could not be verified.", "无法确认 robots.txt。"),
        L("Return 200 with text/plain for robots.txt, or 404 when you have none. Avoid 5xx or login walls.", "有 robots.txt 时返回 200 text/plain，没有时返回 404，避免 5xx 或登录拦截。"),
        [robotsInfo.url, robotsInfo.error || (status ? `HTTP ${status}` : "error")]);
    }

    if (!rulesKnown) {
      add("robots-global", "crawl", 3, allDisc, "na", L("Global crawler access", "全局爬虫访问"), unknownRules);
    } else if (!robotsParsed) {
      add("robots-global", "crawl", 3, allDisc, "pass", L("No global crawler block", "未全局屏蔽爬虫"),
        L("No robots.txt rules block crawling.", "没有 robots.txt 规则屏蔽抓取。"));
    } else if (!googlebotVerdict.allowed) {
      add("robots-global", "crawl", 3, allDisc, "fail", L("No global crawler block", "未全局屏蔽爬虫"),
        L("Googlebot is blocked from this URL.", "Googlebot 被禁止抓取此 URL。"),
        L("Remove the Disallow rule that matches this path so search engines can index it.", "移除匹配此路径的 Disallow 规则，让搜索引擎可以收录。"),
        [googlebotVerdict.rule, `matched: ${googlebotVerdict.matchedAgent ?? "default"}`]);
    } else if (!wildcardVerdict.allowed) {
      add("robots-global", "crawl", 3, allDisc, "warn", L("No global crawler block", "未全局屏蔽爬虫"),
        L("Googlebot is allowed, but the wildcard * group blocks this path for other crawlers.", "Googlebot 可以抓取，但通配符 * 分组屏蔽了其他爬虫访问此路径。"),
        L("Review the Disallow rule in the * group; allow search and AI answer crawlers if you want citations.", "检查 * 分组中的 Disallow 规则；如果希望被引用，请允许搜索和 AI 回答类爬虫。"),
        [wildcardVerdict.rule]);
    } else {
      add("robots-global", "crawl", 3, allDisc, "pass", L("No global crawler block", "未全局屏蔽爬虫"),
        L("Googlebot and the wildcard group can crawl this path.", "Googlebot 和通配符分组均可抓取此路径。"));
    }

    if (!rulesKnown) add("sitemap-in-robots", "crawl", 1, seo, "na", L("Sitemap in robots.txt", "robots.txt 中的 Sitemap"), unknownRules);
    else add("sitemap-in-robots", "crawl", 1, seo, robotsParsed && robotsParsed.sitemaps.length > 0 ? "pass" : "warn", L("Sitemap in robots.txt", "robots.txt 中的 Sitemap"),
      robotsParsed && robotsParsed.sitemaps.length > 0
        ? L(`${robotsParsed.sitemaps.length} sitemap declaration(s) found.`, `找到 ${robotsParsed.sitemaps.length} 条 Sitemap 声明。`)
        : L("No Sitemap line in robots.txt.", "robots.txt 中没有 Sitemap 行。"),
      robotsParsed && robotsParsed.sitemaps.length > 0 ? undefined : L("Add Sitemap: https://your-domain.com/sitemap.xml to robots.txt.", "在 robots.txt 中添加 Sitemap: https://your-domain.com/sitemap.xml。"),
      robotsParsed?.sitemaps);

    if (!sitemapInfo) {
      add("sitemap", "crawl", 2, seo, "na", L("XML sitemap", "XML 站点地图"), liveOnly);
    } else if (sitemapParsed) {
      const count = sitemapParsed.locs.length;
      const label = sitemapParsed.isIndex
        ? L(`Sitemap index with ${count} child sitemap(s).`, `站点地图索引，包含 ${count} 个子站点地图。`)
        : L(`Sitemap lists ${count} URL(s).`, `站点地图列出了 ${count} 个 URL。`);
      if (sitemapParsed.isIndex || sitemapListed === null || sitemapListed) {
        add("sitemap", "crawl", 2, seo, "pass", L("XML sitemap", "XML 站点地图"), label, undefined, [sitemapInfo.url]);
      } else {
        add("sitemap", "crawl", 2, seo, "warn", L("XML sitemap", "XML 站点地图"),
          label + " " + L("This URL is not listed.", "此 URL 未列在其中。"),
          L("Add every canonical page URL to the sitemap and keep it up to date.", "将所有规范页面 URL 加入站点地图，并及时更新。"), [sitemapInfo.url]);
      }
    } else if (sitemapOk) {
      add("sitemap", "crawl", 2, seo, "fail", L("XML sitemap", "XML 站点地图"),
        L("The sitemap response is not valid XML (missing <urlset> or <sitemapindex>).", "站点地图响应不是有效 XML（缺少 <urlset> 或 <sitemapindex>）。"),
        L("Generate a valid sitemap.xml with <urlset> and <url><loc> entries.", "生成包含 <urlset> 和 <url><loc> 条目的有效 sitemap.xml。"), [sitemapInfo.url]);
    } else {
      add("sitemap", "crawl", 2, seo, "fail", L("XML sitemap", "XML 站点地图"),
        L("No readable sitemap found at /sitemap.xml or the URL declared in robots.txt.", "在 /sitemap.xml 或 robots.txt 声明的地址上没有可读的站点地图。"),
        L("Publish /sitemap.xml and declare it in robots.txt.", "发布 /sitemap.xml 并在 robots.txt 中声明。"),
        [sitemapInfo.url, sitemapInfo.error || (sitemapInfo.status ? `HTTP ${sitemapInfo.status}` : "not found")]);
    }

    const allowedAnswer = answerBots.filter((bot) => bot.allowed).length;
    const aiStatus: CheckStatus = allowedAnswer === answerBots.length ? "pass" : allowedAnswer > 0 ? "warn" : "fail";
    if (!rulesKnown) add("ai-crawlers", "crawl", 3, allDisc, "na", L("AI crawler access", "AI 爬虫访问"), unknownRules);
    else add("ai-crawlers", "crawl", 3, allDisc, aiStatus, L("AI crawler access", "AI 爬虫访问"),
      allowedAnswer === answerBots.length
        ? L(`All ${answerBots.length} search and answer AI crawlers are allowed.`, `全部 ${answerBots.length} 个搜索/回答类 AI 爬虫均被允许。`)
        : L(`${allowedAnswer} of ${answerBots.length} search/answer AI crawlers allowed. Blocked: ${blockedAnswerBots.join(", ")}`, `已允许 ${allowedAnswer}/${answerBots.length} 个搜索/回答类 AI 爬虫，被屏蔽：${blockedAnswerBots.join("、")}。`),
      aiStatus === "pass" ? undefined : L("Allow OAI-SearchBot, ChatGPT-User, PerplexityBot, Perplexity-User, Claude-SearchBot and Claude-User so AI answers can cite you. Blocking training bots such as GPTBot is optional.", "允许 OAI-SearchBot、ChatGPT-User、PerplexityBot、Perplexity-User、Claude-SearchBot 和 Claude-User，AI 回答才能引用你。是否屏蔽 GPTBot 等训练爬虫可自行决定。"),
      [L("Note: a CDN or WAF bot challenge can still block these crawlers before robots.txt is read.", "注意：CDN 或 WAF 的机器人验证可能在读取 robots.txt 前就拦截这些爬虫。")]);

    add("llms-txt", "crawl", 1, geo, llmsFound ? "pass" : "na", L("llms.txt", "llms.txt"),
      llmsFound
        ? L(`/llms.txt found (${llmsInfo?.text?.length ?? 0} characters).`, `找到 /llms.txt（${llmsInfo?.text?.length ?? 0} 个字符）。`)
        : L("No /llms.txt file found. It is optional but helps AI systems find your key pages.", "未找到 /llms.txt。它是可选文件，但能帮助 AI 系统找到你的重要页面。"),
      llmsFound ? undefined : L("Publish a concise Markdown /llms.txt linking your key pages and facts.", "发布一份简洁的 Markdown /llms.txt，列出核心页面和关键事实。"),
      [llmsInfo?.url ?? ""]);
  }

  add("meta-robots", "crawl", 3, seo, robotsMetaTokens.some((token) => token === "noindex" || token === "none") ? "fail" : robotsMetaTokens.includes("nofollow") ? "warn" : "pass", L("Indexable by search engines", "允许搜索引擎收录"),
    robotsMetaTokens.length
      ? L(`Robots directives: ${robotsMetaDirectives.join(" | ")}`, `robots 指令：${robotsMetaDirectives.join(" | ")}`)
      : L("No noindex or nofollow directives; page is indexable.", "没有 noindex 或 nofollow 指令，页面可被收录。"),
    robotsMetaTokens.some((token) => token === "noindex" || token === "none") ? L("Remove noindex from meta robots or X-Robots-Tag if this page should rank.", "如果此页面需要参与排名，请移除 meta robots 或 X-Robots-Tag 中的 noindex。") : undefined);

  const metaRefresh = metaOne("refresh");
  add("meta-refresh", "crawl", 1, seo, metaRefresh ? "warn" : "pass", L("No meta refresh redirect", "无 meta refresh 跳转"),
    metaRefresh ? L(`Meta refresh present: ${metaRefresh}`, `存在 meta refresh：${metaRefresh}`) : L("No meta refresh redirect.", "没有 meta refresh 跳转。"),
    metaRefresh ? L("Replace meta refresh with a server-side 301 redirect.", "用服务器端 301 重定向替代 meta refresh。") : undefined);

  if (canonicalLinks.length > 1) {
    add("canonical", "crawl", 2, seo, "fail", L("Canonical URL", "规范 URL"),
      L(`${canonicalLinks.length} canonical links found. Search engines may ignore all of them.`, `发现 ${canonicalLinks.length} 个 canonical 链接，搜索引擎可能全部忽略。`),
      L("Keep exactly one self-referencing canonical link per page.", "每个页面只保留一个指向自身的 canonical 链接。"), canonicalLinks);
  } else if (canonicalLinks.length === 0) {
    add("canonical", "crawl", 2, seo, "warn", L("Canonical URL", "规范 URL"),
      L("No canonical link declared.", "未声明 canonical 链接。"),
      L("Add <link rel=\"canonical\" href=\"https://your-domain.com/page\"> with the absolute preferred URL.", "添加 <link rel=\"canonical\" href=\"https://你的域名/页面\">，使用绝对首选 URL。"));
  } else if (!canonicalResolved) {
    add("canonical", "crawl", 2, seo, "fail", L("Canonical URL", "规范 URL"),
      L(`Canonical href is not a valid HTTP(S) URL: ${canonicalRaw}`, `canonical href 不是有效的 HTTP(S) URL：${canonicalRaw}`),
      L("Use an absolute https:// URL for rel=canonical.", "rel=canonical 请使用绝对 https:// URL。"));
  } else if (canonicalSelf === true) {
    add("canonical", "crawl", 2, seo, "pass", L("Canonical URL", "规范 URL"), L("Self-referencing canonical is set.", "已设置自引用 canonical。"), undefined, [canonicalResolved.toString()]);
  } else if (canonicalSelf === false) {
    add("canonical", "crawl", 2, seo, "warn", L("Canonical URL", "规范 URL"),
      L(`Canonical points to a different URL: ${canonicalResolved.toString()}`, `canonical 指向了其他 URL：${canonicalResolved.toString()}`),
      L("If this page should rank on its own, point canonical to itself; otherwise consolidate duplicate URLs with 301s.", "如果此页面需要独立排名，请让 canonical 指向自身；否则用 301 合并重复 URL。"));
  } else {
    add("canonical", "crawl", 2, seo, "pass", L("Canonical URL", "规范 URL"),
      L(`Canonical declared: ${canonicalResolved.toString()} (self-check skipped for pasted HTML).`, `已声明 canonical：${canonicalResolved.toString()}（粘贴 HTML 模式不做自引用比对）。`), undefined, [canonicalResolved.toString()]);
  }

  if (hreflangLinks.length === 0) {
    add("hreflang", "crawl", 1, seo, "na", L("hreflang annotations", "hreflang 标注"),
      L("No hreflang links; only needed for multilingual or regional pages.", "没有 hreflang 链接；仅多语言或多地区页面需要。"));
  } else {
    const badLang = hreflangLinks.filter((item) => item.lang !== "x-default" && !/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(item.lang));
    const badHref = hreflangLinks.filter((item) => !tryUrl(item.href, base));
    const hasDefault = hreflangLinks.some((item) => item.lang === "x-default");
    if (badLang.length || badHref.length) {
      add("hreflang", "crawl", 1, seo, "fail", L("hreflang annotations", "hreflang 标注"),
        L(`${badLang.length} invalid language code(s), ${badHref.length} invalid URL(s).`, `${badLang.length} 个无效语言代码，${badHref.length} 个无效 URL。`),
        L("Use ISO 639-1 language codes with optional region (en, zh-CN, x-default) and absolute URLs.", "使用 ISO 639-1 语言代码加可选地区（en、zh-CN、x-default）和绝对 URL。"),
        [...badLang.map((item) => `lang: ${item.lang}`), ...badHref.map((item) => `href: ${item.href}`)].slice(0, 6));
    } else if (!hasDefault) {
      add("hreflang", "crawl", 1, seo, "warn", L("hreflang annotations", "hreflang 标注"),
        L(`${hreflangLinks.length} hreflang links found, but no x-default.`, `找到 ${hreflangLinks.length} 个 hreflang 链接，但缺少 x-default。`),
        L("Add an x-default hreflang link for visitors whose language does not match.", "添加 x-default hreflang 链接，供语言不匹配的访客使用。"));
    } else {
      add("hreflang", "crawl", 1, seo, "pass", L("hreflang annotations", "hreflang 标注"),
        L(`${hreflangLinks.length} valid hreflang links including x-default.`, `共有 ${hreflangLinks.length} 个有效 hreflang 链接，包含 x-default。`));
    }
  }

  // Content visible without JS
  add("js-independent", "crawl", 2, allDisc, words >= 120 ? "pass" : words >= 30 ? "warn" : "fail", L("Text visible in initial HTML", "初始 HTML 中的可见文本"),
    words >= 120
      ? L(`Initial HTML carries ${words} words of readable text.`, `初始 HTML 含 ${words} 个可读词。`)
      : L(`Initial HTML carries only ${words} words. Content that needs JavaScript may be invisible to crawlers and AI fetchers.`, `初始 HTML 仅有 ${words} 个词，依赖 JavaScript 的内容可能无法被抓取或 AI 读取。`),
    words >= 120 ? undefined : L("Render essential copy server-side or pre-render pages so crawlers see the text without executing JavaScript.", "将核心文案放在服务端渲染或预渲染，让爬虫无需执行 JavaScript 也能看到文本。"));

  const landmarkNames = Object.keys(page.landmarks).filter((name) => page.landmarks[name] > 0);
  add("semantic-html", "crawl", 1, ["geo", "aeo"], landmarkNames.length >= 4 ? "pass" : landmarkNames.length >= 2 ? "warn" : "fail", L("Semantic landmarks", "语义化地标"),
    landmarkNames.length
      ? L(`Found landmarks: ${landmarkNames.join(", ")}.`, `发现语义标签：${landmarkNames.join("、")}。`)
      : L("No header, nav, main, article, section or footer landmarks detected.", "未检测到 header、nav、main、article、section 或 footer 语义标签。"),
    landmarkNames.length >= 4 ? undefined : L("Use <header>, <nav>, <main>, <article> and <footer> to describe page regions for search and AI agents.", "使用 <header>、<nav>、<main>、<article>、<footer> 描述页面区域，方便搜索和 AI 代理理解。"),
    landmarkNames);

  // --- Meta & social ---
  const titleStatus: CheckStatus = !title ? "fail" : titleLen >= 15 && titleLen <= 60 ? "pass" : titleLen <= 70 ? "warn" : "fail";
  add("title", "meta", 3, ["seo", "aeo"], titleStatus, L("Title tag", "标题标签"),
    title
      ? L(`Title is ${titleLen} characters (ideal 15–60): ${title}`, `标题共 ${titleLen} 个字符（建议 15–60）：${title}`)
      : L("No <title> tag found.", "未找到 <title> 标签。"),
    titleStatus === "pass" ? undefined : L("Write a unique title of 15–60 characters that states the page topic and brand.", "撰写 15–60 个字符的唯一标题，说明页面主题和品牌。"));

  const descStatus: CheckStatus = !description ? "fail" : descriptionLen >= 70 && descriptionLen <= 165 ? "pass" : "warn";
  add("meta-description", "meta", 2, ["seo", "aeo"], descStatus, L("Meta description", "Meta 描述"),
    description
      ? L(`Description is ${descriptionLen} characters (ideal 70–165): ${description}`, `描述共 ${descriptionLen} 个字符（建议 70–165）：${description}`)
      : L("No meta description found.", "未找到 meta 描述。"),
    descStatus === "pass" ? undefined : L("Write a 70–165 character description that summarises the page and gives a reason to click.", "撰写 70–165 个字符的描述，概括页面并给出点击理由。"));

  const ogPresent = [og.title, og.description, og.image].filter(Boolean).length;
  const ogImageAbsolute = Boolean(og.image && tryUrl(og.image));
  const ogStatus: CheckStatus = ogPresent === 3 && ogImageAbsolute ? "pass" : ogPresent > 0 ? "warn" : "fail";
  const ogMissing = [og.title ? null : "og:title", og.description ? null : "og:description", og.image ? null : "og:image"].filter(Boolean) as string[];
  if (og.image && !ogImageAbsolute) ogMissing.push("og:image (absolute URL)");
  add("open-graph", "meta", 2, ["seo", "geo"], ogStatus, L("Open Graph tags", "Open Graph 标签"),
    ogStatus === "pass" ? L("og:title, og:description and an absolute og:image are present.", "og:title、og:description 和绝对 URL 的 og:image 均已设置。")
      : L(`Open Graph is incomplete${ogMissing.length ? `: missing ${ogMissing.join(", ")}` : ""}.`, `Open Graph 不完整${ogMissing.length ? `：缺少 ${ogMissing.join("、")}` : ""}。`),
    ogStatus === "pass" ? undefined : L("Add og:title, og:description, og:image (1200×630 absolute URL) and og:url for reliable link previews.", "添加 og:title、og:description、og:image（1200×630 绝对 URL）和 og:url，确保分享预览正常。"),
    ogMissing);

  const twStatus: CheckStatus = twitter.card ? "pass" : og.title && og.image ? "warn" : "fail";
  add("twitter-card", "meta", 1, seo, twStatus, L("X / Twitter card", "X / Twitter 卡片"),
    twStatus === "pass" ? L(`twitter:card is ${twitter.card}.`, `twitter:card 为 ${twitter.card}。`)
      : twStatus === "warn" ? L("No twitter:card; X falls back to Open Graph tags.", "没有 twitter:card，X 会回退使用 Open Graph 标签。")
        : L("No Twitter card or Open Graph tags for X previews.", "没有可用于 X 预览的 Twitter Card 或 Open Graph 标签。"),
    twStatus === "pass" ? undefined : L("Add <meta name=\"twitter:card\" content=\"summary_large_image\"> plus title, description and image.", "添加 <meta name=\"twitter:card\" content=\"summary_large_image\"> 以及标题、描述和图片。"));

  // --- Content & structure ---
  const h1Status: CheckStatus = h1s.length === 1 ? "pass" : h1s.length === 0 ? "fail" : "warn";
  add("heading-h1", "content", 3, ["seo", "aeo"], h1Status, L("Single H1 heading", "唯一 H1 标题"),
    h1s.length === 1 ? L(`One H1: ${h1s[0].text}`, `1 个 H1：${h1s[0].text}`)
      : h1s.length === 0 ? L("No H1 heading found.", "未找到 H1 标题。")
        : L(`${h1s.length} H1 headings found; one clear H1 works best.`, `发现 ${h1s.length} 个 H1，建议只保留一个明确的主标题。`),
    h1Status === "pass" ? undefined : h1s.length === 0 ? L("Add one descriptive H1 near the top of the main content.", "在主体内容顶部添加一个描述性的 H1。") : L("Keep one H1 for the page topic and demote the rest to H2.", "保留一个 H1 说明页面主题，其余降级为 H2。"),
    h1s.map((heading) => heading.text).slice(0, 4));

  const skips: string[] = [];
  let previousLevel = 0;
  for (const heading of headings) {
    if (previousLevel === 0) {
      if (heading.level > 1) skips.push(`start → H${heading.level}: ${heading.text}`);
    } else if (heading.level > previousLevel + 1) {
      skips.push(`H${previousLevel} → H${heading.level}: ${heading.text}`);
    }
    previousLevel = heading.level;
  }
  add("heading-hierarchy", "content", 2, ["seo", "aeo"], skips.length === 0 ? "pass" : skips.length <= 2 ? "warn" : "fail", L("Heading hierarchy", "标题层级"),
    headings.length === 0 ? L("No H1–H6 headings found.", "未找到 H1–H6 标题。")
      : skips.length === 0 ? L(`${headings.length} headings follow a logical H1→H6 sequence.`, `${headings.length} 个标题层级顺序合理。`)
        : L(`${skips.length} skipped heading level(s).`, `有 ${skips.length} 处跳级。`),
    skips.length === 0 ? undefined : L("Do not skip levels: H1 → H2 → H3 and only go deeper under the matching section.", "不要跳级：按 H1 → H2 → H3 递进，下级标题只属于对应的上级章节。"),
    skips.slice(0, 4));

  const wordStatus: CheckStatus = words >= 300 ? "pass" : words >= 120 ? "warn" : "fail";
  add("word-count", "content", 2, ["seo", "geo"], wordStatus, L("Content depth", "内容深度"),
    L(`${words} words of visible text (300+ recommended for indexable pages).`, `可见文本 ${words} 个词（可收录页面建议 300 词以上）。`),
    wordStatus === "pass" ? undefined : L("Add useful, specific sections that answer real questions; depth beats filler.", "补充具体有用的章节来回答真实问题，深度优先于凑字数。"));

  if (words < 150) {
    add("subheadings", "content", 1, ["seo", "aeo"], "na", L("Section subheadings", "章节小标题"), L("Not enough text to judge subheading structure.", "文本太少，无法评估小标题结构。"));
  } else {
    add("subheadings", "content", 1, ["seo", "aeo"], subheadings >= 2 ? "pass" : subheadings === 1 ? "warn" : "fail", L("Section subheadings", "章节小标题"),
      L(`${subheadings} H2/H3 subheadings for ${words} words.`, `${words} 个词对应 ${subheadings} 个 H2/H3 小标题。`),
      subheadings >= 2 ? undefined : L("Break content into 2–4 clear H2 sections with descriptive subheadings.", "用 2–4 个清晰的 H2 章节和描述性小标题组织内容。"));
  }

  if (questions.length === 0) {
    add("question-answers", "content", 2, ["aeo", "geo"], "warn", L("Question headings with direct answers", "问句标题与直接回答"),
      L("No question-style H2/H3 headings found.", "未找到问句形式的 H2/H3 标题。"),
      L("Add real questions people ask (How…, What…, 如何…, 为什么…) as H2/H3 and answer each in 2–3 sentences right below.", "把用户真实会问的问题（如何、为什么、What、How…）写成 H2/H3，并在下方用 2–3 句话直接回答。"));
  } else {
    const ratio = answeredQuestions / questions.length;
    const qaStatus: CheckStatus = ratio >= 0.75 ? "pass" : ratio >= 0.4 ? "warn" : "fail";
    const unanswered = questions.find((question) => !question.answered)?.heading;
    add("question-answers", "content", 2, ["aeo", "geo"], qaStatus, L("Question headings with direct answers", "问句标题与直接回答"),
      L(`${answeredQuestions}/${questions.length} question headings have a short answer right below.`, `${answeredQuestions}/${questions.length} 个问句标题下方有简短直接的回答。`),
      qaStatus === "pass" ? undefined : L("Put a 2–3 sentence answer directly under each question heading, before any extra detail.", "在每个问句标题下方先给出 2–3 句直接回答，再展开细节。"),
      unanswered ? [L(`Check: ${unanswered}`, `待补充：${unanswered}`)] : questions.slice(0, 4).map((item) => item.heading));
  }

  const leadWords = countWords(leadAnswer);
  const leadStatus: CheckStatus = leadAnswer.length >= 40 && leadWords <= 130 ? "pass" : "warn";
  add("direct-answers", "content", 1, ["aeo", "geo"], leadStatus, L("Direct answer in the intro", "开头直接回答"),
    leadAnswer
      ? L(`The lead paragraph has ${leadWords} words and ${leadAnswer.length} characters.`, `开头段落有 ${leadWords} 个词、${leadAnswer.length} 个字符。`)
      : L("No intro paragraph found after the H1.", "H1 后面没有找到开头段落。"),
    leadStatus === "pass" ? undefined : L("Open with a 2–3 sentence summary that answers the page's main question before the details.", "开头用 2–3 句话概括页面核心问题的答案，再展开细节。"));

  add("lists-tables", "content", 1, ["aeo", "geo"], page.lists + page.tables > 0 ? "pass" : "warn", L("Lists and tables", "列表与表格"),
    page.lists + page.tables > 0
      ? L(`Found ${page.lists} list(s) and ${page.tables} table(s).`, `找到 ${page.lists} 个列表和 ${page.tables} 个表格。`)
      : L("No bullet lists or tables found.", "未找到列表或表格。"),
    page.lists + page.tables > 0 ? undefined : L("Use lists for steps/benefits and tables for comparisons; AI answers extract structured formats more reliably.", "用列表展示步骤/要点，用表格展示对比，AI 回答更容易提取结构化内容。"));

  if (images.length === 0) {
    add("images-alt", "content", 2, ["seo", "aeo"], "na", L("Image alt text", "图片 alt 文本"), L("No <img> elements found.", "未找到 <img> 元素。"));
    add("image-dimensions", "content", 1, seo, "na", L("Image dimensions", "图片尺寸属性"), L("No <img> elements found.", "未找到 <img> 元素。"));
  } else {
    const missingRatio = missingAlt / images.length;
    const altStatus: CheckStatus = missingAlt === 0 ? "pass" : missingRatio <= 0.2 ? "warn" : "fail";
    add("images-alt", "content", 2, ["seo", "aeo"], altStatus, L("Image alt text", "图片 alt 文本"),
      L(`${images.length - missingAlt} of ${images.length} images have an alt attribute.`, `${images.length} 张图片中有 ${images.length - missingAlt} 张带 alt 属性。`),
      altStatus === "pass" ? undefined : L("Describe informative images in alt text; use alt=\"\" for purely decorative images.", "为有信息的图片填写描述性 alt，纯装饰图片使用 alt=\"\"。"),
      missingAlt ? [L(`${missingAlt} image(s) missing alt`, `${missingAlt} 张图片缺少 alt`)] : undefined);

    const missingDims = images.length - imagesWithDimensions;
    const dimStatus: CheckStatus = missingDims === 0 ? "pass" : missingDims / images.length <= 0.5 ? "warn" : "fail";
    add("image-dimensions", "content", 1, seo, dimStatus, L("Image dimensions", "图片尺寸属性"),
      L(`${imagesWithDimensions} of ${images.length} images declare width and height.`, `${images.length} 张图片中有 ${imagesWithDimensions} 张声明了宽高。`),
      dimStatus === "pass" ? undefined : L("Set width and height (or CSS aspect-ratio) on images to prevent layout shift.", "为图片设置 width 和 height（或 CSS aspect-ratio），避免布局偏移。"));
  }

  add("internal-links", "content", 1, seo, internal >= 3 ? "pass" : internal >= 1 ? "warn" : "fail", L("Internal links", "内部链接"),
    L(`${internal} internal link(s) found.`, `找到 ${internal} 个内部链接。`),
    internal >= 3 ? undefined : L("Link to at least 3 related pages with descriptive anchor text so crawlers discover your site.", "至少用描述性锚文本链接到 3 个相关页面，帮助爬虫发现站点内容。"));

  add("external-links", "content", 1, ["seo", "geo"], external >= 1 ? "pass" : "warn", L("Outbound links", "外部链接"),
    L(`${external} external link(s) found.`, `找到 ${external} 个外部链接。`),
    external >= 1 ? undefined : L("Cite authoritative sources where claims need evidence; outbound links support trust and AI citations.", "在需要佐证的地方引用权威来源，外部链接有助于建立信任和 AI 引用。"));

  add("anchor-text", "content", 1, ["seo", "aeo"], generic === 0 ? "pass" : "warn", L("Descriptive anchor text", "描述性锚文本"),
    generic === 0 ? L("No empty or generic anchors such as \"click here\".", "没有空白或泛化的锚文本（如“点击这里”）。") : L(`${generic} link(s) use empty or generic anchor text.`, `${generic} 个链接使用了空白或泛化锚文本。`),
    generic === 0 ? undefined : L("Replace \"click here\" / \"read more\" with the destination topic.", "把“点击这里”“了解更多”替换为目标页面主题的描述。"));

  if (read.mode === "none" || read.value === null) {
    add("reading-ease", "content", 1, ["aeo", "geo"], "na", L("Readability", "可读性"), L("Not enough text to score readability.", "文本太少，无法评估可读性。"));
  } else if (read.mode === "latin") {
    const easeStatus: CheckStatus = read.value >= 50 ? "pass" : read.value >= 30 ? "warn" : "fail";
    add("reading-ease", "content", 1, ["aeo", "geo"], easeStatus, L("Readability", "可读性"),
      L(`Flesch reading ease ${read.value}/100.`, `Flesch 可读性得分 ${read.value}/100。`),
      easeStatus === "pass" ? undefined : L("Shorten sentences and prefer common words; aim for 50+ for general audiences.", "缩短句子并使用常见词，面向大众建议 50 分以上。"));
  } else {
    const easeStatus: CheckStatus = read.value <= 35 ? "pass" : read.value <= 55 ? "warn" : "fail";
    add("reading-ease", "content", 1, ["aeo", "geo"], easeStatus, L("Readability", "可读性"),
      L(`Average sentence length ${read.value} characters.`, `平均句长 ${read.value} 个字符。`),
      easeStatus === "pass" ? undefined : L("Break long sentences into shorter ones; aim for 35 characters or fewer.", "把长句拆成短句，建议每句不超过 35 个字符。"));
  }

  if (input.html.length < 1500 || words < 30) {
    add("text-ratio", "content", 1, ["seo", "geo"], "na", L("Text-to-HTML ratio", "文本 HTML 比率"), L("Not enough markup or text to judge the ratio.", "标记或文本太少，无法评估比率。"));
  } else {
    const ratioPct = Math.round(textRatio * 1000) / 10;
    add("text-ratio", "content", 1, ["seo", "geo"], textRatio >= 0.1 ? "pass" : textRatio >= 0.04 ? "warn" : "fail", L("Text-to-HTML ratio", "文本 HTML 比率"),
      L(`Visible text makes up ${ratioPct}% of the HTML.`, `可见文本占 HTML 的 ${ratioPct}%。`),
      textRatio >= 0.1 ? undefined : L("Move inline CSS/JS and repeated markup out of the HTML; page code should stay lean.", "将内联 CSS/JS 和重复标记移出 HTML，保持页面代码精简。"));
  }

  if (!latestDate) {
    add("content-freshness", "content", 1, geo, "warn", L("Content freshness", "内容时效性"),
      L("No published or modified date found in meta tags, <time> or schema.", "在 meta 标签、<time> 或结构化数据中未找到发布/更新时间。"),
      L("Add datePublished/dateModified to Article schema and show a visible update date.", "在 Article 结构化数据中添加 datePublished/dateModified，并展示可见的更新日期。"));
  } else {
    const ageDays = Math.floor((now - Date.parse(latestDate)) / 86400000);
    const fresh = ageDays <= 365 * 3;
    add("content-freshness", "content", 1, geo, fresh ? "pass" : "warn", L("Content freshness", "内容时效性"),
      fresh ? L(`Latest date on the page: ${latestDate.slice(0, 10)}.`, `页面最新日期：${latestDate.slice(0, 10)}。`)
        : L(`Content was last dated ${Math.floor(ageDays / 365)} year(s) ago (${latestDate.slice(0, 10)}).`, `内容最近一次标注日期在 ${Math.floor(ageDays / 365)} 年前（${latestDate.slice(0, 10)}）。`),
      fresh ? undefined : L("Review the page and update the date if facts or recommendations changed.", "检查页面，如事实或建议已变化请更新日期。"));
  }

  add("media", "content", 1, geo, images.length + page.videos + page.iframes > 0 ? "pass" : "warn", L("Visual content", "视觉内容"),
    L(`${images.length} image(s), ${page.videos} video(s), ${page.iframes} iframe(s).`, `${images.length} 张图片、${page.videos} 个视频、${page.iframes} 个 iframe。`),
    images.length + page.videos + page.iframes > 0 ? undefined : L("Add a real screenshot, diagram or video that shows the subject.", "添加真实的截图、示意图或视频展示主题内容。"));

  // --- Structured data ---
  const schemaEntityCount = schema.entities.length;
  add("structured-data", "schema", 2, allDisc, schemaEntityCount > 0 || microdataTypes.length > 0 ? "pass" : "fail", L("Structured data present", "存在结构化数据"),
    schemaEntityCount > 0 ? L(`${schemaEntityCount} JSON-LD entit${schemaEntityCount === 1 ? "y" : "ies"} found: ${schema.types.join(", ")}`, `找到 ${schemaEntityCount} 个 JSON-LD 实体：${schema.types.join("、")}`)
      : microdataTypes.length > 0 ? L(`Microdata types found: ${microdataTypes.join(", ")}`, `找到 Microdata 类型：${microdataTypes.join("、")}`)
        : L("No JSON-LD or Microdata markup found.", "未找到 JSON-LD 或 Microdata 标记。"),
    schemaEntityCount > 0 || microdataTypes.length > 0 ? undefined : L("Add JSON-LD for Organization, WebSite and the page type (Article, Product, FAQPage…).", "添加 Organization、WebSite 以及页面类型（Article、Product、FAQPage 等）的 JSON-LD。"));

  if (schema.blocks.length === 0) {
    add("jsonld-syntax", "schema", 2, ["seo", "geo"], "na", L("JSON-LD syntax", "JSON-LD 语法"), L("No JSON-LD blocks on the page.", "页面没有 JSON-LD 块。"));
  } else {
    const invalidBlocks = schema.blocks.filter((block) => !block.valid);
    add("jsonld-syntax", "schema", 2, ["seo", "geo"], invalidBlocks.length === 0 ? "pass" : "fail", L("JSON-LD syntax", "JSON-LD 语法"),
      invalidBlocks.length === 0 ? L(`${schema.blocks.length} JSON-LD block(s) parse correctly.`, `${schema.blocks.length} 个 JSON-LD 块均可正确解析。`)
        : L(`${invalidBlocks.length} of ${schema.blocks.length} JSON-LD block(s) have syntax errors.`, `${schema.blocks.length} 个 JSON-LD 块中有 ${invalidBlocks.length} 个存在语法错误。`),
      invalidBlocks.length === 0 ? undefined : L("Validate the JSON with a formatter; remove trailing commas and unescaped quotes.", "用格式化工具校验 JSON，去掉尾随逗号和未转义引号。"),
      invalidBlocks.map((block) => (block.error || "Invalid JSON").slice(0, 140)));
  }

  if (!bestOrg) {
    add("organization-schema", "schema", 3, ["seo", "geo"], "fail", L("Organization schema", "Organization 结构化数据"),
      L("No Organization or LocalBusiness schema found.", "未找到 Organization 或 LocalBusiness 结构化数据。"),
      L("Add Organization JSON-LD with name, url, logo, sameAs and contactPoint so search and AI systems identify the brand.", "添加包含 name、url、logo、sameAs 和 contactPoint 的 Organization JSON-LD，帮助搜索和 AI 识别品牌。"));
  } else {
    const contactField = Boolean(bestOrg.data.sameAs || bestOrg.data.contactPoint || bestOrg.data.telephone || bestOrg.data.email || bestOrg.data.address);
    const orgStatus: CheckStatus = bestOrg.missingCore.length === 0 && bestOrg.issues.length === 0 && contactField ? "pass" : "warn";
    add("organization-schema", "schema", 3, ["seo", "geo"], orgStatus, L("Organization schema", "Organization 结构化数据"),
      L(`${bestOrg.type} schema found.${bestOrg.missingCore.length ? ` Missing core fields: ${bestOrg.missingCore.join(", ")}.` : ""}${bestOrg.missingRecommended.length ? ` Recommended: ${bestOrg.missingRecommended.join(", ")}.` : ""}`, `找到 ${bestOrg.type} 结构化数据。${bestOrg.missingCore.length ? `缺少核心字段：${bestOrg.missingCore.join("、")}。` : ""}${bestOrg.missingRecommended.length ? `建议补充：${bestOrg.missingRecommended.join("、")}。` : ""}`),
      orgStatus === "pass" ? undefined : L("Complete name, url, logo, sameAs and contactPoint; fix invalid URLs flagged in the schema tab.", "补全 name、url、logo、sameAs 和 contactPoint，并修复结构化数据标签页中标记的无效 URL。"),
      [...bestOrg.missingCore.map((field) => `core: ${field}`), ...bestOrg.issues.map((field) => `invalid: ${field}`)]);
  }

  const sameAsStatus: CheckStatus = sameAsLinks.length ? "pass" : "na";
  add("sameas-links", "schema", 2, geo, sameAsStatus, L("sameAs entity links", "sameAs 实体关联"),
    sameAsLinks.length ? L(`${sameAsLinks.length} profile links found.`, `找到 ${sameAsLinks.length} 个资料链接。`)
      : L("Optional. Only link verified profiles of the same entity.", "可选。仅在有真实的同一实体资料页时添加。"),
    undefined,
    sameAsLinks.slice(0, 6));

  if (!bestWebsite) {
    add("website-schema", "schema", 1, seo, "fail", L("WebSite schema", "WebSite 结构化数据"),
      L("No WebSite schema found.", "未找到 WebSite 结构化数据。"),
      L("Add WebSite JSON-LD with name and url.", "添加包含 name 和 url 的 WebSite JSON-LD。"));
  } else {
    const fields = [...bestWebsite.missingCore, ...bestWebsite.issues];
    add("website-schema", "schema", 1, seo, fields.length ? "warn" : "pass", L("WebSite schema", "WebSite 结构化数据"),
      fields.length ? L("Review missing or invalid fields.", "请检查缺失或无效的字段。") : L("Site name and URL found.", "已找到站点名称和网址。"),
      fields.length ? L("Check these fields", "核对以下字段") + " · " + fields.join(", ") : undefined);
  }

  if (siteType !== "local") {
    add("localbusiness-schema", "schema", 3, ["seo", "geo"], "na", L("LocalBusiness schema", "LocalBusiness 结构化数据"),
      L("Only scored for the Local business site type.", "仅在“本地商家”站点类型下评估。"));
  } else if (!bestLocal) {
    add("localbusiness-schema", "schema", 3, ["seo", "geo"], "fail", L("LocalBusiness schema", "LocalBusiness 结构化数据"),
      L("No LocalBusiness schema found.", "未找到 LocalBusiness 结构化数据。"),
      L("Add LocalBusiness JSON-LD with name, url, address, telephone, openingHours and geo coordinates.", "添加包含 name、url、address、telephone、openingHours 和 geo 坐标的 LocalBusiness JSON-LD。"));
  } else {
    const localStatus: CheckStatus = bestLocal.missingCore.length === 0 && bestLocal.issues.length === 0 ? "pass" : "warn";
    add("localbusiness-schema", "schema", 3, ["seo", "geo"], localStatus, L("LocalBusiness schema", "LocalBusiness 结构化数据"),
      L(`${bestLocal.type} schema found.${bestLocal.missingCore.length ? ` Missing core: ${bestLocal.missingCore.join(", ")}.` : ""}${bestLocal.missingRecommended.length ? ` Recommended: ${bestLocal.missingRecommended.join(", ")}.` : ""}`, `找到 ${bestLocal.type} 结构化数据。${bestLocal.missingCore.length ? `缺少核心字段：${bestLocal.missingCore.join("、")}。` : ""}${bestLocal.missingRecommended.length ? `建议补充：${bestLocal.missingRecommended.join("、")}。` : ""}`),
      localStatus === "pass" ? undefined : L("Include name, url/core address, telephone, opening hours and logo.", "补充名称、网址、地址、电话、营业时间和 logo。"),
      [...bestLocal.missingCore.map((field) => `core: ${field}`), ...bestLocal.issues.map((field) => `invalid: ${field}`)]);
  }

  if (!editorial) {
    add("article-schema", "schema", 3, ["seo", "geo"], "na", L("Article schema", "Article 结构化数据"), L("For articles and news pages.", "适用于文章与新闻。"));
    add("author-info", "trust", 2, geo, "na", L("Author information", "作者信息"), L("For articles and news pages.", "适用于文章与新闻。"));
  } else if (!bestArticle) {
    add("article-schema", "schema", 3, ["seo", "geo", "aeo"], "fail", L("Article schema", "Article 结构化数据"),
      L("No Article, BlogPosting or NewsArticle schema found.", "未找到 Article、BlogPosting 或 NewsArticle 结构化数据。"),
      L("Add Article JSON-LD with headline, datePublished, dateModified, author, image and publisher.", "添加包含 headline、datePublished、dateModified、author、image 和 publisher 的 Article JSON-LD。"));
    const hasAuthor = Boolean(page.metaAuthor || metaOne("article:author") || relAuthor || /(?:written by|author:)\s+\S+|作者[:：]\s*\S+/i.test(page.visibleText));
    add("author-info", "trust", 2, geo, hasAuthor ? "pass" : "warn", L("Author information", "作者信息"),
      hasAuthor ? L("Author byline or meta author found.", "找到作者署名或 author 元标签。") : L("No visible author, byline or author meta tag found.", "未找到可见作者、署名或 author 元标签。"),
      hasAuthor ? undefined : L("Show an author name with credentials and link to an author page; add author to Article schema.", "展示作者姓名与资历并链接到作者页面，同时在 Article 结构化数据中添加 author。"));
  }
  if (editorial && bestArticle) {
    const articleOk = bestArticle.missingCore.length === 0 && bestArticle.issues.length === 0;
    add("article-schema", "schema", 3, ["seo", "geo", "aeo"], articleOk ? "pass" : "warn", L("Article schema", "Article 结构化数据"),
      L(`${bestArticle.type} schema found.${bestArticle.missingCore.length ? ` Missing core: ${bestArticle.missingCore.join(", ")}.` : ""}${bestArticle.missingRecommended.length ? ` Recommended: ${bestArticle.missingRecommended.join(", ")}.` : ""}`, `找到 ${bestArticle.type} 结构化数据。${bestArticle.missingCore.length ? `缺少核心字段：${bestArticle.missingCore.join("、")}。` : ""}${bestArticle.missingRecommended.length ? `建议补充：${bestArticle.missingRecommended.join("、")}。` : ""}`),
      articleOk ? undefined : L("Complete headline, datePublished, dateModified, author, image and publisher.", "补全 headline、datePublished、dateModified、author、image 和 publisher。"),
      bestArticle.missingCore);
    const hasAuthor = Boolean(page.metaAuthor || metaOne("article:author") || relAuthor || bestArticle.data.author || /(?:written by|author:)\s+\S+|作者[:：]\s*\S+/i.test(page.visibleText));
    add("author-info", "trust", 2, geo, hasAuthor ? "pass" : "warn", L("Author information", "作者信息"),
      hasAuthor ? L("Author byline or schema author found.", "找到作者署名或结构化数据作者。") : L("No visible author, byline or author meta tag found.", "未找到可见作者、署名或 author 元标签。"),
      hasAuthor ? undefined : L("Show an author name with credentials and link to an author page.", "展示作者姓名与资历并链接到作者页面。"));
  }

  if (!bestFaq) {
    add("faq-schema", "schema", 2, ["aeo", "geo"], "warn", L("FAQPage schema", "FAQPage 结构化数据"),
      L("No FAQPage schema found.", "未找到 FAQPage 结构化数据。"),
      L("Mark real visible Q&A pairs with FAQPage schema; do not add questions that are not on the page.", "为页面上真实可见的问答添加 FAQPage 结构化数据，不要添加页面上没有的问题。"));
  } else {
    const faqOk = bestFaq.missingCore.length === 0 && bestFaq.issues.length === 0;
    add("faq-schema", "schema", 2, ["aeo", "geo"], faqOk ? "pass" : "fail", L("FAQPage schema", "FAQPage 结构化数据"),
      faqOk ? L("FAQPage schema with valid Question/Answer pairs found.", "找到包含有效 Question/Answer 的 FAQPage 结构化数据。") : L("FAQPage schema is present but incomplete or invalid.", "FAQPage 结构化数据存在但不完整或无效。"),
      faqOk ? undefined : L("Each Question needs name and acceptedAnswer.text; Question must be in mainEntity.", "每个 Question 需要 name 和 acceptedAnswer.text，并放在 mainEntity 中。"),
      [...bestFaq.missingCore.map((field) => `core: ${field}`), ...bestFaq.issues.map((field) => `invalid: ${field}`)]);
  }

  const pathDepth = base ? base.pathname.split("/").filter(Boolean).length : 0;
  if (pathDepth < 2) {
    add("breadcrumb-schema", "schema", 1, seo, "na", L("BreadcrumbList schema", "BreadcrumbList 结构化数据"), L("Needed for deeper pages; skipped for the home page or unknown URL.", "适用于较深层页面；首页或未知 URL 不检测。"));
  } else if (!bestBreadcrumb) {
    add("breadcrumb-schema", "schema", 1, seo, "fail", L("BreadcrumbList schema", "BreadcrumbList 结构化数据"),
      L("No BreadcrumbList schema on this subpage.", "此子页面没有 BreadcrumbList 结构化数据。"),
      L("Add BreadcrumbList JSON-LD matching the visible breadcrumb trail.", "添加与页面可见面包屑一致的 BreadcrumbList JSON-LD。"));
  } else {
    const crumbOk = bestBreadcrumb.missingCore.length === 0 && bestBreadcrumb.issues.length === 0;
    add("breadcrumb-schema", "schema", 1, seo, crumbOk ? "pass" : "fail", L("BreadcrumbList schema", "BreadcrumbList 结构化数据"),
      crumbOk ? L("BreadcrumbList schema is valid.", "BreadcrumbList 结构化数据有效。") : L("BreadcrumbList schema is incomplete.", "BreadcrumbList 结构化数据不完整。"),
      crumbOk ? undefined : L("Each ListItem needs position, name and item URL; include at least 2 items.", "每个 ListItem 需要 position、name 和 item URL，至少 2 项。"),
      bestBreadcrumb.missingCore);
  }

  if (siteType !== "ecommerce") {
    add("product-schema", "schema", 3, ["seo", "geo"], "na", L("Product schema", "Product 结构化数据"), L("Only scored for the E-commerce site type.", "仅在“电商”站点类型下评估。"));
  } else if (!bestProduct) {
    add("product-schema", "schema", 3, ["seo", "geo"], "fail", L("Product schema", "Product 结构化数据"),
      L("No Product schema found.", "未找到 Product 结构化数据。"),
      L("Add Product JSON-LD with name, image, description, offers (price, priceCurrency, availability) and brand/SKU/GTIN.", "添加包含 name、image、description、offers（price、priceCurrency、availability）和 brand/SKU/GTIN 的 Product JSON-LD。"));
  } else {
    const productOk = bestProduct.missingCore.length === 0 && bestProduct.issues.length === 0;
    add("product-schema", "schema", 3, ["seo", "geo"], productOk ? "pass" : "warn", L("Product schema", "Product 结构化数据"),
      L(`Product schema found.${bestProduct.missingCore.length ? ` Missing core: ${bestProduct.missingCore.join(", ")}.` : ""}${bestProduct.missingRecommended.length ? ` Recommended: ${bestProduct.missingRecommended.join(", ")}.` : ""}`, `找到 Product 结构化数据。${bestProduct.missingCore.length ? `缺少核心字段：${bestProduct.missingCore.join("、")}。` : ""}${bestProduct.missingRecommended.length ? `建议补充：${bestProduct.missingRecommended.join("、")}。` : ""}`),
      productOk ? undefined : L("Complete offers with price, priceCurrency and availability, plus brand and a product identifier.", "补全 offers 的 price、priceCurrency、availability，以及 brand 和商品标识。"),
      [...bestProduct.missingCore.map((field) => `core: ${field}`), ...bestProduct.issues.map((field) => `invalid: ${field}`)]);
  }

  if (!bestHowto) {
    add("howto-schema", "schema", 1, ["aeo", "seo"], "na", L("HowTo schema", "HowTo 结构化数据"), L("No HowTo markup; optional for tutorial pages.", "没有 HowTo 标记；教程页面可选。"));
  } else {
    const howtoOk = bestHowto.missingCore.length === 0 && bestHowto.issues.length === 0;
    add("howto-schema", "schema", 1, ["aeo", "seo"], howtoOk ? "pass" : "fail", L("HowTo schema", "HowTo 结构化数据"),
      howtoOk ? L("HowTo schema with valid steps found.", "找到包含有效步骤的 HowTo 结构化数据。") : L("HowTo schema is incomplete.", "HowTo 结构化数据不完整。"),
      howtoOk ? undefined : L("Include name and step[] with HowToStep text or name.", "包含 name 和带 HowToStep text/name 的 step[]。"),
      bestHowto.missingCore);
  }

  if (page.videos + page.iframes === 0) {
    add("video-schema", "schema", 1, ["seo", "aeo"], "na", L("VideoObject schema", "VideoObject 结构化数据"), L("No video embeds detected.", "未检测到视频嵌入。"));
  } else if (!bestVideo) {
    add("video-schema", "schema", 1, ["seo", "aeo"], "warn", L("VideoObject schema", "VideoObject 结构化数据"),
      L("Video content found without VideoObject schema.", "页面包含视频内容但缺少 VideoObject 结构化数据。"),
      L("Add VideoObject with name, description, thumbnailUrl and uploadDate.", "添加包含 name、description、thumbnailUrl 和 uploadDate 的 VideoObject。"));
  } else {
    const videoOk = bestVideo.missingCore.length === 0 && bestVideo.issues.length === 0;
    add("video-schema", "schema", 1, ["seo", "aeo"], videoOk ? "pass" : "fail", L("VideoObject schema", "VideoObject 结构化数据"),
      videoOk ? L("VideoObject schema is valid.", "VideoObject 结构化数据有效。") : L("VideoObject schema is incomplete.", "VideoObject 结构化数据不完整。"),
      videoOk ? undefined : L("Include name, description, thumbnailUrl and uploadDate.", "包含 name、description、thumbnailUrl 和 uploadDate。"),
      bestVideo.missingCore);
  }

  // --- Trust / E-E-A-T ---
  add("privacy-link", "trust", 1, geo, privacyLink ? "pass" : "fail", L("Privacy policy link", "隐私政策链接"),
    privacyLink ? L("A privacy policy link is present.", "页面包含隐私政策链接。") : L("No privacy policy link found.", "未找到隐私政策链接。"),
    privacyLink ? undefined : L("Link your privacy policy in the footer with a descriptive label.", "在页脚用明确的文字链接隐私政策。"));

  add("terms-link", "trust", 1, geo, termsLink ? "pass" : "warn", L("Terms or conditions link", "条款链接"),
    termsLink ? L("A terms/conditions link is present.", "页面包含条款/条件链接。") : L("No terms or conditions link found.", "未找到条款或条件链接。"),
    termsLink ? undefined : L("Add terms of service or a clearly labelled policy for commercial trust.", "添加服务条款或标注清晰的商业政策，提升信任度。"));

  add("about-link", "trust", 1, geo, aboutLink ? "pass" : "warn", L("About page link", "关于页面链接"),
    aboutLink ? L("An about page link is present.", "页面包含关于页面链接。") : L("No about page link found.", "未找到关于页面链接。"),
    aboutLink ? undefined : L("Link an About page that explains who is behind the site.", "链接介绍站点背后团队的“关于我们”页面。"));

  const visibleEmail = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(page.visibleText);
  const visiblePhone = /(?:\+?\d[\d\s().-]{7,}\d)/.test(page.visibleText);
  const contactOk = hasMailto || hasTel || visibleEmail || visiblePhone || contactLink;
  add("contact-info", "trust", 1, geo, contactOk ? "pass" : "warn", L("Contact details", "联系方式"),
    contactOk ? L("Contact route found (email, phone or contact link).", "找到联系方式（邮箱、电话或联系链接）。") : L("No email, phone or contact link found.", "未找到邮箱、电话或联系链接。"),
    contactOk ? undefined : L("Add an email address, phone number or contact page so visitors and AI can verify the business.", "添加邮箱、电话或联系页面，方便访客和 AI 核实业务真实性。"));

  add("social-links", "trust", 1, geo, socialCount >= 1 ? "pass" : "warn", L("Social profiles linked", "已链接社交资料"),
    socialCount >= 1 ? L(`${socialCount} social profile link(s) found.`, `找到 ${socialCount} 个社交资料链接。`) : L("No social profile links found.", "未找到社交资料链接。"),
    socialCount >= 1 ? undefined : L("Link your active social profiles and mirror them in schema sameAs.", "链接活跃的社交资料，并在结构化数据 sameAs 中保持一致。"));

  const isCommerce = siteType === "ecommerce" || siteType === "local";
  if (!isCommerce) {
    add("reviews", "trust", 1, geo, "na", L("Reviews or ratings", "评价与评分"), L("Only scored for Local business or E-commerce site types.", "仅在“本地商家”或“电商”站点类型下评估。"));
  } else {
    const validRatings = ratingEntities.filter((entity) => entity.missingCore.length === 0 && entity.issues.length === 0).length;
    add("reviews", "trust", 1, geo, validRatings > 0 ? "pass" : "warn", L("Reviews or ratings", "评价与评分"),
      validRatings > 0 ? L(`${validRatings} valid review/rating entity found.`, `找到 ${validRatings} 个有效评价/评分实体。`) : ratingEntities.length > 0 ? L("Review/rating schema exists but is incomplete.", "评价/评分结构化数据存在但不完整。") : L("No visible reviews or AggregateRating schema found.", "未找到可见评价或 AggregateRating 结构化数据。"),
      validRatings > 0 ? undefined : L("Show genuine customer reviews on the page and mark them with Review/AggregateRating schema.", "在页面上展示真实客户评价，并用 Review/AggregateRating 结构化数据标记。"));
  }

  if (siteType !== "local") {
    add("nap-consistency", "trust", 1, geo, "na", L("NAP consistency (name, address, phone)", "NAP 一致性（名称、地址、电话）"), L("Only scored for the Local business site type.", "仅在“本地商家”站点类型下评估。"));
  } else {
    const tel = bestLocal && typeof bestLocal.data.telephone === "string" ? bestLocal.data.telephone : "";
    const hasAddress = Boolean(bestLocal?.data.address);
    if (!bestLocal || !tel || !hasAddress) {
      add("nap-consistency", "trust", 1, geo, "warn", L("NAP consistency (name, address, phone)", "NAP 一致性（名称、地址、电话）"),
        L("LocalBusiness schema is missing a telephone or address to compare.", "LocalBusiness 结构化数据缺少可对比的电话或地址。"),
        L("Add telephone and PostalAddress to LocalBusiness schema and match the visible footer contact details.", "在 LocalBusiness 结构化数据中添加 telephone 和 PostalAddress，并与页脚可见联系方式保持一致。"));
    } else {
      const digits = tel.replace(/\D/g, "");
      const pageDigits = page.visibleText.replace(/\D/g, "");
      const tail = digits.slice(-7);
      const matched = tail.length >= 7 && pageDigits.includes(tail);
      add("nap-consistency", "trust", 1, geo, matched ? "pass" : "fail", L("NAP consistency (name, address, phone)", "NAP 一致性（名称、地址、电话）"),
        matched ? L("Schema phone number appears in the visible page text.", "结构化数据中的电话号码与页面可见文本一致。") : L("Schema telephone does not match the visible page text.", "结构化数据中的电话与页面可见文本不一致。"),
        matched ? undefined : L("Make the phone number (and address) in schema match the footer contact details exactly.", "让结构化数据中的电话和地址与页脚联系方式完全一致。"));
    }
  }

  if (siteType === "directory") {
    const destinations = new Set(page.anchors.filter(a => a.text.trim()).map(a => tryUrl(a.href, base))
      .filter(u => u && u.origin === base?.origin && u.pathname !== base.pathname).map(u => u?.pathname));
    const count = base ? destinations.size : internal;
    add("directory-links", "crawl", 3, allDisc, count >= 3 ? "pass" : count ? "warn" : "fail",
      L("Directory destinations", "目录入口"), L(`${count} internal destinations.`, `识别到 ${count} 个站内入口。`),
      L("Link directly to each tool using its name.", "让每个工具名称直接链接到详情页。"));
    add("directory-headings", "content", 2, allDisc, subheadings ? "pass" : "warn",
      L("Directory headings", "目录标题"), L(`${subheadings} section headings.`, `找到 ${subheadings} 个分区或条目标题。`),
      L("Use headings for sections or entries.", "为分类或条目使用语义化小标题。"));
  }
  if (siteType === "tool" || siteType === "saas") {
    const apps = entityOfType(rawEntities, ["SoftwareApplication", "WebApplication"]);
    const complete = apps.some(app => app.data.name && app.data.applicationCategory && (app.data.description || app.data.url));
    add("app-schema", "schema", 3, ["seo","geo"], complete ? "pass" : "warn",
      L("Software identity", "软件信息"), L(`${apps.length} software entities.`, `找到 ${apps.length} 个软件实体。`),
      L("Describe the app with name, applicationCategory and description or URL.", "提供软件名称、类别以及描述或网址。"));
    const instructions = bestHowto || questions.length || /how to|example|quick start|怎么用|示例|使用说明/i.test(page.visibleText);
    add("app-guide", "content", 2, ["geo","aeo"], instructions ? "pass" : "warn",
      L("Usage guidance", "使用指引"), instructions ? L("Instructions or questions found.", "发现说明或问答。") : L("No usage example found.", "未识别到使用示例。"),
      L("Show a task, sample input and expected result.", "举例说明输入、操作和预期结果。"));
  }

  // ======================= SCORING =======================
  const counts: Record<CheckStatus, number> = { pass: 0, warn: 0, fail: 0, na: 0 };
  for (const check of checks) counts[check.status]++;
  const applicable = counts.pass + counts.warn + counts.fail;

  const totals = new Map<Category, number>();
  const categories: CategoryScore[] = categoryOrder.map((id) => {
    const items = checks.filter((check) => check.category === id);
    const catCounts: Record<CheckStatus, number> = { pass: 0, warn: 0, fail: 0, na: 0 };
    let earned = 0;
    let max = 0;
    for (const check of items) {
      catCounts[check.status]++;
      if (check.status === "na") continue;
      max += check.weight;
      earned += check.weight * scoreCheck(check);
    }
    totals.set(id, max);
    return {
      id,
      weight: categoryWeights[id],
      score: max > 0 ? Math.round((earned / max) * 100) : 0,
      counts: catCounts,
    };
  });

  const activeCategories = categories.filter((category) => category.counts.pass + category.counts.warn + category.counts.fail > 0);
  const totalWeight = activeCategories.reduce((sum, category) => sum + category.weight, 0);
  const score = totalWeight > 0 ? Math.round(activeCategories.reduce((sum, category) => sum + category.score * category.weight, 0) / totalWeight) : 0;

  const disciplines: { id: Discipline; score: number; applicable: number }[] = (["seo", "geo", "aeo"] as Discipline[]).map((id) => {
    const items = checks.filter((check) => check.disciplines.includes(id) && check.status !== "na");
    const max = items.reduce((sum, check) => sum + check.weight, 0);
    const earned = items.reduce((sum, check) => sum + check.weight * scoreCheck(check), 0);
    return { id, score: max > 0 ? Math.round((earned / max) * 100) : 0, applicable: items.length };
  });

  const topFixes: TopFix[] = checks
    .filter((check) => check.status === "fail" || check.status === "warn")
    .map((check) => {
      const missed = 1 - scoreCheck(check);
      return {
        id: check.id,
        category: check.category,
        status: check.status,
        title: check.title,
        summary: check.summary,
        advice: check.advice || check.summary,
        impact: 100 * check.weight * missed * categoryWeights[check.category] / ((totals.get(check.category) || 1) * totalWeight),
      };
    })
    .sort((a, b) => b.impact - a.impact || (a.status === "fail" ? -1 : 1) - (b.status === "fail" ? -1 : 1))
    .slice(0, 5);

  // ======================= PREVIEW =======================
  const schemaEntitiesView: SchemaEntityView[] = schema.entities.map((entity) => ({
    type: entity.type,
    fields: entity.fields,
    missingCore: entity.missingCore,
    missingRecommended: entity.missingRecommended,
    issues: entity.issues,
  }));

  const robotsPreview = robotsInfo
    ? {
        status: robotsInfo.status && robotsInfo.status >= 200 && robotsInfo.status < 300
          ? `${robotsInfo.status} OK`
          : robotsInfo.status === 404 || robotsInfo.status === 410
            ? `${robotsInfo.status} (no file)`
            : robotsInfo.error || (robotsInfo.status ? `HTTP ${robotsInfo.status}` : "unavailable"),
        groups: robotsParsed?.groups.length ?? 0,
        sitemaps: robotsParsed?.sitemaps ?? [],
        googlebotAllowed: rulesKnown ? googlebotVerdict.allowed : null,
        bots: botResults,
      }
    : null;

  const sitemapPreview = sitemapInfo
    ? {
        found: Boolean(sitemapParsed),
        url: sitemapInfo.url,
        urls: sitemapParsed ? sitemapParsed.locs.length : 0,
        isIndex: Boolean(sitemapParsed?.isIndex),
        listed: sitemapListed,
        valid: Boolean(sitemapParsed),
        source: sitemapInfo.source ?? null,
      }
    : null;

  const preview: Preview = {
    url: base?.toString() ?? null,
    title,
    titleLength: titleLen,
    description,
    descriptionLength: descriptionLen,
    canonical: canonicalResolved?.toString() ?? canonicalRaw ?? null,
    robotsMeta: robotsMetaDirectives.length ? robotsMetaDirectives.join(" | ") : null,
    viewport,
    lang: page.htmlLang,
    charset,
    keywords: metaOne("keywords"),
    hreflang: hreflangLinks,
    og,
    twitter,
    headings,
    words,
    textRatio: Math.round(textRatio * 1000) / 1000,
    readingEase: read.value,
    readingMode: read.mode,
    questions: questions.slice(0, 25),
    counts: {
      anchors: page.anchors.length,
      internal,
      external,
      genericAnchors: generic,
      images: images.length,
      missingAlt,
      imagesWithDimensions,
      lazyImages: images.filter((img) => img.loading === "lazy").length,
      subheadings,
    },
    dates: { published, modified },
    schema: {
      blocks: schema.blocks,
      types: schema.types,
      entities: schemaEntitiesView,
      microdataTypes,
    },
    robots: robotsPreview,
    sitemap: sitemapPreview,
    llms: { found: llmsFound, url: llmsInfo?.url ?? null, bytes: llmsInfo?.text?.length ?? 0 },
    network: net,
    headers: headerPairs,
    sources: {
      robotsUrl: robotsInfo?.url,
      sitemapUrl: sitemapInfo?.url,
      llmsUrl: llmsInfo?.url,
    },
  };

  return {
    version: 1,
    mode: input.mode,
    siteType,
    detectedType,
    locale,
    url: base?.toString() ?? null,
    scannedAt: new Date(now).toISOString(),
    fetchedAt: input.fetchedAt,
    score,
    grade: gradeFor(score),
    categories,
    disciplines,
    checks,
    topFixes,
    preview,
    counts,
    applicable,
  };
}
