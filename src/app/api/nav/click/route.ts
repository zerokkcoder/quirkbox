import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/nav/db";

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

  await pool.query("UPDATE nav_links SET click_count = click_count + 1 WHERE id = ?", [id]);
  return NextResponse.json({ ok: true });
}
