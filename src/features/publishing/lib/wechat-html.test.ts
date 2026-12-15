import assert from "node:assert/strict";
import test from "node:test";
import { markdownToWeChatHtml, publishCoverUrl, publicArticleUrl } from "./wechat-html.ts";

test("markdownToWeChatHtml converts headings and paragraphs with inline styles", () => {
  const html = markdownToWeChatHtml("## 背景\n这是一段 **重点** 文本。");
  assert.match(html, /<h2[^>]*>背景<\/h2>/);
  assert.match(html, /<strong>重点<\/strong>/);
  assert.match(html, /font-size:16px;line-height:1\.75/);
});

test("markdownToWeChatHtml escapes raw html and keeps links as text", () => {
  const html = markdownToWeChatHtml("<script>alert(1)</script> [文档](https://example.com)");
  assert.ok(!html.includes("<script>"));
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /文档（https:\/\/example\.com）/);
});

test("markdownToWeChatHtml renders code, quote and list blocks", () => {
  const html = markdownToWeChatHtml("> 引用\n\n- 第一\n- 第二\n\n```js\nconst a = 1;\n```");
  assert.match(html, /<blockquote/);
  assert.match(html, /<ul/);
  assert.match(html, /<pre/);
  assert.match(html, /const a = 1;/);
});

test("publishCoverUrl points to the shared cover file", () => {
  assert.equal(publishCoverUrl("https://starrudder.cc/"), "https://starrudder.cc/publish-cover.png");
  assert.equal(publishCoverUrl("http://localhost:4000"), "http://localhost:4000/publish-cover.png");
});

test("publicArticleUrl skips local hosts and keeps public urls", () => {
  for (const base of ["http://localhost:4000", "http://127.0.0.1:4000", "http://192.168.1.2:4000"]) {
    assert.equal(publicArticleUrl(base, "my-post"), "");
  }
  assert.equal(
    publicArticleUrl("https://starrudder.cc/", "my-post"),
    "https://starrudder.cc/articles/my-post"
  );
});
