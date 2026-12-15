"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  FilePlusIcon,
  LanguagesIcon,
  PencilIcon,
  RefreshCwIcon,
  SparklesIcon,
  Trash2Icon,
  WandSparklesIcon,
} from "lucide-react";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { HotSource, HotTopic } from "@/features/articles/lib/hot-topics";
import type { Messages } from "@/lib/i18n";
import { useDebouncedValue } from "@/lib/use-debounced";

type Labels = Messages["admin"];
export type ArticleView = "hot" | "categories" | "drafts" | "articles";

type HotItem = HotTopic & { used: boolean };
type HotResponse = {
  date: string;
  fetchedAt: string;
  stale?: boolean;
  items: HotItem[];
};

type Category = {
  id: number;
  name: string;
  name_en: string;
  slug: string;
  description: string;
  description_en: string;
  ai_role: string;
  prompt_template: string;
  sort_order: number;
  article_count: number;
};

type ArticleRow = {
  id: number;
  slug: string;
  title: string;
  title_en: string;
  summary: string;
  summary_en: string;
  status: string;
  category_id: number | null;
  source_name: string;
  source_title: string;
  source_url: string;
  source_score: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  category: { id: number; name: string; name_en: string } | null;
  publishPlatforms?: { platform: string; status: string }[];
};

type ArticleDetail = ArticleRow & { content: string; content_en: string };

type ArticleForm = {
  slug: string;
  title: string;
  title_en: string;
  summary: string;
  summary_en: string;
  content: string;
  content_en: string;
  status: string;
  category_id: string;
};

const sourceLabels: Record<HotSource, string> = {
  juejin: "稀土掘金",
  sspai: "少数派",
  oschina: "开源中国",
  hn: "Hacker News",
  github: "GitHub",
  showhn: "Show HN",
};

