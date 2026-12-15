import assert from "node:assert/strict";
import test from "node:test";
import { buildXSingleText, countChars, stripMarkdown, X_TEXT_LIMIT } from "./x-text.ts";

const base = {
  title: "测试标题",
  summary: "这是一段摘要。",
  content: "## 背景\n正文内容。",
  siteUrl: "https://example.com",
  slug: "post-1",
};

const url = "https://example.com/articles/post-1";

test("buildXSingleText includes title, full body and link within the long-post limit", () => {
  const text = buildXSingleText(base);
  assert.ok(text.includes(base.title));
  assert.ok(text.includes("背景\n正文内容。"));
  assert.ok(text.includes(url));
  assert.ok(countChars(text) <= X_TEXT_LIMIT);
});

test("buildXSingleText truncates over-limit bodies but keeps the link", () => {
  const text = buildXSingleText({ ...base, content: "长".repeat(X_TEXT_LIMIT + 100) });
  assert.ok(countChars(text) <= X_TEXT_LIMIT);
  assert.ok(text.endsWith(url));
});

test("buildXSingleText falls back to the summary when content is empty", () => {
  const text = buildXSingleText({ ...base, content: "" });
  assert.ok(text.includes(base.summary));
});

test("stripMarkdown removes syntax", () => {
  assert.equal(stripMarkdown("## 标题\n**粗体** [链接](https://a.com)"), "标题\n粗体 链接");
});
