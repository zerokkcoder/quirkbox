import { createHash } from "node:crypto";
import { appendFile, lstat, readFile, realpath } from "node:fs/promises";
import { join } from "node:path";
import type { NextRequest } from "next/server";
import { session } from "@/features/account/server/auth";
import { db } from "@/lib/db";
import { privateRoot } from "@/features/billing/private-root";
import { proBundle, sandboxMerchant } from "@/features/billing/pancake";

async function readPrivate(path: string) {
  const stat = await lstat(path);
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > 16 * 1024 * 1024 || await realpath(path) !== path) throw Error("Invalid file");
  return readFile(path);
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  const fail = (status: number) => new Response(null, { status, headers });
  const merchantId = sandboxMerchant();
  const { id } = await params;
  if (!merchantId || !/^[1-9]\d{0,9}$/.test(id) || +id > 2147483647) return fail(404);
  const active = await session(request.cookies.get("sr-session")?.value);
  if (!active) return fail(401);
  const now = new Date();
  const grant = await db.entitlement.findFirst({
    where: {
      id: +id, version: proBundle.version, resource: { in: proBundle.resources }, revokedAt: null, startsAt: { lte: now },
      OR: [{ period: "once", expiresAt: null }, { expiresAt: { gt: now } }],
      order: { userId: active.userId, environment: "SANDBOX", merchantId, sku: { in: [proBundle.sku, "business-v1"] },
        status: "PAID" },
    },
    include: { order: { select: { sku: true, billingPeriod: true, amountMinor: true, payments: {
      where: { status: "SUCCEEDED", merchantId, environment: "SANDBOX", OR: [
        { periodNumber: null }, { periodStart: { lte: now }, periodEnd: { gt: now } },
      ] }, select: { periodNumber: true, periodStart: true, periodEnd: true, refundedMinor: true },
    } } } },
  });
  if (!grant || !proBundle.resources.includes(grant.resource) || grant.version !== proBundle.version) return fail(404);
  const { order } = grant;
  const paid = order.payments.some(p => p.refundedMinor < order.amountMinor && (grant.period === "once"
    ? order.sku === proBundle.sku && !order.billingPeriod && !grant.expiresAt && p.periodNumber === null
    : !!order.billingPeriod && !!p.periodNumber && String(p.periodNumber) === grant.period &&
      p.periodStart?.getTime() === +grant.startsAt && p.periodEnd?.getTime() === grant.expiresAt?.getTime()));
  if (!paid) return fail(404);
  try {
    const root = await privateRoot();
    const filename = grant.resource + "-" + grant.version + ".zip";
    const file = join(root, filename);
    const [bytes, digest] = await Promise.all([readPrivate(file), readPrivate(file + ".sha256")]);
    if (createHash("sha256").update(bytes).digest("hex") !== digest.toString()) return fail(503);
    const audit = JSON.stringify({ at: now, orderId: grant.orderId, entitlementId: grant.id, filename });
    const log = join(root, "downloads.jsonl");
    const existing = await lstat(log).catch(error => { if (error.code !== "ENOENT") throw error; });
    if (existing && (!existing.isFile() || existing.nlink !== 1)) return fail(503);
    await appendFile(log, audit + "\n", { mode: 0o600 });
    return new Response(new Uint8Array(bytes), { headers: { ...headers,
      "Content-Type": "application/zip", "Content-Disposition": 'attachment; filename="' + filename + '"' } });
  } catch {
    return fail(503);
  }
}
