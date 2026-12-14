import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/nav/auth";
import { clearNavCache, prisma } from "@/lib/nav/db";

type Resource = "domains" | "categories" | "links";
const resources: Record<Resource, true> = {
  domains: true,
  categories: true,
  links: true,
};

function parseResource(value: string): Resource | null {
  return Object.hasOwn(resources, value) ? (value as Resource) : null;
}

function text(value: unknown) {
  return String(value ?? "");
}

function flag(value: unknown) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function integer(value: unknown) {
  return Number(value) || 0;
}

async function nextSortOrder(resource: Resource, body: Record<string, unknown>) {
  if (resource === "domains") {
    const { _max } = await prisma.navDomain.aggregate({ _max: { sort_order: true } });
    return (_max.sort_order ?? 0) + 1;
  }
  if (resource === "categories") {
    const { _max } = await prisma.navCategory.aggregate({
      where: { domain_id: integer(body.domain_id) },
      _max: { sort_order: true },
    });
    return (_max.sort_order ?? 0) + 1;
  }
  const { _max } = await prisma.navLink.aggregate({
    where: { category_id: integer(body.category_id) },
    _max: { sort_order: true },
  });
  return (_max.sort_order ?? 0) + 1;
}

async function createRow(resource: Resource, body: Record<string, unknown>, sort_order: number) {
  if (resource === "domains") {
    const row = await prisma.navDomain.create({
      data: {
        name: text(body.name),
        name_en: text(body.name_en),
        slug: text(body.slug),
        icon: text(body.icon),
        sort_order,
      },
      select: { id: true },
    });
    return row.id;
  }
  if (resource === "categories") {
    const row = await prisma.navCategory.create({
      data: {
        domain_id: integer(body.domain_id),
        name: text(body.name),
        name_en: text(body.name_en),
        sort_order,
      },
      select: { id: true },
    });
    return row.id;
  }
  const row = await prisma.navLink.create({
    data: {
      category_id: integer(body.category_id),
      name: text(body.name),
      url: text(body.url),
      description: text(body.description),
      description_en: text(body.description_en),
      details: text(body.details),
      details_en: text(body.details_en),
      sort_order,
      pinned: flag(body.pinned),
    },
    select: { id: true },
  });
  return row.id;
}

async function updateRow(resource: Resource, id: number, body: Record<string, unknown>) {
  if (resource === "domains") {
    const data = {
      ...("name" in body ? { name: text(body.name) } : {}),
      ...("name_en" in body ? { name_en: text(body.name_en) } : {}),
      ...("slug" in body ? { slug: text(body.slug) } : {}),
      ...("icon" in body ? { icon: text(body.icon) } : {}),
      ...("sort_order" in body ? { sort_order: integer(body.sort_order) } : {}),
    };
    if (Object.keys(data).length === 0) return false;
    await prisma.navDomain.updateMany({ where: { id }, data });
    return true;
  }
  if (resource === "categories") {
    const data = {
      ...("domain_id" in body ? { domain_id: integer(body.domain_id) } : {}),
      ...("name" in body ? { name: text(body.name) } : {}),
      ...("name_en" in body ? { name_en: text(body.name_en) } : {}),
      ...("sort_order" in body ? { sort_order: integer(body.sort_order) } : {}),
    };
    if (Object.keys(data).length === 0) return false;
    await prisma.navCategory.updateMany({ where: { id }, data });
    return true;
  }
  const data = {
    ...("category_id" in body ? { category_id: integer(body.category_id) } : {}),
    ...("name" in body ? { name: text(body.name) } : {}),
    ...("url" in body ? { url: text(body.url) } : {}),
    ...("description" in body ? { description: text(body.description) } : {}),
    ...("description_en" in body ? { description_en: text(body.description_en) } : {}),
    ...("details" in body ? { details: text(body.details) } : {}),
    ...("details_en" in body ? { details_en: text(body.details_en) } : {}),
    ...("sort_order" in body ? { sort_order: integer(body.sort_order) } : {}),
    ...("pinned" in body ? { pinned: flag(body.pinned) } : {}),
  };
  if (Object.keys(data).length === 0) return false;
  await prisma.navLink.updateMany({ where: { id }, data });
  return true;
}

async function authorized() {
  return (await isAuthenticated())
    ? null
    : NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ resource: string }> }
) {
  const denied = await authorized();
  if (denied) return denied;

  const resource = parseResource((await params).resource);
  if (!resource) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const orderBy = [{ sort_order: "asc" as const }, { id: "asc" as const }];
  if (resource === "domains") {
    return NextResponse.json(await prisma.navDomain.findMany({ orderBy }));
  }
  if (resource === "categories") {
    return NextResponse.json(await prisma.navCategory.findMany({ orderBy }));
  }
  const links = await prisma.navLink.findMany({ orderBy });
  return NextResponse.json(links.map((link) => ({ ...link, pinned: link.pinned ? 1 : 0 })));
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ resource: string }> }
) {
  const denied = await authorized();
  if (denied) return denied;

  const resource = parseResource((await params).resource);
  if (!resource) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = (await request.json()) as Record<string, unknown>;
  const sort_order =
    body.sort_order === undefined || body.sort_order === null || body.sort_order === ""
      ? await nextSortOrder(resource, body)
      : integer(body.sort_order);
  const id = await createRow(resource, body, sort_order);
  await clearNavCache();
  return NextResponse.json({ id }, { status: 201 });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ resource: string }> }
) {
  const denied = await authorized();
  if (denied) return denied;

  const resource = parseResource((await params).resource);
  if (!resource) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = (await request.json()) as Record<string, unknown>;
  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }
  if (!(await updateRow(resource, id, body))) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }
  await clearNavCache();
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ resource: string }> }
) {
  const denied = await authorized();
  if (denied) return denied;

  const resource = parseResource((await params).resource);
  if (!resource) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const id = Number(request.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const where = { id };
  if (resource === "domains") await prisma.navDomain.deleteMany({ where });
  else if (resource === "categories") await prisma.navCategory.deleteMany({ where });
  else await prisma.navLink.deleteMany({ where });
  await clearNavCache();
  return NextResponse.json({ ok: true });
}
