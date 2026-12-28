import type { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { allow, digest } from "@/features/account/server/auth";
import { adminLogin, adminSeconds, adminSession, hashPassword, matches, validPassword } from "@/features/admin/auth";
import { views } from "@/features/admin/views";
import { exportEvidence, exportReviews, monitoring, overview, records } from "@/features/admin/records";
import { resendReceipt } from "@/features/billing/delivery";
import { replayGrants, reviewPeriod } from "@/features/billing/fulfillment";
import { checkPlan, parsePlan, syncPlan } from "@/features/billing/plan-sync";
import { requestRefund } from "@/features/billing/refund";
import { reconcile } from "@/features/billing/reconcile";
import { catalogClient, transactionScope } from "@/features/billing/pancake";
import { sitePlans } from "@/features/billing/sites";
import { parseRules, releaseRules } from "@/features/billing/release-rules";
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
  if (Number(req.headers.get("content-length")) > 16384) return fail("invalid", 413);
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
      if (!actor.superAdmin && (view === "admins" || view === "audit" || view === "orders" || view === "sites")) return fail("denied", 403);
      if (view === "dashboard") {
        const [stats, alerts] = await Promise.all([overview(), actor.superAdmin ? monitoring() : undefined]);
        return reply({ identity, stats, alerts, updatedAt: Date.now() });
      }
      return reply({ identity, ...await records(view, query.trim(), page) });
    }
    if (!actor.superAdmin) return fail("denied", 403);
    if (action === "PAUSE_SITE" || action === "RESUME_SITE" || action === "ROLLBACK_SITE" || action === "REMOVE_SITE") {
      const scope = transactionScope();
      if (!scope) return fail("denied", 403);
      const reason = typeof body.reason === "string" ? body.reason.trim() : "";
      if (!reason || reason.length > 255) return fail("reasonRequired");
      if (typeof reference !== "string" || !uuid.test(reference) || typeof body.requestId !== "string" ||
        !uuid.test(body.requestId) || typeof body.revision !== "string" || !/^\d{1,10}$/.test(body.revision) ||
        typeof body.orderId !== "string" || !uuid.test(body.orderId) || !["true", "false"].includes(body.paused)) return fail("invalid");
      if (!await allow("admin-sites:" + actorId, 20, 60)) return fail("limited", 429);
      const revision = Number(body.revision);
      const paused = body.paused === "true";
      const where = { key: reference, orderId: body.orderId, order: scope, revision, paused };
      const site = await db.effectSite.findFirst({ where, select: { domain: true, verifiedAt: true, orderId: true,
        order: { select: { userId: true } } } });
      if (!site) return fail("stale", 409);
      if (body.confirm !== (action === "REMOVE_SITE" ? site.domain : "yes")) return fail("invalid");
      if (action !== "REMOVE_SITE" && (!site.verifiedAt || !revision ||
        (action === "PAUSE_SITE" && paused) || (action === "RESUME_SITE" && !paused))) return fail("stale", 409);
      let release: Prisma.EffectReleaseCreateWithoutSiteInput | undefined;
      if (action === "RESUME_SITE" || action === "ROLLBACK_SITE") {
        const [plan] = site.order.userId ? await sitePlans(site.order.userId, site.orderId) : [];
        const target = plan?.sites.find(s => s.key === reference)?.releases[action === "ROLLBACK_SITE" ? 1 : 0];
        if (!target || !plan.effects.includes(target.effect) || (target.endsAt && target.endsAt <= new Date())) return fail("stale", 409);
        if (action === "ROLLBACK_SITE") {
          const rules = parseRules(releaseRules(target));
          if (!rules || target.revision !== revision - 1) return fail("stale", 409);
          release = { ...rules, revision: revision + 1, effect: target.effect, version: target.version };
        }
      }
      await db.$transaction(async tx => {
        if (action === "REMOVE_SITE") await tx.effectSite.delete({ where });
        else await tx.effectSite.update({ where, data: { connectedAt: null, ...(release
          ? { revision: release.revision, releases: { create: release } }
          : { paused: action === "PAUSE_SITE" }) } });
        await tx.adminAudit.create({ data: { actorId, reference, action, reason, requestId: body.requestId,
          revision: release?.revision ?? revision, result: site.orderId } });
      });
      return reply({ ok: true });
    }
    if (action === "EXPORT_REVIEWS" || action === "RESEND_RECEIPT" || action === "REPLAY_GRANTS" ||
      action === "HOLD_PERIOD" || action === "RELEASE_PERIOD" || action === "EXPORT_EVIDENCE" || action === "CLOSE_DISPUTE") {
      const reason = typeof body.reason === "string" ? body.reason.trim() : "";
      if (!reason || reason.length > 255) return fail("reasonRequired");
      if (!await allow("admin-delivery:" + actorId, 10, 60)) return fail("limited", 429);
      if (action === "EXPORT_REVIEWS") return reply({ ok: true, ...await exportReviews(actorId, reason) });
      if (typeof reference !== "string" || !uuid.test(reference) || typeof body.requestId !== "string" ||
        !uuid.test(body.requestId) || body.confirm !== "yes") return fail("invalid");
      if (action === "HOLD_PERIOD" || action === "RELEASE_PERIOD" || action === "EXPORT_EVIDENCE" || action === "CLOSE_DISPUTE") {
        if (typeof body.disputeRef !== "string" || !/^CHB_[a-zA-Z0-9]{1,64}$/.test(body.disputeRef) ||
          typeof body.updatedAt !== "string") return fail("invalid");
        if (action === "EXPORT_EVIDENCE") {
          const file = await exportEvidence(reference, body.disputeRef, body.updatedAt, actorId, body.requestId, reason);
          return file ? reply({ ok: true, ...file }) : fail("stale", 409);
        }
        if (action === "CLOSE_DISPUTE" && (!["won", "lost", "lostRevoked"].includes(body.decision) ||
          (body.decision === "lostRevoked" && body.confirmCase !== body.disputeRef))) return fail("invalid");
        const notice = await reviewPeriod(reference, body.disputeRef, body.updatedAt, action, actorId, body.requestId, reason, body.decision);
        return notice ? reply({ ok: true, notice }) : fail("stale", 409);
      }
      if (action === "REPLAY_GRANTS") {
        if (typeof body.eventId !== "string" || !/^[1-9]\d{0,9}$/.test(body.eventId) || Number(body.eventId) > 2147483647) return fail("invalid");
        const notice = await replayGrants(reference, Number(body.eventId), actorId, body.requestId, reason);
        return notice === "replayBlocked" ? fail(notice, 409) : reply({ ok: true, notice });
      }
      const result = await resendReceipt(reference, actorId, body.requestId, reason);
      if (!result) return fail("resendBlocked", 409);
      return reply({ ok: true, notice: result });
    }
    if (action === "REFUND") {
      if (typeof reference !== "string" || !uuid.test(reference)) return fail("invalid");
      if (transactionScope()?.environment === "LIVE" && body.confirm !== "yes") return fail("invalid");
      if (!await allow("admin-refund:" + actorId, 6, 60)) return fail("limited", 429);
      const notice = await requestRefund(reference, actorId, body.amount, body.reason);
      return reply({ ok: true, notice });
    }
    if (action === "RECONCILE") {
      if (typeof reference !== "string" || !uuid.test(reference)) return fail("invalid");
      if (!await allow("admin-reconcile:" + actorId, 30, 60)) return fail("limited", 429);
      const notice = await reconcile(reference, actorId);
      return reply({ ok: true, notice });
    }
    if (action === "CHECK_PLAN" || action === "PUBLISH_PLAN") {
      const revision = Number(body.revision);
      if (typeof reference !== "string" || !uuid.test(reference) || !Number.isSafeInteger(revision)) return fail("invalid");
      const plan = await db.paidPlan.findUnique({ where: { id: reference } });
      if (!plan?.productId || plan.revision !== revision ||
        (plan.syncState === "pending" && plan.updatedAt.getTime() > Date.now() - 360000)) return fail("stale", 409);
      const publish = action === "PUBLISH_PLAN";
      const where = { id: reference, revision, updatedAt: plan.updatedAt };
      if (publish) {
        if (body.confirm !== plan.name || plan.liveState !== "ready" || plan.syncState !== "synced" ||
          plan.remoteState !== "active" || !catalogClient("prod")) return fail("stale", 409);
        const [locked] = await db.$transaction([
          db.paidPlan.update({ where, data: { syncState: "pending", liveState: null } }),
          db.adminAudit.create({ data: { actorId, reference, revision, action } }),
        ]);
        where.updatedAt = locked.updatedAt;
      }
      try {
        const data = await checkPlan(plan, publish);
        await db.$transaction([
          db.paidPlan.update({ where, data }),
          ...(publish ? [db.adminAudit.create({ data: { actorId, reference, revision, action: "PLAN_PUBLISHED" } })] : []),
        ]);
        return reply({ ok: true });
      } catch {
        if (!publish) return fail("checkFailed", 502);
        await db.$transaction([
          db.paidPlan.update({ where, data: { syncState: "review", checkedAt: null } }),
          db.adminAudit.create({ data: { actorId, reference, revision, action: "PUBLISH_UNVERIFIED" } }),
        ]);
        return fail("publishFailed", 502);
      }
    }
    if (action === "SAVE_PLAN") {
      const { id, mode } = body;
      const revision = Number(body.revision);
      if (mode === "free") {
        const { description, benefits, descriptionZh, benefitsZh } = body;
        if (typeof id !== "string" || !uuid.test(id) || !Number.isSafeInteger(revision) ||
          body.productId || body.amount || body.period ||
          [description, benefits, descriptionZh, benefitsZh].some((v, i) =>
            typeof v !== "string" || !v.trim() || v.length > (i % 2 ? 900 : 600) ||
            (i < 2 ? !/[a-z]/i.test(v) || /\p{Script=Han}/u.test(v) : !/\p{Script=Han}/u.test(v)))) return fail("invalidCopy");
        const clean = (value: string) => value.split(/\r?\n/).map(s => s.trim()).filter(Boolean).join("\n");
        await db.$transaction([
          db.paidPlan.update({ where: { id, revision, name: "Free", period: "free", amountMinor: 0, AND: { productId: null } },
            data: { description: description.trim(), benefits: clean(benefits), descriptionZh: descriptionZh.trim(),
              benefitsZh: clean(benefitsZh), revision: { increment: 1 } } }),
          db.adminAudit.create({ data: { action, actorId, reference: id, revision: revision + 1 } }),
        ]);
        revalidateTag("free-plan", { expire: 0 });
        return reply({ ok: true });
      }
      const input = parsePlan(body);
      if (!input || typeof id !== "string" || (id && !uuid.test(id)) || !Number.isSafeInteger(revision) ||
        !["create", "bind", "sync", "local"].includes(mode) ||
        Boolean(input.productId) !== (mode === "bind" || mode === "sync")) return fail("invalid");
      if (mode !== "local" && [input.description, ...input.benefits.split("\n")].some(line =>
        !/[a-z]/i.test(line) || /\p{Script=Han}/u.test(line))) return fail("englishRequired");
      if (mode !== "local" && !catalogClient("test")) return fail("unavailable", 503);
      const prior = id ? await db.paidPlan.findUnique({ where: { id } }) : null;
      if ((id && !prior) || (prior?.revision ?? 0) !== revision ||
        (prior?.syncState === "pending" && prior.updatedAt.getTime() > Date.now() - 360000) ||
        (prior?.productId && prior.productId !== input.productId) ||
        (prior && ["Free", "Pro", "Business"].includes(prior.name) && prior.name !== input.name) ||
        (prior && prior.syncState === "review" && mode === "local") ||
        (mode === "create" && prior && prior.syncState !== "draft")) return fail("stale", 409);
      const values = { ...input, descriptionZh: null, benefitsZh: null, liveState: null, differences: null, checkedAt: null, syncState: mode === "local" ? "draft" : "pending", revision: revision + 1 };
      const plan = await db.$transaction(async tx => {
        const saved = prior ? await tx.paidPlan.update({ where: { id, revision, updatedAt: prior.updatedAt }, data: values })
          : await tx.paidPlan.create({ data: values });
        await tx.adminAudit.create({ data: { action, actorId, reference: saved.id, revision: saved.revision } });
        return saved;
      });
      if (mode === "local") return reply({ ok: true });
      const where = { id: plan.id, revision: plan.revision, updatedAt: plan.updatedAt };
      try {
        const synced = await syncPlan(plan);
        await db.paidPlan.update({ where, data: synced });
        return reply({ ok: true });
      } catch {
        await db.paidPlan.update({ where, data: { syncState: "review" } });
        return fail("syncFailed", 502);
      }
    }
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
      if (error.code === "P2002" && ["PAUSE_SITE", "RESUME_SITE", "ROLLBACK_SITE", "REMOVE_SITE", "REPLAY_GRANTS", "HOLD_PERIOD", "RELEASE_PERIOD", "EXPORT_EVIDENCE", "CLOSE_DISPUTE"].includes(action)) return fail("replayDuplicate", 409);
      if (error.code === "P2002") return fail(action === "RESEND_RECEIPT" ? "resendBlocked" : action === "SAVE_PLAN" ? "planConflict" : "taken", 409);
      if (error.code === "P2025") return fail("stale", 409);
    }
    return fail("unavailable", 503);
  }
}
