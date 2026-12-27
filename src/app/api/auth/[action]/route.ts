import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { allow, checkDeletion, emailAddress, issueCode, loginEnabled, session, sessionSeconds, signOutOthers, verifyCode } from "@/features/account/server/auth";

function respond(status: number, error?: string) {
  return NextResponse.json(error ? { error } : { ok: true }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  const origin = req.headers.get("origin");
  const expected = process.env.NODE_ENV === "production" ? new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://starrudder.cc").origin : req.nextUrl.protocol + "//" + req.headers.get("host");
  if (!origin || origin !== expected || !req.headers.get("content-type")?.startsWith("application/json")) return respond(403, "invalid");
  if (Number(req.headers.get("content-length")) > 2048) return respond(413, "invalid");
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return respond(400, "invalid");
  const jar = await cookies();
  const current = jar.get("sr-session")?.value;
  const options = { httpOnly: true, sameSite: "lax" as const, secure: expected.startsWith("https:"), path: "/" };
  try {
    const active = await session(current);
    if (action === "logout-others") {
      if (!active) return respond(401, "expired");
      await signOutOthers(active);
      return respond(200);
    }
    if (action === "logout") {
      if (active) await db.session.deleteMany({ where: body.all === true ? { userId: active.userId } : { digest: active.digest } });
      jar.delete("sr-session");
      jar.delete("sr-challenge");
      return respond(200);
    }
    const purpose = body.purpose;
    if (purpose !== "login" && purpose !== "delete" && purpose !== "change") return respond(400, "invalid");
    if (purpose === "login" && !loginEnabled()) return respond(503, "loginPaused");
    if (purpose !== "login" && !active) return respond(401, "expired");
    if (purpose === "change" && active && Date.now() - active.createdAt.getTime() > 600000) return respond(401, "reauth");
    const email = purpose === "delete" ? active?.user.email : emailAddress(body.email);
    if (!email || (purpose === "login" && body.accept !== true)) return respond(400, "invalid");
    const input = { email, purpose, binding: purpose === "login" ? "" : active!.digest };
    const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
    if (action === "request-code") {
      if (purpose === "delete" && active) await checkDeletion(active.userId);
      const challenge = await issueCode(input, ip, body.locale === "zh");
      if (!challenge) return respond(429, "limited");
      jar.set("sr-challenge", challenge, { ...options, maxAge: 600 });
      return respond(200);
    }
    if (action !== "verify") return respond(404, "invalid");
    const challenge = jar.get("sr-challenge")?.value;
    if (!challenge || typeof body.code !== "string" || !/^\d{6}$/.test(body.code)) return respond(400, "wrong");
    if (!await allow("verify:" + ip, 60, 600)) return respond(429, "limited");
    const result = await verifyCode(input, challenge, body.code, current);
    if (!result) return respond(400, "wrong");
    jar.delete("sr-challenge");
    if (result.token) jar.set("sr-session", result.token, { ...options, maxAge: sessionSeconds });
    else jar.delete("sr-session");
    return respond(200);
  } catch (e) {
    if (e instanceof Error && ["unsettled", "renewing", "ending"].includes(e.message)) return respond(409, e.message);
    return respond(503, e instanceof Error && e.message === "delivery" ? "delivery" : "unavailable");
  }
}
