import { type NextRequest } from "next/server";
import { allow, session } from "@/features/account/server/auth";
import { checkout } from "@/features/billing/checkout";
import { sandboxClient, sandboxOffer } from "@/features/billing/pancake";
import { readBody } from "@/features/billing/body";

export async function POST(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  const fail = (status: number) => new Response(null, { headers, status });
  const origin = request.headers.get("origin");
  if (!origin || !["http://localhost:4000", "http://127.0.0.1:4000"].includes(origin) ||
    origin !== "http://" + request.headers.get("host")) return fail(403);
  const offer = await sandboxOffer();
  const client = sandboxClient();
  // Subscription renewals need verified payment and period events before opening checkout.
  if (!offer?.active || !client || offer.period !== "once") return fail(503);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return fail(415);
  try {
    const active = await session(request.cookies.get("sr-session")?.value);
    if (!active) return fail(401);
    const raw = await readBody(request, 1024);
    if (raw === null) return fail(413);
    const body = JSON.parse(raw);
    if (body?.sku !== offer.sku || !["en","zh"].includes(body.locale) ||
      Object.keys(body).length !== 2) return fail(400);
    if (!await allow("checkout:" + active.userId, 6, 60)) return fail(429);
    const url = origin + (body.locale === "zh" ? "/zh" : "") + "/checkout/result";
    return Response.json(await checkout(client, offer, active.userId, url), { headers });
  } catch (error) {
    return fail(error instanceof SyntaxError ? 400 : 503);
  }
}
