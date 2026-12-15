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

const defaultCategories = [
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
