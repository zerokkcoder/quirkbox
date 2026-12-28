import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { effects } from "../src/features/effects/catalog.ts";
import { siteConfig } from "../src/config/site.ts";

const base = process.argv[2] ?? "http://127.0.0.1:4000";
const slugs = readdirSync("src/app/tools", { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(`src/app/tools/${entry.name}/page.tsx`))
  .map((entry) => entry.name);
const effectPaths = ["/effects", ...effects.map(item => "/effects/" + item.slug), "/docs"];
const routes = ["/", "/pricing", ...effectPaths, "/about", "/privacy", "/terms", "/tools", ...slugs.map((slug) => "/tools/" + slug)];
assert(slugs.length >= 20, "Expected at least the 20 published tools");

async function get(path) {
  const response = await fetch(new URL(path, base), { redirect: "manual", signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 200, path);
  return response.text();
}

const sitemap = await get("/sitemap.xml");
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
assert.equal(urls.length, routes.length * 2);
const origin = new URL(urls[0]).origin;
if (process.argv.includes("--production")) {
  assert.equal(origin, "https://starrudder.cc", "Rebuild with the production NEXT_PUBLIC_SITE_URL");
  const me = await fetch(new URL("/api/me", base), { redirect: "manual", signal: AbortSignal.timeout(10000) });
  assert.equal(me.status, 200);
  assert.match(me.headers.get("cache-control") ?? "", /no-store/);
  const account = await me.json();
  assert.ok(account.user === null && typeof account.loginEnabled === "boolean", "Unexpected guest session");
  console.log("Production origin verified. Sign-in", account.loginEnabled ? "enabled" : "paused");
}
const robots = await get("/robots.txt");
assert(robots.includes(`Sitemap: ${origin}/sitemap.xml`), "robots.txt sitemap");
const titles = new Set();
let protectedContact = false;

for (const path of ["/admin", "/admin/dashboard"]) {
  const admin = await get(path);
  assert(!urls.includes(origin + path));
  assert(/name="robots" content="noindex, nofollow"/.test(admin));
  assert(admin.includes("正在验证管理员会话") && admin.includes('lang="zh"') && !admin.includes('hreflang="en"'));
  assert(!admin.includes('<form'), path + " should wait for session verification before rendering forms");
}
assert(!urls.includes(origin + "/zh/admin"));
const legacy = await fetch(new URL("/zh/admin", base), { redirect: "manual" });
assert.equal(legacy.status, 404);
assert.equal(legacy.headers.get("location"), null);
for (const path of [...effectPaths, "/pricing"]) {
  const res = await fetch(new URL("/en" + path, base), { redirect: "manual" });
  assert.equal(res.status, 308);
  assert.equal(new URL(res.headers.get("location"), base).pathname, path);
}
for (const prefix of ["", "/zh"]) {
  const login = prefix + "/login";
  assert(!urls.includes(origin + login));
  assert.match(await get(login), /name="robots" content="noindex, nofollow"/);
  for (const path of ["/dashboard", "/dashboard/orders", "/dashboard/licenses", "/dashboard/sites",
    "/dashboard/analytics", "/dashboard/security", "/dashboard/billing", "/checkout/result"]) {
    const current = prefix + path;
    assert(!urls.includes(origin + current), current);
    const next = prefix + (path === "/checkout/result" ? "/dashboard/orders" : path);
    const target = login + "?next=" + encodeURIComponent(next);
    const response = await fetch(new URL(current, base), { redirect: "manual", signal: AbortSignal.timeout(30000) });
    if (response.status === 307) {
      assert.equal(response.headers.get("location"), target, current);
    } else {
      // Next.js can stream the page shell before it sends the login redirect.
      assert.equal(response.status, 200, current);
      const html = await response.text();
      assert.match(html, /name="robots" content="noindex, nofollow"/, current);
      assert(html.includes(target), current + " login destination");
    }
  }
  for (const path of ["/effects/missing", "/effects/snow/extra", "/docs/extra", "/pricing/extra"]) {
    const res = await fetch(new URL(prefix + path, base), { redirect: "manual" });
    assert.equal(res.status, 404, prefix + path);
  }
}

for (const locale of ["en", "zh"]) {
  const suffix = locale === "zh" ? "-zh" : "";
  const short = await get("/llms" + suffix + ".txt");
  const sections = (await get("/llms-full" + suffix + ".txt")).replaceAll("\r\n", "\n").split("\n## ");
  for (const path of routes) {
    const zh = path === "/" ? "/zh" : "/zh" + path;
    const current = locale === "zh" ? zh : path;
    assert(urls.includes(origin + current), current);
    const html = await get(current);
    if (path === "/" || path === "/tools") {
      const cards = [...html.matchAll(/<a\b[^>]* id="tool-([^"]+)"/g)].map(match => match[1]);
      assert.deepEqual(cards.sort(), [...slugs].sort(), current + " tool directory");
      assert.equal(html.match(/<h2\b/g)?.length, cards.length, current + " tool headings");
      const footer = html.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/)?.[1] ?? "";
      assert(footer.includes('href="' + (locale === "zh" ? "/zh" : "") + '/privacy"'), current + " privacy link");
      if (!footer.includes('href="mailto:' + siteConfig.contact + '"')) {
        assert(new URL(base).origin === "https://starrudder.cc" &&
          footer.includes('href="/cdn-cgi/l/email-protection') && html.includes("/email-decode.min.js"),
        current + " missing contact link");
        protectedContact = true;
      }
      const groups = [...html.matchAll(/id="category-([^"]+)"/g)].map(match => match[1]);
      assert.deepEqual(groups, ["creative", "engineering", "business", "workplace", "life"], current);
    }
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    assert(title?.trim() && !titles.has(title), current + " missing or duplicate title");
    titles.add(title);
    if (effectPaths.includes(path)) {
      const url = "https://starrudder.cc" + current;
      assert(short.includes("(" + url + ")") && sections.some(part => part.includes("\nURL: " + url + "\n")), url);
      assert(html.includes('property="og:title"'), current);
    }
    assert(/<meta name="description" content="[^"]+"/.test(html), current + " description");
    assert.equal(html.match(/<h1\b/g)?.length, 1, current + " heading");
    assert(html.includes(`lang="${locale}"`), current + " language");
    if (path === "/about" && html.includes('href="/NOTICE.txt"')) {
      assert((await get("/NOTICE.txt")).includes("Electronic Frontier Foundation"), "Missing credits");
    }
    const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
    assert.equal(new URL(canonical).href, origin + current, current);
    for (const [lang, expected] of [["en", path], ["zh", zh]]) {
      const href = html.match(new RegExp('hreflang="' + lang + '" href="([^"]+)"', "i"))?.[1];
      assert.equal(new URL(href).href, origin + expected, current + " → " + lang);
    }
    if (path === "/effects" || path.startsWith("/effects/")) {
      const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map(([, json]) => JSON.parse(json));
      const crumbs = schemas.find(s => s["@type"] === "BreadcrumbList");
      assert.equal(crumbs?.itemListElement.at(-1).item, canonical, current);
      if (path === "/effects") {
        const list = schemas.find(s => s["@type"] === "ItemList");
        assert.deepEqual(list?.itemListElement.map(i => i.url), effects.map(e => canonical + "/" + e.slug));
      } else {
        const demo = effects.find(e => path === "/effects/" + e.slug && e.tier === "demo");
        if (demo) {
          assert(html.includes(locale === "zh" ? "仅演示" : "Demo only"));
          for (const suffix of ["", "-preview"]) assert(existsSync("public/data/scenes/" + demo.slug + suffix + ".webp"));
        }
        const page = schemas.find(s => s["@type"] === "WebPage");
        assert.equal(page?.url, canonical, current);
        assert.equal(page.inLanguage, locale === "zh" ? "zh-CN" : "en");
        assert(title.includes(page.name) && page.description, current);
        assert(html.includes('property="og:image" content="' + page.image + '"'), current);
        assert(html.includes('name="twitter:image" content="' + page.image + '"'), current);
      }
    }
    if (path === "/pricing") {
      const url = "https://starrudder.cc" + current;
      assert(short.includes("(" + url + ")") && sections.some(part => part.includes("\nURL: " + url + "\n")), url);
      const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
      assert(main?.includes('href="' + (locale === "zh" ? "/zh" : "") + '/tools"'));
      for (const name of ["Free", "Pro", "Business"]) assert(main.includes(">" + name + "</h2>"), name);
      for (const [name, usd] of [["Pro", 19], ["Business", 49]]) {
        const plan = main.split(">" + name + "</h2>")[1].split("</section>")[0];
        assert(plan.includes("USD " + usd + " · "), current + " " + name + " price");
      }
      for (const effect of effects) {
        if (effect.tier === "demo") {
          assert(!main.includes("/data/scenes/" + effect.slug + "-preview.webp"));
          continue;
        }
        assert(main.includes(effect.name[locale]), current + " " + effect.slug);
        assert(main.includes("/data/scenes/" + effect.slug + "-preview.webp"));
        for (const suffix of ["", "-preview"]) {
          assert(existsSync("public/data/scenes/" + effect.slug + suffix + ".webp"));
        }
      }
      assert(!main.includes("build/effects/"));
      assert(!main.includes("/checkout"), current + " is a preview");
    }
    if (path.startsWith("/tools/")) {
      const url = "https://starrudder.cc" + current;
      const section = sections.find(part => part.includes("\nURL: " + url + "\n"));
      assert(short.includes("(" + url + ")") && section, url);
      const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map(([, json]) => JSON.parse(json));
      const app = schemas.find(item => item["@type"] === "SoftwareApplication");
      assert.equal(app?.url, canonical, current);
      assert.equal(app.inLanguage, locale === "zh" ? "zh-CN" : "en", current);
      const faq = schemas.find(item => item["@type"] === "FAQPage")?.mainEntity;
      assert(faq?.length, current + " FAQ");
      const pairs = faq.map(question => "- Q: " + question.name + "\n  A: " + question.acceptedAnswer.text);
      assert.equal(section.slice(section.indexOf("- Q: ")).trimEnd(), pairs.join("\n"), current + " FAQ");
    }
  }
  console.log(locale, routes.length, "routes verified");
}
if (protectedContact) console.warn("Cloudflare rewrote the contact link. Check the rendered mailto address in Chrome.");