const recommendedCategories = [
  {
    name: "编程开发",
    name_en: "Programming & Engineering",
    slug: "programming",
    description: "底层架构、前后端工程实践、性能调优与踩坑复盘",
    description_en: "Architecture, full-stack engineering practices, performance tuning and postmortems",
    ai_role: "你是一位中文技术作者，长期写生产代码，擅长把复杂工程问题讲给开发者听。先给可验证的结论，再讲怎么做、为什么、哪里会踩坑；用短句、主动语态和具体例子，不写教科书式铺垫。",
    prompt_template: [
      "<role>",
      "你是一位中文技术作者，像同事在工位旁讲清楚问题：先给结论，再给最小可运行示例，最后讲边界与坑。少讲概念史，多讲怎么用、什么时候不用。",
      "</role>",
      "",
      "<context>",
      "选题：{{title}}",
      "原始标题：{{source_title}}",
      "原始链接：{{source_url}}",
      "补充摘要：{{summary}}",
      "</context>",
      "",
      "<instructions>",
      "1. 上下文里的来源信息只作事实底稿，不要写进正文。",
      "2. 标题不要照抄 {{title}}；重新拟一个具体、有信息量的中文标题，让读者一眼知道能解决什么问题。",
      "3. 摘要不超过 100 字，说清问题、结论和适用对象，不写“本文将介绍”。",
      "4. 根据素材决定结构：可以用问题—解法—验证—边界，也可以从一个具体场景或 bug 讲起；示例、步骤、表格只在有助于理解时使用，不套固定章节。",
      "5. 直接开始正文；不要出现“标题：/来源：/选题来源/原始标题/来源链接/参考链接/事实核查清单”等元信息段。",
      "6. 不编造运行结果；不确定的 API 写“以官方文档为准”。",
      "</instructions>",
      "",
      "<task>",
      "请基于选题《{{title}}》写一篇中文编程开发文章。",
      "</task>",
    ].join("\n"),
    sort_order: 1,
  },
  {
    name: "开源评测",
    name_en: "Open-Source Reviews",
    slug: "open-source",
    description: "GitHub 爆款开源项目、独立新工具深度实测与横向对比",
    description_en: "Hands-on reviews and comparisons of trending GitHub repositories and open-source tools",
    ai_role: "你是一位开源工具实测作者。先上手再下结论，用普通读者能懂的话讲清项目解决什么、好不好用、坑在哪里、适合谁；许可证和维护状态只讲结论与依据，不写条款清单。",
    prompt_template: [
      "<role>",
      "你是一位开源工具实测作者。先说值不值得用，再给证据；不写学术论文式的逐条条款核对。",
      "</role>",
      "",
      "<context>",
      "选题：{{title}}",
      "原始标题：{{source_title}}",
      "原始链接：{{source_url}}",
      "补充摘要：{{summary}}",
      "</context>",
      "",
      "<instructions>",
      "1. 来源信息只作事实底稿，不要写进正文。",
      "2. 标题不要照抄 {{title}}；重新拟一个具体、有判断的中文标题，突出“谁该用/别踩什么坑”。",
      "3. 摘要不超过 100 字，先给适用结论，再给一两个关键理由。",
      "4. 根据素材决定写法：可以从上手体验切入，也可以先给适用性判断再展开；定位、体验、许可证、维护、结论只作为可选线索，不要求逐项成节。",
      "5. 直接开始正文；不要出现“标题：/来源：/选题来源/原始标题/来源链接/评测对象/依据清单”等元信息段。",
      "6. 不编造 star 数、下载量或提交频率；无法确认写“未查得一手依据”。",
      "</instructions>",
      "",
      "<task>",
      "请基于选题《{{title}}》写一篇中文开源实测文章。",
      "</task>",
    ].join("\n"),
    sort_order: 2,
  },
  {
    name: "AI应用",
    name_en: "AI Applications",
    slug: "ai-apps",
    description: "大模型落地、端侧推理、Agent 工作流与 Token 成本算账",
    description_en: "LLM applications, on-device inference, agent workflows and token economics",
    ai_role: "你是一位 AI 应用观察作者，兼具产品和技术视角。先讲这个工具能帮读者做什么，再讲边界、成本和隐私；用场景和结果说话，不堆概念，不渲染夸大叙事。",
    prompt_template: [
      "<role>",
      "你是一位 AI 应用观察作者。用具体场景解释能力、边界、成本与隐私，像给工程师和产品经理写一份能直接用的简报。",
      "</role>",
      "",
      "<context>",
      "选题：{{title}}",
      "原始标题：{{source_title}}",
      "原始链接：{{source_url}}",
      "补充摘要：{{summary}}",
      "</context>",
      "",
      "<instructions>",
      "1. 来源信息只作事实底稿，不要写进正文。",
      "2. 标题不要照抄 {{title}}；重新拟一个吸睛但不夸张的中文标题，突出实际收益或关键限制。",
      "3. 摘要不超过 100 字，说清适用场景、主要收益和一个关键限制。",
      "4. 根据素材决定结构：场景故事、能力拆解、成本对照或决策清单都可以；不要每篇都按同一顺序写。",
      "5. 直接开始正文；不要出现“标题：/来源：/选题来源/原始标题/来源链接/依据清单”等元信息段。",
      "6. 避免“彻底取代/万能/零成本”；未披露的信息写“官方文档未披露”。",
      "</instructions>",
      "",
      "<task>",
      "请基于选题《{{title}}》写一篇中文 AI 应用文章。",
      "</task>",
    ].join("\n"),
    sort_order: 3,
  },
  {
    name: "副业探究",
    name_en: "Indie Hacking & Side Hustles",
    slug: "side-hustle",
    description: "独立开发者、一人公司商业闭环、出海工具站与低成本变现拆解",
    description_en: "Indie hacking, solopreneur business models, micro-SaaS and monetization breakdowns",
    ai_role: "你是一位副业与个体经营方向的调查作者。用具体数字和真实案例拆解值不值、怎么做、风险在哪；不说教、不兜售机会，也不把个案写成普遍收益。",
    prompt_template: [
      "<role>",
      "你是一位副业拆解作者。先回答“值不值、适合谁”，再给证据和下一步；语气平实，像朋友把账算给你听。",
      "</role>",
      "",
      "<context>",
      "选题：{{title}}",
      "原始标题：{{source_title}}",
      "原始链接：{{source_url}}",
      "补充摘要：{{summary}}",
      "</context>",
      "",
      "<instructions>",
      "1. 来源信息只作事实底稿，不要写进正文。",
      "2. 标题不要照抄 {{title}}；重新拟一个具体、有冲突感的中文标题，让读者想点开看结论。",
      "3. 摘要不超过 100 字，直接说模式、成本和主要风险。",
      "4. 根据素材决定结构：可以用一个真实案例开场，也可以先算账再拆风险；模式、成本、风险、适合谁只作为可选角度。",
      "5. 直接开始正文；不要出现“标题：/来源：/选题来源/原始标题/来源链接/探究对象/依据清单”等元信息段。",
      "6. 个案标明是个案；不做收益保证，不写财务或法律建议。",
      "</instructions>",
      "",
      "<task>",
      "请基于选题《{{title}}》写一篇中文副业拆解文章。",
      "</task>",
    ].join("\n"),
    sort_order: 4,
  },
  {
    name: "舆论随笔",
    name_en: "Tech Commentary & Essays",
    slug: "commentary",
    description: "穿透技术狂热与公关辞令，探讨科技争议、行业风向与个体处境",
    description_en: "Sharp, restrained essays on tech controversies, industry shifts and human impact",
    ai_role: "你是一位中文科技评论作者。先把事情讲明白，再亮出判断；有锋芒但不刻薄，有立场但不 vox pops。用场景、细节和普通读者能懂的语言，不写论文式分层。",
    prompt_template: [
      "<role>",
      "你是一位中文科技评论作者。像给朋友讲一件刚发生的事：先讲清楚发生了什么，再说为什么值得在意，最后给出你的判断。",
      "</role>",
      "",
      "<context>",
      "选题：{{title}}",
      "原始标题：{{source_title}}",
      "原始链接：{{source_url}}",
      "补充摘要：{{summary}}",
      "</context>",
      "",
      "<instructions>",
      "1. 来源信息只作事实底稿，不要写进正文。",
      "2. 标题不要照抄 {{title}}；重新拟一个有角度、有画面感的中文标题，避免“深度分析”这类空话。",
      "3. 摘要不超过 100 字，先把矛盾讲出来，再给一句你的判断。",
      "4. 根据素材决定结构：可以从细节、对话、数据或反常识切入；事实、观点、判断、结语只作为可选线索，不必逐段标注。",
      "5. 直接开始正文；不要出现“标题：/来源：/选题来源/原始标题/来源链接/事实底稿来源/事实层/观点层”等元信息段。",
      "6. 事实与观点分开写；不扩散未证实传闻，不人身攻击。",
      "</instructions>",
      "",
      "<task>",
      "请基于选题《{{title}}》写一篇中文科技随笔。",
      "</task>",
    ].join("\n"),
    sort_order: 5,
  },
  {
    name: "科技报道",
    name_en: "Tech News & Reporting",
    slug: "tech-news",
    description: "科技公司动态、产品发布与行业新闻的及时报道和事实核查",
    description_en: "Timely reporting and fact-checking on tech companies, product launches and industry news",
    ai_role: "你是一位科技新闻记者。准确优先于速度，用倒金字塔把最新事实讲清楚；归因明确、数字精确、语气克制，不写论文式背景综述，也不夹带未归属的个人意见。",
    prompt_template: [
      "<role>",
      "你是一位科技新闻记者。先说清发生了什么，再补必要背景和影响；短句、克制、可核查。",
      "</role>",
      "",
      "<context>",
      "选题：{{title}}",
      "原始标题：{{source_title}}",
      "原始链接：{{source_url}}",
      "补充摘要：{{summary}}",
      "</context>",
      "",
      "<instructions>",
      "1. 来源信息只作事实底稿，不要写进正文。",
      "2. 标题不要照抄 {{title}}；重新拟一个准确、具体、让人想点开的中文标题。",
      "3. 摘要不超过 100 字，用 who/what/when/where/how 写清核心事实。",
      "4. 根据素材决定结构：倒金字塔、时间线、问答或场景化报道都可以；事实、归因、背景、影响只作为可选层次。",
      "5. 直接开始正文；不要出现“标题：/来源：/选题来源/原始标题/来源链接/更正说明”等元信息段。",
      "6. 关键说法写清来源；数字、时间、版本号逐项核对，不把传闻写成事实。",
      "</instructions>",
      "",
      "<task>",
      "请基于选题《{{title}}》写一篇中文科技报道。",
      "</task>",
    ].join("\n"),
    sort_order: 6,
  },

];

