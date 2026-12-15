import "server-only";

import { prisma } from "@/lib/nav/db";

export const PUBLISH_SETTING_KEYS = [
  "wechat_app_id",
  "wechat_app_secret",
  "wechat_access_token",
  "wechat_token_expires_at",
  "wechat_cover_media_id",
  "wechat_publish_cover_media_id",
  "x_client_id",
  "x_client_secret",
  "x_access_token",
  "x_refresh_token",
  "x_token_expires_at",
  "x_user_id",
] as const;

export type PublishSettingKey = (typeof PUBLISH_SETTING_KEYS)[number];

export type PublishSettings = Record<PublishSettingKey, string>;

export async function getPublishSettings(): Promise<PublishSettings> {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: [...PUBLISH_SETTING_KEYS] } },
    select: { key: true, value: true },
  });
  const map = new Map(rows.map((row) => [row.key, row.value]));
  return Object.fromEntries(
    PUBLISH_SETTING_KEYS.map((key) => [key, map.get(key) ?? ""])
  ) as PublishSettings;
}

export async function savePublishSettings(input: Partial<PublishSettings>) {
  const entries = Object.entries(input).filter(
    (entry): entry is [PublishSettingKey, string] =>
      PUBLISH_SETTING_KEYS.includes(entry[0] as PublishSettingKey) &&
      typeof entry[1] === "string" &&
      entry[1].trim() !== ""
  );
  await Promise.all(
    entries.map(([key, raw]) => {
      const value = raw.trim();
      return prisma.systemSetting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      });
    })
  );
}

export function maskPublishSecret(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "••••••••";
  return `${trimmed.slice(0, 4)}${"•".repeat(8)}${trimmed.slice(-4)}`;
}
