import "server-only";

import { createHash } from "node:crypto";
import { PublishHttpError, requestJson } from "./http.ts";
import { savePublishSettings, type PublishSettings } from "./settings.ts";

type XTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
};

type XMeResponse = { data?: { id?: string } };

type XTweetResponse = { data?: { id?: string } };

function redirectUri(siteUrl: string) {
  return `${siteUrl.replace(/\/+$/, "")}/api/publishing/x/callback`;
}

export function requestOrigin(request: { headers: Headers; nextUrl: URL }) {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0].trim();
  const host = forwardedHost || request.headers.get("host") || request.nextUrl.host;
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const proto =
    forwardedProto ||
    (/^(localhost|127\.|\[::1\])/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

function basicAuth(settings: PublishSettings) {
  const value = Buffer.from(
    `${encodeURIComponent(settings.x_client_id)}:${encodeURIComponent(settings.x_client_secret)}`
  ).toString("base64");
  return `Basic ${value}`;
}

export function buildXAuthorizeUrl(input: {
  settings: PublishSettings;
  siteUrl: string;
  state: string;
  verifier: string;
}) {
  const challenge = createHash("sha256").update(input.verifier).digest("base64url");
  const url = new URL("https://x.com/i/oauth2/authorize");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", input.settings.x_client_id);
  url.searchParams.set("redirect_uri", redirectUri(input.siteUrl));
  url.searchParams.set("scope", "tweet.read tweet.write users.read offline.access");
  url.searchParams.set("state", input.state);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

export async function exchangeXCode(input: {
  code: string;
  verifier: string;
  settings: PublishSettings;
  siteUrl: string;
}) {
  const data = await requestJson<XTokenResponse>("https://api.x.com/2/oauth2/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: basicAuth(input.settings),
    },
    body: new URLSearchParams({
      code: input.code,
      code_verifier: input.verifier,
      grant_type: "authorization_code",
      redirect_uri: redirectUri(input.siteUrl),
    }),
  });
  if (!data.access_token) {
    throw new PublishHttpError(data.error_description ?? data.error ?? "X 授权失败", {
      code: "x_oauth_failed",
    });
  }
  await savePublishSettings({
    x_access_token: data.access_token,
    ...(data.refresh_token ? { x_refresh_token: data.refresh_token } : {}),
    x_token_expires_at: String(Date.now() + (data.expires_in ?? 7200) * 1000),
  });
  await loadXUserId({ ...input.settings, x_access_token: data.access_token });
}

async function loadXUserId(settings: PublishSettings) {
  const data = await requestJson<XMeResponse>("https://api.x.com/2/users/me", {
    headers: { Authorization: `Bearer ${settings.x_access_token}` },
  });
  if (data.data?.id) await savePublishSettings({ x_user_id: data.data.id });
}

export async function refreshXToken(settings: PublishSettings) {
  if (!settings.x_refresh_token) {
    throw new PublishHttpError("X refresh token 不存在，请重新授权", { code: "x_not_connected" });
  }
  const data = await requestJson<XTokenResponse>("https://api.x.com/2/oauth2/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: basicAuth(settings),
    },
    body: new URLSearchParams({
      refresh_token: settings.x_refresh_token,
      grant_type: "refresh_token",
    }),
  });
  if (!data.access_token) {
    throw new PublishHttpError(data.error_description ?? data.error ?? "X 令牌刷新失败", {
      code: "x_oauth_failed",
    });
  }
  await savePublishSettings({
    x_access_token: data.access_token,
    ...(data.refresh_token ? { x_refresh_token: data.refresh_token } : {}),
    x_token_expires_at: String(Date.now() + (data.expires_in ?? 7200) * 1000),
  });
  return data.access_token;
}

async function postOne(text: string, token: string, replyTo?: string) {
  const data = await requestJson<XTweetResponse>("https://api.x.com/2/tweets", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ text, ...(replyTo ? { reply: { in_reply_to_tweet_id: replyTo } } : {}) }),
  });
  if (!data.data?.id) throw new PublishHttpError("X 返回空 tweet id", { code: "x_api_error" });
  return data.data.id;
}

export async function postToX(input: { texts: string[]; settings: PublishSettings }) {
  if (!input.settings.x_access_token) {
    throw new PublishHttpError("X 尚未连接，请先在设置中授权", { code: "x_not_connected" });
  }
  let token = input.settings.x_access_token;
  let lastId = "";
  for (let index = 0; index < input.texts.length; index += 1) {
    try {
      lastId = await postOne(input.texts[index], token, lastId || undefined);
    } catch (error) {
      const status = error instanceof PublishHttpError ? error.status : undefined;
      if (status !== 401 || index > 0) throw error;
      token = await refreshXToken(input.settings);
      lastId = await postOne(input.texts[index], token);
    }
  }
  return {
    externalId: lastId,
    targetUrl: lastId ? `https://x.com/i/web/status/${lastId}` : "",
  };
}
