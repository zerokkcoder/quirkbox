import "server-only";

import { markdownToWeChatHtml, publicArticleUrl } from "./wechat-html.ts";
import { PublishHttpError, requestJson } from "./http.ts";
import { savePublishSettings, type PublishSettings } from "./settings.ts";

type WeChatJson = {
  access_token?: string;
  expires_in?: number;
  errcode?: number;
  errmsg?: string;
  media_id?: string;
  type?: string;
};

function ensureWechatOk(data: WeChatJson, fallback: string) {
  if (data.errcode && data.errcode !== 0) {
    const code = data.errcode === 40001 || data.errcode === 42001 ? "wechat_token_expired" : "wechat_api_error";
    throw new PublishHttpError(`${data.errmsg ?? fallback}（errcode ${data.errcode}）`, {
      code,
      retryable: code === "wechat_token_expired",
    });
  }
}

export async function getWechatAccessToken(settings: PublishSettings) {
  const expiresAt = Number(settings.wechat_token_expires_at || 0);
  if (settings.wechat_access_token && expiresAt > Date.now() + 60_000) {
    return settings.wechat_access_token;
  }
  if (!settings.wechat_app_id || !settings.wechat_app_secret) {
    throw new PublishHttpError("微信公众号 App ID 或 App Secret 未配置", { code: "wechat_not_configured" });
  }
  const url = new URL("https://api.weixin.qq.com/cgi-bin/token");
  url.searchParams.set("grant_type", "client_credential");
  url.searchParams.set("appid", settings.wechat_app_id);
  url.searchParams.set("secret", settings.wechat_app_secret);
  const data = await requestJson<WeChatJson>(url.toString());
  ensureWechatOk(data, "获取微信 access_token 失败");
  if (!data.access_token) {
    throw new PublishHttpError("微信 access_token 为空", { code: "wechat_api_error" });
  }
  await savePublishSettings({
    wechat_access_token: data.access_token,
    wechat_token_expires_at: String(Date.now() + (data.expires_in ?? 7200) * 1000),
  });
  return data.access_token;
}

export async function ensureWechatCoverMediaId(settings: PublishSettings, siteUrl: string) {
  if (settings.wechat_cover_media_id) return settings.wechat_cover_media_id;
  const base = siteUrl.replace(/\/+$/, "");
  if (!base) throw new PublishHttpError("SITE_URL 未配置", { code: "site_url_required" });
  const imageResponse = await fetch(`${base}/opengraph-image`, {
    signal: AbortSignal.timeout(15_000),
  });
  if (!imageResponse.ok) {
    throw new PublishHttpError(`默认封面获取失败（HTTP ${imageResponse.status}）`, {
      code: "cover_fetch_failed",
      retryable: imageResponse.status >= 500,
    });
  }
  const bytes = await imageResponse.arrayBuffer();
  const contentType = imageResponse.headers.get("content-type") ?? "image/png";
  const token = await getWechatAccessToken(settings);
  const form = new FormData();
  form.append("media", new Blob([bytes], { type: contentType }), "article-cover.png");
  const url = new URL("https://api.weixin.qq.com/cgi-bin/material/add_material");
  url.searchParams.set("access_token", token);
  url.searchParams.set("type", "image");
  const data = await requestJson<WeChatJson>(url.toString(), { method: "POST", body: form });
  ensureWechatOk(data, "上传微信封面失败");
  if (!data.media_id) throw new PublishHttpError("微信封面 media_id 为空", { code: "wechat_api_error" });
  await savePublishSettings({ wechat_cover_media_id: data.media_id });
  return data.media_id;
}

export async function createWechatDraft(input: {
  title: string;
  summary: string;
  content: string;
  siteUrl: string;
  slug: string;
  settings: PublishSettings;
}) {
  const token = await getWechatAccessToken(input.settings);
  const thumbMediaId = await ensureWechatCoverMediaId(input.settings, input.siteUrl);
  // shortcut: WeChat rejects localhost/private "read original" URLs; omit the optional field instead.
  const sourceUrl = publicArticleUrl(input.siteUrl, input.slug);
  const article = {
    title: Array.from(input.title.trim()).slice(0, 64).join(""),
    author: "StarRudder",
    digest: Array.from(input.summary.trim()).slice(0, 120).join(""),
    content: markdownToWeChatHtml(input.content),
    ...(sourceUrl ? { content_source_url: sourceUrl } : {}),
    thumb_media_id: thumbMediaId,
    need_open_comment: 0,
    only_fans_can_comment: 0,
  };
  const url = new URL("https://api.weixin.qq.com/cgi-bin/draft/add");
  url.searchParams.set("access_token", token);
  const data = await requestJson<WeChatJson>(url.toString(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ articles: [article] }),
  });
  ensureWechatOk(data, "创建微信草稿失败");
  if (!data.media_id) throw new PublishHttpError("微信草稿 media_id 为空", { code: "wechat_api_error" });
  return { externalId: data.media_id, targetUrl: "" };
}
