import { analyze } from "@/features/seo-scan/lib/analyze";
import { errorCode, fetchScanInput, type ScanErrorCode } from "@/features/seo-scan/lib/fetch";
import { cookies } from "next/headers";
import type { ScanLocale } from "@/features/seo-scan/lib/types";
import { siteTypeNames, type Selection } from "@/features/seo-scan/lib/profiles";
import { quota } from "@/features/seo-scan/lib/quota";
import { normalizeTargetUrl } from "@/features/seo-scan/lib/url";

// shortcut: in-memory per-instance rate limit; use a shared store if the site runs multiple instances.
const windowMs = 10 * 60 * 1000;
const maxScans = 20;
const hits = new Map<string, { count: number; reset: number }>();

function noStore(status: number, body: unknown) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

function fail(code: ScanErrorCode, status: number) {
  return noStore(status, { error: code });
}

function rateLimited(key: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [entry, value] of hits) if (value.reset <= now) hits.delete(entry);
    if (hits.size > 5000) hits.clear();
  }
  const current = hits.get(key);
  if (!current || current.reset <= now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return false;
  }
  current.count++;
  return current.count > maxScans;
}

const cookieName = "sr-seo-trial";

export async function GET() {
  const jar = await cookies();
  const ledger = quota();
  const existing = ledger.status(jar.get(cookieName)?.value ?? "");
  if (existing) return noStore(200, existing);
  const token = ledger.issue();
  jar.set(cookieName, token, {
    path: "/api/seo-scan", httpOnly: true, sameSite: "strict",
    secure: process.env.NODE_ENV === "production", maxAge: 365 * 86400,
  });
  return noStore(200, ledger.status(token));
}

const failureStatus: Record<ScanErrorCode, number> = {
  invalidUrl: 400,
  blockedUrl: 400,
  badRequest: 400,
  notHtml: 422,
  tooLarge: 413,
  timeout: 504,
  fetchFailed: 502,
  connection: 502,
  dns: 502,
  tls: 502,
  rateLimited: 429,
  server: 500,
};

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 4096) return fail("badRequest", 413);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  if (rateLimited(ip)) return fail("rateLimited", 429);

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return fail("badRequest", 400);
  }
  if (!payload || typeof payload !== "object") return fail("badRequest", 400);
  const body = payload as { url?: unknown; siteType?: unknown; locale?: unknown };
  if (typeof body.url !== "string" || body.url.length > 2048) return fail("invalidUrl", 400);
  const target = normalizeTargetUrl(body.url);
  if (!target) return fail("invalidUrl", 400);
  const siteType = typeof body.siteType === "string" && Object.hasOwn(siteTypeNames.en, body.siteType)
    ? body.siteType as Selection : "auto";
  const locale: ScanLocale = body.locale === "zh" ? "zh" : "en";

  try {
    const token = (await cookies()).get(cookieName)?.value ?? "";
    const ledger = quota();
    const access = ledger.status(token);
    if (!access) return noStore(401, { error: "session" });
    if (!access.pro && !access.remaining) return noStore(403, { error: "exhausted", access });
    const input = await fetchScanInput(target);
    const report = analyze(input, { locale, siteType });
    const updated = ledger.consume(token);
    if (!updated) return noStore(403, { error: "exhausted", access: ledger.status(token) });
    return noStore(200, { report, access: updated });
  } catch (error) {
    if (error instanceof Error && "upstreamStatus" in error) {
      return noStore(422, { error: "upstream", status: error.upstreamStatus });
    }
    const code = errorCode(error);
    if (code === "server") console.error("seo-scan failed", error instanceof Error ? error.name : "unknown");
    return fail(code, failureStatus[code]);
  }
}
