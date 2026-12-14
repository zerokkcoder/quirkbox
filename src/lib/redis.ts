import "server-only";

import Redis from "ioredis";

const redis = new Redis({
  host: process.env.REDIS_HOST ?? "127.0.0.1",
  port: Number(process.env.REDIS_PORT ?? 6379),
  password: process.env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
  lazyConnect: true,
});

// Redis is a best-effort cache; a reset or outage must not surface as an unhandled error.
redis.on("error", () => {});

let ready: Promise<void> | null = null;

export function readyRedis() {
  if (!ready) {
    ready = redis.connect().catch(() => {
      redis.disconnect();
    });
  }
  return ready;
}

export async function getJson<T>(key: string): Promise<T | null> {
  const raw = await readyRedis().then(async () => {
    try {
      return await redis.get(key);
    } catch {
      return null;
    }
  });
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setJson(key: string, value: unknown, ttlSeconds: number) {
  await readyRedis().then(async () => {
    try {
      await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
    } catch {
      // the cache is optional; callers fall back to the source
    }
  });
}

export async function deleteKeys(...keys: string[]) {
  await readyRedis().then(async () => {
    try {
      await redis.del(...keys);
    } catch {
      // nothing to invalidate when Redis is down
    }
  });
}
