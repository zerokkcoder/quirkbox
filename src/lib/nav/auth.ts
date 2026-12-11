import "server-only";

import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { pool } from "@/lib/nav/db";

const COOKIE_NAME = "nav_admin_session";
const SESSION_MAX_AGE = 60 * 60 * 8;

function secret() {
  return process.env.ADMIN_SESSION_SECRET ?? "star_rudder";
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function verifyPassword(password: string, stored: string) {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export async function authenticate(username: string, password: string) {
  const [rows] = await pool.query("SELECT username, password_hash FROM admin_users WHERE username = ?", [username]);
  const user = (rows as { username: string; password_hash: string }[])[0];
  return Boolean(user && verifyPassword(password, user.password_hash));
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const [rows] = await pool.query("SELECT password_hash FROM admin_users WHERE username = ?", ["admin"]);
  const stored = (rows as { password_hash: string }[])[0]?.password_hash;
  if (!stored || !verifyPassword(currentPassword, stored)) return false;
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(newPassword, salt, 64).toString("hex");
  await pool.query("UPDATE admin_users SET password_hash = ? WHERE username = ?", [
    `scrypt$${salt}$${hash}`,
    "admin",
  ]);
  return true;
}

export async function createSession() {
  const expires = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const payload = `${expires}.${randomBytes(16).toString("hex")}`;
  (await cookies()).set(COOKIE_NAME, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE_NAME);
}

export async function isAuthenticated() {
  const value = (await cookies()).get(COOKIE_NAME)?.value;
  if (!value) return false;
  const parts = value.split(".");
  if (parts.length !== 3) return false;
  const payload = `${parts[0]}.${parts[1]}`;
  const expected = sign(payload);
  if (parts[2].length !== expected.length || !timingSafeEqual(Buffer.from(parts[2]), Buffer.from(expected))) {
    return false;
  }
  return Number(parts[0]) > Date.now() / 1000;
}
