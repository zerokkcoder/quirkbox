import { createHash, createHmac } from "node:crypto";

const excluded = new Set(["api", "admin", "dashboard", "login", "checkout", "embed", "_next", "opengraph-image", "sitemap.xml", "robots.txt"]);

export function normalizeVisitPath(value: unknown) {
  if (typeof value !== "string") return null;
  const raw = value.trim().split(/[?#]/u, 1)[0];
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.length > 255 || /[\u0000-\u001f\u007f\s]/u.test(raw)) return null;
  const first = raw.split("/").filter(Boolean)[0];
  if (first && excluded.has(first)) return null;
  return raw.length > 1 ? raw.replace(/\/+$/u, "") || "/" : "/";
}

export function utcDay(value = new Date()) {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
}

export function visitPathHash(path: string) {
  return createHash("sha256").update(path).digest("hex");
}

export function visitorHash(day: Date, ip: string, userAgent: string, secret: string) {
  return createHmac("sha256", secret).update(`${day.toISOString()}|${ip}|${userAgent}`).digest("hex");
}
