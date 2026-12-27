import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { db } from "../../lib/db.ts";
import { digest, secret } from "../account/server/auth.ts";

const derive = promisify(scrypt);
export const adminSeconds = 8 * 3600;

export function validPassword(value: unknown): value is string {
  return typeof value === "string" && value.trim().length >= 14 && value.length <= 128;
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await derive(password, salt, 64) as Buffer;
  return salt + ":" + key.toString("hex");
}

export async function matches(password: string, hash: string) {
  const [salt, key] = hash.split(":");
  const result = await derive(password, salt, 64) as Buffer;
  return timingSafeEqual(result, Buffer.from(key, "hex"));
}

export async function adminLogin(username: string, password: string) {
  const account = await db.adminUser.findUnique({ where: { username } });
  const ok = await matches(password, account?.passwordHash ?? "0".repeat(32) + ":" + "0".repeat(128));
  if (!account || account.disabled || !ok) return null;
  const token = secret();
  return db.$transaction(async tx => {
    const id = account.id;
    await tx.$queryRaw`SELECT id FROM AdminUser WHERE id = ${id} FOR UPDATE`;
    if (!await tx.adminUser.count({ where: { id, disabled: false, passwordHash: account.passwordHash } })) return null;
    await tx.adminSession.create({ data: {
      digest: digest(token), adminId: id, expiresAt: new Date(Date.now() + adminSeconds * 1000),
    } });
    return token;
  });
}

export async function adminSession(token?: string) {
  if (!token) return null;
  const record = await db.adminSession.findUnique({ where: { digest: digest(token) }, include: { admin: true } });
  if (!record || record.expiresAt <= new Date() || record.admin.disabled) return null;
  return { ...record.admin, sessionExpiresAt: record.expiresAt };
}
