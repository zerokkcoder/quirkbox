import { readFile } from "node:fs/promises";
import type { NextRequest } from "next/server";
import { allow, session } from "@/features/account/server/auth";
import { billingOrigin, readBody } from "@/features/billing/body";
import { grantsFor } from "@/features/billing/orders";
import { grantedEffects, sitePlans } from "@/features/billing/sites";
import { effects } from "@/features/effects/catalog";
import { effectScript, validSettings } from "@/features/effects/export";

export async function POST(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  const fail = (status: number) => new Response(null, { headers, status });
  if (!billingOrigin(request)) return fail(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return fail(415);
  try {
    const active = await session(request.cookies.get("sr-session")?.value);
    if (!active) return fail(401);
    if (!await allow("download:" + active.userId, 60, 60)) return fail(429);
    const raw = await readBody(request, 1024);
    if (raw === null) return fail(413);
    const body = JSON.parse(raw);
    if (typeof body?.site === "string" && Object.keys(body).length === 1) {
      const plans = await sitePlans(active.userId);
      const plan = plans.find(p => p.sites.some(s => s.key === body.site && s.verifiedAt));
      const release = plan?.sites.find(s => s.key === body.site)?.releases[0];
      if (!plan || !release || !plan.effects.includes(release.effect)) return fail(404);
      const item = effects.find(e => e.slug === release.effect && e.version === release.version);
      if (!item) return fail(404);
      const renderer = await readFile(`build/hosted/${item.slug}-${item.version}.mjs`, "utf8");
      const code = `(() => {
${renderer.replace("export default host =>", "const attach = host =>")}
const layer = document.createElement("div");
layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483000";
layer.dataset.loveNote = document.currentScript.dataset.loveNote?.slice(0, 16) ?? "";
layer.dataset.scramble = document.currentScript.dataset.scramble?.slice(0, 16) ?? "";
layer.dataset.bunting = document.currentScript.dataset.bunting ?? "";
document.body.append(layer);
document.currentScript.starRudderEffect = attach(layer);
})();`;
      return new Response(code, { headers: { ...headers, "Content-Type": "text/javascript",
        "Content-Disposition": `attachment; filename="${item.slug}-site.js"` } });
    }
    if (!validSettings(body?.settings, body?.slug) || Object.keys(body).length !== 2) return fail(400);
    const item = effects.find(e => e.slug === body.slug && e.tier === "pro");
    if (!item) return fail(404);
    const grants = await grantsFor(active.userId);
    if (!grants.some(g => g.version === item.version && grantedEffects(g).includes(item.slug))) return fail(403);
    const source = await readFile(`build/paid/${item.slug}.js`, "utf8");
    return new Response(effectScript(item, source, body.settings, "pro"), {
      headers: { ...headers, "Content-Type": "text/javascript", "Content-Disposition": `attachment; filename="${item.slug}.js"` },
    });
  } catch (error) {
    return fail(error instanceof SyntaxError ? 400 : 503);
  }
}
