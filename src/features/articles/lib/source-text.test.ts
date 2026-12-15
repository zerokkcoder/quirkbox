import assert from "node:assert/strict";
import test from "node:test";
import { extractText, fetchSourceText, isPrivateAddress, isPublicHttpUrl } from "./source-text.ts";

test("isPublicHttpUrl rejects non-http schemes, localhost and private literal addresses", () => {
  assert.equal(isPublicHttpUrl("https://example.com/news"), true);
  assert.equal(isPublicHttpUrl("file:///etc/passwd"), false);
  assert.equal(isPublicHttpUrl("http://localhost:4000/"), false);
  assert.equal(isPublicHttpUrl("http://127.0.0.1/"), false);
  assert.equal(isPublicHttpUrl("http://192.168.1.5/"), false);
  assert.equal(isPublicHttpUrl("http://[::1]/"), false);
  assert.equal(isPublicHttpUrl("not a url"), false);
});

test("isPrivateAddress covers mapped IPv6 and carrier-grade NAT", () => {
  assert.equal(isPrivateAddress("100.64.0.1"), true);
  assert.equal(isPrivateAddress("172.20.1.1"), true);
  assert.equal(isPrivateAddress("172.32.1.1"), false);
  assert.equal(isPrivateAddress("::ffff:10.0.0.1"), true);
  assert.equal(isPrivateAddress("fd00::1"), true);
  assert.equal(isPrivateAddress("2606:4700::1111"), false);
});

test("extractText keeps the article body and drops navigation", () => {
  const body = "这是一段新闻正文。".repeat(40);
  const html = `<html><head><title>标题</title></head><body>
    <nav>首页 频道 登录</nav>
    <article><h1>标题</h1><p>${body}</p></article>
    <footer>版权所有</footer></body></html>`;
  const text = extractText(html);
  assert.match(text, /这是一段新闻正文/);
  assert.doesNotMatch(text, /版权所有/);
});

test("fetchSourceText returns empty text for blocked targets without touching the network", async () => {
  assert.equal(await fetchSourceText("http://localhost:4000/article"), "");
  assert.equal(await fetchSourceText("ftp://example.com/file"), "");
});
