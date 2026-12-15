import { NextRequest, NextResponse } from "next/server";
import {
  AI_JSON_RULES,
  AI_SUMMARY_LIMIT,
  normalizeAiPayload,
  parseAiJson,
  type AiArticlePayload,
} from "@/features/articles/lib/ai-json";
import {
  callOpenAiCompatible,
  getLlmSettings,
  renderPromptTemplate,
} from "@/features/articles/lib/llm";
import { isAuthenticated } from "@/lib/nav/auth";
import { prisma } from "@/lib/nav/db";

type Action = "all" | "outline" | "article" | "translate_en";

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
  if (action !== "all" && action !== "outline" && action !== "article" && action !== "translate_en") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const title = text(body.title, 300);
  const summary = text(body.summary, 500);
  const content = text(body.content, 50_000);
  const sourceTitle = text(body.source_title, 300);
  const sourceUrl = text(body.source_url, 1000);
  const categoryId = Number(body.category_id);

  const category =
    Number.isInteger(categoryId) && categoryId > 0
      ? await prisma.articleCategory.findUnique({ where: { id: categoryId } })
      : null;

  const systemRole =
    category?.ai_role?.trim() ||
    "你是一名资深中文科技编辑，擅长把选题写成清晰、有判断、读者愿意读完的文章。";

  const basePrompt = renderPromptTemplate(
    category?.prompt_template?.trim() ||
      "选题：{{title}}\n内部事实底稿：{{source_title}}（{{source_url}}）\n补充摘要：{{summary}}\n请写一篇中文文章，来源信息只作事实依据，不要写进正文。",
    { title, source_title: sourceTitle, source_url: sourceUrl, summary }
  );

  let instruction: string;
  if (action === "all") {
    instruction = [
      AI_JSON_RULES,
      "",
      `请一次性完成：重新拟定的吸睛中文标题、${AI_SUMMARY_LIMIT} 字以内中文摘要、完整中文 Markdown 正文，以及对应的英文标题、英文摘要、英文 Markdown 正文和英文 slug。`,
      "正文直接写文章内容，根据素材选择叙事、报道、评论、清单或混合写法；不要固定用 ## 分节，不要套模板。来源信息只作内部事实依据，不在正文罗列或保留来源链接。列表、引用、代码块、表格只在确实有助于表达时使用。",
    ].join("\n");
  } else if (action === "outline") {
    instruction = [
      AI_JSON_RULES,
      "",
      `请只输出文章大纲：title 为重新拟定、吸睛但不标题党的中文标题，summary 为 ${AI_SUMMARY_LIMIT} 字以内中文导读，content 为自由结构的大纲（短标题、要点、叙事线索或问题清单均可，不固定 ## 章节数）。正文不包含来源信息。其余字段留空字符串。`,
    ].join("\n");
  } else if (action === "article") {
    instruction = [
      AI_JSON_RULES,
      "",
      `请输出完整的中文文章：title 为重新拟定、吸睛但不标题党的中文标题，summary 为 ${AI_SUMMARY_LIMIT} 字以内中文导读，content 为完整 Markdown 正文（结构由素材决定，不固定 ## 分节）。正文不包含来源信息。其余字段留空字符串。`,
      content ? `当前编辑器已有大纲或笔记，请在此基础上扩写完善：\n${content}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  } else {
    instruction = [
      "Return only a valid JSON object. No markdown fences, no explanation.",
      'Keys: {"title_en":"","summary_en":"","content_en":"","slug":""}',
      "Translate the Chinese title, summary and Markdown body into idiomatic publication-ready English, preserving all Markdown formatting, code blocks and links.",
      "slug must be a lowercase English URL slug (a-z0-9-hyphen). Escape newlines as \\n inside JSON strings.",
      "",
      `Chinese Title: ${title}`,
      `Chinese Summary: ${summary}`,
      `Chinese Body:\n${content}`,
    ].join("\n");
  }

  try {
    const messages =
      action === "translate_en"
        ? [
            {
              role: "system" as const,
              content:
                "You are a bilingual senior technical editor. Return strict JSON only, with no prose around it.",
            },
            { role: "user" as const, content: instruction },
          ]
        : [
            { role: "system" as const, content: systemRole },
            { role: "user" as const, content: `${basePrompt}\n\n${instruction}` },
          ];

    const raw = await callOpenAiCompatible(settings, messages);
    const data: AiArticlePayload = normalizeAiPayload(parseAiJson(raw));
    if (Object.keys(data).length === 0) {
      throw new Error("AI returned an empty JSON payload");
    }

    return NextResponse.json({ action, data });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Generation failed" },
      { status: 502 }
    );
  }
}
