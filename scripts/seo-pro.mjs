import { setManualPro } from "../src/features/seo-scan/lib/quota.ts";
import { db } from "../src/lib/db.ts";

const [reference, expiry] = process.argv.slice(2);
const until = expiry === "revoke" ? 0 : Date.parse(expiry);
if (!reference || (expiry !== "revoke" && (!expiry?.endsWith("Z") || !(until > Date.now())))) {
  throw Error("Usage: npm run seo:pro -- REFERENCE YYYY-MM-DDTHH:mm:ssZ|revoke");
}
try {
  await setManualPro(reference, until ? new Date(until) : null);
  console.log(until ? "SEO Pro enabled until " + new Date(until).toISOString() : "SEO Pro revoked");
} finally {
  await db.$disconnect();
}
