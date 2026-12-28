import { type NextRequest } from "next/server";
import { allow, session } from "@/features/account/server/auth";
import { checkout, checkoutEnabled, purchaseQuote } from "@/features/billing/checkout";
import { transactionOffer } from "@/features/billing/pancake";
import { billingOrigin, readBody } from "@/features/billing/body";

export async function POST(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  const fail = (status: number) => new Response(null, { headers, status });
  const origin = billingOrigin(request);
  if (!origin) return fail(403);
  if (!checkoutEnabled()) return fail(503);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return fail(415);
  try {
    const active = await session(request.cookies.get("sr-session")?.value);
    if (!active) return fail(401);
    const raw = await readBody(request, 1024);
    if (raw === null) return fail(413);
    const body = JSON.parse(raw);
    if (typeof body?.sku !== "string" || !["en","zh"].includes(body.locale) ||
      typeof body.acceptPurchase !== "string" || Object.keys(body).length !== 3) return fail(400);
    if (!await allow("checkout:" + active.userId, 6, 60)) return fail(429);
    const offer = await transactionOffer(body.sku);
    if (!offer?.active) return fail(503);
    if (body.acceptPurchase !== purchaseQuote(offer, active.userId)) return fail(409);
    const url = origin + (body.locale === "zh" ? "/zh" : "") + "/checkout/result";
    return Response.json(await checkout(offer, active.userId, url), { headers });
  } catch (error) {
    return fail(error instanceof SyntaxError ? 400 : 503);
  }
}