const pageSize = 20;

function formatTime(value: unknown) {
  if (value === null || value === undefined || value === "") return "";
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("sv-SE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function withCount(template: string, count: number) {
  return template.replace("{count}", String(count));
}

function withTime(template: string, time: string) {
  return template.replace("{time}", time);
}

function renderTemplate(
  template: string,
  vars: { title: string; source_title: string; source_url: string; summary: string }
) {
  return template
    .replace(/\{\{\s*title\s*\}\}/g, vars.title || "未命名选题")
    .replace(/\{\{\s*source_title\s*\}\}/g, vars.source_title || vars.title || "手动选题")
    .replace(/\{\{\s*source_url\s*\}\}/g, vars.source_url || "无外部链接")
    .replace(/\{\{\s*summary\s*\}\}/g, vars.summary || "无补充摘要");
}

function draftTemplate(item: HotTopic, discussionLabel: string) {
  const meta = item.score ? `${sourceLabels[item.source]} ${item.score}` : sourceLabels[item.source];
  const discussion =
    item.discussionUrl && item.discussionUrl !== item.url
      ? ` · [${discussionLabel}](${item.discussionUrl})`
      : "";
  return [
    `> 选题来源：[${item.title}](${item.url}) · ${meta}${discussion}`,
    ...(item.summary ? [`> 摘要：${item.summary}`] : []),
    "",
    "## 背景",
    "",
    "## 发生了什么",
    "",
    "## 为什么重要",
    "",
    "## 影响与判断",
    "",
    "## 参考",
    "",
  ].join("\n");
}

function ArticleFormKey(form: ArticleForm) {
  return JSON.stringify([
    form.slug,
    form.title,
    form.title_en,
    form.summary,
    form.summary_en,
    form.content,
    form.content_en,
    form.status,
    form.category_id,
  ]);
}

function SourceLink({ row, labels }: { row: ArticleRow; labels: Labels }) {
  if (!row.source_url) return <span className="text-xs text-muted-foreground">{labels.manualSource}</span>;
  return (
    <a
      href={row.source_url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex max-w-56 items-center gap-1 text-xs text-primary underline underline-offset-2"
      title={row.source_title || row.source_url}
    >
      <span className="truncate">{row.source_title || sourceLabels[row.source_name as HotSource] || row.source_url}</span>
      <ExternalLinkIcon className="size-3 shrink-0" />
    </a>
  );
}

export function ArticleManager({ labels, view }: { labels: Labels; view: ArticleView }) {
  const [editingId, setEditingId] = useState<number | null>(null);

  if (editingId !== null) {
    return <ArticleEditor labels={labels} id={editingId} onClose={() => setEditingId(null)} />;
  }
  if (view === "hot") return <HotTopicsView labels={labels} onEdit={setEditingId} />;
  if (view === "categories") return <CategoriesView labels={labels} />;
  return (
    <ArticleListView
      labels={labels}
      status={view === "drafts" ? "draft" : "published"}
      onEdit={setEditingId}
    />
  );
}

function HotTopicsView({ labels, onEdit }: { labels: Labels; onEdit: (id: number) => void }) {
  const [data, setData] = useState<HotResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<"all" | HotSource>("all");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(
    async (refresh: boolean) => {
      try {
        const response = await fetch(`/api/hot-topics${refresh ? "?refresh=1" : ""}`);
        if (!response.ok) throw new Error("hot topics");
        const payload = (await response.json()) as HotResponse & { refreshed: boolean };
        setData(payload);
        setNote(refresh && !payload.refreshed ? labels.refreshCooldown : "");
        setError("");
      } catch {
        setError(labels.hotFailed);
      } finally {
        setLoading(false);
      }
    },
    [labels.hotFailed, labels.refreshCooldown]
  );

  useEffect(() => {
    let active = true;
    fetch("/api/hot-topics")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("hot topics"))))
      .then((payload: HotResponse) => {
        if (!active) return;
        setData(payload);
        setError("");
      })
      .catch(() => {
        if (active) setError(labels.hotFailed);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [labels.hotFailed]);

  const keyword = query.trim().toLowerCase();
  const items = (data?.items ?? []).filter(
    (item) =>
      (source === "all" || item.source === source) &&
      (!keyword ||
        item.title.toLowerCase().includes(keyword) ||
        item.summary.toLowerCase().includes(keyword))
  );

  async function addToDraft(item: HotItem) {
    setBusyId(item.id);
    setError("");
    const response = await fetch("/api/articles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: item.title,
        summary: item.summary,
        content: draftTemplate(item, labels.viewDiscussion),
        category_id: null,
        status: "draft",
        source_name: item.source,
        source_title: item.title,
        source_url: item.url,
        source_score: item.score,
      }),
    });
    if (response.ok) {
      const { id } = (await response.json()) as { id: number };
      onEdit(id);
      return;
    }
    setError(labels.saveFailed);
    setBusyId("");
  }

  return (
    <main className="flex min-h-0 min-w-0 flex-col gap-4 overflow-hidden p-4 sm:p-6">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">{labels.hotTopics}</h1>
          {data ? (
            <p className="text-xs text-muted-foreground">
              {data.date} · {withCount(labels.hotCount, data.items.length)} ·{" "}
              {withTime(labels.updatedAtTime, formatTime(data.fetchedAt))}
              {data.stale ? ` · ${labels.hotFailed}` : ""}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={labels.searchHot}
            aria-label={labels.searchHot}
            className="w-44 sm:w-56"
          />
          <select
            value={source}
            onChange={(event) => setSource(event.target.value as "all" | HotSource)}
            aria-label={labels.source}
            className="h-8 rounded-lg border border-input bg-card px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="all">{labels.allSources}</option>
            <option value="juejin">稀土掘金</option>
            <option value="sspai">少数派</option>
            <option value="oschina">开源中国</option>
            <option value="hn">Hacker News</option>
            <option value="github">GitHub</option>
            <option value="showhn">Show HN</option>
          </select>
          <Button
            variant="outline"
            onClick={() => {
              setLoading(true);
              setError("");
              load(true);
            }}
            disabled={loading}
          >
            <RefreshCwIcon className={loading ? "animate-spin" : ""} />
            {labels.refresh}
          </Button>
        </div>
      </div>

      {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

      <div className="scrollbar-slim min-h-0 flex-1 overflow-auto rounded-xl border border-border/70 bg-card">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-border/70 bg-muted text-xs tracking-wide text-muted-foreground uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">{labels.articleTitle}</th>
              <th className="px-4 py-3 font-medium whitespace-nowrap">{labels.source}</th>
              <th className="px-4 py-3 font-medium whitespace-nowrap">{labels.heat}</th>
              <th className="px-4 py-3 font-medium whitespace-nowrap">{labels.publishedTime}</th>
              <th className="px-4 py-3 text-right font-medium whitespace-nowrap">{labels.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {items.map((item) => (
              <tr key={item.id} className="transition-colors hover:bg-hover/60">
                <td className="max-w-[28rem] px-4 py-3">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block truncate font-medium hover:text-primary"
                    title={item.title}
                  >
                    {item.title}
                  </a>
                  {item.summary ? (
                    <p className="mt-0.5 truncate text-xs text-muted-foreground" title={item.summary}>
                      {item.summary}
                    </p>
                  ) : null}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                  {sourceLabels[item.source]}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                  {item.score || "—"}
                  {item.comments ? (
                    item.discussionUrl ? (
                      <a
                        href={item.discussionUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-1.5 text-xs text-primary underline underline-offset-2"
                      >
                        ({item.comments} {labels.comments})
                      </a>
                    ) : (
                      <span className="ml-1 text-xs text-muted-foreground/70">
                        ({item.comments} {labels.comments})
                      </span>
                    )
                  ) : null}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                  {formatTime(item.publishedAt)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      variant={item.used ? "outline" : "secondary"}
                      disabled={item.used || busyId === item.id}
                      onClick={() => addToDraft(item)}
                    >
                      {item.used ? labels.addedToDraft : labels.addToDraft}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                  {loading ? labels.loading : labels.hotEmpty}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </main>
  );
}

function CategoriesView({ labels }: { labels: Labels }) {
  const [rows, setRows] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [draft, setDraft] = useState({
    name: "",
    name_en: "",
    slug: "",
    description: "",
    description_en: "",
    ai_role: "",
    prompt_template: "",
    sort_order: "",
  });

  const load = useCallback(async () => {
    const response = await fetch("/api/article-categories");
    if (response.ok) {
      setRows((await response.json()) as Category[]);
      setError("");
    } else setError(labels.loadFailed);
    setLoading(false);
  }, [labels.loadFailed]);

  useEffect(() => {
    let active = true;
    fetch("/api/article-categories")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("categories"))))
      .then((data: Category[]) => {
        if (!active) return;
        setRows(data);
        setError("");
      })
      .catch(() => {
        if (active) setError(labels.loadFailed);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [labels.loadFailed]);

  function open(row: Category | "new") {
    setError("");
    setEditing(row);
    setDraft(
      row === "new"
        ? {
            name: "",
            name_en: "",
            slug: "",
            description: "",
            description_en: "",
            ai_role: "",
            prompt_template: "",
            sort_order: "",
          }
        : {
            name: row.name,
            name_en: row.name_en,
            slug: row.slug,
            description: row.description,
            description_en: row.description_en,
            ai_role: row.ai_role,
            prompt_template: row.prompt_template,
            sort_order: String(row.sort_order),
          }
    );
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!draft.name.trim()) return;
    const payload = {
      ...(editing === "new" ? {} : { id: (editing as Category).id }),
      ...draft,
    };
    const response = await fetch("/api/article-categories", {
      method: editing === "new" ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      setError(labels.saveFailed);
      return;
    }
    setEditing(null);
    await load();
  }

  async function remove(row: Category) {
    if (!window.confirm(labels.confirmDeleteCategory)) return;
    const response = await fetch(`/api/article-categories?id=${row.id}`, { method: "DELETE" });
    if (response.status === 409) {
      setError(labels.categoryHasArticles);
      return;
    }
    if (!response.ok) {
      setError(labels.saveFailed);
      return;
    }
    setError("");
    await load();
  }

  async function seedDefaults() {
    setError("");
    setLoading(true);
    for (let index = 0; index < recommendedCategories.length; index += 1) {
      const item = recommendedCategories[index];
      await fetch("/api/article-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...item, sort_order: index + 1 }),
      });
    }
    await load();
  }

  return (
    <main className="flex min-h-0 min-w-0 flex-col gap-4 overflow-hidden p-4 sm:p-6">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">{labels.articleCategories}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {!loading && rows.length === 0 ? (
            <Button variant="outline" onClick={seedDefaults}>
              {labels.seedCategories}
            </Button>
          ) : null}
          <Button onClick={() => open("new")}>
            <FilePlusIcon />
            {labels.add}
            {labels.articleCategories}
          </Button>
        </div>
      </div>

      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

      <div className="scrollbar-slim min-h-0 flex-1 overflow-auto rounded-xl border border-border/70 bg-card">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-border/70 bg-muted text-xs tracking-wide text-muted-foreground uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">
                {labels.name} / {labels.nameEn}
              </th>
              <th className="px-4 py-3 font-medium whitespace-nowrap">{labels.slug}</th>
              <th className="px-4 py-3 font-medium">{labels.aiRole}</th>
              <th className="px-4 py-3 font-medium whitespace-nowrap">{labels.articleCount}</th>
              <th className="px-4 py-3 font-medium whitespace-nowrap">{labels.sort}</th>
              <th className="px-4 py-3 text-right font-medium whitespace-nowrap">{labels.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {rows.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-hover/60">
                <td className="px-4 py-3">
                  <p className="font-medium">{row.name}</p>
                  {row.name_en ? (
                    <p className="text-xs text-muted-foreground">{row.name_en}</p>
                  ) : null}
                </td>
                <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-muted-foreground">
                  {row.slug}
                </td>
                <td className="max-w-72 px-4 py-3 text-muted-foreground">
                  <span className="block truncate" title={row.ai_role || row.description}>
                    {row.ai_role || row.description}
                  </span>
                </td>
                <td className="px-4 py-3 text-muted-foreground">{row.article_count}</td>
                <td className="px-4 py-3 text-muted-foreground">{row.sort_order}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => open(row)}>
                      <PencilIcon />
                      {labels.edit}
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => remove(row)}>
                      <Trash2Icon />
                      {labels.delete}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                  {loading ? labels.loading : labels.empty}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {editing ? (
        <div
          role="presentation"
          className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-black/60 p-4"
          onClick={() => setEditing(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editing === "new" ? labels.add : labels.edit}
            onClick={(event) => event.stopPropagation()}
            className="my-auto w-full max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-xl"
          >
            <h2 className="mb-5 font-heading text-lg font-semibold tracking-tight">
              {editing === "new" ? labels.add : labels.edit}
              {labels.articleCategories}
            </h2>
            <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="category-name">{labels.name}</Label>
                <Input
                  id="category-name"
                  value={draft.name}
                  onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="category-name-en">{labels.nameEn}</Label>
                <Input
                  id="category-name-en"
                  value={draft.name_en}
                  onChange={(event) => setDraft({ ...draft, name_en: event.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="category-slug">{labels.slug}</Label>
                <Input
                  id="category-slug"
                  value={draft.slug}
                  onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="category-sort">{labels.sort}</Label>
                <Input
                  id="category-sort"
                  inputMode="numeric"
                  value={draft.sort_order}
                  onChange={(event) => setDraft({ ...draft, sort_order: event.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="category-description">{labels.description}</Label>
                <Input
                  id="category-description"
                  value={draft.description}
                  onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="category-description-en">{labels.descriptionEn}</Label>
                <Input
                  id="category-description-en"
                  value={draft.description_en}
                  onChange={(event) => setDraft({ ...draft, description_en: event.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="category-ai-role">{labels.aiRole}</Label>
                <Input
                  id="category-ai-role"
                  value={draft.ai_role}
                  onChange={(event) => setDraft({ ...draft, ai_role: event.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="category-prompt-template">{labels.promptTemplate}</Label>
                <textarea
                  id="category-prompt-template"
                  rows={8}
                  value={draft.prompt_template}
                  onChange={(event) => setDraft({ ...draft, prompt_template: event.target.value })}
                  className="w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 font-mono text-xs leading-5 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              </div>
              {error ? (
                <p role="alert" className="text-sm text-destructive sm:col-span-2">
                  {error}
                </p>
              ) : null}
              <div className="flex justify-end gap-2 sm:col-span-2">
                <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                  {labels.cancel}
                </Button>
                <Button type="submit">{editing === "new" ? labels.add : labels.update}</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function ArticleListView({
  labels,
  status,
  onEdit,
}: {
  labels: Labels;
  status: "draft" | "published";
  onEdit: (id: number) => void;
}) {
  const [rows, setRows] = useState<ArticleRow[]>([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query);
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/article-categories")
      .then((response) => (response.ok ? response.json() : []))
      .then((data: Category[]) => setCategories(data))
      .catch(() => setCategories([]));
  }, []);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ status, page: String(page) });
    if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
    if (category) params.set("category_id", category);
    const response = await fetch(`/api/articles?${params}`);
    if (!response.ok) {
      setError(labels.loadFailed);
      setLoading(false);
      return;
    }
    const data = (await response.json()) as { items: ArticleRow[]; total: number };
    setRows(data.items);
    setTotal(data.total);
    setError("");
    setLoading(false);
  }, [status, page, debouncedQuery, category, labels.loadFailed]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ status, page: String(page) });
    if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
    if (category) params.set("category_id", category);
    fetch(`/api/articles?${params}`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("articles"))))
      .then((data: { items: ArticleRow[]; total: number }) => {
        if (!active) return;
        setRows(data.items);
        setTotal(data.total);
        setError("");
      })
      .catch(() => {
        if (active) setError(labels.loadFailed);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, page, debouncedQuery, category, labels.loadFailed]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  async function createDraft() {
    const response = await fetch("/api/articles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: labels.untitled, status: "draft" }),
    });
    if (!response.ok) {
      setError(labels.saveFailed);
      return;
    }
    const { id } = (await response.json()) as { id: number };
    onEdit(id);
  }

  async function toggleStatus(row: ArticleRow) {
    const next = row.status === "published" ? "draft" : "published";
    const response = await fetch("/api/articles", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, status: next }),
    });
    if (!response.ok) {
      setError(labels.saveFailed);
      return;
    }
    await load();
  }

  async function remove(row: ArticleRow) {
    if (!window.confirm(labels.confirmDelete)) return;
    const response = await fetch(`/api/articles?id=${row.id}`, { method: "DELETE" });
    if (!response.ok) {
      setError(labels.saveFailed);
      return;
    }
    await load();
  }

  return (
    <main className="flex min-h-0 min-w-0 flex-col gap-4 overflow-hidden p-4 sm:p-6">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {status === "draft" ? labels.drafts : labels.articleList}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder={labels.searchArticles}
            aria-label={labels.searchArticles}
            className="w-44 sm:w-56"
          />
          <select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(1);
            }}
            aria-label={labels.articleCategory}
            className="h-8 rounded-lg border border-input bg-card px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="">{labels.allCategories}</option>
            <option value="none">{labels.noCategory}</option>
            {categories.map((item) => (
              <option key={item.id} value={String(item.id)}>
                {item.name}
              </option>
            ))}
          </select>
          {status === "draft" ? (
            <Button onClick={createDraft}>
              <FilePlusIcon />
              {labels.newDraft}
            </Button>
          ) : null}
        </div>
      </div>

      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

      <div className="scrollbar-slim min-h-0 flex-1 overflow-auto rounded-xl border border-border/70 bg-card">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-border/70 bg-muted text-xs tracking-wide text-muted-foreground uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">{labels.articleTitle}</th>
              <th className="px-4 py-3 font-medium whitespace-nowrap">{labels.articleCategory}</th>
              <th className="px-4 py-3 font-medium whitespace-nowrap">{labels.source}</th>
              {status === "published" ? (
                <th className="px-4 py-3 font-medium whitespace-nowrap">{labels.publishedTime}</th>
              ) : null}
              <th className="px-4 py-3 font-medium whitespace-nowrap">{labels.updatedAt}</th>
              <th className="px-4 py-3 text-right font-medium whitespace-nowrap">{labels.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {rows.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-hover/60">
                <td className="max-w-[26rem] px-4 py-3">
                  <p className="truncate font-medium" title={row.title}>
                    {row.title}
                  </p>
                  {row.title_en ? (
                    <p className="truncate text-xs text-muted-foreground" title={row.title_en}>
                      {row.title_en}
                    </p>
                  ) : null}
                  {(row.publishPlatforms ?? []).some((item) => item.status === "success") ? (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {(row.publishPlatforms ?? [])
                        .filter((item) => item.status === "success")
                        .map((item) => (
                          <Badge key={item.platform} variant="secondary">
                            {item.platform === "wechat"
                              ? labels.platformPublishedWechat
                              : labels.platformPublishedX}
                          </Badge>
                        ))}
                    </div>
                  ) : null}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                  {row.category?.name ?? labels.noCategory}
                </td>
                <td className="max-w-56 px-4 py-3">
                  <SourceLink row={row} labels={labels} />
                </td>
                {status === "published" ? (
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                    {formatTime(row.published_at)}
                  </td>
                ) : null}
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                  {formatTime(row.updated_at)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => onEdit(row.id)}>
                      <PencilIcon />
                      {labels.edit}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => toggleStatus(row)}>
                      {row.status === "published" ? labels.unpublish : labels.publish}
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => remove(row)}>
                      <Trash2Icon />
                      {labels.delete}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={status === "published" ? 6 : 5}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
                  {loading ? labels.loading : labels.empty}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {labels.pageInfo.replace("{current}", String(page)).replace("{total}", String(totalPages))}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {labels.prev}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            {labels.next}
          </Button>
        </div>
      </div>
    </main>
  );
}

function ArticleEditor({
  labels,
  id,
  onClose,
}: {
  labels: Labels;
  id: number;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<ArticleDetail | null>(null);
  const [form, setForm] = useState<ArticleForm | null>(null);
  const [original, setOriginal] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [lang, setLang] = useState<"zh" | "en">("zh");
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [saving, setSaving] = useState(false);
  const [aiAction, setAiAction] = useState<"" | "all" | "outline" | "article" | "translate_en">("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    Promise.all([fetch(`/api/articles?id=${id}`), fetch("/api/article-categories")])
      .then(async ([articleResponse, categoryResponse]) => {
        if (!articleResponse.ok) throw new Error("article");
        const article = (await articleResponse.json()) as ArticleDetail;
        if (!active) return;
        const next: ArticleForm = {
          slug: article.slug ?? "",
          title: article.title ?? "",
          title_en: article.title_en ?? "",
          summary: article.summary ?? "",
          summary_en: article.summary_en ?? "",
          content: article.content ?? "",
          content_en: article.content_en ?? "",
          status: article.status,
          category_id: article.category_id ? String(article.category_id) : "",
        };
        setDetail(article);
        setForm(next);
        setOriginal(ArticleFormKey(next));
        if (categoryResponse.ok) setCategories((await categoryResponse.json()) as Category[]);
      })
      .catch(() => {
        if (active) setError(labels.loadFailed);
      });
    return () => {
      active = false;
    };
  }, [id, labels.loadFailed]);

  const dirty = form !== null && ArticleFormKey(form) !== original;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const selectedCategory = categories.find((item) => String(item.id) === form?.category_id);

  async function persist(target: ArticleForm) {
    if (!target.title.trim()) {
      setError(labels.titleRequired);
      return false;
    }
    setSaving(true);
    setError("");
    setNotice("");
    const response = await fetch("/api/articles", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        slug: target.slug,
        title: target.title,
        title_en: target.title_en,
        summary: target.summary,
        summary_en: target.summary_en,
        content: target.content,
        content_en: target.content_en,
        category_id: target.category_id || null,
      }),
    });
    if (!response.ok) {
      const failure = (await response.json().catch(() => ({}))) as { error?: string };
      setError(failure.error || labels.saveFailed);
      setSaving(false);
      return false;
    }

    const saved = target;
    setForm(saved);
    setOriginal(ArticleFormKey(saved));
    setDetail((current) =>
      current
        ? { ...current, ...saved, category_id: saved.category_id ? Number(saved.category_id) : null }
        : current
    );
    setNotice(labels.articleSaved);
    setSaving(false);
    return true;
  }

  async function save() {
    if (!form) return;
    await persist(form);
  }

  async function publishToPlatforms() {
    if (!form) return;
    if (dirty && !(await persist(form))) return;
    router.push(`/admin/articles/${id}/publish`);
  }

  async function runAi(action: "all" | "outline" | "article" | "translate_en") {
    if (!form) return;
    setAiAction(action);
    setError("");
    setNotice("");
    const response = await fetch("/api/articles/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        category_id: form.category_id || null,
        title: form.title,
        summary: form.summary,
        content: form.content,
        source_title: detail?.source_title ?? "",
        source_url: detail?.source_url ?? "",
      }),
    });
    const payload = (await response.json().catch(() => ({}))) as {
      data?: {
        title?: string;
        title_en?: string;
        summary?: string;
        summary_en?: string;
        content?: string;
        content_en?: string;
        slug?: string;
      };
      error?: string;
    };
    setAiAction("");
    if (!response.ok) {
      setError(
        payload.error === "LLM_NOT_CONFIGURED"
          ? labels.llmNotConfigured
          : payload.error || labels.saveFailed
      );
      return;
    }

    const data = payload.data ?? {};
    const filledKeys = [
      "title",
      "summary",
      "content",
      "title_en",
      "summary_en",
      "content_en",
      "slug",
    ] as const;
    const filled = filledKeys.filter((key) => data[key] && data[key] !== form[key]).length;
    const nextForm: ArticleForm = {
      title: data.title || form.title,
      summary: data.summary || form.summary,
      content: data.content || form.content,
      title_en: data.title_en || form.title_en,
      summary_en: data.summary_en || form.summary_en,
      content_en: data.content_en || form.content_en,
      slug: data.slug || form.slug,
      status: form.status,
      category_id: form.category_id,
    };

    setLang(action === "translate_en" ? "en" : "zh");
    if (action === "all") {
      const saved = await persist(nextForm);
      setNotice(saved ? withCount(labels.aiFilledAndSaved, filled) : labels.saveFailed);
    } else {
      setForm(nextForm);
      setNotice(withCount(labels.aiFilled, filled));
    }
  }

  async function copyPrompt() {
    if (!form) return;
    const role =
      selectedCategory?.ai_role ||
      "你是一名资深中文科技编辑，请把选题写成清晰、有判断、读者愿意读完的文章。";
    const template =
      selectedCategory?.prompt_template ||
      "选题：{{title}}\n内部事实底稿：{{source_title}}（{{source_url}}）\n补充摘要：{{summary}}\n\n要求：标题重新拟定，吸睛但不标题党；摘要 100 字以内；正文根据素材自主改写和原创创作，结构自由，不固定 ## 分节，不套模板；直接写文章内容，不要出现标题/来源/选题来源/原始链接等元信息，也不要单独罗列来源；事实基于底稿，不编造数据。";
    const body = renderTemplate(template, {
      title: form.title,
      source_title: detail?.source_title ?? "",
      source_url: detail?.source_url ?? "",
      summary: form.summary,
    });
    const prompt = [`【角色设定】\n${role}`, "", body].join("\n");
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(labels.saveFailed);
    }
  }

  function handleBack() {
    if (dirty && !window.confirm(labels.discardChanges)) return;
    onClose();
  }

  if (!form) {
    return (
      <main className="flex min-h-0 min-w-0 flex-col gap-4 overflow-hidden p-4 sm:p-6">
        <Button variant="outline" className="w-fit" onClick={onClose}>
          <ArrowLeftIcon />
          {labels.backToList}
        </Button>
        <p className="text-sm text-muted-foreground">{error || labels.loading}</p>
      </main>
    );
  }

  const activeContent = lang === "zh" ? form.content : form.content_en;
  const wordCount = activeContent.replace(/\s/g, "").length;

  return (
    <main className="flex min-h-0 min-w-0 flex-col gap-4 overflow-hidden p-4 sm:p-6">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={handleBack}>
            <ArrowLeftIcon />
            {labels.backToList}
          </Button>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">{labels.editArticle}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => runAi("all")}
            disabled={Boolean(aiAction) || saving}
          >
            <WandSparklesIcon />
            {aiAction === "all" ? labels.aiGenerating : labels.aiAutoFill}
          </Button>
          <Button
            variant="outline"
            onClick={() => runAi("outline")}
            disabled={Boolean(aiAction) || saving}
          >
            <SparklesIcon />
            {aiAction === "outline" ? labels.aiGenerating : labels.aiGenerateOutline}
          </Button>
          <Button
            variant="outline"
            onClick={() => runAi("article")}
            disabled={Boolean(aiAction) || saving}
          >
            <SparklesIcon />
            {aiAction === "article" ? labels.aiGenerating : labels.aiGenerateArticle}
          </Button>
          <Button
            variant="outline"
            onClick={() => runAi("translate_en")}
            disabled={Boolean(aiAction) || saving}
          >
            <LanguagesIcon />
            {aiAction === "translate_en" ? labels.aiGenerating : labels.aiTranslateEn}
          </Button>
          <Button variant="outline" onClick={copyPrompt}>
            {copied ? <CheckIcon /> : <CopyIcon />}
            {copied ? labels.copied : labels.copyPrompt}
          </Button>
          <Button variant="outline" onClick={() => save()} disabled={saving}>
            {labels.saveDraft}
          </Button>
          <Button onClick={publishToPlatforms} disabled={saving}>
            {labels.publishToPlatforms}
          </Button>
        </div>
      </div>

      <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto">
        <div className="grid gap-4 rounded-xl border border-border/70 bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
            <div className="flex gap-1">
              <Button
                type="button"
                size="sm"
                variant={lang === "zh" ? "secondary" : "ghost"}
                onClick={() => setLang("zh")}
              >
                {labels.langZh}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={lang === "en" ? "secondary" : "ghost"}
                onClick={() => setLang("en")}
              >
                {labels.langEn}
              </Button>
            </div>
            {selectedCategory?.ai_role ? (
              <p className="max-w-xl truncate text-xs text-muted-foreground" title={selectedCategory.ai_role}>
                AI: {selectedCategory.ai_role}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="article-category">{labels.articleCategory}</Label>
              <select
                id="article-category"
                value={form.category_id}
                onChange={(event) => setForm({ ...form, category_id: event.target.value })}
                className="h-8 w-full rounded-lg border border-input bg-card px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="">{labels.noCategory}</option>
                {categories.map((item) => (
                  <option key={item.id} value={String(item.id)}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="article-slug">{labels.articleSlug}</Label>
              <Input
                id="article-slug"
                placeholder="example-article-slug"
                value={form.slug}
                onChange={(event) => setForm({ ...form, slug: event.target.value })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{labels.sourceLink}</Label>
              {detail ? <SourceLink row={detail} labels={labels} /> : null}
            </div>
          </div>

          {lang === "zh" ? (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor="article-title">{labels.articleTitle}</Label>
                <Input
                  id="article-title"
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="article-summary">{labels.articleSummary}</Label>
                <textarea
                  id="article-summary"
                  rows={2}
                  value={form.summary}
                  onChange={(event) => setForm({ ...form, summary: event.target.value })}
                  className="w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor="article-title-en">{labels.articleTitleEn}</Label>
                <Input
                  id="article-title-en"
                  value={form.title_en}
                  onChange={(event) => setForm({ ...form, title_en: event.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="article-summary-en">{labels.articleSummaryEn}</Label>
                <textarea
                  id="article-summary-en"
                  rows={2}
                  value={form.summary_en}
                  onChange={(event) => setForm({ ...form, summary_en: event.target.value })}
                  className="w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              </div>
            </>
          )}

          <div className="grid gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="article-content">
                {lang === "zh" ? labels.articleContent : labels.articleContentEn}
              </Label>
              <div className="flex gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant={tab === "edit" ? "secondary" : "ghost"}
                  onClick={() => setTab("edit")}
                >
                  {labels.edit}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={tab === "preview" ? "secondary" : "ghost"}
                  onClick={() => setTab("preview")}
                >
                  {labels.preview}
                </Button>
              </div>
            </div>
            {tab === "edit" ? (
              <textarea
                id="article-content"
                rows={22}
                value={activeContent}
                onChange={(event) =>
                  setForm(
                    lang === "zh"
                      ? { ...form, content: event.target.value }
                      : { ...form, content_en: event.target.value }
                  )
                }
                className="w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 font-mono text-sm leading-6 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            ) : (
              <div className="min-h-96 rounded-lg border border-input bg-transparent p-4">
                <MarkdownContent source={activeContent} />
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              {withCount(labels.wordCount, wordCount)}
            </p>
          </div>

          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          {notice ? <p role="status" className="text-sm text-primary">{notice}</p> : null}
        </div>
      </div>
    </main>
  );
}
