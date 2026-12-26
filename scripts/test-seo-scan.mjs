import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openQuota } from "../src/features/seo-scan/lib/quota.ts";
import { siteTypeNames, weightsFor } from "../src/features/seo-scan/lib/profiles.ts";
import { analyze } from "../src/features/seo-scan/lib/analyze.ts";
import { renderMarkdown } from "../src/features/seo-scan/lib/render.ts";
import { decodeBody, fetchScanInput, errorCode, safeGet } from "../src/features/seo-scan/lib/fetch.ts";
import { parseHtml } from "../src/features/seo-scan/lib/parse.ts";
import { crawlers, parseRobots, resolveRobots } from "../src/features/seo-scan/lib/robots.ts";
import { extractSchema } from "../src/features/seo-scan/lib/schema.ts";
import { isPrivateIp, normalizeTargetUrl, urlBlockedReason } from "../src/features/seo-scan/lib/url.ts";

test("three successful scans persist across restarts and Pro expiry preserves usage", t => {
  const dir = mkdtempSync(join(tmpdir(), "sr-seo-"));
  const file = join(dir, "trial.sqlite");
  let ledger = openQuota(file);
  t.after(() => { ledger.close(); rmSync(dir, { recursive: true, force: true }); });
  const id = ledger.issue();
  const other = ledger.issue();
  assert.equal(ledger.status(id).remaining, 3);
  assert.equal(ledger.consume(id).remaining, 2);
  ledger.close();
  ledger = openQuota(file);
  assert.equal(ledger.consume(id).remaining, 1);
  assert.equal(ledger.consume(id).remaining, 0);
  assert.equal(ledger.consume(id), null);
  assert.equal(ledger.consume("forged"), null);
  assert.equal(ledger.status(other).remaining, 3);
  const ref = ledger.status(id).reference;
  assert.equal(ledger.consume(ref), null);
  assert.ok(ledger.setExpiry(ref, Date.now() + 60000));
  assert.equal(ledger.consume(id).pro, true);
  assert.ok(ledger.setExpiry(ref, 0));
  assert.equal(ledger.consume(id), null);
});

test("auto-detect page templates, apply profile weights and respect manual override", () => {
  for (const locale of ["zh", "en"]) {
    const m = JSON.parse(readFileSync(new URL("../messages/" + locale + ".json", import.meta.url)));
    assert.deepEqual(m.seoScan.siteTypes, siteTypeNames[locale]);
  }
  const cases = {
    directory: "CollectionPage", tool: "WebApplication", local: "LocalBusiness", ecommerce: "Product",
    content: "BlogPosting", news: "NewsArticle", docs: "TechArticle", course: "Course",
    forum: "QAPage", profile: "ProfilePage", video: "VideoObject", business: "Organization",
    general: "WebPage", saas: "SoftwareApplication", landing: "WebPage",
  };
  for (const [type, schema] of Object.entries(cases)) {
    const url = "https://example.com/" + ({saas:"pricing", landing:"promo/holiday"}[type] ?? "");
    const input = {mode:"html", baseUrl:url, html:'<script type="application/ld+json">{"@type":"' + schema + '"}</script>', fetchedAt:new Date().toISOString()};
    const result = analyze(input, {siteType:"auto"});
    assert.equal(result.siteType, type);
    assert.equal(Math.round(Object.values(weightsFor(type)).reduce((a,b)=>a+b,0)*100), 100);
    assert.equal(analyze(input,{siteType:"business"}).siteType, "business");
    if (type === "tool" || type === "directory") assert.equal(check(result,"word-count").status,"na");
    if (type === "tool") assert.equal(check(result,"app-schema").status,"warn");
  }
});

test("live StarRudder URL reaches the analyzer", { skip: !process.env.SEO_SCAN_LIVE }, async () => {
  const input = await fetchScanInput(new URL("https://starrudder.cc/"));
  assert.equal(input.network.status, 200);
  const report = analyze(input, { locale: "zh", siteType: "auto" });
  assert.equal(report.siteType, "directory");
  assert.match(report.preview.title, /StarRudder/i);
  assert.ok(report.checks.some(c => c.id === "http-status" && c.status === "pass"));
  assert.ok(!report.preview.headers.some(h => h.name === "set-cookie"));
});

test("connection errors and internal failures are distinct", () => {
  assert.equal(errorCode({ code: "ECONNRESET" }), "connection");
  assert.equal(errorCode({ code: "ENOTFOUND" }), "dns");
  assert.equal(errorCode(new TypeError("analysis")), "server");
});

