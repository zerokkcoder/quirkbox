import { readFile } from "node:fs/promises";
import { db } from "@/lib/db";
import { hostedGrant } from "@/features/billing/sites";
import { grantsFor } from "@/features/billing/orders";

async function deliver(request: Request, context: RouteContext<"/api/embed/[key]">) {
  const { key } = await context.params;
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  const headers = new Headers({ "Cache-Control": "private, no-store", Vary: "Origin" });
  const fail = (status = 404) => new Response(null, { status, headers });
  if (!origin || !/^https?:\/\/[a-z0-9.-]+(:\d+)?$/.test(origin) ||
    !/^[a-f0-9-]{36}$/.test(key)) return fail();
  try {
    const site = await db.effectSite.findUnique({ where: { key },
      include: { order: { select: { userId: true } }, releases: { orderBy: { revision: "desc" }, take: 1 } } });
    if (!site?.verifiedAt || site.paused || !site.order.userId || new URL(origin).hostname !== site.domain) return fail();
    const release = site.releases[0];
    if (!release || release.revision !== site.revision) return fail();
    const grant = (await grantsFor(site.order.userId, site.orderId)).find(g =>
      g.resource === release.effect && g.version === release.version && hostedGrant(g));
    const now = Date.now();
    if (!grant?.expiresAt || (release.startsAt && now < release.startsAt.getTime())) return fail();
    const ttl = Math.min(60000, Math.min(grant.expiresAt.getTime(), release.endsAt?.getTime() ?? Infinity) - now);
    if (ttl <= 0 || (release.path && url.searchParams.get("rules") !== "1")) return fail();
    headers.set("Access-Control-Allow-Origin", origin);
    const revision = url.searchParams.get("revision");
    if (revision !== null && revision !== String(site.revision)) return fail();
    if (request.method === "POST") {
      if (!revision) return fail();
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
    return Response.json({ revision: site.revision, confirm: !site.connectedAt, ttl, path: release.path ?? undefined }, { headers });
  } catch {
    return fail(503);
  }
}

export { deliver as GET, deliver as POST };
