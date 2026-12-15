import "server-only";

import { createHash } from "node:crypto";
import { prisma } from "@/lib/nav/db";

export type PublishPlatform = "wechat" | "x";
export type PublishRecordStatus = "pending" | "success" | "failed";

export type PublishRecordView = {
  id: number;
  platform: string;
  status: string;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  succeededAt: string | null;
};

export function buildPayloadHash(input: {
  articleId: number;
  platform: PublishPlatform;
  title: string;
  summary: string;
  content: string;
  slug: string;
  thread?: boolean;
}) {
  // Kept in the hash so existing single-post dedupe keys stay valid after removing threads.
  const payload = JSON.stringify({
    articleId: input.articleId,
    platform: input.platform,
    title: input.title,
    summary: input.summary,
    content: input.content,
    slug: input.slug,
    thread: Boolean(input.thread),
  });
  return createHash("sha256").update(payload).digest("hex");
}

export async function startPublishRecord(input: {
  articleId: number;
  platform: PublishPlatform;
  payloadHash: string;
  recordId?: number;
}) {
  if (input.recordId) {
    return prisma.articlePublishRecord.update({
      where: { id: input.recordId },
      data: { status: "pending", attempts: { increment: 1 }, last_error: null },
      select: { id: true },
    });
  }
  return prisma.articlePublishRecord.create({
    data: {
      article_id: input.articleId,
      platform: input.platform,
      status: "pending",
      attempts: 1,
      payload_hash: input.payloadHash,
    },
    select: { id: true },
  });
}

export async function finishPublishRecord(input: {
  recordId: number;
  status: Exclude<PublishRecordStatus, "pending">;
  externalId?: string;
  targetUrl?: string;
  error?: string;
}) {
  await prisma.articlePublishRecord.update({
    where: { id: input.recordId },
    data: {
      status: input.status,
      external_id: input.externalId ?? null,
      target_url: input.targetUrl ?? null,
      last_error: input.error ?? null,
      succeeded_at: input.status === "success" ? new Date() : null,
    },
  });
}

export async function listPublishRecords(articleId: number): Promise<PublishRecordView[]> {
  const rows = await prisma.articlePublishRecord.findMany({
    where: { article_id: articleId },
    orderBy: { created_at: "desc" },
    take: 30,
    select: {
      id: true,
      platform: true,
      status: true,
      attempts: true,
      last_error: true,
      created_at: true,
      succeeded_at: true,
    },
  });
  return rows.map((row) => ({
    id: row.id,
    platform: row.platform,
    status: row.status,
    attempts: row.attempts,
    lastError: row.last_error,
    createdAt: row.created_at.toISOString(),
    succeededAt: row.succeeded_at?.toISOString() ?? null,
  }));
}

export async function listLatestPublishRecords(articleIds: number[]) {
  if (articleIds.length === 0) return new Map<number, { platform: string; status: string }[]>();
  const rows = await prisma.articlePublishRecord.findMany({
    where: { article_id: { in: articleIds } },
    orderBy: { created_at: "desc" },
    select: { article_id: true, platform: true, status: true },
  });
  const map = new Map<number, { platform: string; status: string }[]>();
  for (const row of rows) {
    const list = map.get(row.article_id) ?? [];
    if (!list.some((item) => item.platform === row.platform)) {
      list.push({ platform: row.platform, status: row.status });
    }
    map.set(row.article_id, list);
  }
  return map;
}
