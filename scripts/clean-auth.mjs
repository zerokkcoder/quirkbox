import { db } from "../src/lib/db.ts";
import { cleanExpired } from "../src/features/account/server/cleanup.ts";

try {
  console.log("Expired records removed", await db.$transaction(cleanExpired));
} catch {
  console.error("Account cleanup failed. Check the database connection and migrations.");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
