import type { Currency } from "./landed";

const CACHE_KEY = "starrudder:fx-cache";
const FALLBACK_RATES: Record<Currency, number> = {
  CNY: 1, USD: 7.1, EUR: 7.75, GBP: 9.05, JPY: 0.047, KRW: 0.0052, HKD: 0.91,
};

export type FxResult = {
  rates: Record<Currency, number> | null;
  source: "cache" | "network" | "fallback";
  updatedAt: string;
};

function hasStorage(): boolean {
  return typeof window !== "undefined" && !!window.localStorage;
}

function parseRates(value: unknown): Record<Currency, number> | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const result = { ...FALLBACK_RATES };
  let anyForeign = false;
  for (const key of Object.keys(result) as Currency[]) {
    const candidate = raw[key];
    if (typeof candidate === "number" && Number.isFinite(candidate) && candidate > 0) {
      result[key] = candidate;
      if (key !== "CNY") anyForeign = true;
    }
  }
  return anyForeign ? result : null;
}

export function readFxCache(today: string): FxResult | null {
  if (!hasStorage()) return null;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? "null") as {
      date?: unknown;
      updatedAt?: unknown;
      rates?: unknown;
    };
    if (parsed.date !== today) return null;
    const rates = parseRates(parsed.rates);
    if (!rates) return null;
    return {
      rates,
      source: "cache",
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
    };
  } catch {
    return null;
  }
}

function writeFxCache(rates: Record<Currency, number>, updatedAt: string, today: string): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ date: today, updatedAt, rates })
    );
  } catch {
    // best effort
  }
}

/**
 * Same-day cache short-circuits the network; any valid response is cached.
 * Falls back to bundled values only when both network and cache fail.
 */
export async function loadFx({
  today,
  fetchMock,
}: {
  today: string;
  fetchMock?: typeof fetch;
}): Promise<FxResult> {
  const cached = readFxCache(today);
  if (cached) return cached;

  try {
    const doFetch = fetchMock ?? fetch;
    const response = await doFetch("/data/fx-rates.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = (await response.json()) as { meta?: { updatedAt?: unknown }; rates?: unknown };
    const rates = parseRates(payload.rates);
    if (!rates) throw new Error("Invalid FX data");
    const updatedAt = typeof payload.meta?.updatedAt === "string" ? payload.meta.updatedAt : "";
    writeFxCache(rates, updatedAt, today);
    return { rates, source: "network", updatedAt };
  } catch {
    return { rates: FALLBACK_RATES, source: "fallback", updatedAt: "" };
  }
}
