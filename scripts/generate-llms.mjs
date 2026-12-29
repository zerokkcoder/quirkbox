#!/usr/bin/env node
/** Generate llms.txt / llms-full.txt for generative-engine discovery. */
import { writeFileSync } from "node:fs";
import en from "../messages/en.json" with { type: "json" };
import zh from "../messages/zh.json" with { type: "json" };
import geo from "../src/lib/geo-content.json" with { type: "json" };
import { effects } from "../src/features/effects/catalog.ts";

const origin = "https://starrudder.cc";

// slug -> message key, ordered for readability
const tools = [
  ["color-palette-generator", "paletteStudio"],
  ["image-converter", "imageStudio"],
  ["image-upscaler", "upscaler"],
  ["photo-metadata-remover", "metadataCleaner"],
  ["remove-ai-label", "aiLabelRemover"],
  ["remove-location-from-photos", "locationRemover"],
  ["snake-game", "snakeGame"],
  ["tetris-game", "tetrisGame"],
  ["emoji-wallpaper", "emojiWallpaper"],
  ["gradient-wallpaper-generator", "gradientWallpaper"],
  ["pixel-avatar", "pixelAvatar"],
  ["ascii-art-generator", "asciiArt"],
  ["json-toolkit", "jsonToolkit"],
  ["password-generator", "passwordGenerator"],
  ["unix-timestamp-converter", "unixTimestampConverter"],
  ["unit-converter", "unitConverter"],
  ["percentage-calculator", "percentageCalculator"],
  ["pomodoro-timer", "pomodoroTimer"],
  ["system-information", "systemInformation"],
  ["website-carbon-calculator", "websiteCarbonCalculator"],
  ["emoji-favicon-generator", "emojiFaviconGenerator"],
  ["cookie-banner-generator", "cookieBannerGenerator"],
  ["countdown-timer-generator", "countdownTimerGenerator"],
  ["token-cost-calculator", "tokenCostCalculator"],
  ["landed-cost-calculator", "landedCostCalculator"],
  ["qr-code-generator", "qrCodeGenerator"],
  ["random-name", "randomName"],
  ["travel-footprint", "travelFootprint"],
  ["ai-roi-calculator", "aiRoiCalculator"],
  ["image-to-text", "imageToText"],
  ["resume-ats-checker", "resumeAtsChecker"],
  ["seo-scan", "seoScan"],
];

function lines(arr) {
  return `${arr.join("\n")}\n`;
}

function effectPages(locale, m) {
  return [
    ["/effects", m.effects.title, m.effects.description],
    ...effects.map(item => ["/effects/" + item.slug, item.name[locale], m.effects.descriptions[item.slug]]),
    ["/docs", m.effects.docs, m.effects.intro],
  ];
}

function short(locale, m) {
  const site = locale === "zh" ? origin + "/zh" : origin;
  const out = [
    `# ${locale === "zh" ? "星舵工坊" : "StarRudder"}`,
    "",
    `> ${m.home.description}`,
    "",
    locale === "zh" ? "## 工具" : "## Tools",
    "",
  ];
  for (const [slug, key] of tools) {
    const tool = m[key];
    out.push(`- [${tool.title}](${site}/tools/${slug}): ${tool.description || tool.intro}`);
  }
  out.push("", "## " + m.nav.effects, "");
  for (const [path, title, description] of effectPages(locale, m)) out.push(`- [${title}](${site}${path}): ${description}`);
  out.push("", `- [${m.pricing.title}](${site}/pricing)`, `- [${m.nav.about}](${site}/about)`);
  return lines(out);
}

function full(locale, m) {
  const site = locale === "zh" ? origin + "/zh" : origin;
  const out = [
    locale === "zh" ? "# 星舵工坊 — 完整工具列表" : "# StarRudder — full tool list",
    "",
    `> ${m.home.description}`,
    "",
  ];
  for (const [slug, key] of tools) {
    const g = geo[slug]?.[locale];
    out.push(`## ${m[key].title}`, "");
    out.push(`URL: ${site}/tools/${slug}`, "");
    const tool = m[key];
    out.push(tool.description || tool.intro, "");
    if (g) {
      out.push(locale === "zh" ? `适合谁：${g.audience}` : `Who it is for: ${g.audience}`, "");
      out.push(locale === "zh" ? `不适合谁：${g.notFor}` : `Who it is not for: ${g.notFor}`, "");
      out.push(locale === "zh" ? `范例：${g.example}` : `Example: ${g.example}`, "");
      out.push(locale === "zh" ? "常见问题：" : "FAQ:", "");
      for (const item of g.faq) out.push(`- Q: ${item.q}\n  A: ${item.a}`);
      out.push("");
    }
  }
  for (const [path, title, description] of effectPages(locale, m)) out.push("## " + title, "", "URL: " + site + path, "", description, "");
  out.push(`## ${m.pricing.title}`, "", `URL: ${site}/pricing`, "", m.pricing.description, "", "USD 19.98", ...Object.values(m.pricing.features).map(line => line.replace("{count}", String(effects.length))), "");
  return lines(out);
}

writeFileSync("public/llms.txt", short("en", en));
writeFileSync("public/llms-full.txt", full("en", en));
writeFileSync("public/llms-zh.txt", short("zh", zh));
writeFileSync("public/llms-full-zh.txt", full("zh", zh));
console.log("generated llms files");
