import { readFile } from "node:fs/promises";
import { after } from "next/server";
import { recordFailure } from "@/lib/service-failures";
import { db } from "@/lib/db";
import { grantedEffects, hostedGrant, hostingEnabled } from "@/features/billing/sites";
import { grantsFor } from "@/features/billing/orders";

async function deliver(request: Request, context: RouteContext<"/api/embed/[key]">) {
  const { key } = await context.params;
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  const headers = new Headers({ "Cache-Control": "private, no-store", Vary: "Origin" });
  const fail = (status = 404) => new Response(null, { status, headers });
  if (!hostingEnabled() || !origin || !/^https?:\/\/[a-z0-9.-]+(:\d+)?$/.test(origin) ||
    !/^[a-f0-9-]{36}$/.test(key)) return fail();
  try {
    const site = await db.effectSite.findUnique({ where: { key },
      include: { order: { select: { userId: true } }, releases: { orderBy: { revision: "desc" }, take: 1 } } });
    if (!site?.verifiedAt || site.paused || !site.order.userId || new URL(origin).hostname !== site.domain) return fail();
    const release = site.releases[0];
    if (!release || release.revision !== site.revision) return fail();
    const grant = (await grantsFor(site.order.userId, site.orderId)).find(g =>
      grantedEffects(g).includes(release.effect) && g.version === release.version && (hostedGrant(g)?.domains ?? Infinity) >= site.slot);
    const now = Date.now();
    if (!grant?.expiresAt || (release.startsAt && now < release.startsAt.getTime())) return fail();
    const ttl = Math.min(60000, Math.min(grant.expiresAt.getTime(), release.endsAt?.getTime() ?? Infinity) - now);
    if (ttl <= 0 || (release.path && url.searchParams.get("rules") !== "1")) return fail();
    headers.set("Access-Control-Allow-Origin", origin);
    const revision = url.searchParams.get("revision");
    const analytics = site.analytics && ["business-v1", "all-access-v1"].includes(grant.order.sku) &&
      request.headers.get("sec-gpc") !== "1" && request.headers.get("dnt") !== "1";
    if (revision !== null && revision !== String(site.revision)) return fail();
    if (request.method === "POST") {
      if (!revision) return fail();
      if (url.searchParams.has("view")) {
        if (!analytics || url.searchParams.get("view") !== "consented") return fail();
        await db.$executeRaw`
          INSERT INTO EffectDailyView (siteKey, day, effect)
          SELECT s.key, UTC_DATE(), ${release.effect} FROM EffectSite s
          WHERE s.key = ${key} AND s.analytics = TRUE AND s.paused = FALSE AND s.revision = ${site.revision}
          ON DUPLICATE KEY UPDATE views = views + 1`;
        return new Response(null, { status: 204, headers });
      }
      if (!site.connectedAt) await db.effectSite.updateMany({
        where: { key, revision: site.revision, paused: false, connectedAt: null }, data: { connectedAt: new Date() },
      });
      return new Response(null, { status: 204, headers });
    }
    if (revision) {
      const code = await readFile(`build/hosted/${release.effect}-${release.version}.mjs`, "utf8");
      headers.set("Content-Type", "text/javascript; charset=utf-8");
      return new Response(code, { headers });
    }
    return Response.json({ revision: site.revision, confirm: !site.connectedAt, ttl, path: release.path ?? undefined,
      analytics: analytics || undefined }, { headers });
  } catch {
    after(() => recordFailure("embed"));
    return fail(503);
  }
}

export { deliver as GET, deliver as POST };
