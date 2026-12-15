import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeHn,
  normalizeJuejin,
  normalizeSspai,
  parseGithubRss,
  parseOschinaRss,
  parseRssItems,
  pickTopics,
  qualify,
  type HotTopic,
} from "./hot-topics.ts";

function topic(id: string, url: string, source: HotTopic["source"] = "hn"): HotTopic {
  return { id, source, title: id, url, summary: "", score: 0, comments: 0, publishedAt: "" };
}

test("normalizeHn falls back to the item URL and keeps discussionUrl", () => {
  const items = normalizeHn([{ objectID: "42", title: "Ask HN: something", points: 7 }]);
  assert.equal(items.length, 1);
  assert.equal(items[0].url, "https://news.ycombinator.com/item?id=42");
  assert.equal(items[0].discussionUrl, "https://news.ycombinator.com/item?id=42");
  assert.equal(items[0].score, 7);
});

test("parseGithubRss and parseOschinaRss extract title, link and summary", () => {
  const ghXml = `<rss><channel><item>
    <title>owner/repo</title>
    <link>https://github.com/owner/repo</link>
    <description>&lt;p&gt;Fast local &lt;strong&gt;AI&lt;/strong&gt; runtime.&lt;/p&gt;</description>
    <pubDate>Mon, 14 Dec 2026 00:00:00 GMT</pubDate>
  </item></channel></rss>`;
  const gh = parseGithubRss(ghXml);
  assert.equal(gh.length, 1);
  assert.equal(gh[0].summary, "Fast local AI runtime.");

  const oscXml = `<rss><channel><item>
    <title><![CDATA[开源新闻标题]]></title>
    <link><![CDATA[https://www.oschina.net/news/1]]></link>
    <description><![CDATA[一段开源新闻摘要]]></description>
  </item></channel></rss>`;
  const osc = parseOschinaRss(oscXml);
  assert.equal(osc.length, 1);
  assert.equal(osc[0].title, "开源新闻标题");
  assert.equal(osc[0].summary, "一段开源新闻摘要");
});

test("normalizeJuejin and normalizeSspai map domestic hot topics", () => {
  const juejin = normalizeJuejin([
    {
      content: { content_id: "123", title: "掘金热文", brief: "摘要" },
      content_counter: { hot_rank: 1500, comment_count: 18 },
    },
  ]);
  assert.equal(juejin.length, 1);
  assert.equal(juejin[0].url, "https://juejin.cn/post/123");
  assert.equal(juejin[0].score, 1500);

  const sspai = normalizeSspai([
    { id: 1, title: "普通文章", summary: ">下载少数派客户端\n正文摘要", like_count: 5, comment_count: 1 },
    { id: 2, title: "高赞文章", summary: "核心内容", like_count: 80, comment_count: 20 },
  ]);
  assert.equal(sspai.length, 2);
  assert.equal(sspai[0].title, "高赞文章");
  assert.equal(sspai[1].summary, "正文摘要");
});

test("pickTopics round-robins sources, dedupes URLs and respects the limit", () => {
  const picked = pickTopics(
    [
      [topic("a1", "https://a.example/1"), topic("a2", "https://a.example/2")],
      [topic("b1", "https://b.example/1?utm_source=x"), topic("b2", "https://b.example/1")],
      [topic("c1", "https://c.example/1")],
    ],
    4
  );
  assert.deepEqual(
    picked.map((item) => item.id),
    ["a1", "b1", "c1", "a2"]
  );
});

test("pickTopics never exceeds the limit", () => {
  const group = Array.from({ length: 80 }, (_, index) => topic(`x${index}`, `https://x.example/${index}`));
  assert.equal(pickTopics([group], 50).length, 50);
});

test("qualify keeps fresh, high-heat topics that match a source category", () => {
  const now = Date.parse("2026-12-15T12:00:00Z");
  const fresh = new Date(now - 3600_000).toISOString();
  const stale = new Date(now - 72 * 3600_000).toISOString();
  const kept = qualify(
    [
      { ...topic("ok", "https://a.example/ok", "hn"), title: "OpenAI launches a new LLM agent", publishedAt: fresh, score: 200 },
      { ...topic("old", "https://a.example/old", "hn"), title: "New LLM agent", publishedAt: stale, score: 200 },
      { ...topic("cold", "https://a.example/cold", "hn"), title: "New LLM agent", publishedAt: fresh, score: 3 },
      { ...topic("none", "https://a.example/none", "hn"), title: "Again, a quiet day", publishedAt: fresh, score: 200 },
    ],
    now
  );
  assert.deepEqual(kept.map((item) => item.id), ["ok"]);
  assert.equal(kept[0].category, "ai-apps");
});

test("parseRssItems reads RSS items for any feed source", () => {
  const xml = `<rss><channel><item>
    <title>Startup raises $20M</title>
    <link>https://techcrunch.com/2026/12/15/startup-raises/</link>
    <description>&lt;p&gt;The round is led by a fund.&lt;/p&gt;</description>
    <pubDate>Tue, 15 Dec 2026 10:00:00 GMT</pubDate>
  </item></channel></rss>`;
  const items = parseRssItems(xml, "techcrunch");
  assert.equal(items.length, 1);
  assert.equal(items[0].source, "techcrunch");
  assert.equal(items[0].summary, "The round is led by a fund.");
  assert.equal(items[0].publishedAt, "Tue, 15 Dec 2026 10:00:00 GMT");
});
