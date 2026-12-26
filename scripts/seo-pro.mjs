import { existsSync } from "node:fs";
import { openQuota } from "../src/features/seo-scan/lib/quota.ts";

const [reference, expiry] = process.argv.slice(2);
const file = process.env.SEO_SCAN_DB || "data/seo-trials.sqlite";
const until = expiry === "revoke" ? 0 : Date.parse(expiry);
if (!existsSync(file)) throw Error("Check SEO_SCAN_DB. Existing quota database required.");
if (!reference || (expiry !== "revoke" && (!expiry?.endsWith("Z") || !(until > Date.now())))) {
  throw Error("Usage: node scripts/seo-pro.mjs REFERENCE YYYY-MM-DDTHH:mm:ssZ|revoke");
}
const ledger = openQuota(file);
try {
  if (!ledger.setExpiry(reference, until)) throw Error("Unknown or expired reference");
  console.log(until ? "SEO Pro enabled until " + new Date(until).toISOString() : "SEO Pro revoked");
} finally {
  ledger.close();
}
