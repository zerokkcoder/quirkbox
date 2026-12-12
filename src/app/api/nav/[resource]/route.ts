import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/nav/auth";
import { clearNavCache, pool } from "@/lib/nav/db";

type Resource = "domains" | "categories" | "links";
const tables: Record<Resource, string> = {
  domains: "nav_domains",
  categories: "nav_categories",
  links: "nav_links",
};
const columns: Record<Resource, string[]> = {
  domains: ["name", "name_en", "slug", "icon", "sort_order"],
  categories: ["domain_id", "name", "name_en", "sort_order"],
  links: [
    "category_id",
    "name",
    "url",
    "description",
    "description_en",
    "details",
    "details_en",
    "sort_order",
    "pinned",
  ],
};
const parentColumns: Partial<Record<Resource, string>> = {
  categories: "domain_id",
  links: "category_id",
};

function parseResource(value: string): Resource | null {
  return value in tables ? (value as Resource) : null;
}

function asFlag(value: unknown) {
  return value === true || value === 1 || value === "1" ? 1 : 0;
}

async function nextSortOrder(resource: Resource, body: Record<string, unknown>) {
  const parent = parentColumns[resource];
  const [rows] = parent
    ? await pool.query(
        `SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM ${tables[resource]} WHERE ${parent} = ?`,
        [body[parent] ?? ""]
      )
    : await pool.query(`SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM ${tables[resource]}`);
  return (rows as { next: number }[])[0]?.next ?? 1;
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

  const [rows] = await pool.query(`SELECT * FROM ${tables[resource]} ORDER BY sort_order, id`);
  return NextResponse.json(rows);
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
  const fields = columns[resource];
  const sortOrder =
    body.sort_order === undefined || body.sort_order === null || body.sort_order === ""
      ? await nextSortOrder(resource, body)
      : body.sort_order;
  const values = fields.map((field) => {
    if (field === "sort_order") return sortOrder;
    if (field === "pinned") return asFlag(body[field]);
    return body[field] ?? "";
  });
  const placeholders = fields.map(() => "?").join(", ");
  const [result] = await pool.query(
    `INSERT INTO ${tables[resource]} (${fields.join(", ")}) VALUES (${placeholders})`,
    values
  );
  await clearNavCache();
  return NextResponse.json({ id: (result as { insertId: number }).insertId }, { status: 201 });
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
  const id = body.id;
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  const fields = columns[resource].filter((field) => field in body);
  if (fields.length === 0) return NextResponse.json({ error: "No fields to update" }, { status: 400 });

  const sets = fields.map((field) => `${field} = ?`).join(", ");
  await pool.query(`UPDATE ${tables[resource]} SET ${sets} WHERE id = ?`, [
    ...fields.map((field) => (field === "pinned" ? asFlag(body[field]) : body[field])),
    id,
  ]);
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

  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  await pool.query(`DELETE FROM ${tables[resource]} WHERE id = ?`, [id]);
  await clearNavCache();
  return NextResponse.json({ ok: true });
}
