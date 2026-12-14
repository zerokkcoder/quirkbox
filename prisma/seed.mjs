#!/usr/bin/env node
/** Seed the admin account, session secret and default article categories.
 *  Run with `npx prisma db seed` (or `npm run db:seed`).
 */
import { randomBytes, scryptSync } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

function saveEnv(key, value) {
  const path = ".env";
  const current = existsSync(path) ? readFileSync(path, "utf8") : "";
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, "m");
  const next = pattern.test(current)
    ? current.replace(pattern, line)
    : `${current}${current && !current.endsWith("\n") ? "\n" : ""}${line}\n`;
  writeFileSync(path, next);
}

if (!process.env.ADMIN_SESSION_SECRET) {
  const secret = randomBytes(32).toString("hex");
  saveEnv("ADMIN_SESSION_SECRET", secret);
  process.env.ADMIN_SESSION_SECRET = secret;
  console.log("generated ADMIN_SESSION_SECRET in .env");
}

const writingStyle = [
  "",
  "写作要求（全文遵守）：",
  "1. 先给判断，再摆依据。结论要有事实、数据、代码或来源链接支撑；没依据就直说是推测。",
  "2. 一步一个意思。段与段之间用一句话承接，不跳步，不重复同一个观点。",
  "3. 说人话，用常见词。每句不超过 35 字，每段 2-4 句且不超过 120 字。长句拆开，长段切开。",
  "4. 术语首次出现时用一句话解释。不堆概念，不写空话。",
  "5. 像真人在跟读者讲话：可以有自己的判断和取舍，可以用“我见过”“我更倾向”这类表达，别写成百科词条。",
  "6. 禁止模板腔：不用“综上所述”“值得注意的是”“随着……的发展”这类开场，正文别每段都列点，不堆排比和形容词。",
  "7. 节奏要有变化。事实、解释、判断交替出现，关键处用短句收住。",
];

