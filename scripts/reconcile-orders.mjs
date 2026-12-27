import { db } from "../src/lib/db.ts";
import { maintainOrders } from "../src/features/billing/maintenance.ts";

try {
  const counts = await maintainOrders();
  if (!counts) throw Error("Test only");
  console.log("Waffo Test", counts);
  if (counts.failed || counts.review) process.exitCode = 1;
} catch {
  console.error("Check Waffo Test configuration and database access.");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
