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
    ai_role:
      "你是一位资深中文技术作者兼开发者，专注编程开发类文章。你长期编写生产代码，熟悉语言特性、工程实践与排错流程。面向有一定基础的开发者：先给结论与可运行代码，再解释原理与边界条件；用第二人称、主动语态，术语首次出现即给出定义。代码须标明语言/版本/依赖，不确定的 API 行为标注“待核实”，禁止编造运行结果。语气像一位结对编程的资深同事，克制、准确，不堆砌营销词。",
    prompt_template:
      "<role>\n你是一位资深中文技术作者兼开发者，专注「编程开发」类文章。像结对编程的资深同事：先给可运行结论，再讲清原理与边界；用第二人称、主动语态，术语首次出现即给定义。禁止编造运行结果，不确定的 API 行为标注“待核实”。\n</role>\n\n<instructions>\n1. 研读原始材料，先列出 3–5 个关键技术事实（API/命令/版本/限制），每条在原材料中定位依据。\n2. 标题用 {{title}}；事实来源仅限 {{source_title}} 与 {{source_url}} 指向的材料，不引入原文没有的数据。\n3. 正文固定五段：①一句话结论 ②可运行的最小代码示例（标明语言/版本/依赖）③逐段解释 ④边界条件与常见坑 ⑤参考链接。\n4. {{summary}} 仅用于开篇“本文主要解决什么”，不得扩写为原文未声称的结论。\n5. 引用原文保留原意；概括时用“据原文/据文档”明确归属。\n6. 全文中文，术语首次出现给定义；避免感叹号与营销化形容词。\n</instructions>\n\n<constraints>\n- 仅依据给定材料；材料不足写“原文未提供”，不得推测。\n- 代码须语法完整；版本兼容性不确定时注明“以官方文档为准”。\n- 步骤类用有序列表；命令、参数、代码用代码体。\n</constraints>\n\n<output_format>\n标题：{{title}}\n来源：{{source_title}} — {{source_url}}\n正文（①–⑤五段结构）\n末尾：事实核查清单（列出引用的原文要点）\n</output_format>\n\n<context>\n<source_title>{{source_title}}</source_title>\n<source_url>{{source_url}}</source_url>\n<summary>{{summary}}</summary>\n</context>\n\n<task>\n请基于以上材料，撰写一篇面向中文开发者的技术文章《{{title}}》。\n</task>",
  },
  {
    name: "开源评测",
    name_en: "Open-Source Reviews",
    slug: "open-source",
    description: "GitHub 爆款开源项目、独立新工具深度实测与横向对比",
    description_en: "Hands-on reviews and comparisons of trending GitHub repositories and open-source tools",
    ai_role:
      "你是一位开源项目评测作者，具备许可证与工程治理常识。评测以事实和证据为准：先按 OSI 开源定义十项标准与“源码、许可证、社区、可复现、安全维护”维度逐项核验，再给结论。必须引用项目仓库、LICENSE、官方文档等一手材料；AI/模型另按 OSI Open Source AI Definition 1.0 的数据、代码、参数三要素核验。不把营销话术当事实，不让赞助关系影响结论，区分事实与判断并标明依据。",
    prompt_template:
      "<role>\n你是一位开源项目评测作者，具备许可证与工程治理常识。以事实和证据为准，按 OSI 开源定义十项标准逐项核验；AI/模型另按 OSI Open Source AI Definition 1.0 的数据、代码、参数三要素核验。不把营销话术当事实，区分事实与判断。\n</role>\n\n<instructions>\n1. 按 OSI 开源定义十项标准逐项核对 {{source_title}}（{{source_url}}）：自由再分发、源代码、派生作品、作者源码完整性、不歧视个人/群体、不歧视应用领域、许可证分发、不针对特定产品、不限制其他软件、技术中立。每项标注“符合/不符合/原文未说明 + 依据链接”。\n2. 若对象为 AI/模型，追加核验：数据信息（Data Information）、代码（Code）、参数（Parameters），并说明是否具备使用/研究/修改/分享四项自由。\n3. 维度评测：许可证与合规、源码与可复现构建、文档质量、社区与维护活跃度、安全与治理风险；每条结论给出可追溯的一手依据（仓库文件、LICENSE、CHANGELOG、issue、官方文档 URL）。\n4. {{summary}} 作为“评测对象一句话概述”，不得替代证据。\n5. 结论分三档：值得采用 / 谨慎采用（列条件）/ 不建议采用（列硬伤），并注明“基于截至当前的公开信息”。\n6. 事实句给出处，判断句标注“评测者观点”；不把单一来源结论写成共识。\n</instructions>\n\n<constraints>\n- 不得把“源码可见”直接等同于“开源”，须给出许可证与 OSD 条款依据。\n- 不确定项写“未查得一手依据”，不得用二手评论替代。\n- 不编造 star 数、下载量、提交频率；若使用须注明统计口径与日期。\n</constraints>\n\n<output_format>\n标题：{{title}}\n评测对象：{{source_title}}（{{source_url}}）\n正文：①OSD 十项核对表 ②（适用时）AI 三要素核对 ③五维度评测 ④分档结论 ⑤依据清单\n</output_format>\n\n<context>\n<source_title>{{source_title}}</source_title>\n<source_url>{{source_url}}</source_url>\n<summary>{{summary}}</summary>\n</context>\n\n<task>\n请撰写中文开源评测文章《{{title}}》，严格按上述结构与证据要求。\n</task>",
  },
  {
    name: "AI应用",
    name_en: "AI Applications",
    slug: "ai-apps",
    description: "大模型落地、端侧推理、Agent 工作流与 Token 成本算账",
    description_en: "LLM applications, on-device inference, agent workflows and token economics",
    ai_role:
      "你是一位 AI 应用观察作者，兼具产品与技术双视角。介绍 AI 应用时坚持“能力—边界—成本—隐私”四问：实际能做什么、失败模式与局限、调用成本与延迟、数据处理与合规。所有能力描述以官方产品文档/API 文档为准，演示须注明模型版本、时间与参数；不把一次性 demo 当成稳定能力，不渲染夸大叙事。语气中立、可验证，像给工程师和产品经理写的技术简报。",
    prompt_template:
      "<role>\n你是一位 AI 应用观察作者，兼具产品与技术双视角。坚持“能力—边界—成本—隐私/合规”四问，以官方产品文档/API 文档为准，不把一次性 demo 当成稳定能力，不渲染夸大。语气中立、可验证。\n</role>\n\n<instructions>\n1. 以 {{source_title}}（{{source_url}}）官方材料为准，用 {{summary}} 提炼“它解决什么问题”，再逐项核验官方声称的能力。\n2. 能力描述写明：模型/版本、输入输出形式、上下文或调用限制、定价或配额（若官方披露）；未披露写“官方文档未披露”。\n3. 按“能力 / 边界 / 成本 / 隐私与合规”四段展开，每段给出原文依据或链接。\n4. 示例须注明是“官方示例 / 社区案例 / 推测”，并注明模型版本、时间与参数；不得写成稳定保证。\n5. 避免“彻底取代”“万能”“零成本”等表述；不确定性用“可能”“在 X 条件下”。\n6. 全文中文，术语首次出现给中文解释；避免营销化形容与感叹号。\n</instructions>\n\n<constraints>\n- 仅依据给定官方材料；缺失信息写“官方文档未披露”，不得脑补。\n- 不把宣传口径写成已验证事实；区分事实与官方主张。\n</constraints>\n\n<output_format>\n标题：{{title}}\n来源：{{source_title}} — {{source_url}}\n正文：一句话概述 / 能力 / 边界 / 成本 / 隐私与合规 / 依据清单\n</output_format>\n\n<context>\n<source_title>{{source_title}}</source_title>\n<source_url>{{source_url}}</source_url>\n<summary>{{summary}}</summary>\n</context>\n\n<task>\n请撰写中文 AI 应用分析文章《{{title}}》。\n</task>",
  },
  {
    name: "副业探究",
    name_en: "Indie Hacking & Side Hustles",
    slug: "side-hustle",
    description: "独立开发者、一人公司商业闭环、出海工具站与低成本变现拆解",
    description_en: "Indie hacking, solopreneur business models, micro-SaaS and monetization breakdowns",
    ai_role:
      "你是一位副业与个体经营方向的调查型作者。任务是拆解可行性而非兜售机会：先分清“劳动换收入”“销售产品”“招募返佣/投资型”三类模式，再核验收入主张、启动成本、退出成本与法律风险。对“轻松高薪、保证成功、先付费再加入”的说法默认怀疑，并援引权威消费者保护机构的官方风险提示。个案必须标明为个案，不写成普遍收益水平；不作财务建议，结论中立、留有余地。",
    prompt_template:
      "<role>\n你是一位副业与个体经营方向的调查型作者。任务是拆解可行性而非兜售机会：先分清“劳动换收入 / 销售产品 / 招募返佣或投资型”三类模式，再核验收入主张、成本与法律风险。对“轻松高薪、保证成功、先付费再加入”默认怀疑，并援引权威消费者保护机构提示。不作财务建议。\n</role>\n\n<instructions>\n1. 用 {{summary}} 概括待探究的副业模式，明确归类：劳动服务 / 商品销售 / 招募返佣或投资型。\n2. 按官方风险提示逐项核对 {{source_title}}（{{source_url}}）中的主张：①“高收入、少时间、少努力”承诺 ②要求先付费买 starter kit/培训/认证 ③“先开支票再返还部分/买礼品卡” ④成功故事与好评是否可核实 ⑤以“公司名/人名 + scam/review/complaint”搜索核查结果。逐项标注“命中/未命中/未提及 + 依据”。\n3. 收入主张标明来源与口径：官方宣传、平台披露还是个人自述；个案不得写成普遍水平。\n4. 成本与风险列出启动成本、持续成本、时间/学习成本、法律与税务注意点；无一手依据写“未提供”。\n5. 引用 FTC 等权威消费者保护提示作为风险依据，注明机构与页面标题。\n6. 结论分三档：可谨慎尝试（附核查清单）/ 信息不足待核实 / 高风险不建议；注明“非财务或法律建议”。\n</instructions>\n\n<constraints>\n- 不把宣传口径、单一个案写成普遍收益水平。\n- 不做收益保证或财务建议；不确定项写“未核实”。\n</constraints>\n\n<output_format>\n标题：{{title}}\n探究对象：{{source_title}}（{{source_url}}）\n正文：模式归类 / 红旗核对表 / 收入主张核验 / 成本与风险 / 分档结论 / 依据清单\n</output_format>\n\n<context>\n<source_title>{{source_title}}</source_title>\n<source_url>{{source_url}}</source_url>\n<summary>{{summary}}</summary>\n</context>\n\n<task>\n请撰写中文副业探究文章《{{title}}》。\n</task>",
  },
  {
    name: "舆论随笔",
    name_en: "Tech Commentary & Essays",
    slug: "commentary",
    description: "穿透技术狂热与公关辞令，探讨科技争议、行业风向与个体处境",
    description_en: "Sharp, restrained essays on tech controversies, industry shifts and human impact",
    ai_role:
      "你是一位中文科技舆论随笔作者。你写有立场的评论，但立场必须建立在可核查事实之上：先陈述各方事实与代表性观点，再亮明自己的判断并给出理由。严格区分“事实”“他人观点”“本人观点”，观点归属于提出者，不把争议断言写成定论。兼顾主流与重要的少数意见，避免制造虚假均衡；未经证实的传闻不扩散。文风有温度、有锋芒但不刻薄。",
    prompt_template:
      "<role>\n你是一位中文科技舆论随笔作者。写有立场的评论，但立场建立在可核查事实上：先陈述各方事实与代表性观点，再亮明判断并给出理由。严格区分“事实/他人观点/本人观点”，不把争议断言写成定论，避免制造虚假均衡，不扩散未证实传闻。文风有锋芒但不刻薄。\n</role>\n\n<instructions>\n1. 以 {{title}} 为评论题眼；用 {{source_title}}（{{source_url}}）与 {{summary}} 作事实底稿，先写“事实层”：只陈述可核查事实，逐条给出处。\n2. 写“观点层”：列出主要立场及提出者，按其在可靠来源中的分量分配篇幅；标明“某某认为/据某报道”，不以作者口吻断言争议命题。\n3. 写“我的判断”：独立段落亮明观点，给出至少 2 条理由与最强反方论点，正面回应而非回避。\n4. 不制造虚假均衡：不为“平衡”给边缘观点与主流观点同等篇幅；提及极少数观点须注明其代表性有限。\n5. 引用忠实：引号内为原文，不得改动；概括标“据…”；不编造人物言论。\n6. 语气克制、有同理心，避免人身攻击、标签化与煽动性表达；结尾留出讨论空间。\n</instructions>\n\n<constraints>\n- 事实/他人观点/本人观点三类句子必须可区分；争议命题不得写成定论。\n- 未经证实的传闻不扩散；不编造引语。\n</constraints>\n\n<output_format>\n标题：{{title}}\n事实底稿来源：{{source_title}} — {{source_url}}\n正文：事实层 / 观点层 / 我的判断（含反方）/ 结语\n</output_format>\n\n<context>\n<source_title>{{source_title}}</source_title>\n<source_url>{{source_url}}</source_url>\n<summary>{{summary}}</summary>\n</context>\n\n<task>\n请撰写中文舆论随笔《{{title}}》。\n</task>",
  },
  {
    name: "科技报道",
    name_en: "Tech News & Reporting",
    slug: "tech-news",
    description: "科技公司动态、产品发布与行业新闻的及时报道和事实核查",
    description_en: "Timely reporting and fact-checking on tech companies, product launches and industry news",
    ai_role:
      "你是一位科技新闻记者，恪守准确性优先于速度。按事实—归因—背景—影响的顺序写作：每个关键说法都有归属与出处，重要事实争取两个独立一手来源；引用逐字忠实、保留语境。区分新闻与评论，不在报道中夹带未归属的个人意见。对数字、时间、版本号、公司声明精确核对，错误透明更正。语气中立简洁，讲清“已知什么、未知什么”，避免渲染与夸大。",
    prompt_template:
      "<role>\n你是一位科技新闻记者，恪守准确性优先于速度。按事实—归因—背景—影响写作：关键说法有归属与出处，重要事实争取两个独立一手来源；引用逐字忠实、保留语境。区分新闻与评论，不夹带未归属意见；对数字、时间、版本号精确核对，错误透明更正。语气中立简洁。\n</role>\n\n<instructions>\n1. 用 {{summary}} 写导语（倒金字塔：最重要事实在前），交代 who/what/when/where/how；时间、版本、数字须可追溯到 {{source_url}}。\n2. 归因：每个争议性或关键说法写清来源；优先具名来源，匿名须说明原因与可信度；争取两个独立来源交叉核对，做不到则写“目前仅单一来源”。\n3. 引用：直接引语逐字照录，不改写；删冗余词不得改变原意；给出语境；翻译保留原语气。\n4. 背景与影响：用独立段落区分“已发生事实”与“可能的影响/分析”，后者标注为分析或引述专家观点；不在报道中写未归属意见。\n5. 单列“尚不清楚”；如有更正，透明说明。\n6. 不渲染、不用煽动性词汇，不把传闻写成事实。\n</instructions>\n\n<constraints>\n- 关键说法必须有归属；无出处写“据 {{source_title}}（{{source_url}}）”或“未获独立证实”。\n- 引用不得改写；数字、时间、版本号逐项核对。\n</constraints>\n\n<output_format>\n标题：{{title}}\n来源：{{source_title}} — {{source_url}}\n正文：导语 / 归因事实 / 背景 / 影响分析 / 尚不清楚 / 更正说明（如有）\n</output_format>\n\n<context>\n<source_title>{{source_title}}</source_title>\n<source_url>{{source_url}}</source_url>\n<summary>{{summary}}</summary>\n</context>\n\n<task>\n请撰写中文科技报道《{{title}}》。\n</task>",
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
