import { db } from "../src/lib/db.ts";
import { maintainOrders } from "../src/features/billing/maintenance.ts";

try {
  const counts = await maintainOrders();
  if (!counts) throw Error("Transactions disabled");
  console.log("Waffo", process.env.WAFFO_ENV, counts);
  if (counts.failed || counts.review) process.exitCode = 1;
} catch {
  console.error("Check Waffo transaction settings and database access.");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
