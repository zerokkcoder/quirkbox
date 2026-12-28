import { randomUUID, createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "../../../lib/db.ts";
import { paidSeoPeriods } from "../../billing/orders.ts";
import { trialLimit } from "../../../config/plans.ts";

export const guestToken = (token: string) => createHash("sha256").update(token).digest("hex");
const scanKey = (reference: string, requestId: string) => createHash("sha256").update(reference + ":" + requestId).digest("hex");
type Owner = { userId: string } | { token: string };

export async function createGuest() {
  const token = randomUUID();
  await db.seoQuota.create({ data: { token: guestToken(token), expiresAt: new Date(Date.now() + 365 * 86400000) } });
  return token;
}

async function quotaFor(owner: Owner, client: Prisma.TransactionClient, details = false) {
  const now = new Date();
  const row = await client.seoQuota.findUnique({
    where: owner,
    include: { grants: {
      where: { revokedAt: null, expiresAt: { gt: now } },
      orderBy: [{ expiresAt: "desc" }, { id: "desc" }], take: details ? undefined : 1,
      select: { id: true, source: true, expiresAt: true },
    } },
  });
  if (!row || (row.expiresAt && row.expiresAt <= now)) return null;
  const grant = row.grants[0];
  const paid = row.userId ? await client.$queryRaw<{ source: "Pro" | "Business" | "StarRudder"; expiresAt: Date }[]>`
    SELECT CASE o.sku WHEN 'pro-v1' THEN 'Pro' WHEN 'business-v1' THEN 'Business' ELSE 'StarRudder' END AS source, MAX(e.expiresAt) AS expiresAt
    ${paidSeoPeriods(now)} AND o.userId = ${row.userId} GROUP BY o.sku ORDER BY expiresAt DESC` : [];
  const paidUntil = paid[0] && (!grant || paid[0].expiresAt > grant.expiresAt) ? paid[0].expiresAt : null;
  const access = {
    reference: row.reference,
    remaining: Math.max(0, trialLimit - row.used),
    pro: Boolean(paidUntil || grant),
    proUntil: paidUntil ?? grant?.expiresAt ?? null,
  };
  return { access, grant: paidUntil ? null : grant, sources: details ? [...paid, ...row.grants] : [] };
}

export async function billingFor(userId: string) {
  return quotaFor({ userId }, db, true);
}

export async function accessFor(owner: Owner) {
  return (await quotaFor(owner, db))?.access ?? null;
}

export async function alreadyUsed(reference: string, requestId: string, client: Prisma.TransactionClient = db) {
  const requestKey = scanKey(reference, requestId);
  return Boolean(await client.seoUsage.findUnique({ where: { requestKey }, select: { id: true } }));
}

export async function consume(owner: Owner, requestId: string) {
  return db.$transaction(async tx => {
    // Serialize final billing with guest transfers and manual grants, after network I/O.
    const condition = "userId" in owner ? Prisma.sql`userId = ${owner.userId}` : Prisma.sql`token = ${owner.token}`;
    await tx.$queryRaw`SELECT reference FROM SeoQuota WHERE ${condition} FOR UPDATE`;
    const quota = await quotaFor(owner, tx);
    if (!quota) return null;
    const { access, grant } = quota;
    const { reference } = access;
    if (await alreadyUsed(reference, requestId, tx)) return "duplicate";
    if (!access.pro) {
      if (!access.remaining) return null;
      await tx.seoQuota.update({ where: { reference }, data: { used: { increment: 1 } } });
      access.remaining--;
    }
    await tx.seoUsage.create({ data: {
      reference, pro: access.pro, grantId: grant?.id, requestKey: scanKey(reference, requestId),
    } });
    return access;
  });
}

export async function setManualPro(reference: string, expiresAt: Date | null, audit?: { actorId: string; grantId: number | null }) {
  await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT reference FROM SeoQuota WHERE reference = ${reference} FOR UPDATE`;
    const now = new Date();
    const quota = await tx.seoQuota.findUnique({ where: { reference } });
    if (!quota || quota.claimedAt || (quota.expiresAt && quota.expiresAt <= now)) {
      throw Error("Unknown or expired reference. Request the current account reference.");
    }
    if (expiresAt && !(expiresAt > now)) throw Error("Expiry must be in the future.");
    if (audit) {
      const grant = await tx.seoGrant.findFirst({
        where: { reference, revokedAt: null, expiresAt: { gt: now } },
        orderBy: [{ expiresAt: "desc" }, { id: "desc" }],
      });
      if ((grant?.id ?? null) !== audit.grantId || (!grant && !expiresAt)) throw Error("stale");
      await tx.adminAudit.create({ data: {
        reference, actorId: audit.actorId, action: expiresAt ? "GRANT" : "REVOKE", expiresAt,
      } });
    }
    await tx.seoGrant.updateMany({
      where: { reference, source: { in: ["MANUAL", "LEGACY"] }, revokedAt: null, expiresAt: { gt: now } },
      data: { revokedAt: now },
    });
    if (expiresAt) await tx.seoGrant.create({ data: { reference, origin: reference, source: "MANUAL", expiresAt } });
  });
}

export async function claimGuest(userId: string, token: string) {
  const now = new Date();
  const key = guestToken(token);
  await db.$transaction(async tx => {
    const claim = await tx.seoQuota.updateMany({
      where: { token: key, claimedAt: null, expiresAt: { gt: now } },
      data: { claimedAt: now },
    });
    if (!claim.count) return;
    const guest = await tx.seoQuota.findUniqueOrThrow({ where: { token: key } });
    const account = await tx.seoQuota.update({ where: { userId }, data: { used: { increment: guest.used } } });
    await tx.seoUsage.updateMany({ where: { reference: guest.reference }, data: { reference: account.reference } });
    await tx.seoGrant.updateMany({ where: { reference: guest.reference }, data: { reference: account.reference } });
    // The claimed browser has no independent allowance or grants after logout.
    await tx.seoQuota.update({ where: { token: key }, data: { used: trialLimit } });
    if (account.used > trialLimit) await tx.seoQuota.update({ where: { userId }, data: { used: trialLimit } });
  });
}
