import { NextRequest, NextResponse } from "next/server";
import { normalizeAiPayload, parseAiJson, type AiArticlePayload } from "@/features/articles/lib/ai-json";
import {
  buildReviewMessages,
  buildWriteMessages,
  DEFAULT_SKILL,
  parseReviewOutput,
  type ReviewResult,
} from "@/features/articles/lib/article-pipeline";
import { callOpenAiCompatible, getLlmSettings } from "@/features/articles/lib/llm";
import { fetchSourceText, MIN_SOURCE_CHARS } from "@/features/articles/lib/source-text";
import { isAuthenticated } from "@/lib/nav/auth";
import { prisma } from "@/lib/nav/db";

type Action = "all" | "translate_en";

const MAX_SOURCE_CHARS = 30_000;

function text(value: unknown, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

export async function POST(request: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await getLlmSettings();
  if (!settings.baseUrl || !settings.apiKey || !settings.model) {
    return NextResponse.json({ error: "LLM_NOT_CONFIGURED" }, { status: 400 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const action = String(body.action ?? "") as Action;
  if (action !== "all" && action !== "translate_en") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const title = text(body.title, 300);
  const summary = text(body.summary, 500);
  const content = text(body.content, 50_000);
  const sourceUrl = text(body.source_url, 1000);
  const pastedSource = text(body.source_text, MAX_SOURCE_CHARS);
  const categoryId = Number(body.category_id);

  const category =
    Number.isInteger(categoryId) && categoryId > 0
      ? await prisma.articleCategory.findUnique({ where: { id: categoryId } })
      : null;
  const skill = category?.skill.trim() || DEFAULT_SKILL;

  if (action === "translate_en") {
    const instruction = [
      "Return only a valid JSON object. No markdown fences, no explanation.",
      'Keys: {"title_en":"","summary_en":"","content_en":"","slug":""}',
      "Translate the Chinese title, summary and Markdown body into idiomatic publication-ready English, preserving all Markdown formatting, code blocks and links.",
      "slug must be a lowercase English URL slug (a-z0-9-hyphen). Escape newlines as \\n inside JSON strings.",
      "",
      `Chinese Title: ${title}`,
      `Chinese Summary: ${summary}`,
      `Chinese Body:\n${content}`,
    ].join("\n");

    try {
      const raw = await callOpenAiCompatible(settings, [
        {
          role: "system",
          content: "You are a bilingual senior technical editor. Return strict JSON only, with no prose around it.",
        },
        { role: "user", content: instruction },
      ]);
      const data: AiArticlePayload = normalizeAiPayload(parseAiJson(raw));
      if (Object.keys(data).length === 0) throw new Error("AI returned an empty JSON payload");
      return NextResponse.json({ action, data, review: null });
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Generation failed" },
        { status: 502 }
      );
    }
  }

  const sourceText = pastedSource || (sourceUrl ? await fetchSourceText(sourceUrl) : "");
  if (sourceUrl && sourceText.length < MIN_SOURCE_CHARS) {
    return NextResponse.json({ error: "SOURCE_UNAVAILABLE" }, { status: 422 });
  }

  try {
    const draft = await callOpenAiCompatible(
      settings,
      buildWriteMessages({ skill, title, summary, sourceUrl, sourceText })
    );

    let review: ReviewResult | null = null;
    try {
      const raw = await callOpenAiCompatible(settings, buildReviewMessages({ skill, sourceText, draft }));
      review = parseReviewOutput(raw);
    } catch {
      review = null;
    }

    const data: AiArticlePayload = normalizeAiPayload(
      review
        ? { title: review.title, summary: review.summary, content: review.content }
        : { content: draft }
    );
    return NextResponse.json({
      action,
      data,
      review: review ? { issues: review.issues } : null,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Generation failed" },
      { status: 502 }
    );
  }
}
