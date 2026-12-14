"use client";

import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Messages } from "@/lib/i18n";

type Labels = Messages["admin"];

type SettingsPayload = {
  wechat_app_id: string;
  wechat_app_secret_masked: string;
  x_client_id: string;
  x_client_secret_masked: string;
  x_access_token_masked: string;
  x_user_id: string;
};

export function PublishSettingsManager({ labels }: { labels: Labels }) {
  const [wechatAppId, setWechatAppId] = useState("");
  const [wechatAppSecret, setWechatAppSecret] = useState("");
  const [wechatAppSecretMasked, setWechatAppSecretMasked] = useState("");
  const [xClientId, setXClientId] = useState("");
  const [xClientSecret, setXClientSecret] = useState("");
  const [xClientSecretMasked, setXClientSecretMasked] = useState("");
  const [xTokenMasked, setXTokenMasked] = useState("");
  const [xUserId, setXUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("settings"))))
      .then((data: SettingsPayload) => {
        if (!active) return;
        setWechatAppId(data.wechat_app_id ?? "");
        setWechatAppSecretMasked(data.wechat_app_secret_masked ?? "");
        setXClientId(data.x_client_id ?? "");
        setXClientSecretMasked(data.x_client_secret_masked ?? "");
        setXTokenMasked(data.x_access_token_masked ?? "");
        setXUserId(data.x_user_id ?? "");
      })
      .catch(() => {
        if (active) setError(labels.loadFailed);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [labels.loadFailed]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const response = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        wechat_app_id: wechatAppId.trim(),
        x_client_id: xClientId.trim(),
        ...(wechatAppSecret.trim() ? { wechat_app_secret: wechatAppSecret.trim() } : {}),
        ...(xClientSecret.trim() ? { x_client_secret: xClientSecret.trim() } : {}),
      }),
    });
    setSaving(false);
    if (!response.ok) {
      setError(labels.saveFailed);
      return;
    }
    const data = (await response.json()) as SettingsPayload;
    setWechatAppSecretMasked(data.wechat_app_secret_masked);
    setXClientSecretMasked(data.x_client_secret_masked);
    setXTokenMasked(data.x_access_token_masked);
    setXUserId(data.x_user_id ?? "");
    setWechatAppSecret("");
    setXClientSecret("");
    setNotice(labels.articleSaved);
  }

  return (
    <main className="flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto p-4 sm:p-6">
      <div className="flex shrink-0 items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">{labels.publishSettings}</h1>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">{labels.loading}</p>
      ) : (
        <form
          onSubmit={save}
          className="grid max-w-2xl gap-4 rounded-xl border border-border/70 bg-card p-5"
        >
          <h2 className="font-semibold">{labels.wechatConfig}</h2>
          <div className="grid gap-1.5">
            <Label htmlFor="wechat-app-id">{labels.wechatAppId}</Label>
            <Input
              id="wechat-app-id"
              value={wechatAppId}
              onChange={(event) => setWechatAppId(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="wechat-app-secret">{labels.wechatAppSecret}</Label>
            <Input
              id="wechat-app-secret"
              type="password"
              autoComplete="off"
              placeholder={wechatAppSecretMasked || "••••••••"}
              value={wechatAppSecret}
              onChange={(event) => setWechatAppSecret(event.target.value)}
            />
          </div>

          <h2 className="font-semibold">{labels.xConfig}</h2>
          <div className="grid gap-1.5">
            <Label htmlFor="x-client-id">{labels.xClientId}</Label>
            <Input
              id="x-client-id"
              value={xClientId}
              onChange={(event) => setXClientId(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="x-client-secret">{labels.xClientSecret}</Label>
            <Input
              id="x-client-secret"
              type="password"
              autoComplete="off"
              placeholder={xClientSecretMasked || "••••••••"}
              value={xClientSecret}
              onChange={(event) => setXClientSecret(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{labels.xTokenStatus}</Label>
            <p className="text-sm text-muted-foreground">
              {xTokenMasked ? `${xTokenMasked}${xUserId ? ` · ${xUserId}` : ""}` : labels.xNotConnected}
            </p>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- OAuth redirect needs a full browser navigation */}
            <a
              href="/api/publishing/x/authorize"
              className={buttonVariants({ variant: "outline", className: "w-fit" })}
            >
              {labels.xConnect}
            </a>
          </div>

          <p className="text-xs text-muted-foreground">{labels.publishConfigHint}</p>

          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          {notice ? <p role="status" className="text-sm text-primary">{notice}</p> : null}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button type="submit" disabled={saving}>
              {labels.saveSettings}
            </Button>
          </div>
        </form>
      )}
    </main>
  );
}
