import type { Prisma } from "@prisma/client";

export async function cleanExpired(tx: Prisma.TransactionClient) {
  const now = new Date();
  const expired = { lte: now };
  await tx.serviceFailure.deleteMany({ where: { hour: { lt: new Date(+now - 7 * 86400000) } } });
  const adminSessions = await tx.adminSession.deleteMany({ where: { expiresAt: expired } });
  const sessions = await tx.session.deleteMany({ where: { expiresAt: expired } });
  const codes = await tx.emailCode.deleteMany({ where: { expiresAt: expired } });
  const limits = await tx.authLimit.deleteMany({ where: { resetAt: expired } });
  const guests = await tx.seoQuota.deleteMany({
    where: {
      userId: null, expiresAt: expired,
      grants: { none: { revokedAt: null, expiresAt: { gt: now } } },
    },
  });
  return { adminSessions: adminSessions.count, sessions: sessions.count, codes: codes.count, limits: limits.count, guests: guests.count };
}