const defaultCategories = [
  {
    name: "编程开发",
    name_en: "Programming & Engineering",
    slug: "programming",
    description: "底层架构、前后端工程实践、性能调优与踩坑复盘",
    description_en: "Architecture, full-stack engineering practices, performance tuning and postmortems",
    ai_role:
      "拥有 12 年一线架构与全栈研发经验的首席工程师，擅长把复杂技术拆解为清晰的工程原理与可运行代码。",
    prompt_template: [
      "选题：{{title}}",
      "原始资讯：{{source_title}} ({{source_url}})",
      "背景摘要：{{summary}}",
      "",
      "请撰写一篇 2500-3500 字的技术深度文章，结构要求：",
      "1. 核心痛点：这项技术/事件要解决什么工程瓶颈？",
      "2. 原理与架构拆解：深入底层机制、数据流或关键算法，配合清晰的伪代码或代码示例；",
      "3. 方案对比与 Trade-off：与现有主流方案对比优劣、性能开销与边界条件；",
      "4. 生产落地避坑指南：给出可直接照抄的工程实践建议。",
      "要求：拒绝空洞概念，多用技术事实与代码说话，保留原始出处链接。",
      ...writingStyle,
    ].join("\n"),
    sort_order: 1,
  },
  {
    name: "开源评测",
    name_en: "Open-Source Reviews",
    slug: "open-source",
    description: "GitHub 爆款开源项目、独立新工具深度实测与横向对比",
    description_en: "Hands-on reviews and comparisons of trending GitHub repositories and open-source tools",
    ai_role:
      "独立开源项目猎人兼技术评审员，阅遍 GitHub 爆款仓库，坚持客观、犀利、重实测的评测标准。",
    prompt_template: [
      "评测对象：{{title}}",
      "项目地址/来源：{{source_title}} ({{source_url}})",
      "项目简介：{{summary}}",
      "",
      "请撰写一篇 2500 字左右的开源项目深度评测，结构要求：",
      "1. 一句话定位：它是什么、解决什么问题、为什么突然火了？",
      "2. 核心特性与架构亮点：拆解它的技术栈、设计巧思（为什么比同类项目轻/快/省）；",
      "3. 快速上手与实测体验：模拟真实部署/调用流程，指出配置门槛与资源占用；",
      "4. 同类横向对比与局限性：与赛道内老牌开源项目或商业产品对比，诚实指出当前短板与许可证（License）风险；",
      "5. 推荐指数与适用人群。",
      ...writingStyle,
    ].join("\n"),
    sort_order: 2,
  },
  {
    name: "AI应用",
    name_en: "AI Applications",
    slug: "ai-apps",
    description: "大模型落地、端侧推理、Agent 工作流与 Token 成本算账",
    description_en: "LLM applications, on-device inference, agent workflows and token economics",
    ai_role:
      "AI 产品架构师与落地顾问，专注大模型应用、端侧推理、Agent 工作流与 Token 经济学。",
    prompt_template: [
      "选题：{{title}}",
      "来源资讯：{{source_title}} ({{source_url}})",
      "核心信息：{{summary}}",
      "",
      "请撰写一篇 2500-3500 字的 AI 应用深度拆解，结构要求：",
      "1. 现象与突破：这次发布/讨论的核心能力边界在哪里？是真护城河还是套壳包装？",
      "2. 技术路径与工作流：拆解其模型选型、上下文管理（Context/RAG/MCP）、端侧或云端推理链路；",
      "3. 成本与 ROI 算账：分析 Token 消耗、算力成本、响应延迟与隐私合规边界；",
      "4. 开发者与创业者如何借力：给出可复用的场景切入点。",
      ...writingStyle,
    ].join("\n"),
    sort_order: 3,
  },
  {
    name: "副业探究",
    name_en: "Indie Hacking & Side Hustles",
    slug: "side-hustle",
    description: "独立开发者、一人公司商业闭环、出海工具站与低成本变现拆解",
    description_en: "Indie hacking, solopreneur business models, micro-SaaS and monetization breakdowns",
    ai_role:
      "独立开发者与一人公司（Solopreneur）商业观察员，擅长从新工具、新趋势中挖掘低成本变现闭环。",
    prompt_template: [
      "选题：{{title}}",
      "线索来源：{{source_title}} ({{source_url}})",
      "背景摘要：{{summary}}",
      "",
      "请围绕该话题撰写一篇 2500 字左右的独立开发/副业拆解文章，结构要求：",
      "1. 机会嗅觉：这个热点背后暴露了哪类人群的什么真实痛点（谁愿意为什么买单）？",
      "2. 商业模式与流量拆解：分析其获客渠道（SEO/工具站/社媒/开源引流）、定价策略与交付成本；",
      "3. MVP 最小可行性方案：如果一个开发者周末花 48 小时切入这个细分需求，应该保留哪 20% 的核心功能？",
      "4. 风险预警：政策合规、平台依赖、同质化内卷与回本周期评估。",
      ...writingStyle,
    ].join("\n"),
    sort_order: 4,
  },
  {
    name: "舆论随笔",
    name_en: "Tech Commentary & Essays",
    slug: "commentary",
    description: "穿透技术狂热与公关辞令，探讨科技争议、行业风向与个体处境",
    description_en: "Sharp, restrained essays on tech controversies, industry shifts and human impact",
    ai_role:
      "犀利、克制的科技人文专栏作家，擅长穿透技术狂热与公关辞令，探讨技术对个体、行业与社会的深层影响。",
    prompt_template: [
      "话题：{{title}}",
      "引子来源：{{source_title}} ({{source_url}})",
      "争议背景：{{summary}}",
      "",
      "请撰写一篇 2500-3500 字的科技评论随笔，结构要求：",
      "1. 切入现场：从一个具体的技术事件或社区争议切入，还原正反双方的核心交锋；",
      "2. 剥离噪音：戳破营销泡沫或情绪化站队，找出背后的利益分配、技术惯性或人性博弈；",
      "3. 历史坐标与多维隐喻：将当下事件放到更大的技术演进周期中审视；",
      "4. 结语：给出克制、有余味的独立判断。行文要求有锋芒、有节奏，拒绝八股套话。",
      ...writingStyle,
    ].join("\n"),
    sort_order: 5,
  },
];

const legacyCategoryNames = [
  "端侧与本地 AI",
  "AI 成本与落地",
  "开源与新工具拆解",
  "开发者工程实践",
  "视觉与创作技术",
  "效率与出海实务",
];

const prisma = new PrismaClient();
try {
  const username = "admin";
  const provided = process.env.ADMIN_PASSWORD;
  const existing = await prisma.adminUser.findUnique({ where: { username }, select: { id: true } });
  if (existing && !provided) {
    console.log("admin account already exists");
  } else {
    const password = provided || randomBytes(12).toString("base64url");
    const salt = randomBytes(16).toString("hex");
    const hash = `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;
    await prisma.adminUser.upsert({
      where: { username },
      update: { password_hash: hash },
      create: { username, password_hash: hash },
    });
    console.log(provided ? "admin password updated" : `admin password: ${password}`);
  }

  if ((await prisma.adminUser.count()) < 1) throw new Error("admin account was not seeded");

  await prisma.articleCategory.deleteMany({
    where: {
      name: { in: legacyCategoryNames },
      articles: { none: {} },
    },
  });

  for (const item of defaultCategories) {
    const found = await prisma.articleCategory.findFirst({
      where: { OR: [{ slug: item.slug }, { name: item.name }] },
      select: { id: true },
    });
    if (found) {
      await prisma.articleCategory.update({
        where: { id: found.id },
        data: item,
      });
    } else {
      await prisma.articleCategory.create({ data: item });
    }
  }
  console.log(`seeded ${defaultCategories.length} article categories`);
} finally {
  await prisma.$disconnect();
}
