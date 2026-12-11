import { NextRequest, NextResponse } from "next/server";
import { authenticate, changePassword, createSession, destroySession, isAuthenticated } from "@/lib/nav/auth";

export async function GET() {
  return NextResponse.json({ authenticated: await isAuthenticated() });
}

export async function POST(request: NextRequest) {
  const { username, password } = (await request.json()) as { username?: string; password?: string };
  if (!username || !password || !(await authenticate(username, password))) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }
  await createSession();
  return NextResponse.json({ ok: true });
}

export async function PUT(request: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { currentPassword, newPassword } = (await request.json()) as {
    currentPassword?: string;
    newPassword?: string;
  };
  if (!currentPassword || !newPassword) {
    return NextResponse.json({ error: "Missing password" }, { status: 400 });
  }
  if (!(await changePassword(currentPassword, newPassword))) {
    return NextResponse.json({ error: "Invalid current password" }, { status: 401 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  await destroySession();
  return NextResponse.json({ ok: true });
}
