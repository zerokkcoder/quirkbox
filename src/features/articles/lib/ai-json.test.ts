import assert from "node:assert/strict";
import test from "node:test";
import {
  AI_JSON_RULES,
  AI_SUMMARY_LIMIT,
  normalizeAiPayload,
  parseAiJson,
  stripAiMeta,
} from "./ai-json.ts";

test("parseAiJson accepts fenced JSON and keeps every form field", () => {
  const raw = [
    "```json",
    '{"title":"中文标题","title_en":"English Title","summary":"导读","summary_en":"Lead","content":"## 背景\\n正文","content_en":"## Background\\nBody","slug":"english-title"}',
    "```",
  ].join("\n");
  const data = parseAiJson(raw);
  assert.equal(data.title, "中文标题");
  assert.equal(data.title_en, "English Title");
  assert.equal(data.content, "## 背景\n正文");
  assert.equal(data.slug, "english-title");
});

test("parseAiJson tolerates raw newlines inside JSON strings", () => {
  const raw = '{"title":"标题","content":"## 一\n正文\n\n## 二\n更多"}';
  const data = parseAiJson(raw);
  assert.equal(data.content, "## 一\n正文\n\n## 二\n更多");
});

test("parseAiJson ignores empty and unknown keys", () => {
  const data = parseAiJson('{"title":"标题","content":"","unknown":123}');
  assert.deepEqual(data, { title: "标题" });
});

test("AI_JSON_RULES require a fresh title, short summary and no source meta", () => {
  assert.match(AI_JSON_RULES, /title 必须重新拟定/);
  assert.match(AI_JSON_RULES, /summary 不超过 100 字/);
  assert.match(AI_JSON_RULES, /正文只输出文章本身/);
  assert.match(AI_JSON_RULES, /自主改写和原创创作/);
  assert.match(AI_JSON_RULES, /不要套用固定章节模板/);
});

test("normalizeAiPayload limits summary and strips source metadata from content", () => {
  const result = normalizeAiPayload({
    title: "新标题",
    summary: "重".repeat(AI_SUMMARY_LIMIT + 50),
    content: "标题：旧标题\n来源：Example — https://example.com\n选题来源：原始链接\n\n## 正文\n内容。",
  });
  assert.ok(Array.from(result.summary ?? "").length <= AI_SUMMARY_LIMIT);
  assert.equal(result.content, "## 正文\n内容。");
});

test("stripAiMeta keeps ordinary source words inside sentences", () => {
  assert.equal(stripAiMeta("这篇文章不讲来源，只讲结论。"), "这篇文章不讲来源，只讲结论。");
});