test("proxy rejects private redirects, error pages and stalled connections", async (t) => {
  const previous = process.env.SEO_SCAN_PROXY;
  const proxy = createServer();
  const targets = [];
  const sockets = new Set();
  proxy.on("connect", (req, socket) => {
    targets.push(req.url);
    sockets.add(socket);
    socket.on("error", () => socket.destroy());
    if (targets.length === 3) return;
    socket.write("HTTP/1.1 200 Connection established\r\n\r\n");
    socket.once("data", () => {
      const status = targets.length === 1 ? "302 Found\r\nLocation: http://localhost/" : "403 Forbidden";
      socket.end("HTTP/1.1 " + status + "\r\nContent-Length: 0\r\n\r\n");
    });
  });
  proxy.listen(0, "127.0.0.1");
  await once(proxy, "listening");
  t.after(() => {
    if (previous === undefined) delete process.env.SEO_SCAN_PROXY;
    else process.env.SEO_SCAN_PROXY = previous;
    for (const socket of sockets) socket.destroy();
    proxy.close();
  });
  process.env.SEO_SCAN_PROXY = "http://127.0.0.1:" + proxy.address().port;
  const url = new URL("http://1.1.1.1/");
  await assert.rejects(fetchScanInput(url), { code: "blockedUrl" });
  await assert.rejects(fetchScanInput(url), { upstreamStatus: 403 });
  await assert.rejects(safeGet(url, { timeoutMs: 200, maxBytes: 100 }), error => errorCode(error) === "timeout");
  assert.deepEqual(targets, Array(3).fill("1.1.1.1:80"));
});

const html = `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Acme Widgets — Built for Modern Teams</title>
<meta name="description" content="Acme Widgets helps operations teams track orders, cut delays and keep every warehouse moving with simple real-time dashboards.">
<link rel="canonical" href="https://example.com/widgets">
<link rel="icon" href="/favicon.ico">
<meta property="og:title" content="Acme Widgets"><meta property="og:description" content="Widgets for ops teams."><meta property="og:image" content="https://example.com/og.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Organization","name":"Acme","url":"https://example.com","logo":"https://example.com/logo.png","sameAs":["https://github.com/acme","https://www.linkedin.com/company/acme"],"contactPoint":{"@type":"ContactPoint","email":"hello@example.com"}},{"@type":"WebSite","name":"Acme","url":"https://example.com","potentialAction":{"@type":"SearchAction","target":{"@type":"EntryPoint","urlTemplate":"https://example.com/search?q={search_term_string}"},"query-input":"required name=search_term_string"}},{"@type":"FAQPage","mainEntity":[{"@type":"Question","name":"How do widgets work?","acceptedAnswer":{"@type":"Answer","text":"Widgets sync orders to your dashboard."}}]}]}</script>
<link rel="stylesheet" href="/app.css"><script src="/app.js" defer></script>
</head><body>
<header><nav><a href="/">Home</a><a href="/about">About</a><a href="/contact">Contact</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="https://github.com/acme" rel="me">GitHub</a></nav></header>
<main><article><h1>Acme Widgets for operations teams</h1><p>Acme Widgets gives operations teams live order tracking, fewer delays and simple dashboards that show every warehouse at a glance.</p><h2>How do widgets work?</h2><p>Widgets connect to your order system and display live status updates on one shared dashboard for every team.</p><h2>Why choose Acme?</h2><p>Teams switch because setup takes minutes and the dashboards are easy to read without training or consultants.</p><ul><li>Fast setup</li><li>Clear dashboards</li></ul><img src="/shot.png" alt="Dashboard screenshot" width="1200" height="630" loading="lazy"><p><a href="https://example.com/pricing">Pricing</a> and <a href="https://example.com/docs">Documentation</a>.</p></article></main>
<footer><p><a href="mailto:hello@example.com">hello@example.com</a> +1 555 123 4567</p></footer>
</body></html>`;

const now = 1_700_000_000_000;

function check(report, id) {
  const found = report.checks.find((item) => item.id === id);
  assert.ok(found, `missing check ${id}`);
  return found;
}

