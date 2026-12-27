import type { NextRequest } from "next/server";
import { siteConfig } from "@/config/site";
import { db } from "@/lib/db";
import { allow, session } from "@/features/account/server/auth";
import { readBody } from "@/features/billing/body";
import { proBundle } from "@/features/billing/pancake";
import { parseRules, releaseRules } from "@/features/billing/release-rules";
import { siteDomain, sitePlans, verifySite } from "@/features/billing/sites";

export async function POST(request: NextRequest) {
  const reply = (status: number) => new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });
  const origin = request.headers.get("origin");
  if (!origin || origin !== request.nextUrl.protocol + "//" + request.headers.get("host") ||
    (origin !== new URL(siteConfig.url).origin && (process.env.NODE_ENV === "production" ||
      !["http://localhost:4000", "http://127.0.0.1:4000"].includes(origin)))) return reply(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reply(415);
  try {
    const active = await session(request.cookies.get("sr-session")?.value);
    if (!active) return reply(401);
    const raw = await readBody(request, 2048);
    if (raw === null) return reply(413);
    const body = JSON.parse(raw);
    if (typeof body?.orderId !== "string" || !/^[a-f0-9-]{36}$/.test(body.orderId)) return reply(400);
    if (!await allow("sites:" + active.userId, 30, 60)) return reply(429);
    const [plan] = await sitePlans(active.userId, body.orderId);
    if (!plan) return reply(404);
    if (body.action === "add") {
      const domain = siteDomain(body.domain);
      if (!domain) return reply(400);
      const slot = Array.from({ length: plan.limit }, (_, i) => i + 1).find(n => !plan.sites.some(s => s.slot === n));
      if (!slot) return reply(409);
      await db.effectSite.create({ data: { orderId: plan.id, domain, slot } });
      return reply(201);
    }
    const site = plan.sites.find(s => s.key === body.key);
    if (!site) return reply(404);
    if (body.action === "remove") {
      await db.effectSite.deleteMany({ where: { key: site.key, orderId: plan.id } });
      return reply(204);
    }
    if (body.action === "verify") return reply(await verifySite(site) ? 204 : 422);
    if (!site.verifiedAt || body.revision !== site.revision) return reply(409);
    const where = { key: site.key, orderId: plan.id, revision: site.revision, paused: site.paused };
    if (body.action === "enableAnalytics" || body.action === "disableAnalytics") {
      if (plan.name !== "Business") return reply(403);
      await db.effectSite.update({ where, data: { analytics: body.action === "enableAnalytics" } });
      return reply(204);
    }
    if (body.action === "publish") {
      if (!plan.effects.includes(body.effect)) return reply(400);
      const live = site.releases[0];
      const rules = parseRules(body.rules === undefined ? releaseRules(live) : body.rules);
      if (!rules || (rules.endsAt && rules.endsAt.getTime() <= Date.now())) return reply(400);
      if (live?.effect === body.effect && live.path === rules.path && live.utcOffset === rules.utcOffset &&
        live.startsAt?.getTime() === rules.startsAt?.getTime() && live.endsAt?.getTime() === rules.endsAt?.getTime()) return reply(409);
      const revision = site.revision + 1;
      await db.effectSite.update({ where, data: { revision, connectedAt: null, paused: false,
        releases: { create: { ...rules, effect: body.effect, version: proBundle.version, revision } } } });
      return reply(204);
    }
    if (site.revision && (body.action === "pause" || body.action === "resume")) {
      const paused = body.action === "pause";
      if (paused === site.paused) return reply(409);
      await db.effectSite.update({ where, data: { paused, connectedAt: null } });
      return reply(204);
    }
    return reply(400);
  } catch (error) {
    if (error instanceof SyntaxError) return reply(400);
    if (error instanceof Error && "code" in error && (error.code === "P2002" || error.code === "P2025")) return reply(409);
    return reply(503);
  }
}
