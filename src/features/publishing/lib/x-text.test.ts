import assert from "node:assert/strict";
import test from "node:test";
import {
  buildXArticleText,
  buildXSingleText,
  countChars,
  stripMarkdown,
  X_TEXT_LIMIT,
} from "./x-text.ts";

const base = {
  title: "测试标题",
  summary: "这是一段摘要。",
  content: "## 背景\n正文内容。",
};

test("buildXSingleText includes title and full body within the long-post limit", () => {
  const text = buildXSingleText(base);
  assert.ok(text.includes(base.title));
  assert.ok(text.includes("背景\n正文内容。"));
  assert.ok(countChars(text) <= X_TEXT_LIMIT);
});

test("buildXSingleText never appends a local article link", () => {
  const text = buildXSingleText({ ...base, content: "正文。" });
  assert.equal(text, "测试标题\n\n正文。");
});

test("buildXSingleText truncates over-limit bodies", () => {
  const text = buildXSingleText({ ...base, content: "长".repeat(X_TEXT_LIMIT + 100) });
  assert.ok(countChars(text) <= X_TEXT_LIMIT);
  assert.ok(text.startsWith(base.title));
});

test("buildXSingleText falls back to the summary when content is empty", () => {
  const text = buildXSingleText({ ...base, content: "" });
  assert.ok(text.includes(base.summary));
});

test("stripMarkdown removes syntax", () => {
  assert.equal(stripMarkdown("## 标题\n**粗体** [链接](https://a.com)"), "标题\n粗体 链接");
});

test("buildXArticleText keeps the whole body without truncating", () => {
  const long = "段".repeat(X_TEXT_LIMIT + 100);
  const text = buildXArticleText({ title: base.title, content: long });
  assert.equal(text, `${base.title}\n\n${long}`);
});

test("buildXArticleText has no bot-added link and strips markdown", () => {
  assert.equal(
    buildXArticleText({ title: "T", content: "## H\n**B** [L](https://a.com)" }),
    "T\n\nH\nB L"
  );
});