test("URL normalization and SSRF guards", () => {
  assert.equal(normalizeTargetUrl("example.com/a#frag")?.toString(), "https://example.com/a");
  assert.equal(normalizeTargetUrl("  http://example.com/x  ")?.toString(), "http://example.com/x");
  assert.equal(normalizeTargetUrl(""), null);
  assert.equal(normalizeTargetUrl("ftp://example.com/x"), null);
  assert.equal(normalizeTargetUrl("javascript:alert(1)"), null);
  assert.equal(normalizeTargetUrl(`https://example.com/${"a".repeat(2100)}`), null);

  for (const ip of ["127.0.0.1", "10.0.0.1", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "198.18.0.1", "224.0.0.1", "::1", "::", "fc00::1", "fd12::1", "fe80::1", "ff02::1", "2001:db8::1", "::ffff:127.0.0.1"]) {
    assert.equal(isPrivateIp(ip), true, ip);
  }
  for (const ip of ["8.8.8.8", "1.1.1.1", "172.32.0.1", "2606:4700:4700::1111", "::ffff:8.8.8.8"]) {
    assert.equal(isPrivateIp(ip), false, ip);
  }

  assert.equal(urlBlockedReason(new URL("https://example.com/x")), null);
  assert.equal(urlBlockedReason(new URL("http://8.8.8.8/")), null);
  assert.equal(urlBlockedReason(new URL("http://[2606:4700:4700::1111]/")), null);
  assert.equal(urlBlockedReason(new URL("http://localhost/")), "privateHost");
  assert.equal(urlBlockedReason(new URL("http://127.0.0.1/")), "privateHost");
  assert.equal(urlBlockedReason(new URL("http://[::1]/")), "privateHost");
  assert.equal(urlBlockedReason(new URL("http://[::ffff:127.0.0.1]/")), "privateHost");
  assert.equal(urlBlockedReason(new URL("http://169.254.169.254/latest/meta-data/")), "privateHost");
  assert.equal(urlBlockedReason(new URL("http://shop.local/")), "privateHost");
  assert.equal(urlBlockedReason(new URL("http://intranet/")), "privateHost");
  assert.equal(urlBlockedReason(new URL("ftp://example.com/")), "scheme");
  assert.equal(urlBlockedReason(new URL("https://user:pass@example.com/")), "credentials");
});

test("robots.txt groups, wildcards, longest match and crawler coverage", () => {
  const parsed = parseRobots(`User-agent: *
Disallow: /private
Allow: /private/public

User-agent: GPTBot
User-agent: SomeBot
Disallow: /

User-agent: Googlebot
Disallow: /nogoogle
Allow: /nogoogle$
Disallow: /tie
Allow: /tie
Crawl-delay: 5
Sitemap: https://example.com/sitemap.xml
`);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.groups.length, 3);
  assert.deepEqual(parsed.sitemaps, ["https://example.com/sitemap.xml"]);
  assert.equal(resolveRobots(parsed, "Googlebot", "/nogoogle").allowed, true);
  assert.equal(resolveRobots(parsed, "Googlebot", "/tie").allowed, true);
  assert.equal(resolveRobots(parsed, "Googlebot/2.1", "/private/x").allowed, true);
  assert.equal(resolveRobots(parsed, "GPTBot", "/anything").allowed, false);
  assert.equal(resolveRobots(parsed, "SomeBot", "/").rule, "Disallow: /");
  assert.equal(resolveRobots(parsed, "OtherBot", "/private/x").allowed, false);
  assert.equal(resolveRobots(parsed, "OtherBot", "/private/public/item").allowed, true);
  assert.equal(resolveRobots(parsed, "OtherBot", "/public").allowed, true);

  const wildcards = parseRobots("User-agent: *\nDisallow: /tmp*\nDisallow: /*.pdf$\n");
  assert.equal(resolveRobots(wildcards, "AnyBot", "/tmpfiles").allowed, false);
  assert.equal(resolveRobots(wildcards, "AnyBot", "/a/b.pdf").allowed, false);
  assert.equal(resolveRobots(wildcards, "AnyBot", "/a/b.pdf?x=1").allowed, true);
  assert.equal(resolveRobots(wildcards, "AnyBot", "/about").allowed, true);

  const empty = parseRobots("User-agent: *\nDisallow:\n");
  assert.equal(resolveRobots(empty, "AnyBot", "/anything").allowed, true);
  assert.equal(parseRobots("<!doctype html><html>oops</html>").valid, false);
  assert.equal(parseRobots("").valid, true);

  const keys = crawlers.map((bot) => bot.key);
  for (const key of ["googlebot", "oai-searchbot", "perplexitybot", "claude-searchbot", "chatgpt-user", "gptbot", "ccbot", "google-extended"]) {
    assert.ok(keys.includes(key), key);
  }
});

