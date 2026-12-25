import assert from "node:assert/strict";
import { readdirSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:4000";
const slugs = readdirSync("src/app/tools", { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const routes = ["/", "/about", "/tools", ...slugs.map((slug) => "/tools/" + slug)];

async function get(path) {
  const response = await fetch(new URL(path, base), { redirect: "manual" });
  assert.equal(response.status, 200, path);
  return response.text();
}

const sitemap = await get("/sitemap.xml");
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url).pathname);
assert.equal(paths.length, routes.length * 2);

for (const locale of ["en", "zh"]) {
  const suffix = locale === "zh" ? "-zh" : "";
  const short = await get("/llms" + suffix + ".txt");
  const full = await get("/llms-full" + suffix + ".txt");
  for (const path of routes) {
    const zh = path === "/" ? "/zh" : "/zh" + path;
    const current = locale === "zh" ? zh : path;
    assert(paths.includes(current), current);
    const html = await get(current);
    const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
    assert(canonical && new URL(canonical).pathname === current, current);
    for (const [lang, expected] of [["en", path], ["zh", zh]]) {
      const href = html.match(new RegExp('hreflang="' + lang + '" href="([^"]+)"', "i"))?.[1];
      assert(href && new URL(href).pathname === expected, current + " → " + lang);
    }
    if (path.startsWith("/tools/")) {
      const url = "https://starrudder.cc" + current;
      assert(short.includes("(" + url + ")") && full.includes("URL: " + url + "\n"), url);
    }
  }
  console.log(locale, routes.length, "routes verified");
}
