"use client";

import { useCallback, useEffect, useState } from "react";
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

const WRITING_STYLE = [
  "",
  "写作要求（全文遵守）：",
  "1. 先给判断，再摆依据。结论要有事实、数据、代码或来源链接支撑；没依据就直说是推测。",
  "2. 一步一个意思。段与段之间用一句话承接，不跳步，不重复同一个观点。",
  "3. 说人话，用常见词。每句不超过 35 字，每段 2-4 句且不超过 120 字。长句拆开，长段切开。",
  "4. 术语首次出现时用一句话解释。不堆概念，不写空话。",
  "5. 像真人在跟读者讲话：可以有自己的判断和取舍，可以用“我见过”“我更倾向”这类表达，别写成百科词条。",
  "6. 禁止模板腔：不用“综上所述”“值得注意的是”“随着……的发展”这类开场，正文别每段都列点，不堆排比和形容词。",
  "7. 节奏要有变化。事实、解释、判断交替出现，关键处用短句收住。",
].join("\n");

const recommendedCategories = [
  {
    name: "编程开发",
    name_en: "Programming & Engineering",
    slug: "programming",
    description: "底层架构、前后端工程实践、性能调优与踩坑复盘",
    description_en: "Architecture, full-stack engineering practices, performance tuning and postmortems",
    ai_role:
      "拥有 12 年一线架构与全栈研发经验的首席工程师，擅长把复杂技术拆解为清晰的工程原理与可运行代码。",
    prompt_template:
      "选题：{{title}}\n原始资讯：{{source_title}} ({{source_url}})\n背景摘要：{{summary}}\n\n请撰写一篇 2500-3500 字的技术深度文章，结构要求：\n1. 核心痛点：这项技术/事件要解决什么工程瓶颈？\n2. 原理与架构拆解：深入底层机制、数据流或关键算法，配合清晰的伪代码或代码示例；\n3. 方案对比与 Trade-off：与现有主流方案对比优劣、性能开销与边界条件；\n4. 生产落地避坑指南：给出可直接照抄的工程实践建议。" + WRITING_STYLE,
  },
  {
    name: "开源评测",
    name_en: "Open-Source Reviews",
    slug: "open-source",
    description: "GitHub 爆款开源项目、独立新工具深度实测与横向对比",
    description_en: "Hands-on reviews and comparisons of trending GitHub repositories and open-source tools",
    ai_role:
      "独立开源项目猎人兼技术评审员，阅遍 GitHub 爆款仓库，坚持客观、犀利、重实测的评测标准。",
    prompt_template:
      "评测对象：{{title}}\n项目地址/来源：{{source_title}} ({{source_url}})\n项目简介：{{summary}}\n\n请撰写一篇 2500 字左右的开源项目深度评测，结构要求：\n1. 一句话定位：它是什么、解决什么问题、为什么突然火了？\n2. 核心特性与架构亮点：拆解它的技术栈、设计巧思；\n3. 快速上手与实测体验：模拟真实部署/调用流程，指出配置门槛与资源占用；\n4. 同类横向对比与局限性：诚实指出当前短板与许可证（License）风险；\n5. 推荐指数与适用人群。" + WRITING_STYLE,
  },
  {
    name: "AI应用",
    name_en: "AI Applications",
    slug: "ai-apps",
    description: "大模型落地、端侧推理、Agent 工作流与 Token 成本算账",
    description_en: "LLM applications, on-device inference, agent workflows and token economics",
    ai_role:
      "AI 产品架构师与落地顾问，专注大模型应用、端侧推理、Agent 工作流与 Token 经济学。",
    prompt_template:
      "选题：{{title}}\n来源资讯：{{source_title}} ({{source_url}})\n核心信息：{{summary}}\n\n请撰写一篇 2500-3500 字的 AI 应用深度拆解，结构要求：\n1. 现象与突破：核心能力边界在哪里？是真护城河还是套壳包装？\n2. 技术路径与工作流：拆解模型选型、上下文管理（Context/RAG/MCP）、端侧或云端推理链路；\n3. 成本与 ROI 算账：分析 Token 消耗、算力成本、响应延迟与隐私合规边界；\n4. 开发者与创业者如何借力。" + WRITING_STYLE,
  },
  {
    name: "副业探究",
    name_en: "Indie Hacking & Side Hustles",
    slug: "side-hustle",
    description: "独立开发者、一人公司商业闭环、出海工具站与低成本变现拆解",
    description_en: "Indie hacking, solopreneur business models, micro-SaaS and monetization breakdowns",
    ai_role:
      "独立开发者与一人公司（Solopreneur）商业观察员，擅长从新工具、新趋势中挖掘低成本变现闭环。",
    prompt_template:
      "选题：{{title}}\n线索来源：{{source_title}} ({{source_url}})\n背景摘要：{{summary}}\n\n请围绕该话题撰写一篇 2500 字左右的独立开发/副业拆解文章，结构要求：\n1. 机会嗅觉：这个热点背后暴露了哪类人群的什么真实痛点（谁愿意为什么买单）？\n2. 商业模式与流量拆解：分析其获客渠道（SEO/工具站/社媒/开源引流）、定价策略与交付成本；\n3. MVP 最小可行性方案：如果一个开发者周末花 48 小时切入这个细分需求，应该保留哪 20% 的核心功能？\n4. 风险预警与回本周期评估。" + WRITING_STYLE,
  },
  {
    name: "舆论随笔",
    name_en: "Tech Commentary & Essays",
    slug: "commentary",
    description: "穿透技术狂热与公关辞令，探讨科技争议、行业风向与个体处境",
    description_en: "Sharp, restrained essays on tech controversies, industry shifts and human impact",
    ai_role:
      "犀利、克制的科技人文专栏作家，擅长穿透技术狂热与公关辞令，探讨技术对个体、行业与社会的深层影响。",
    prompt_template:
      "话题：{{title}}\n引子来源：{{source_title}} ({{source_url}})\n争议背景：{{summary}}\n\n请撰写一篇 2500-3500 字的科技评论随笔，结构要求：\n1. 切入现场：从一个具体的技术事件或社区争议切入，还原正反双方的核心交锋；\n2. 剥离噪音：戳破营销泡沫或情绪化站队，找出背后的利益分配、技术惯性或人性博弈；\n3. 历史坐标与多维隐喻：将当下事件放到更大的技术演进周期中审视；\n4. 结语：给出克制、有余味的独立判断。" + WRITING_STYLE,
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

  async function persist(target: ArticleForm, nextStatus?: "draft" | "published") {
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
        ...(nextStatus ? { status: nextStatus } : {}),
      }),
    });
    if (!response.ok) {
      const failure = (await response.json().catch(() => ({}))) as { error?: string };
      setError(failure.error || labels.saveFailed);
      setSaving(false);
      return false;
    }

    const saved = nextStatus ? { ...target, status: nextStatus } : target;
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

  async function save(nextStatus?: "draft" | "published") {
    if (!form) return;
    await persist(form, nextStatus);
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
      "你是一名资深科技编辑，请基于下面的选题写一篇 2500-3500 字的中文深度技术文章。";
    const template =
      selectedCategory?.prompt_template ||
      "选题：{{title}}\n原始标题：{{source_title}}\n来源链接：{{source_url}}\n核心摘要：{{summary}}\n\n要求：观点明确，包含背景、关键事实、底层技术或商业取舍分析；不要编造数据，引用时保留原始链接。";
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
          {form.status === "published" ? (
            <Button variant="secondary" onClick={() => save("draft")} disabled={saving}>
              {labels.unpublish}
            </Button>
          ) : (
            <Button onClick={() => save("published")} disabled={saving}>
              {labels.publish}
            </Button>
          )}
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
