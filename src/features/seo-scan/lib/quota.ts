import { randomUUID, createHash } from "node:crypto";
import { db } from "../../../lib/db.ts";

export const trialLimit = 3;
export const guestToken = (token: string) => createHash("sha256").update(token).digest("hex");
type Owner = { userId: string } | { token: string };

export async function createGuest() {
  const token = randomUUID();
  await db.seoQuota.create({ data: { token: guestToken(token), expiresAt: new Date(Date.now() + 365 * 86400000) } });
  return token;
}

export async function accessFor(owner: Owner, client: Pick<typeof db, "seoQuota"> = db, now = new Date()) {
  const row = await client.seoQuota.findUnique({ where: owner });
  if (!row || (row.expiresAt && row.expiresAt <= now)) return null;
  return {
    reference: row.reference,
    remaining: Math.max(0, trialLimit - row.used),
    pro: Boolean(row.proUntil && row.proUntil > now),
    proUntil: row.proUntil,
  };
}

export async function consume(owner: Owner) {
  return db.$transaction(async tx => {
    const now = new Date();
    const result = await tx.seoQuota.updateMany({
      where: {
        ...owner, used: { lt: trialLimit },
        AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
              { OR: [{ proUntil: null }, { proUntil: { lte: now } }] }],
      },
      data: { used: { increment: 1 } },
    });
    const access = await accessFor(owner, tx, now);
    if (!access || (!result.count && !access.pro)) return null;
    await tx.seoUsage.create({ data: { reference: access.reference, pro: access.pro } });
    return access;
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
    // An already claimed browser must never expose the account's paid access after logout.
    await tx.seoQuota.update({ where: { token: key }, data: { used: trialLimit, proUntil: null } });
    const account = await tx.seoQuota.update({ where: { userId }, data: { used: { increment: guest.used } } });
    await tx.seoUsage.updateMany({ where: { reference: guest.reference }, data: { reference: account.reference } });
    await tx.seoQuota.update({ where: { userId }, data: {
      used: Math.min(trialLimit, account.used),
      proUntil: guest.proUntil && (!account.proUntil || guest.proUntil > account.proUntil) ? guest.proUntil : account.proUntil,
    } });
  });
}
