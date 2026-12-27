import { createHash, randomBytes, randomInt } from "node:crypto";
import { siteConfig } from "../../../config/site.ts";
import { db } from "../../../lib/db.ts";
import type { Prisma } from "@prisma/client";
import { sendCode } from "./mail.ts";

export type Purpose = "login" | "delete" | "change";
export const loginEnabled = () => process.env.LOGIN_ENABLED !== "false";
export const sessionSeconds = 30 * 86400;
export const secret = () => randomBytes(32).toString("hex");
export const digest = (text: string) => createHash("sha256").update(text).digest("hex");
export function emailAddress(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(email) &&
    email.split("@")[0].length <= 64 ? email : null;
}

export async function session(token?: string) {
  if (!token) return null;
  const row = await db.session.findUnique({ where: { digest: digest(token) }, include: { user: true } });
  return row && row.expiresAt > new Date() ? row : null;
}

export async function signOutOthers(active: { userId: string; digest: string }) {
  await db.session.deleteMany({ where: { userId: active.userId, digest: { not: active.digest } } });
}

export async function allow(key: string, max: number, seconds: number) {
  const bucket = digest(key);
  const now = new Date();
  const until = new Date(now.getTime() + seconds * 1000);
  // One atomic increment, including first requests racing for the same bucket.
  await db.$executeRaw`INSERT INTO AuthLimit (\`key\`, count, resetAt) VALUES (${bucket}, 1, ${until})
    ON DUPLICATE KEY UPDATE count = IF(resetAt <= ${now}, 1, count + 1), resetAt = IF(resetAt <= ${now}, ${until}, resetAt)`;
  return (await db.authLimit.findUniqueOrThrow({ where: { key: bucket } })).count <= max;
}

type Challenge = { email: string; purpose: Purpose; binding: string };

export async function issueCode(input: Challenge, ip: string, zh: boolean, deliver = sendCode) {
  const { email, purpose, binding } = input;
  if (!await allow("send-ip:" + ip, 30, 3600) || !await allow("send:" + email, 1, 60) ||
      !await allow("hour:" + email, 6, 3600)) return null;
  const token = secret();
  const code = randomInt(1000000).toString().padStart(6, "0");
  const data = { purpose, digest: digest(token + binding + code), attempts: 0, sentAt: new Date(), expiresAt: new Date(Date.now() + 600000) };
  await db.emailCode.upsert({ where: { email }, create: { email, ...data }, update: data });
  try {
    await deliver(email, code, zh, purpose);
  } catch {
    await db.emailCode.deleteMany({ where: { email, digest: data.digest } });
    throw Error("delivery");
  }
  return token;
}

export async function checkDeletion(userId: string, client: Prisma.TransactionClient = db) {
  const open = await client.order.findFirst({ where: { userId, OR: [
    { status: { in: ["PENDING", "REFUNDING", "DISPUTED"] } },
    { subscriptionStatus: { in: ["active", "past_due", "canceling"] } },
    { subscriptionId: { not: null }, subscriptionStatus: null },
    { payments: { some: { refunds: { some: { status: "PENDING" } } } } },
    { payments: { some: { disputes: { some: { decision: null } } } } },
    { status: "PAID", entitlements: { some: { period: { not: "once" }, revokedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] } } },
  ] }, select: { subscriptionStatus: true } });
  if (!open) return;
  if (open.subscriptionStatus === "active" || open.subscriptionStatus === "past_due") throw Error("renewing");
  if (open.subscriptionStatus === "canceling") throw Error("ending");
  throw Error("unsettled");
}

export async function verifyCode(input: Challenge, token: string, code: string, current?: string) {
  const { email, purpose, binding } = input;
  const next = secret();
  const now = new Date();
  return db.$transaction(async tx => {
    const valid = { email, purpose, attempts: { lt: 5 }, expiresAt: { gt: now } };
    const matched = await tx.emailCode.deleteMany({ where: { ...valid, digest: digest(token + binding + code) } });
    if (!matched.count) {
      await tx.emailCode.updateMany({ where: valid, data: { attempts: { increment: 1 } } });
      return null;
    }
    let userId: string;
    if (purpose === "login") {
      const user = await tx.user.upsert({
        where: { email }, update: {}, create: { email, termsVersion: siteConfig.termsVersion, quota: { create: {} } },
      });
      userId = user.id;
      if (current) await tx.session.deleteMany({ where: { digest: digest(current) } });
    } else {
      // Serialize with checkout before MySQL takes the first consistent read snapshot.
      if (purpose === "delete") await tx.$queryRaw`SELECT id FROM User WHERE email = ${email} FOR UPDATE`;
      const active = await tx.session.findUnique({ where: { digest: binding }, include: { user: true } });
      if (!active || active.expiresAt <= now) return null;
      userId = active.userId;
      if (purpose === "delete") {
        if (active.user.email !== email) return null;
        await checkDeletion(userId, tx);
        await tx.effectSite.deleteMany({ where: { order: { userId } } });
        await tx.user.delete({ where: { id: userId } });
        return { token: null };
      }
      if (now.getTime() - active.createdAt.getTime() > 600000) return null;
      if (await tx.user.findUnique({ where: { email } })) return null;
      await tx.user.update({ where: { id: userId }, data: { email } });
      await tx.emailCode.deleteMany({ where: { email: active.user.email } });
      await tx.session.deleteMany({ where: { userId } });
    }
    await tx.session.create({ data: { digest: digest(next), userId, expiresAt: new Date(now.getTime() + sessionSeconds * 1000) } });
    return { token: next };
  });
}
