import { receive } from "@/features/billing/webhook";

export async function POST(request: Request) {
  const status = await receive(request).catch(() => 503);
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}
