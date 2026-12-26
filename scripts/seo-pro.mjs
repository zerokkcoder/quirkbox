import { db } from "../src/lib/db.ts";

const [reference, expiry] = process.argv.slice(2);
const until = expiry === "revoke" ? 0 : Date.parse(expiry);
if (!reference || (expiry !== "revoke" && (!expiry?.endsWith("Z") || !(until > Date.now())))) {
  throw Error("Usage: npm run seo:pro -- REFERENCE YYYY-MM-DDTHH:mm:ssZ|revoke");
}
try {
  const result = await db.seoQuota.updateMany({
    where: { reference, claimedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
    data: { proUntil: until ? new Date(until) : null },
  });
  if (!result.count) throw Error("Unknown or expired reference. Request the current account reference.");
  console.log(until ? "SEO Pro enabled until " + new Date(until).toISOString() : "SEO Pro revoked");
} finally {
  await db.$disconnect();
}
