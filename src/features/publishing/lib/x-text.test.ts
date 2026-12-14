import assert from "node:assert/strict";
import test from "node:test";
import {
  buildXSingleText,
  buildXThread,
  countChars,
  stripMarkdown,
  X_TEXT_LIMIT,
} from "./x-text.ts";

const base = {
  title: "测试标题",
  summary: "这是一段摘要。",
  content: "## 背景\n正文内容。",
  siteUrl: "https://example.com",
  slug: "post-1",
};

test("buildXSingleText includes title, summary and link within 280 chars", () => {
  const text = buildXSingleText(base);
  assert.ok(text.includes(base.title));
  assert.ok(text.includes("https://example.com/articles/post-1"));
  assert.ok(countChars(text) <= X_TEXT_LIMIT);
});

test("buildXSingleText truncates a long summary", () => {
  const text = buildXSingleText({ ...base, summary: "长".repeat(500) });
  assert.ok(countChars(text) <= X_TEXT_LIMIT);
  assert.ok(text.endsWith("https://example.com/articles/post-1"));
});

test("buildXThread splits long content into numbered chunks under 280 chars", () => {
  const posts = buildXThread({
    ...base,
    content: Array.from({ length: 40 }, (_, index) => `第${index + 1}段内容。`).join("\n\n"),
  });
  assert.ok(posts.length > 1);
  assert.ok(posts.every((post) => countChars(post) <= X_TEXT_LIMIT));
  assert.match(posts[0], /^1\/\d+ /);
  assert.ok(posts.at(-1)!.includes("https://example.com/articles/post-1"));
});

test("stripMarkdown removes syntax", () => {
  assert.equal(stripMarkdown("## 标题\n**粗体** [链接](https://a.com)"), "标题\n粗体 链接");
});
