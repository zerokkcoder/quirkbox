#!/usr/bin/env node
/** Generate llms.txt / llms-full.txt for generative-engine discovery. */
import { writeFileSync } from "node:fs";
import en from "../messages/en.json" with { type: "json" };
import zh from "../messages/zh-Hant.json" with { type: "json" };
import geo from "../src/lib/geo-content.json" with { type: "json" };

const site = "https://starrudder.cc";

// slug -> message key, ordered for readability
const tools = [
  ["color-palette-generator", "paletteStudio"],
  ["image-converter", "imageStudio"],
  ["image-upscaler", "upscaler"],
  ["emoji-wallpaper", "emojiWallpaper"],
  ["gradient-wallpaper-generator", "gradientWallpaper"],
  ["pixel-avatar", "pixelAvatar"],
  ["ascii-art-generator", "asciiArt"],
  ["json-toolkit", "jsonToolkit"],
  ["password-generator", "passwordGenerator"],
  ["unix-timestamp-converter", "unixTimestampConverter"],
  ["unit-converter", "unitConverter"],
  ["percentage-calculator", "percentageCalculator"],
  ["token-cost-calculator", "tokenCostCalculator"],
  ["landed-cost-calculator", "landedCostCalculator"],
  ["qr-code-generator", "qrCodeGenerator"],
  ["random-name", "randomName"],
  ["travel-footprint", "travelFootprint"],
  ["ai-roi-calculator", "aiRoiCalculator"],
  ["image-to-text", "imageToText"],
  ["resume-ats-checker", "resumeAtsChecker"],
];

function lines(arr) {
  return `${arr.join("\n")}\n`;
}

function short(locale, m) {
  const out = [
    `# ${locale === "zh-Hant" ? "星舵工坊" : "StarRudder"}`,
    "",
    locale === "zh-Hant"
      ? "> 一組完全在瀏覽器中執行的免費工具。免註冊、不上傳、不儲存任何資料。"
      : "> Free tools that run entirely in your browser. No signup, no uploads, no stored data.",
    "",
    "## Tools",
    "",
  ];
  for (const [slug, key] of tools) {
    const tool = m[key];
    out.push(`- [${tool.title}](${site}/tools/${slug}): ${tool.description || tool.intro}`);
  }
  out.push("", "## More", "", `- [About](${site}/about)`);
  return lines(out);
}

function full(locale, m) {
  const out = [
    `# ${locale === "zh-Hant" ? "星舵工坊" : "StarRudder"} — full tool list`,
    "",
    locale === "zh-Hant"
      ? "> 以下每個工具都在本機瀏覽器執行，輸入與結果不上傳、不儲存。"
      : "> Every tool below runs locally in your browser. Inputs and results are never uploaded or stored.",
    "",
  ];
  for (const [slug, key] of tools) {
    const g = geo[slug]?.[locale];
    out.push(`## ${m[key].title}`, "");
    out.push(`URL: ${site}/tools/${slug}`, "");
    const tool = m[key];
    out.push(tool.description || tool.intro, "");
    if (g) {
      out.push(locale === "zh-Hant" ? `適合誰：${g.audience}` : `Who it is for: ${g.audience}`, "");
      out.push(locale === "zh-Hant" ? `不適合誰：${g.notFor}` : `Who it is not for: ${g.notFor}`, "");
      out.push(locale === "zh-Hant" ? `範例：${g.example}` : `Example: ${g.example}`, "");
      out.push(locale === "zh-Hant" ? "常見問題：" : "FAQ:", "");
      for (const item of g.faq) out.push(`- Q: ${item.q}\n  A: ${item.a}`);
      out.push("");
    }
  }
  return lines(out);
}

writeFileSync("public/llms.txt", short("en", en));
writeFileSync("public/llms-full.txt", full("en", en));
writeFileSync("public/llms-zh-Hant.txt", short("zh-Hant", zh));
writeFileSync("public/llms-full-zh-Hant.txt", full("zh-Hant", zh));
console.log("generated llms files");