test("HTML parser extracts metadata, text and structured blocks", () => {
  const page = parseHtml(`<!doctype html><html lang="zh-CN"><head><title>A &amp; B</title><meta charset="utf-8"><meta name="description" content="D &quot;x&quot;"><script>var a = "<h1>no</h1>";</script><style>.x{color:red}</style><script type="application/ld+json">{"@type":"Thing"}</script></head><body><h1>Hello <em>World</em></h1><img src="a.png"><img src="b.png" alt=""><a href="/about">About us</a><a href="javascript:void(0)"></a><p>3 &lt; 4 &amp;&amp; 5 &gt; 2</p></body></html>`);
  assert.equal(page.doctype, "html");
  assert.equal(page.htmlLang, "zh-CN");
  assert.equal(page.title, "A & B");
  assert.equal(page.meta.find((item) => item.key === "description")?.content, 'D "x"');
  assert.equal(page.meta.find((item) => item.key === "charset")?.content, "utf-8");
  assert.deepEqual(page.headings, [{ level: 1, text: "Hello World" }]);
  assert.equal(page.images.length, 2);
  assert.equal(page.images[0].alt, null);
  assert.equal(page.images[1].alt, "");
  assert.deepEqual(page.anchors.map((item) => item.text), ["About us", ""]);
  assert.ok(page.visibleText.includes("Hello World"));
  assert.ok(page.visibleText.includes("3 < 4 && 5 > 2"));
  assert.ok(!page.visibleText.includes("var a"));
  assert.ok(!page.visibleText.includes("color:red"));
  assert.equal(page.jsonLd.length, 1);
  assert.equal(page.jsonLd[0].valid, true);
});

test("a WebSite without site search or social profiles is valid", () => {
  const source = '<script type="application/ld+json">{"@type":"WebSite","name":"Test","url":"https://example.com/"}</script>';
  const result = analyze({ mode: "html", html: source, fetchedAt: new Date().toISOString() }, { locale: "en", siteType: "business" });
  assert.equal(check(result, "website-schema").status, "pass");
  assert.equal(check(result, "sameas-links").status, "na");
});

test("structured data validation catches missing and invalid fields", () => {
  const valid = { "@context": "https://schema.org", "@graph": [
    { "@type": "Organization", "name": "Acme", "url": "https://example.com", "logo": "https://example.com/l.png", "sameAs": ["https://github.com/acme"] },
    { "@type": "WebSite", "name": "Acme", "url": "https://example.com", "potentialAction": { "@type": "SearchAction", "target": { "@type": "EntryPoint", "urlTemplate": "https://example.com/search?q={q}" } } },
  ] };
  const parsed = extractSchema([
    { raw: JSON.stringify(valid), value: valid, valid: true },
    { raw: "{broken", valid: false, error: "Unexpected token" },
    { raw: JSON.stringify({ "@type": "Product", name: "Widget", image: "https://example.com/w.png", offers: { "@type": "Offer", price: "9.99", priceCurrency: "USD" } }), value: { "@type": "Product", name: "Widget", image: "https://example.com/w.png", offers: { "@type": "Offer", price: "9.99", priceCurrency: "USD" } }, valid: true },
    { raw: JSON.stringify({ "@type": "Organization", name: "Bad", url: "not a url", logo: "https://example.com/l.png" }), value: { "@type": "Organization", name: "Bad", url: "not a url", logo: "https://example.com/l.png" }, valid: true },
    { raw: JSON.stringify({ "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: "Q?", acceptedAnswer: { "@type": "Answer", text: "" } }] }), value: { "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: "Q?", acceptedAnswer: { "@type": "Answer", text: "" } }] }, valid: true },
  ], { types: [], props: [] });
  const byType = (type) => parsed.rawEntities.filter((entity) => entity.type === type);
  const orgs = byType("Organization");
  assert.equal(orgs.length, 2);
  assert.deepEqual(orgs[0].missingCore, []);
  assert.deepEqual(orgs[0].missingRecommended, ["contactPoint", "address"]);
  assert.deepEqual(orgs[1].issues, ["url"]);
  assert.ok(orgs[1].missingRecommended.includes("sameAs"));
  assert.equal(byType("WebSite").length, 1);
  assert.equal(byType("WebSite")[0].issues.length, 0);
  const product = byType("Product")[0];
  assert.deepEqual(product.missingCore, []);
  assert.deepEqual(product.missingRecommended.sort(), ["brand", "description", "sku"]);
  assert.deepEqual(byType("FAQPage")[0].issues, ["mainEntity"]);
  assert.equal(parsed.blocks.filter((block) => !block.valid).length, 1);
  assert.ok(parsed.types.includes("Organization") && parsed.types.includes("Product"));
});

