import { appendFileSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { db } from "../src/lib/db.ts";
import { hashPassword } from "../src/features/admin/auth.ts";

try {
  if (await db.adminUser.count()) {
    console.log("Admin accounts already exist. No changes made.");
  } else {
    if (process.env.ADMIN_INITIAL_PASSWORD || /^\s*ADMIN_INITIAL_PASSWORD\s*=[ \t]*\S/m.test(readFileSync(".env", "utf8"))) {
      throw Error("Remove the previous ADMIN_INITIAL_PASSWORD before initializing an empty admin table.");
    }
    const password = randomBytes(24).toString("base64url");
    const passwordHash = await hashPassword(password);
    await db.$transaction(async tx => {
      await tx.adminUser.create({ data: { username: "admin", passwordHash, superAdmin: true } });
      appendFileSync(".env", "\nADMIN_INITIAL_PASSWORD=" + password + "\n", { mode: 0o600 });
    });
    console.log("Super administrator created. See ADMIN_INITIAL_PASSWORD in .env and change it on first sign-in.");
  }
} finally {
  await db.$disconnect();
}
