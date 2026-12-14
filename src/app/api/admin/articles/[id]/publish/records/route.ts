import { NextResponse } from "next/server";
import { listPublishRecords } from "@/features/publishing/lib/records";
import { isAuthenticated } from "@/lib/nav/auth";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const articleId = Number(id);
  if (!Number.isInteger(articleId) || articleId <= 0) {
    return NextResponse.json({ error: "Invalid article id" }, { status: 400 });
  }
  return NextResponse.json({ records: await listPublishRecords(articleId) });
}
