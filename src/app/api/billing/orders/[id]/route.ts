import type { NextRequest } from "next/server";
import { session } from "@/features/account/server/auth";
import { orderFor } from "@/features/billing/orders";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const headers = { "Cache-Control": "private, no-store" };
  const active = await session(request.cookies.get("sr-session")?.value);
  if (!active) return new Response(null, { status: 401, headers });
  const order = await orderFor(active.userId, (await params).id);
  if (!order) return new Response(null, { status: 404, headers });
  return Response.json({ status: order.status }, { headers });
}
