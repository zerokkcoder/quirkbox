import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { db } from "../src/lib/db.ts";

const file = process.env.SEO_SCAN_DB || "data/seo-trials.sqlite";
if (!existsSync(file)) {
  console.log("No legacy SEO trial database.");
} else {
  const source = new DatabaseSync(file, { readOnly: true });
  try {
    const rows = source.prepare("SELECT * FROM seo_trials WHERE expires > ?").all(Date.now());
    const result = await db.seoQuota.createMany({
      data: rows.map(({ reference, token, used, expires, pro_until }) => ({
        reference, token, used, expiresAt: new Date(expires), proUntil: pro_until ? new Date(pro_until) : null,
      })),
      skipDuplicates: true,
    });
    console.log("Imported", result.count, "of", rows.length, "active trials. Source unchanged.");
  } catch {
    process.exitCode = 1;
    console.error("Failed to import trials. Check the source file and migration status.");
  } finally {
    source.close();
    await db.$disconnect();
  }
}