test("HTML mode report scores, skips network checks and renders Markdown", () => {
  const report = analyze({ mode: "html", html, fetchedAt: new Date(now).toISOString() }, { locale: "en", siteType: "business", now });
  assert.equal(report.version, 1);
  assert.equal(report.mode, "html");
  assert.ok(report.score >= 0 && report.score <= 100);
  assert.ok(report.checks.length >= 55, `only ${report.checks.length} checks`);
  assert.equal(report.categories.length, 6);
  assert.equal(report.disciplines.length, 3);
  assert.equal(report.counts.na + report.counts.pass + report.counts.warn + report.counts.fail, report.checks.length);
  for (const [id, expected] of [
    ["title", "pass"], ["meta-description", "pass"], ["open-graph", "pass"], ["canonical", "pass"],
    ["heading-h1", "pass"], ["question-answers", "pass"], ["organization-schema", "pass"],
    ["sameas-links", "pass"], ["website-schema", "pass"], ["faq-schema", "pass"],
    ["structured-data", "pass"], ["http-status", "na"], ["https", "na"], ["robots-accessible", "na"],
    ["sitemap", "na"], ["llms-txt", "na"], ["localbusiness-schema", "na"], ["article-schema", "na"],
    ["product-schema", "na"], ["reviews", "na"],
  ]) {
    assert.equal(check(report, id).status, expected, id);
  }
  assert.ok(report.topFixes.length > 0 && report.topFixes.length <= 5);
  for (let index = 1; index < report.topFixes.length; index++) {
    assert.ok(report.topFixes[index - 1].impact >= report.topFixes[index].impact);
  }
  assert.equal(report.preview.questions.length, 2);
  assert.ok(report.preview.questions.every((item) => item.answered));
  assert.equal(report.preview.schema.entities.length, 4);

  const markdown = renderMarkdown(report);
  assert.ok(markdown.startsWith("# SEO, GEO & AEO scan report"));
  assert.ok(markdown.includes("Acme Widgets — Built for Modern Teams"));
  assert.ok(markdown.includes(`${report.score}/100`));
  assert.ok(markdown.includes("**PASS** Title tag"));
  assert.ok(!markdown.includes("var a ="));
  assert.doesNotThrow(() => JSON.stringify(report));

  const zh = analyze({ mode: "html", html, fetchedAt: new Date(now).toISOString() }, { locale: "zh", siteType: "ecommerce", now });
  assert.ok(renderMarkdown(zh).startsWith("# SEO、GEO 与 AEO 扫描报告"));
  assert.equal(check(zh, "product-schema").status, "fail");
  assert.equal(check(zh, "article-schema").status, "na");
  const local = analyze({ mode: "html", html, fetchedAt: new Date(now).toISOString() }, { locale: "en", siteType: "local", now });
  assert.equal(check(local, "localbusiness-schema").status, "fail");
  assert.equal(check(local, "nap-consistency").status, "warn");
  assert.equal(check(zh, "title").title, "标题标签");
});

