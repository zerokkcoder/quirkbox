"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Messages } from "@/lib/i18n";

type Labels = Messages["admin"];

type SettingsPayload = {
  llm_base_url: string;
  llm_model: string;
  llm_temperature: number;
  llm_api_key_masked: string;
  has_api_key: boolean;
};

export function SettingsManager({ labels }: { labels: Labels }) {
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [temperature, setTemperature] = useState("0.7");
  const [apiKey, setApiKey] = useState("");
  const [maskedKey, setMaskedKey] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("settings"))))
      .then((data: SettingsPayload) => {
        if (!active) return;
        setBaseUrl(data.llm_base_url);
        setModel(data.llm_model);
        setTemperature(String(data.llm_temperature ?? 0.7));
        setMaskedKey(data.llm_api_key_masked);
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
        llm_base_url: baseUrl,
        llm_model: model,
        llm_temperature: Number(temperature) || 0.7,
        ...(apiKey.trim() ? { llm_api_key: apiKey.trim() } : {}),
      }),
    });
    setSaving(false);
    if (!response.ok) {
      setError(labels.saveFailed);
      return;
    }
    const data = (await response.json()) as { llm_api_key_masked: string };
    setMaskedKey(data.llm_api_key_masked);
    setApiKey("");
    setNotice(labels.articleSaved);
  }

  async function testConnection() {
    setTesting(true);
    setError("");
    setNotice("");
    const response = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        llm_base_url: baseUrl,
        llm_model: model,
        ...(apiKey.trim() ? { llm_api_key: apiKey.trim() } : {}),
      }),
    });
    const data = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      latencyMs?: number;
      reply?: string;
      error?: string;
    };
    setTesting(false);
    if (!response.ok || !data.ok) {
      setError(labels.connectionFailed.replace("{error}", data.error ?? labels.saveFailed));
      return;
    }
    setNotice(
      labels.connectionOk
        .replace("{ms}", String(data.latencyMs ?? 0))
        .replace("{reply}", data.reply ?? "OK")
    );
  }

  return (
    <main className="flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto p-4 sm:p-6">
      <div className="flex shrink-0 items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">{labels.aiSettings}</h1>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">{labels.loading}</p>
      ) : (
        <form
          onSubmit={save}
          className="grid max-w-2xl gap-4 rounded-xl border border-border/70 bg-card p-5"
        >
          <div className="grid gap-1.5">
            <Label htmlFor="llm-base-url">{labels.llmBaseUrl}</Label>
            <Input
              id="llm-base-url"
              placeholder="https://api.openai.com/v1"
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">{labels.llmBaseUrlHint}</p>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="llm-model">{labels.llmModel}</Label>
            <Input
              id="llm-model"
              placeholder="deepseek-chat"
              value={model}
              onChange={(event) => setModel(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">{labels.llmModelHint}</p>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="llm-api-key">{labels.llmApiKey}</Label>
            <Input
              id="llm-api-key"
              type="password"
              autoComplete="off"
              placeholder={maskedKey || "sk-..."}
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
            />
            {maskedKey ? (
              <p className="text-xs text-muted-foreground">
                {labels.llmApiKeyHint.replace("{masked}", maskedKey)}
              </p>
            ) : null}
          </div>

          <div className="grid gap-1.5 sm:max-w-48">
            <Label htmlFor="llm-temperature">{labels.llmTemperature}</Label>
            <Input
              id="llm-temperature"
              inputMode="decimal"
              value={temperature}
              onChange={(event) => setTemperature(event.target.value)}
            />
          </div>

          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          {notice ? <p role="status" className="text-sm text-primary">{notice}</p> : null}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button type="submit" disabled={saving}>
              {labels.saveSettings}
            </Button>
            <Button type="button" variant="outline" onClick={testConnection} disabled={testing}>
              {testing ? labels.testingConnection : labels.testConnection}
            </Button>
          </div>
        </form>
      )}
    </main>
  );
}
