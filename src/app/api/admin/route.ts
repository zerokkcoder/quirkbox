import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { allow, digest } from "@/features/account/server/auth";
import { adminLogin, adminSeconds, adminSession, hashPassword, matches, validPassword } from "@/features/admin/auth";
import { views } from "@/features/admin/views";
import { overview, records } from "@/features/admin/records";
import { setManualPro } from "@/features/seo-scan/lib/quota";

const cookie = "sr-admin";
const username = /^[a-zA-Z0-9_-]{3,40}$/;
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function fail(error: string, status = 400) {
  return reply({ error }, status);
}

export async function POST(req: NextRequest) {
  const production = process.env.NODE_ENV === "production";
  const origin = production ? new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://starrudder.cc").origin :
    req.nextUrl.protocol + "//" + req.headers.get("host");
  if (req.headers.get("origin") !== origin || req.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return fail("denied", 403);
  }
  if (Number(req.headers.get("content-length")) > 4096) return fail("invalid", 413);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("invalid");
  const token = req.cookies.get(cookie)?.value;
  const { action, password, reference } = body;
  function signedOut() {
    const response = reply({ signedOut: true });
    response.cookies.set(cookie, "", { path: "/api/admin", maxAge: 0 });
    return response;
  }

  try {
    if (action === "login") {
      if (typeof body.username !== "string" || !username.test(body.username) || !validPassword(password)) return fail("invalid");
      const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
      const name = body.username.toLowerCase();
      if (!await allow("admin-ip:" + ip, 30, 600) || !await allow("admin-name:" + name, 10, 600)) return fail("limited", 429);
      const next = await adminLogin(name, password);
      if (!next) return fail("invalid");
      const response = reply({ ok: true });
      response.cookies.set(cookie, next, {
        httpOnly: true, sameSite: "strict", secure: production, path: "/api/admin", maxAge: adminSeconds,
      });
      return response;
    }
    if (action === "logout") {
      if (token) await db.adminSession.deleteMany({ where: { digest: digest(token) } });
      return signedOut();
    }
    const actor = await adminSession(token);
    if (!actor) return fail("expired", 401);
    const actorId = actor.id;
    if (action === "password") {
      if (!validPassword(body.current) || !validPassword(password) || password === body.current) return fail("passwordRule");
      if (!await allow("admin-password:" + actorId, 10, 600)) return fail("limited", 429);
      if (!await matches(body.current, actor.passwordHash)) return fail("invalid");
      const passwordHash = await hashPassword(password);
      await db.$transaction(async tx => {
        await tx.adminUser.update({
          where: { id: actorId, passwordHash: actor.passwordHash, disabled: false },
          data: { passwordHash, mustChange: false },
        });
        await tx.adminSession.deleteMany({ where: { adminId: actorId } });
        await tx.adminAudit.create({ data: { actorId, reference: actorId, action: "PASSWORD" } });
      });
      return signedOut();
    }
    const identity = { username: actor.username, superAdmin: actor.superAdmin, mustChange: actor.mustChange, remainingMs: actor.sessionExpiresAt.getTime() - Date.now() };
    if (actor.mustChange) return action === "list" ? reply({ identity }) : fail("passwordRule", 403);
    if (action === "list") {
      const { view, page, query } = body;
      if (!views.includes(view) || !Number.isSafeInteger(page) || page < 0 || page > 100000 ||
        typeof query !== "string" || query.length > 254) return fail("invalid");
      if (!actor.superAdmin && (view === "admins" || view === "audit" || view === "orders")) return fail("denied", 403);
      if (view === "dashboard") return reply({ identity, stats: await overview(), updatedAt: Date.now() });
      return reply({ identity, ...await records(view, query.trim(), page) });
    }
    if (!actor.superAdmin) return fail("denied", 403);
    if (action === "ADD_ADMIN") {
      if (typeof body.username !== "string" || !username.test(body.username) || !validPassword(password)) return fail("passwordRule");
      const passwordHash = await hashPassword(password);
      await db.$transaction(async tx => {
        const added = await tx.adminUser.create({ data: { username: body.username.toLowerCase(), passwordHash } });
        await tx.adminAudit.create({ data: { actorId, action, reference: added.id } });
      });
      return reply({ ok: true });
    }
    if (typeof reference !== "string" || !uuid.test(reference)) return fail("invalid");
    if (action === "GRANT" || action === "REVOKE") {
      const until = action === "GRANT" ? new Date(body.expiresAt) : null;
      if (until && (typeof body.expiresAt !== "string" || !(until.getTime() > Date.now()) ||
          until.getUTCFullYear() > 9999 || until.toISOString() !== body.expiresAt)) return fail("future");
      if (body.grantId !== null && !Number.isSafeInteger(body.grantId)) return fail("invalid");
      await setManualPro(reference, until, { actorId, grantId: body.grantId });
    } else if (action === "SIGN_OUT") {
      await db.$transaction(async tx => {
        const quota = await tx.seoQuota.findUnique({ where: { reference } });
        if (!quota?.userId) throw Error("stale");
        await tx.session.deleteMany({ where: { userId: quota.userId } });
        await tx.adminAudit.create({ data: { actorId, reference, action } });
      });
    } else if (action === "ENABLE_ADMIN" || action === "DISABLE_ADMIN") {
      await db.$transaction(async tx => {
        const disabled = action === "DISABLE_ADMIN";
        await tx.adminUser.update({ where: { id: reference, superAdmin: false, disabled: !disabled }, data: { disabled } });
        await tx.adminSession.deleteMany({ where: { adminId: reference } });
        await tx.adminAudit.create({ data: { actorId, reference, action } });
      });
    } else return fail("invalid");
    return reply({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "stale") return fail("stale", 409);
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2002") return fail("taken", 409);
      if (error.code === "P2025") return fail("stale", 409);
    }
    return fail("unavailable", 503);
  }
}
