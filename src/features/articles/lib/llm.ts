import "server-only";

import { prisma } from "@/lib/nav/db";

export type LlmSettings = {
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
};

const KEYS = ["llm_base_url", "llm_api_key", "llm_model", "llm_temperature"] as const;

export function maskApiKey(key: string) {
  const trimmed = key.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "••••••••";
  return `${trimmed.slice(0, 4)}••••••••${trimmed.slice(-4)}`;
}

export async function getLlmSettings(): Promise<LlmSettings> {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: [...KEYS] } },
  });
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const temp = Number(map.get("llm_temperature"));
  return {
    baseUrl: (map.get("llm_base_url") ?? "").trim().replace(/\/+$/, ""),
    apiKey: (map.get("llm_api_key") ?? "").trim(),
    model: (map.get("llm_model") ?? "").trim(),
    temperature: Number.isFinite(temp) && temp >= 0 && temp <= 2 ? temp : 0.7,
  };
}

export async function saveLlmSettings(input: {
  baseUrl: string;
  apiKey?: string;
  model: string;
  temperature: number;
}) {
  const entries: [string, string][] = [
    ["llm_base_url", input.baseUrl.trim().replace(/\/+$/, "")],
    ["llm_model", input.model.trim()],
    ["llm_temperature", String(input.temperature)],
  ];
  if (input.apiKey !== undefined && input.apiKey.trim() !== "") {
    entries.push(["llm_api_key", input.apiKey.trim()]);
  }
  await Promise.all(
    entries.map(([key, value]) =>
      prisma.systemSetting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      })
    )
  );
}

export function renderPromptTemplate(
  template: string,
  vars: { title: string; source_title: string; source_url: string; summary: string }
) {
  return template
    .replace(/\{\{\s*title\s*\}\}/g, vars.title || "未命名选题")
    .replace(/\{\{\s*source_title\s*\}\}/g, vars.source_title || vars.title || "手动选题")
    .replace(/\{\{\s*source_url\s*\}\}/g, vars.source_url || "无外部链接")
    .replace(/\{\{\s*summary\s*\}\}/g, vars.summary || "无补充摘要");
}

export async function callOpenAiCompatible(
  settings: LlmSettings,
  messages: { role: "system" | "user"; content: string }[],
  timeoutMs = 90_000
): Promise<string> {
  if (!settings.baseUrl || !settings.apiKey || !settings.model) {
    throw new Error("LLM_NOT_CONFIGURED");
  }
  const endpoint = settings.baseUrl.endsWith("/chat/completions")
    ? settings.baseUrl
    : `${settings.baseUrl}/chat/completions`;

  const response = await fetch(endpoint, {
    method: "POST",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey}`,
    },
    body: JSON.stringify({
      model: settings.model,
      temperature: settings.temperature,
      messages,
    }),
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`HTTP ${response.status}: ${detail}`);
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("Empty model response");
  return content;
}
