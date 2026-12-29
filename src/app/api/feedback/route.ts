import { NextResponse, type NextRequest } from "next/server";
import { allow } from "@/features/account/server/auth";
import { parseFeedbackInput } from "@/features/feedback/lib/validation";
import { db } from "@/lib/db";

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const production = process.env.NODE_ENV === "production";
  const origin = production ? new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://starrudder.cc").origin :
    request.nextUrl.protocol + "//" + request.headers.get("host");
  if (request.headers.get("origin") !== origin || request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return reply({ error: "denied" }, 403);
  }
  if (Number(request.headers.get("content-length")) > 12288) return reply({ error: "invalid" }, 413);
  const body = await request.json().catch(() => null);
  if (body && typeof body === "object" && "website" in body && body.website) return reply({ ok: true });
  const input = parseFeedbackInput(body);
  if (!input) return reply({ error: "invalid" }, 400);
  try {
    const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
    if (!await allow("feedback-ip:" + ip, 3, 600) || !await allow("feedback-hour:" + ip, 10, 3600)) {
      return reply({ error: "limited" }, 429);
    }
    await db.feedback.create({ data: input });
    return reply({ ok: true });
  } catch {
    return reply({ error: "unavailable" }, 503);
  }
}