test("URL mode network, robots, sitemap and llms checks", () => {
  const input = {
    mode: "url",
    requestedUrl: "https://example.com/widgets",
    finalUrl: "https://example.com/widgets",
    network: {
      status: 200, statusText: "OK", httpVersion: "HTTP/1.1", ttfbMs: 120, totalMs: 240,
      transferBytes: 6000, decodedBytes: 14000,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "content-encoding": "gzip",
        "strict-transport-security": "max-age=31536000; includeSubDomains",
        "cache-control": "public, max-age=300",
        "content-security-policy": "default-src 'self'",
        "x-content-type-options": "nosniff",
        "referrer-policy": "strict-origin-when-cross-origin",
        "x-frame-options": "DENY",
      },
      redirects: [],
    },
    html,
    robots: {
      url: "https://example.com/robots.txt",
      status: 200,
      text: "User-agent: *\nDisallow: /private\n\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: PerplexityBot\nDisallow: /\n\nSitemap: https://example.com/sitemap.xml\n",
    },
    sitemap: { url: "https://example.com/sitemap.xml", status: 200, text: '<?xml version="1.0"?><urlset><url><loc>https://example.com/widgets</loc></url></urlset>', source: "robots" },
    llms: { url: "https://example.com/llms.txt", status: 404, text: "Not found" },
    fetchedAt: new Date(now).toISOString(),
  };
  const report = analyze(input, { locale: "en", siteType: "business", now });
  for (const [id, expected] of [
    ["http-status", "pass"], ["https", "pass"], ["hsts", "pass"], ["ttfb", "pass"], ["compression", "pass"],
    ["response-size", "pass"], ["cache-control", "pass"], ["security-headers", "pass"], ["redirect-chain", "pass"],
    ["robots-accessible", "pass"], ["robots-global", "pass"], ["sitemap", "pass"], ["sitemap-in-robots", "pass"],
    ["ai-crawlers", "warn"], ["llms-txt", "na"], ["canonical", "pass"],
  ]) {
    assert.equal(check(report, id).status, expected, id);
  }
  const bots = report.preview.robots.bots;
  assert.equal(bots.find((bot) => bot.key === "gptbot").allowed, false);
  assert.equal(bots.find((bot) => bot.key === "googlebot").allowed, true);
  assert.equal(bots.find((bot) => bot.key === "oai-searchbot").allowed, true);
  assert.equal(bots.find((bot) => bot.key === "perplexitybot").allowed, false);
  assert.equal(report.preview.sitemap.listed, true);
  assert.equal(report.preview.llms.found, false);
  assert.ok(report.score > 50);
  const markdown = renderMarkdown(report);
  assert.ok(markdown.includes("PerplexityBot") && markdown.includes("blocked"));

  const blocked = analyze({ ...input, robots: { ...input.robots, text: "User-agent: *\nDisallow: /\n" } }, { locale: "en", siteType: "business", now });
  assert.equal(check(blocked, "robots-global").fail, undefined);
  assert.equal(check(blocked, "robots-global").status, "fail");
  assert.equal(check(blocked, "ai-crawlers").status, "fail");
  assert.ok(blocked.score < report.score);
  for (const status of [404, 429, 503, undefined]) {
    const result = analyze({ ...input, robots: { url: input.robots.url, status } }, { locale: "en", siteType: "business", now });
    for (const id of ["robots-global", "ai-crawlers"]) {
      assert.equal(check(result, id).status, status === 404 ? "pass" : "na");
    }
    assert.equal(result.preview.robots.googlebotAllowed, status === 404 ? true : null);
    if (status !== 404) assert.equal(result.preview.robots.bots.length, 0);
  }

  const badSitemap = analyze({ ...input, sitemap: { url: "https://example.com/sitemap.xml", status: 200, text: "<html>not a sitemap</html>" } }, { locale: "en", siteType: "business", now });
  assert.equal(check(badSitemap, "sitemap").status, "fail");

  const missingSitemap = analyze({ ...input, sitemap: { url: "https://example.com/sitemap.xml", error: "fetchFailed" } }, { locale: "en", siteType: "business", now });
  assert.equal(check(missingSitemap, "sitemap").status, "fail");

  const noRedirects = analyze({ ...input, network: { ...input.network, status: 404, ttfbMs: 2500, redirects: [{ url: "https://example.com/a", status: 301, ms: 50 }, { url: "https://example.com/b", status: 302, ms: 40 }, { url: "https://example.com/c", status: 307, ms: 40 }], headers: {} } }, { locale: "en", siteType: "business", now });
  assert.equal(check(noRedirects, "http-status").status, "fail");
  assert.equal(check(noRedirects, "ttfb").status, "fail");
  assert.equal(check(noRedirects, "redirect-chain").status, "fail");
  assert.equal(check(noRedirects, "security-headers").status, "fail");
  assert.equal(check(noRedirects, "hsts").status, "fail");
});

test("response decoding prefers header charset and falls back to UTF-8", () => {
  const gbk = Buffer.from([0x2e, 0x2e]); // ".." placeholder bytes
  assert.equal(decodeBody(gbk, "text/html; charset=utf-8"), "..");
  const utf8 = Buffer.from("<meta charset=\"utf-8\"><p>你好</p>", "utf8");
  assert.ok(decodeBody(utf8, "text/html").includes("你好"));
  assert.equal(decodeBody(Buffer.from("plain", "utf8"), "text/plain; charset=not-a-real-charset"), "plain");
});
