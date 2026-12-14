import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { listLatestPublishRecords } from "@/features/publishing/lib/records";
import { isAuthenticated } from "@/lib/nav/auth";
import { prisma } from "@/lib/nav/db";

const STATUSES = new Set(["draft", "published"]);
const PAGE_SIZE = 20;
const MAX_TITLE = 300;
const MAX_SUMMARY = 500;
const MAX_CONTENT = 200_000;
const MAX_SLUG = 200;
const MAX_URL = 1000;

function text(value: unknown) {
  return String(value ?? "").trim();
}

function limit(value: string, max: number) {
  return text(value).slice(0, max);
}

function parseStatus(value: unknown) {
  const status = text(value);
  return STATUSES.has(status) ? status : null;
}

/** `null` = no category, `undefined` = invalid input. */
function parseCategory(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

function parseSourceUrl(value: unknown) {
  const raw = text(value);
  if (!raw) return "";
  if (raw.length > MAX_URL) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

async function authorized() {
  return (await isAuthenticated())
    ? null
    : NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

async function categoryExists(id: number) {
  return Boolean(
    await prisma.articleCategory.findUnique({ where: { id }, select: { id: true } })
  );
}

export async function GET(request: NextRequest) {
  const denied = await authorized();
  if (denied) return denied;

  const id = Number(request.nextUrl.searchParams.get("id"));
  if (Number.isInteger(id) && id > 0) {
    const article = await prisma.article.findUnique({
      where: { id },
      include: { category: { select: { id: true, name: true, name_en: true } } },
    });
    if (!article) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ ...article, content_en: article.content_en ?? "" });
  }

  const status = parseStatus(request.nextUrl.searchParams.get("status"));
  const query = text(request.nextUrl.searchParams.get("q")).slice(0, 100);
  const categoryParam = request.nextUrl.searchParams.get("category_id");
  const categoryId = Number(categoryParam);
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page")) || 1);

  const where: Prisma.ArticleWhereInput = {};
  if (status) where.status = status;
  if (query) {
    where.OR = [{ title: { contains: query } }, { title_en: { contains: query } }];
  }
  if (categoryParam === "none") where.category_id = null;
  else if (Number.isInteger(categoryId) && categoryId > 0) where.category_id = categoryId;

  const [items, total] = await Promise.all([
    prisma.article.findMany({
      where,
      orderBy: [{ updated_at: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        slug: true,
        title: true,
        title_en: true,
        summary: true,
        summary_en: true,
        status: true,
        category_id: true,
        source_name: true,
        source_title: true,
        source_url: true,
        source_score: true,
        created_at: true,
        updated_at: true,
        published_at: true,
        category: { select: { id: true, name: true, name_en: true } },
      },
    }),
    prisma.article.count({ where }),
  ]);

  const latestPublishes = await listLatestPublishRecords(items.map((item) => item.id));
  return NextResponse.json({
    items: items.map((item) => ({
      ...item,
      publishPlatforms: latestPublishes.get(item.id) ?? [],
    })),
    total,
    page,
    pageSize: PAGE_SIZE,
  });
}

export async function POST(request: NextRequest) {
  const denied = await authorized();
  if (denied) return denied;

  const body = (await request.json()) as Record<string, unknown>;
  const slug = limit(String(body.slug ?? ""), MAX_SLUG);
  const title = limit(String(body.title ?? ""), MAX_TITLE);
  const titleEn = limit(String(body.title_en ?? ""), MAX_TITLE);
  const summary = limit(String(body.summary ?? ""), MAX_SUMMARY);
  const summaryEn = limit(String(body.summary_en ?? ""), MAX_SUMMARY);
  const content = String(body.content ?? "").slice(0, MAX_CONTENT);
  const contentEn = String(body.content_en ?? "").slice(0, MAX_CONTENT);
  const status =
    body.status === undefined || body.status === ""
      ? "draft"
      : parseStatus(body.status);
  const categoryId = parseCategory(body.category_id);
  const sourceUrl = parseSourceUrl(body.source_url);

  if (!status) return NextResponse.json({ error: "status is invalid" }, { status: 400 });
  if (!title) return NextResponse.json({ error: "title is required" }, { status: 400 });
  if (categoryId === undefined) {
    return NextResponse.json({ error: "category_id is invalid" }, { status: 400 });
  }
  if (categoryId !== null && !(await categoryExists(categoryId))) {
    return NextResponse.json({ error: "Category not found" }, { status: 400 });
  }
  if (sourceUrl === null) {
    return NextResponse.json({ error: "source_url is invalid" }, { status: 400 });
  }

  const row = await prisma.article.create({
    data: {
      slug,
      title,
      title_en: titleEn,
      summary,
      summary_en: summaryEn,
      content,
      content_en: contentEn,
      status,
      category_id: categoryId,
      source_name: text(body.source_name).slice(0, 50),
      source_title: text(body.source_title).slice(0, MAX_TITLE),
      source_url: sourceUrl,
      source_score: Number(body.source_score) || 0,
      published_at: status === "published" ? new Date() : null,
    },
    select: { id: true },
  });

  return NextResponse.json({ id: row.id }, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const denied = await authorized();
  if (denied) return denied;

  const body = (await request.json()) as Record<string, unknown>;
  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const data: Prisma.ArticleUncheckedUpdateManyInput = {};

  if ("slug" in body) {
    data.slug = limit(String(body.slug ?? ""), MAX_SLUG);
  }
  if ("title" in body) {
    const title = limit(String(body.title ?? ""), MAX_TITLE);
    if (!title) return NextResponse.json({ error: "title is invalid" }, { status: 400 });
    data.title = title;
  }
  if ("title_en" in body) {
    data.title_en = limit(String(body.title_en ?? ""), MAX_TITLE);
  }
  if ("summary" in body) {
    data.summary = limit(String(body.summary ?? ""), MAX_SUMMARY);
  }
  if ("summary_en" in body) {
    data.summary_en = limit(String(body.summary_en ?? ""), MAX_SUMMARY);
  }
  if ("content" in body) {
    data.content = String(body.content ?? "").slice(0, MAX_CONTENT);
  }
  if ("content_en" in body) {
    data.content_en = String(body.content_en ?? "").slice(0, MAX_CONTENT);
  }
  if ("category_id" in body) {
    const categoryId = parseCategory(body.category_id);
    if (categoryId === undefined) {
      return NextResponse.json({ error: "category_id is invalid" }, { status: 400 });
    }
    if (categoryId !== null && !(await categoryExists(categoryId))) {
      return NextResponse.json({ error: "Category not found" }, { status: 400 });
    }
    data.category_id = categoryId;
  }
  if ("status" in body) {
    const status = parseStatus(body.status);
    if (!status) return NextResponse.json({ error: "status is invalid" }, { status: 400 });
    const current = await prisma.article.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!current) return NextResponse.json({ error: "Not found" }, { status: 404 });
    data.status = status;
    if (status !== current.status) {
      data.published_at = status === "published" ? new Date() : null;
    }
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  const result = await prisma.article.updateMany({ where: { id }, data });
  if (result.count === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const denied = await authorized();
  if (denied) return denied;

  const id = Number(request.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  await prisma.article.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
