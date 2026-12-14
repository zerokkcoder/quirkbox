import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/nav/db";

export async function POST(request: NextRequest) {
  let body: { id?: unknown };
  try {
    body = (await request.json()) as { id?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  await prisma.navLink.updateMany({ where: { id }, data: { click_count: { increment: 1 } } });
  return NextResponse.json({ ok: true });
}
