import { createHash, createHmac } from "node:crypto";
import { isIP } from "node:net";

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

type IpLocation = { country: string | null; region: string | null; city: string | null };

function locationText(value: unknown, max: number) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
}

export function parseIpLocation(value: unknown): IpLocation | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  if (data.success !== true || typeof data.country_code !== "string" || !/^[a-z]{2}$/iu.test(data.country_code)) return null;
  return {
    country: data.country_code.toUpperCase(),
    region: locationText(data.region, 120),
    city: locationText(data.city, 120),
  };
}

export async function lookupIpLocation(ip: string): Promise<IpLocation | null> {
  if (!isIP(ip)) return null;
  try {
    const response = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country_code,region,city`, {
      headers: { Accept: "application/json" }, signal: AbortSignal.timeout(2000),
    });
    return response.ok ? parseIpLocation(await response.json()) : null;
  } catch {
    return null;
  }
}
