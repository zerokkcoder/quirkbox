import assert from "node:assert/strict";
import test from "node:test";
import { checkArticle } from "./checks.ts";

const validArticle = {
  title: "标题",
  summary: "摘要",
  content: "正文",
  slug: "my-post",
};
const validOptions = {
  platforms: ["wechat", "x"] as ("wechat" | "x")[],
  wechatConfigured: true,
  xConnected: true,
  siteUrl: "https://example.com",
};

test("checkArticle passes a complete article", () => {
  assert.deepEqual(checkArticle(validArticle, validOptions), []);
});

test("checkArticle blocks missing fields and invalid slug", () => {
  const issues = checkArticle(
    { title: "", summary: "", content: "", slug: "bad slug" },
    { ...validOptions, siteUrl: "" }
  );
  assert.deepEqual(
    issues.map((issue) => issue.code),
    [
      "title_required",
      "summary_required",
      "content_required",
      "slug_invalid",
      "site_url_required",
    ]
  );
});

test("checkArticle blocks unconfigured platforms and warns on long fields", () => {
  const issues = checkArticle(
    { ...validArticle, title: "标".repeat(65), summary: "摘".repeat(121) },
    { ...validOptions, wechatConfigured: false, xConnected: false }
  );
  assert.ok(issues.some((issue) => issue.code === "wechat_not_configured" && issue.level === "block"));
  assert.ok(issues.some((issue) => issue.code === "x_not_connected" && issue.level === "block"));
  assert.ok(issues.some((issue) => issue.code === "title_truncated" && issue.level === "warn"));
  assert.ok(issues.some((issue) => issue.code === "digest_truncated" && issue.level === "warn"));
});

test("checkArticle only requires config for the selected platforms", () => {
  const issues = checkArticle(validArticle, {
    ...validOptions,
    platforms: ["wechat"],
    xConnected: false,
  });
  assert.ok(!issues.some((issue) => issue.code === "x_not_connected"));
  assert.deepEqual(issues, []);

  const xOnly = checkArticle(validArticle, {
    ...validOptions,
    platforms: ["x"],
    wechatConfigured: false,
  });
  assert.ok(!xOnly.some((issue) => issue.code === "wechat_not_configured"));
  assert.deepEqual(xOnly, []);
});
