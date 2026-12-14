import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/nav/auth";
import { prisma } from "@/lib/nav/db";

function text(value: unknown) {
  return String(value ?? "").trim();
}

function integer(value: unknown) {
  return Number(value) || 0;
}

function toSlug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

async function authorized() {
  return (await isAuthenticated())
    ? null
    : NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export async function GET() {
  const denied = await authorized();
  if (denied) return denied;

  const rows = await prisma.articleCategory.findMany({
    orderBy: [{ sort_order: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      name_en: true,
      slug: true,
      description: true,
      description_en: true,
      ai_role: true,
      prompt_template: true,
      sort_order: true,
      created_at: true,
      updated_at: true,
      _count: { select: { articles: true } },
    },
  });

  return NextResponse.json(
    rows.map(({ _count, prompt_template, ...row }) => ({
      ...row,
      prompt_template: prompt_template ?? "",
      article_count: _count.articles,
    }))
  );
}

export async function POST(request: NextRequest) {
  const denied = await authorized();
  if (denied) return denied;

  const body = (await request.json()) as Record<string, unknown>;
  const name = text(body.name);
  const nameEn = text(body.name_en);
  const slug = toSlug(text(body.slug) || nameEn || name);
  const description = text(body.description);
  const descriptionEn = text(body.description_en);
  const aiRole = text(body.ai_role);
  const promptTemplate = text(body.prompt_template);

  if (!name) return NextResponse.json({ error: "name is required" }, { status: 400 });
  if (
    name.length > 100 ||
    nameEn.length > 100 ||
    description.length > 300 ||
    descriptionEn.length > 300 ||
    aiRole.length > 300 ||
    promptTemplate.length > 10_000
  ) {
    return NextResponse.json({ error: "Field is too long" }, { status: 400 });
  }

  const sortOrder =
    body.sort_order === undefined || body.sort_order === null || body.sort_order === ""
      ? ((await prisma.articleCategory.aggregate({ _max: { sort_order: true } }))._max.sort_order ?? 0) + 1
      : integer(body.sort_order);

  const row = await prisma.articleCategory.create({
    data: {
      name,
      name_en: nameEn,
      slug,
      description,
      description_en: descriptionEn,
      ai_role: aiRole,
      prompt_template: promptTemplate,
      sort_order: sortOrder,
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

  const data: Prisma.ArticleCategoryUpdateManyMutationInput = {};
  if ("name" in body) {
    const name = text(body.name);
    if (!name || name.length > 100) {
      return NextResponse.json({ error: "name is invalid" }, { status: 400 });
    }
    data.name = name;
  }
  if ("name_en" in body) {
    const nameEn = text(body.name_en);
    if (nameEn.length > 100) return NextResponse.json({ error: "name_en is too long" }, { status: 400 });
    data.name_en = nameEn;
  }
  if ("slug" in body) {
    data.slug = toSlug(text(body.slug));
  }
  if ("description" in body) {
    const description = text(body.description);
    if (description.length > 300) {
      return NextResponse.json({ error: "description is too long" }, { status: 400 });
    }
    data.description = description;
  }
  if ("description_en" in body) {
    const descriptionEn = text(body.description_en);
    if (descriptionEn.length > 300) {
      return NextResponse.json({ error: "description_en is too long" }, { status: 400 });
    }
    data.description_en = descriptionEn;
  }
  if ("ai_role" in body) {
    const aiRole = text(body.ai_role);
    if (aiRole.length > 300) return NextResponse.json({ error: "ai_role is too long" }, { status: 400 });
    data.ai_role = aiRole;
  }
  if ("prompt_template" in body) {
    const promptTemplate = text(body.prompt_template);
    if (promptTemplate.length > 10_000) {
      return NextResponse.json({ error: "prompt_template is too long" }, { status: 400 });
    }
    data.prompt_template = promptTemplate;
  }
  if ("sort_order" in body) data.sort_order = integer(body.sort_order);
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  await prisma.articleCategory.updateMany({ where: { id }, data });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const denied = await authorized();
  if (denied) return denied;

  const id = Number(request.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const category = await prisma.articleCategory.findUnique({
    where: { id },
    select: { _count: { select: { articles: true } } },
  });
  if (!category) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (category._count.articles > 0) {
    return NextResponse.json({ error: "Category has articles" }, { status: 409 });
  }

  await prisma.articleCategory.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
