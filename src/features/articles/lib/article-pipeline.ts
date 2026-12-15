export const DEFAULT_SKILL =
  "你是一名资深中文科技编辑，擅长把素材写成清晰、有判断、读者愿意读完的文章。事实只用原文里的，不编造数据。";

type Message = { role: "system" | "user"; content: string };

export type ReviewResult = { title: string; summary: string; content: string; issues: string[] };

export function buildWriteMessages(input: {
  skill: string;
  title: string;
  summary: string;
  sourceUrl: string;
  sourceText: string;
}): Message[] {
  const material = input.sourceText
    ? `原文（事实只能来自这里）：\n${input.sourceText}`
    : "原文：无。只能基于选题和摘要写，不得添加具体数字、引语、时间；不确定的写成推断语气。";
  return [
    { role: "system", content: input.skill },
    {
      role: "user",
      content: [
        `选题：${input.title || "未命名选题"}`,
        input.sourceUrl ? `来源链接（仅供参考，正文不写链接）：${input.sourceUrl}` : "",
        input.summary ? `补充摘要：${input.summary}` : "",
        material,
        "",
        "请按 skill 写一篇中文文章。只输出 Markdown 正文，不要标题、摘要、来源段落或任何解释。",
      ]
        .filter(Boolean)
        .join("\n"),
    },
  ];
}

export function buildReviewMessages(input: {
  skill: string;
  sourceText: string;
  draft: string;
}): Message[] {
  return [
    {
      role: "system",
      content: `${input.skill}\n\n你现在是这篇稿件的责任编辑，负责审校。`,
    },
    {
      role: "user",
      content: [
        "原文（事实的唯一依据）：",
        input.sourceText || "无原文。",
        "",
        "草稿：",
        input.draft,
        "",
        "请完成三件事：",
        "1. 逐条核对草稿中的数字、时间、引语、人名和结论。原文没有依据的，删除或改成推断语气。",
        "2. 删掉 AI 腔、空话开头、三段式套话和模板化小标题，保留原文意思与事实。",
        "3. 为文章重新拟一个具体、不标题党的标题，并写 100 字以内的摘要。",
        "",
        "严格按下面格式输出，不要任何其他文字：",
        "===标题===",
        "标题",
        "===摘要===",
        "摘要",
        "===正文===",
        "修订后的 Markdown 正文",
        "===问题===",
        "- 每条一行：改了什么、为什么；没有问题写「无」",
      ].join("\n"),
    },
  ];
}

const SECTION = /^===(标题|摘要|正文|问题)===[ \t]*$/gm;

/** Returns null when the model skipped a required section, so the caller can keep the draft. */
export function parseReviewOutput(raw: string): ReviewResult | null {
  const matches = [...raw.matchAll(SECTION)];
  const sections = new Map<string, string>();
  matches.forEach((match, index) => {
    const start = (match.index ?? 0) + match[0].length;
    const end = index + 1 < matches.length ? (matches[index + 1].index ?? raw.length) : raw.length;
    sections.set(match[1], raw.slice(start, end).trim());
  });

  const title = sections.get("标题");
  const content = sections.get("正文");
  if (!title || !content) return null;

  const issues = (sections.get("问题") ?? "")
    .split("\n")
    .map((line) => line.replace(/^\s*[-*]\s*/, "").trim())
    .filter((line) => line && line !== "无");

  return { title, summary: sections.get("摘要") ?? "", content, issues };
}
