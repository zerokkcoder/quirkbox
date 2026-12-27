import { after } from "next/server";
import { deliverReceipts } from "@/features/billing/delivery";
import { receive } from "@/features/billing/webhook";
import { recordFailure } from "@/lib/service-failures";

export async function POST(request: Request) {
  const status = await receive(request).catch(() => 503);
  if (status === 200) after(deliverReceipts);
  else after(() => recordFailure(status === 401 ? "signature" : "callback"));
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}
