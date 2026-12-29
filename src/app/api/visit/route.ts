import { NextResponse, type NextRequest } from "next/server";
import { allow } from "@/features/account/server/auth";
import { normalizeVisitPath, utcDay, visitPathHash, visitorHash } from "@/features/analytics/lib/traffic";
import { db } from "@/lib/db";

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const production = process.env.NODE_ENV === "production";
  const origin = production ? new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://starrudder.cc").origin :
    request.nextUrl.protocol + "//" + request.headers.get("host");
  if (request.headers.get("origin") !== origin || request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return reply({ error: "denied" }, 403);
  }
  if (Number(request.headers.get("content-length")) > 2048) return reply({ error: "invalid" }, 413);
  const body = await request.json().catch(() => null);
  const path = body && typeof body === "object" && "path" in body ? normalizeVisitPath(body.path) : null;
  if (!path) return reply({ error: "invalid" }, 400);
  try {
    const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
    if (!await allow("visit-ip:" + ip, 120, 60)) return reply({ error: "limited" }, 429);
    const day = utcDay();
    const pathHash = visitPathHash(path);
    const secret = process.env.SITE_VISIT_HASH_SECRET || process.env.DATABASE_URL || "starrudder-local";
    const hash = visitorHash(day, ip, request.headers.get("user-agent") || "", secret);
    await db.$transaction([
      db.siteTrafficDaily.upsert({
        where: { day_pathHash: { day, pathHash } },
        create: { day, pathHash, path, views: 1 },
        update: { views: { increment: 1 } },
      }),
      db.siteVisitorDaily.createMany({ data: [{ day, visitorHash: hash }], skipDuplicates: true }),
    ]);
    return reply({ ok: true });
  } catch {
    return reply({ error: "unavailable" }, 503);
  }
}
