import { db } from "../src/lib/db.ts";

const expired = { lte: new Date() };
try {
  await db.$transaction([
    db.session.deleteMany({ where: { expiresAt: expired } }),
    db.emailCode.deleteMany({ where: { expiresAt: expired } }),
    db.authLimit.deleteMany({ where: { resetAt: expired } }),
    db.seoQuota.deleteMany({ where: { expiresAt: expired, userId: null } }),
  ]);
} finally {
  await db.$disconnect();
}
