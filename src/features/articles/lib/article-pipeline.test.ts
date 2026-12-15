import assert from "node:assert/strict";
import test from "node:test";
import { buildReviewMessages, buildWriteMessages, parseReviewOutput } from "./article-pipeline.ts";

test("buildWriteMessages puts the skill in system and forbids invented facts when no source exists", () => {
  const messages = buildWriteMessages({
    skill: "写作规则",
    title: "某公司发布新模型",
    summary: "",
    sourceUrl: "",
    sourceText: "",
  });
  assert.equal(messages[0].role, "system");
  assert.equal(messages[0].content, "写作规则");
  assert.match(messages[1].content, /原文：无/);
  assert.match(messages[1].content, /不得添加具体数字/);
});

test("buildReviewMessages asks for the delimited format and passes the source as the fact basis", () => {
  const messages = buildReviewMessages({ skill: "规则", sourceText: "原文事实", draft: "草稿正文" });
  assert.match(messages[0].content, /责任编辑/);
  assert.match(messages[1].content, /原文事实/);
  assert.match(messages[1].content, /===正文===/);
});

test("parseReviewOutput reads all sections and the issue list", () => {
  const raw = [
    "===标题===",
    "新标题",
    "===摘要===",
    "一句话摘要",
    "===正文===",
    "## 发生了什么",
    "正文第一段",
    "===问题===",
    "- 删掉了原文没有的数字",
    "- 改成推断语气",
  ].join("\n");
  const result = parseReviewOutput(raw);
  assert.deepEqual(result, {
    title: "新标题",
    summary: "一句话摘要",
    content: "## 发生了什么\n正文第一段",
    issues: ["删掉了原文没有的数字", "改成推断语气"],
  });
});

test("parseReviewOutput returns null when a required section is missing", () => {
  assert.equal(parseReviewOutput("===标题===\n只有标题"), null);
  assert.equal(parseReviewOutput("完全没有分隔符的文本"), null);
});

test("parseReviewOutput treats a 无 issue list as no issues", () => {
  const result = parseReviewOutput("===标题===\nT\n===正文===\nB\n===问题===\n无");
  assert.deepEqual(result?.issues, []);
});
