import { NextRequest, NextResponse } from "next/server";
import { checkArticle } from "@/features/publishing/lib/checks";
import { publishErrorMessage } from "@/features/publishing/lib/http";
import {
  buildPayloadHash,
  finishPublishRecord,
  listPublishRecords,
  startPublishRecord,
  type PublishPlatform,
} from "@/features/publishing/lib/records";
import { getPublishSettings } from "@/features/publishing/lib/settings";
import { buildXSingleText, buildXThread } from "@/features/publishing/lib/x-text";
import { createWechatDraft } from "@/features/publishing/lib/wechat-client";
import { postToX } from "@/features/publishing/lib/x-client";
import { siteConfig } from "@/config/site";
import { isAuthenticated } from "@/lib/nav/auth";
import { prisma } from "@/lib/nav/db";

type Body = {
  platforms?: unknown;
  thread?: unknown;
  recordId?: unknown;
};

function parsePlatforms(value: unknown): PublishPlatform[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is PublishPlatform => item === "wechat" || item === "x");
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const articleId = Number(id);
  if (!Number.isInteger(articleId) || articleId <= 0) {
    return NextResponse.json({ error: "Invalid article id" }, { status: 400 });
  }

  const article = await prisma.article.findUnique({ where: { id: articleId } });
  if (!article) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = (await request.json().catch(() => ({}))) as Body;
  const platforms = parsePlatforms(body.platforms);
  const thread = body.thread === true;
  const recordId = Number(body.recordId) || undefined;
  if (platforms.length === 0) {
    return NextResponse.json({ error: "No platform selected" }, { status: 400 });
  }

  const siteUrl = siteConfig.url;
  const settings = await getPublishSettings();
  const issues = checkArticle(
    {
      title: article.title,
      summary: article.summary,
      content: article.content,
      slug: article.slug,
    },
    {
      platforms,
      wechatConfigured: Boolean(settings.wechat_app_id && settings.wechat_app_secret),
      xConnected: Boolean(settings.x_access_token),
      siteUrl,
    }
  );
  const blocking = issues.filter((issue) => issue.level === "block");
  if (blocking.length > 0) {
    return NextResponse.json(
      { error: blocking.map((issue) => issue.message).join("；") },
      { status: 400 }
    );
  }

  const results: { platform: PublishPlatform; status: string; error?: string; recordId?: number }[] = [];
  for (const platform of platforms) {
    const payloadHash = buildPayloadHash({
      articleId,
      platform,
      title: article.title,
      summary: article.summary,
      content: article.content,
      slug: article.slug,
      thread,
    });
    const existing = await prisma.articlePublishRecord.findFirst({
      where: { article_id: articleId, platform, payload_hash: payloadHash, status: "success" },
      orderBy: { created_at: "desc" },
      select: { id: true },
    });
    if (existing && !recordId) {
      results.push({ platform, status: "success", recordId: existing.id });
      continue;
    }

    const record = await startPublishRecord({
      articleId,
      platform,
      payloadHash,
      recordId: recordId && platforms.length === 1 ? recordId : undefined,
    });
    try {
      if (platform === "wechat") {
        const result = await createWechatDraft({
          title: article.title,
          summary: article.summary,
          content: article.content,
          siteUrl,
          slug: article.slug,
          settings,
        });
        await finishPublishRecord({
          recordId: record.id,
          status: "success",
          externalId: result.externalId,
          targetUrl: result.targetUrl,
        });
      } else {
        const texts = thread
          ? buildXThread({
              title: article.title,
              content: article.content,
              siteUrl,
              slug: article.slug,
            })
          : [
              buildXSingleText({
                title: article.title,
                summary: article.summary,
                siteUrl,
                slug: article.slug,
              }),
            ];
        const result = await postToX({ texts, settings });
        await finishPublishRecord({
          recordId: record.id,
          status: "success",
          externalId: result.externalId,
          targetUrl: result.targetUrl,
        });
      }
      results.push({ platform, status: "success", recordId: record.id });
    } catch (error) {
      const message = publishErrorMessage(error);
      await finishPublishRecord({ recordId: record.id, status: "failed", error: message });
      results.push({ platform, status: "failed", error: message, recordId: record.id });
    }
  }

  return NextResponse.json({ results, records: await listPublishRecords(articleId) });
}
