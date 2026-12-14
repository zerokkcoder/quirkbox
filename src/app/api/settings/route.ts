import { NextRequest, NextResponse } from "next/server";
import {
  callOpenAiCompatible,
  getLlmSettings,
  maskApiKey,
  saveLlmSettings,
} from "@/features/articles/lib/llm";
import { isAuthenticated } from "@/lib/nav/auth";

async function authorized() {
  return (await isAuthenticated())
    ? null
    : NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

function validBaseUrl(value: string) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function GET() {
  const denied = await authorized();
  if (denied) return denied;

  const settings = await getLlmSettings();
  return NextResponse.json({
    llm_base_url: settings.baseUrl,
    llm_model: settings.model,
    llm_temperature: settings.temperature,
    llm_api_key_masked: maskApiKey(settings.apiKey),
    has_api_key: Boolean(settings.apiKey),
  });
}

export async function PUT(request: NextRequest) {
  const denied = await authorized();
  if (denied) return denied;

  const body = (await request.json()) as Record<string, unknown>;
  const baseUrl = String(body.llm_base_url ?? "").trim();
  const model = String(body.llm_model ?? "").trim();
  const apiKey = body.llm_api_key === undefined ? undefined : String(body.llm_api_key).trim();
  const tempRaw = Number(body.llm_temperature);
  const temperature = Number.isFinite(tempRaw) ? Math.min(2, Math.max(0, tempRaw)) : 0.7;

  if (!validBaseUrl(baseUrl)) {
    return NextResponse.json({ error: "Invalid base URL" }, { status: 400 });
  }

  await saveLlmSettings({ baseUrl, apiKey, model, temperature });
  const updated = await getLlmSettings();
  return NextResponse.json({
    ok: true,
    llm_api_key_masked: maskApiKey(updated.apiKey),
    has_api_key: Boolean(updated.apiKey),
  });
}

export async function POST(request: NextRequest) {
  const denied = await authorized();
  if (denied) return denied;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const saved = await getLlmSettings();
  const baseUrl = String(body.llm_base_url ?? saved.baseUrl).trim().replace(/\/+$/, "");
  const model = String(body.llm_model ?? saved.model).trim();
  const apiKey = String(body.llm_api_key ?? "").trim() || saved.apiKey;

  if (!validBaseUrl(baseUrl) || !baseUrl || !model || !apiKey) {
    return NextResponse.json({ error: "Missing base URL, model or API key" }, { status: 400 });
  }

  const started = Date.now();
  try {
    const reply = await callOpenAiCompatible(
      { baseUrl, apiKey, model, temperature: 0 },
      [{ role: "user", content: "Reply with OK only." }],
      20_000
    );
    return NextResponse.json({
      ok: true,
      latencyMs: Date.now() - started,
      reply: reply.slice(0, 80),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Connection failed" },
      { status: 502 }
    );
  }
}
