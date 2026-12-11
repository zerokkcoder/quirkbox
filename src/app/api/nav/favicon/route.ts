import { NextRequest } from "next/server";
import { pool } from "@/lib/nav/db";

type Icon = { body: ArrayBuffer; contentType: string };

const paths = [
  "/favicon.ico",
  "/favicon.svg",
  "/favicon.png",
  "/favicon-32x32.png",
  "/apple-touch-icon.png",
];
const MAX_BYTES = 1024 * 1024;
const cache = new Map<string, Icon | null>();
let allowed: { at: number; origins: Set<string> } | null = null;

async function allowedOrigins() {
  if (allowed && Date.now() - allowed.at < 60_000) return allowed.origins;
  try {
    const [rows] = await pool.query("SELECT url FROM nav_links");
    const origins = new Set(
      (rows as { url: string }[]).flatMap((row) => {
        try {
          return [new URL(row.url).origin];
        } catch {
          return [];
        }
      })
    );
    allowed = { at: Date.now(), origins };
    return origins;
  } catch {
    return new Set<string>();
  }
}

async function findIcon(origin: string): Promise<Icon | null> {
  for (const path of paths) {
    try {
      const response = await fetch(`${origin}${path}`, {
        redirect: "manual",
        signal: AbortSignal.timeout(2500),
      });
      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok || !contentType.startsWith("image/")) continue;
      if (Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) continue;
      const body = await response.arrayBuffer();
      if (body.byteLength > 0 && body.byteLength <= MAX_BYTES) return { body, contentType };
    } catch {
      // Try the next conventional favicon path.
    }
  }
  return null;
}

export async function GET(request: NextRequest) {
  let origin = "";
  try {
    origin = new URL(request.nextUrl.searchParams.get("url") ?? "").origin;
  } catch {
    return new Response(null, { status: 404 });
  }
  if (!(await allowedOrigins()).has(origin)) return new Response(null, { status: 404 });

  if (!cache.has(origin)) cache.set(origin, await findIcon(origin));
  const icon = cache.get(origin);
  if (!icon) {
    return new Response(null, {
      status: 204,
      headers: { "cache-control": "no-store" },
    });
  }
  return new Response(icon.body, {
    headers: {
      "content-type": icon.contentType,
      "cache-control": "public, max-age=86400",
    },
  });
}
