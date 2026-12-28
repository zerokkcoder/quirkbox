import type { NextRequest } from "next/server";
import { allow, session } from "@/features/account/server/auth";
import { setRenewal } from "@/features/billing/renewal";
import { readBody } from "@/features/billing/body";

export async function POST(request: NextRequest) {
  const reply = (status: number) => new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });
  const origin = request.headers.get("origin");
  const production = process.env.NODE_ENV === "production";
  const allowed = production ? ["https://starrudder.cc"] : ["http://localhost:4000", "http://127.0.0.1:4000"];
  if (!origin || !allowed.includes(origin) || new URL(origin).host !== request.headers.get("host")) return reply(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reply(415);
  try {
    const active = await session(request.cookies.get("sr-session")?.value);
    if (!active) return reply(401);
    const raw = await readBody(request, 1024);
    if (raw === null) return reply(413);
    const body = JSON.parse(raw);
    if (typeof body?.id !== "string" || !/^[a-f0-9-]{36}$/.test(body.id) || typeof body.renew !== "boolean" ||
      Object.keys(body).length !== 2) return reply(400);
    if (!await allow("renewal:" + active.userId, 6, 60)) return reply(429);
    return reply(await setRenewal(active.userId, body.id, body.renew));
  } catch (error) {
    return reply(error instanceof SyntaxError ? 400 : 503);
  }
}
