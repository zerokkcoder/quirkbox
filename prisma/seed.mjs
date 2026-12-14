#!/usr/bin/env node
/** Seed the admin account and generate the session secret on first run.
 *  Run with `npx prisma db seed` (or `npm run db:seed`).
 */
import { randomBytes, scryptSync } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

function saveEnv(key, value) {
  const path = ".env";
  const current = existsSync(path) ? readFileSync(path, "utf8") : "";
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, "m");
  const next = pattern.test(current)
    ? current.replace(pattern, line)
    : `${current}${current && !current.endsWith("\n") ? "\n" : ""}${line}\n`;
  writeFileSync(path, next);
}

if (!process.env.ADMIN_SESSION_SECRET) {
  const secret = randomBytes(32).toString("hex");
  saveEnv("ADMIN_SESSION_SECRET", secret);
  process.env.ADMIN_SESSION_SECRET = secret;
  console.log("generated ADMIN_SESSION_SECRET in .env");
}

const prisma = new PrismaClient();
try {
  const username = "admin";
  const provided = process.env.ADMIN_PASSWORD;
  const existing = await prisma.adminUser.findUnique({ where: { username }, select: { id: true } });
  if (existing && !provided) {
    console.log("admin account already exists");
  } else {
    const password = provided || randomBytes(12).toString("base64url");
    const salt = randomBytes(16).toString("hex");
    const hash = `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;
    await prisma.adminUser.upsert({
      where: { username },
      update: { password_hash: hash },
      create: { username, password_hash: hash },
    });
    console.log(provided ? "admin password updated" : `admin password: ${password}`);
  }

  if ((await prisma.adminUser.count()) < 1) throw new Error("admin account was not seeded");
} finally {
  await prisma.$disconnect();
}
