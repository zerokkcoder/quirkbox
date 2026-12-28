import type { NextRequest } from "next/server";
import { checkoutEnabled, purchaseChoices } from "@/features/billing/checkout";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { loginEnabled, session } from "@/features/account/server/auth";
import { accessFor } from "@/features/seo-scan/lib/quota";

export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const active = await session((await cookies()).get("sr-session")?.value);
    if (!active) return Response.json({ user: null, loginEnabled: loginEnabled() }, { headers });
    const { email, createdAt } = active.user;
    const sessions = await db.session.count({ where: { userId: active.userId, expiresAt: { gt: new Date() } } });
    const access = await accessFor({ userId: active.userId });
    const plans = request.nextUrl.searchParams.get("plans") === "1" && checkoutEnabled()
      ? Object.fromEntries((await purchaseChoices(active.userId)).flatMap(choice => choice ? [[choice.offer.sku, choice.kind]] : []))
      : undefined;
    return Response.json({ user: { email, createdAt, sessions, access, plans } }, { headers });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers });
  }
}
