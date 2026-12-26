import type { CheckResult, CheckStatus, ScanReport } from "./types.ts";

const statusLabels: Record<"en" | "zh", Record<CheckStatus, string>> = {
  en: { pass: "PASS", warn: "WARN", fail: "FAIL", na: "N/A" },
  zh: { pass: "通过", warn: "警告", fail: "失败", na: "不适用" },
};

const categoryNames = {
  en: { technical: "Technical", crawl: "Crawl & indexing", meta: "Meta & social", content: "Content & structure", schema: "Structured data", trust: "Trust & E-E-A-T" },
  zh: { technical: "技术", crawl: "抓取与索引", meta: "元信息与社交", content: "内容与结构", schema: "结构化数据", trust: "信任与 E-E-A-T" },
} as const;

import { siteTypeNames } from "./profiles.ts";

function esc(value: string): string {
  return value.replace(/\r?\n/g, " ").replace(/\|/g, "\\|");
}

function truncate(value: string, max = 160): string {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

/** Render a plain Markdown report (no raw fetched HTML is embedded, only analyzed values). */
export function renderMarkdown(report: ScanReport): string {
  const zh = report.locale === "zh";
  const L = (en: string, text: string) => (zh ? text : en);
  const status = statusLabels[report.locale];
  const cats = categoryNames[report.locale];
  const sites = siteTypeNames[report.locale];
  const out: string[] = [];
  const p = report.preview;

  out.push(`# ${L("SEO, GEO & AEO scan report", "SEO、GEO 与 AEO 扫描报告")} — StarRudder`, "");
  out.push(`- ${L("URL", "网址")}: ${report.url ?? p.url ?? L("Pasted HTML", "粘贴的 HTML")}`);
  out.push(`- ${L("Site type", "站点类型")}: ${sites[report.siteType]}`);
  out.push(`- ${L("Mode", "模式")}: ${report.mode === "url" ? L("Live URL", "实时 URL") : L("Pasted HTML (network checks skipped)", "粘贴 HTML（跳过网络检测）")}`);
  out.push(`- ${L("Scanned", "扫描时间")}: ${report.scannedAt}`, "");

  out.push(`## ${L("Score", "评分")}: ${report.score}/100 (${report.grade})`, "");
  out.push(`- ${L("Checks", "检测项")}: ${report.counts.pass} ${status.pass} · ${report.counts.warn} ${status.warn} · ${report.counts.fail} ${status.fail} · ${report.counts.na} ${status.na}`);
  out.push(`- ${report.disciplines.map((item) => `${item.id.toUpperCase()} ${item.score}/100`).join(" · ")}`, "");
  out.push(`| ${L("Category", "分类")} | ${L("Score", "得分")} | ${status.pass} | ${status.warn} | ${status.fail} |`, "| --- | --- | --- | --- | --- |");
  for (const category of report.categories) {
    if (category.counts.pass + category.counts.warn + category.counts.fail === 0) continue;
    out.push(`| ${cats[category.id]} (${Math.round(category.weight * 100)}%) | ${category.score} | ${category.counts.pass} | ${category.counts.warn} | ${category.counts.fail} |`);
  }
  out.push("");

  if (report.topFixes.length) {
    out.push(`## ${L("Top fixes", "优先修复")}`, "");
    report.topFixes.forEach((fix, index) => {
      out.push(`${index + 1}. **${esc(fix.title)}** (${status[fix.status]}) — ${esc(fix.summary)}`);
      out.push(`   ${L("Fix", "建议")}: ${esc(fix.advice)}`);
    });
    out.push("");
  }

  if (p.title || p.description) {
    out.push(`## ${L("Search preview", "搜索预览")}`, "");
    if (p.title) out.push(`- ${L("Title", "标题")} (${p.titleLength}): ${esc(p.title)}`);
    if (p.description) out.push(`- ${L("Description", "描述")} (${p.descriptionLength}): ${esc(p.description)}`);
    if (p.canonical) out.push(`- ${L("Canonical", "规范 URL")}: ${esc(p.canonical)}`);
    if (p.robotsMeta) out.push(`- ${L("Robots meta", "Robots 元标签")}: ${esc(p.robotsMeta)}`);
    out.push(`- ${L("Words", "词数")}: ${p.words} · ${L("Headings", "标题")}: ${p.headings.length} · ${L("Images", "图片")}: ${p.counts.images} (${L("missing alt", "缺 alt")}: ${p.counts.missingAlt})`);
    out.push("");
  }

  const groups = new Map<string, CheckResult[]>();
  for (const check of report.checks) {
    const list = groups.get(check.category) ?? [];
    list.push(check);
    groups.set(check.category, list);
  }
  out.push(`## ${L("Checks", "检测项")}`, "");
  for (const category of report.categories) {
    const items = groups.get(category.id);
    if (!items?.length) continue;
    out.push(`### ${cats[category.id]} — ${category.score}/100`, "");
    for (const check of items) {
      out.push(`- **${status[check.status]}** ${esc(check.title)} — ${esc(check.summary)}`);
      if (check.status !== "pass" && check.advice) out.push(`  - ${L("Fix", "建议")}: ${esc(check.advice)}`);
      if (check.evidence?.length) out.push(`  - ${L("Evidence", "证据")}: ${esc(check.evidence.slice(0, 4).join(" · "))}`);
    }
    out.push("");
  }

  if (p.schema.blocks.length) {
    out.push(`## ${L("Structured data", "结构化数据")}`, "");
    for (const entity of p.schema.entities) {
      const missing = [...(entity.missingCore.length ? [`${L("missing core", "缺核心字段")}: ${entity.missingCore.join(", ")}`] : []), ...(entity.missingRecommended.length ? [`${L("recommended", "建议补充")}: ${entity.missingRecommended.join(", ")}`] : []), ...(entity.issues.length ? [`${L("invalid", "无效字段")}: ${entity.issues.join(", ")}`] : [])];
      out.push(`- ${entity.type}${missing.length ? ` — ${missing.join("; ")}` : ` — ${L("complete", "完整")}`}`);
    }
    out.push("");
  }

  if (p.robots) {
    out.push(`## ${L("Robots & AI crawlers", "Robots 与 AI 爬虫")}`, "");
    out.push(`| ${L("Crawler", "爬虫")} | ${L("Vendor", "厂商")} | ${L("Access", "访问")} | ${L("Rule", "规则")} |`, "| --- | --- | --- | --- |");
    for (const bot of p.robots.bots) {
      out.push(`| ${esc(bot.ua)} | ${esc(bot.vendor)} | ${bot.allowed ? L("allowed", "允许") : L("blocked", "屏蔽")} | ${esc(bot.rule)} |`);
    }
    out.push("");
  }
  if (p.sitemap) {
    out.push(`- ${L("Sitemap", "站点地图")}: ${p.sitemap.url ?? "—"} — ${p.sitemap.found ? `${p.sitemap.urls} URL(s)` : L("not found", "未找到")}`);
  }
  if (report.mode === "url") {
    out.push(`- llms.txt: ${p.llms.found ? `${p.llms.url} (${p.llms.bytes} chars)` : L("not found", "未找到")}`);
  }
  out.push("", `_${L("Static analysis of the HTML provided; scores are guidance, not a ranking guarantee.", "基于所提供 HTML 的静态分析；评分仅供参考，不代表排名保证。")}_`, "");

  return out.join("\n");
}

/** Short one-line summary used in history lists. */
export function summarizeReport(report: ScanReport): string {
  return truncate(report.url ?? report.preview.title ?? "HTML");
}
