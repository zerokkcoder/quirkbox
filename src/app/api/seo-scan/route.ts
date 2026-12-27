import { analyze } from "@/features/seo-scan/lib/analyze";
import { errorCode, fetchScanInput, type ScanErrorCode } from "@/features/seo-scan/lib/fetch";
import { cookies } from "next/headers";
import type { ScanLocale } from "@/features/seo-scan/lib/types";
import { siteTypeNames, type Selection } from "@/features/seo-scan/lib/profiles";
import { session } from "@/features/account/server/auth";
import { accessFor, alreadyUsed, claimGuest, consume, createGuest, guestToken } from "@/features/seo-scan/lib/quota";
import { normalizeTargetUrl } from "@/features/seo-scan/lib/url";

// shortcut: in-memory per-instance rate limit; use a shared store if the site runs multiple instances.
const windowMs = 10 * 60 * 1000;
const maxScans = 20;
const hits = new Map<string, { count: number; reset: number }>();

function noStore(status: number, body: unknown) {
  return Response.json(body, { status, headers: { "cache-control": "private, no-store" } });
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

async function ownerForRequest(issue: boolean) {
  const jar = await cookies();
  const active = await session(jar.get("sr-session")?.value);
  let token = jar.get(cookieName)?.value;
  if (issue && (!token || !await accessFor({ token: guestToken(token) }))) {
    token = await createGuest();
    jar.set(cookieName, token, {
      path: "/api/seo-scan", httpOnly: true, sameSite: "strict",
      secure: process.env.NODE_ENV === "production", maxAge: 365 * 86400,
    });
  }
  if (active) {
    if (token) await claimGuest(active.userId, token);
    return { userId: active.userId };
  }
  return { token: guestToken(token ?? "") };
}

export async function GET() {
  try {
    const owner = await ownerForRequest(true);
    return noStore(200, { ...await accessFor(owner), signedIn: "userId" in owner });
  } catch {
    return fail("server", 503);
  }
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
  const requestId = request.headers.get("Idempotency-Key")?.toLowerCase() ?? crypto.randomUUID();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(requestId)) return fail("badRequest", 400);
  const body = payload as { url?: unknown; siteType?: unknown; locale?: unknown };
  if (typeof body.url !== "string" || body.url.length > 2048) return fail("invalidUrl", 400);
  const target = normalizeTargetUrl(body.url);
  if (!target) return fail("invalidUrl", 400);
  const siteType = typeof body.siteType === "string" && Object.hasOwn(siteTypeNames.en, body.siteType)
    ? body.siteType as Selection : "auto";
  const locale: ScanLocale = body.locale === "zh" ? "zh" : "en";

  try {
    const owner = await ownerForRequest(false);
    const access = await accessFor(owner);
    if (!access) return noStore(401, { error: "session" });
    const expected = request.headers.get("X-SEO-Reference");
    if (expected !== null && expected !== access.reference) return noStore(409, { error: "session" });
    if (await alreadyUsed(access.reference, requestId)) return noStore(409, { error: "duplicate", access });
    if (!access.pro && !access.remaining) return noStore(403, { error: "exhausted", access });
    const input = await fetchScanInput(target);
    const report = analyze(input, { locale, siteType });
    const updated = await consume(owner, requestId);
    if (updated === "duplicate") return noStore(409, { error: "duplicate", access: await accessFor(owner) });
    if (!updated) return noStore(403, { error: "exhausted", access: await accessFor(owner) });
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
