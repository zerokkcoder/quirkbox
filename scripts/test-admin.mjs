import { adminView, views } from "../src/features/admin/views.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db.ts";
import { recordFailure } from "../src/lib/service-failures.ts";
import { digest } from "../src/features/account/server/auth.ts";
import { hashPassword } from "../src/features/admin/auth.ts";
import { timeZoneLabel } from "../src/features/admin/time.ts";

test("admin reload restores only known views", () => {
  for (const view of views) assert.equal(adminView("?view=" + view), view);
  for (const query of ["", "?view=unknown", "?view=__proto__"]) assert.equal(adminView(query), "dashboard");
});

test("admin expiry labels follow the device time zone and the selected date", () => {
  const original = process.env.TZ;
  try {
    process.env.TZ = "Asia/Shanghai";
    assert.match(timeZoneLabel(new Date("2032-01-10")), /UTC\+08:00/);
    process.env.TZ = "America/New_York";
    assert.match(timeZoneLabel(new Date("2032-01-10")), /UTC-05:00/);
    assert.match(timeZoneLabel(new Date("2032-07-10")), /UTC-04:00/);
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
});

test("concurrent service failures increment separate UTC hourly counters", async t => {
  const hour = new Date("2120-01-01T08:00:00Z");
  assert.equal(await db.serviceFailure.count({ where: { hour } }), 0);
  t.after(async () => {
    t.mock.timers.reset();
    await db.serviceFailure.deleteMany({ where: { hour } });
  });
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2120-01-01T08:59:59Z") });
  await Promise.all(["signature", "callback", "embed", "signature"].map(kind => recordFailure(kind)));
  const rows = await db.serviceFailure.findMany({ where: { hour } });
  assert.deepEqual(Object.fromEntries(rows.map(row => [row.kind, row.count])), { signature: 2, callback: 1, embed: 1 });
});

test("independent admin sessions, permission boundaries and audited account operations", async t => {
  const origin = "http://127.0.0.1:4000";
  const username = randomUUID();
  const staff = randomUUID();
  const initial = randomUUID();
  const password = randomUUID();
  const ip = randomUUID();
  const email = randomUUID() + "@example.invalid";
  const userToken = randomUUID();
  const admin = await db.adminUser.create({ data: { username, superAdmin: true, passwordHash: await hashPassword(initial) } });
  t.after(async () => {
    const ids = (await db.adminUser.findMany({ where: { username: { in: [username, staff] } } })).map(a => a.id);
    const keys = ["admin-ip:" + ip, "admin-name:" + username, "admin-name:" + staff, "admin-delivery:" + admin.id, ...ids.map(id => "admin-password:" + id)];
    await db.adminAudit.deleteMany({ where: { actorId: { in: ids } } });
    await db.adminUser.deleteMany({ where: { id: { in: ids } } });
    await db.authLimit.deleteMany({ where: { key: { in: keys.map(digest) } } });
    await db.user.deleteMany({ where: { email } });
    await db.$disconnect();
  });
  const user = await db.user.create({ data: {
    email, termsVersion: "test", quota: { create: {} },
    sessions: { create: { digest: digest(userToken), expiresAt: new Date(Date.now() + 600000) } },
  }, include: { quota: true } });
  const reference = user.quota.reference;
  async function send(cookie, action, fields = {}, status = 200) {
    const res = await fetch(origin + "/api/admin", {
      method: "POST", headers: { cookie, origin, "content-type": "application/json", "x-real-ip": ip },
      body: JSON.stringify({ action, ...fields }),
    });
    assert.equal(res.status, status, action);
    assert.match(res.headers.get("cache-control"), /private, no-store/);
    const data = await res.json();
    assert.ok(!JSON.stringify(data).includes("passwordHash"));
    return { data, cookie: res.headers.get("set-cookie")?.split(";")[0] };
  }
  const filter = { view: "users", query: email, page: 0 };
  await send("sr-session=" + userToken, "list", filter, 401);
  const first = (await send("", "login", { username, password: initial })).cookie;
  assert.ok(first);
  const locked = (await send(first, "list", filter)).data;
  assert.ok(locked.identity.mustChange && !locked.rows);
  await send(first, "SIGN_OUT", { reference }, 403);
  await send(first, "password", { current: initial, password });
  await send(first, "list", filter, 401);
  const root = (await send("", "login", { username, password })).cookie;
  const dashboard = (await send(root, "list", { ...filter, view: "dashboard" })).data;
  assert.deepEqual(Object.keys(dashboard.stats).sort(), ["pro", "scans", "sessions", "users"]);
  assert.equal(dashboard.rows, undefined);
  assert.ok(Number.isInteger(dashboard.alerts.orders.权益缺失));
  assert.ok(dashboard.alerts.failures);
  assert.equal((await send(root, "list", filter)).data.stats, undefined);
  const list = async view => (await send(root, "list", { ...filter, view })).data.rows;
  assert.equal((await list("users"))[0].reference, reference);
  const grant = { reference, grantId: null, expiresAt: new Date(Date.now() + 86400000).toISOString() };
  await send(root, "GRANT", grant);
  await send(root, "GRANT", grant, 409);
  const grantId = (await list("grants"))[0].id;
  await send(root, "REVOKE", { reference, grantId });
  await send(root, "SIGN_OUT", { reference });
  assert.equal(await db.session.count({ where: { userId: user.id } }), 0);
  assert.deepEqual((await db.adminAudit.findMany({ where: { reference }, orderBy: { id: "asc" } })).map(row => row.action),
    ["GRANT", "REVOKE", "SIGN_OUT"]);
  await send(root, "ADD_ADMIN", { username: staff, password: initial });
  const temp = (await send("", "login", { username: staff, password: initial })).cookie;
  await send(temp, "password", { current: initial, password });
  const viewer = (await send("", "login", { username: staff, password })).cookie;
  await send(viewer, "list", filter);
  assert.equal((await send(viewer, "list", { ...filter, view: "dashboard" })).data.alerts, undefined);
  const catalog = async (view, query = "") => (await send(viewer, "list", { view, query, page: 0 })).data.rows;
  const plans = await catalog("plans");
  for (const name of ["免费版", "Pro", "Business"]) assert.ok(plans.some(plan => plan.name === name));
  const operations = ["RESEND_RECEIPT", "EXPORT_REVIEWS", "REPLAY_GRANTS", "HOLD_PERIOD", "RELEASE_PERIOD", "CLOSE_DISPUTE", "EXPORT_EVIDENCE"];
  for (const action of ["SAVE_PLAN", "CHECK_PLAN", "PUBLISH_PLAN", "RECONCILE", "REFUND", ...operations]) await send(viewer, action, {}, 403);
  for (const action of operations) await send(root, action, { reason: "  " }, 400);
  const dispute = { reference: randomUUID(), disputeRef: "CHB_test", requestId: randomUUID(), updatedAt: new Date().toISOString(),
    reason: "审核确认", confirm: "yes" };
  await send(root, "CLOSE_DISPUTE", { ...dispute, decision: "lostRevoked", confirmCase: "CHB_other" }, 400);
  await send(root, "CLOSE_DISPUTE", { ...dispute, decision: "unknown" }, 400);
  await send(root, "EXPORT_EVIDENCE", dispute, 409);
  const free = plans.find(row => row.name === "免费版");
  assert.ok(free.editable && free.plan.amountMinor === 0 && !free.plan.productId);
  const { id, revision, description, benefits, descriptionZh, benefitsZh } = free.plan;
  const freeInput = { id, revision, description, benefits, descriptionZh, benefitsZh, mode: "free" };
  await send(root, "SAVE_PLAN", { ...freeInput, productId: "PROD_1234567890123456789012" }, 400);
  await send(root, "SAVE_PLAN", { ...freeInput, revision: 0 }, 409);
  await send(root, "SAVE_PLAN", { ...freeInput, name: "Fake", amount: "10", period: "days30", productId: "", mode: "local" }, 409);
  await send(root, "SAVE_PLAN", { ...freeInput, id: "", name: "Business", amount: "49", period: "days365", productId: "", mode: "local", seoScans: "5" }, 400);
  const draft = { id: "", revision: "0", name: "Plan-" + randomUUID(), amount: "19.00", period: "days30",
    description: "Test", benefits: "SEO\nEffects", productId: "", mode: "local" };
  await send(root, "SAVE_PLAN", { ...draft, amount: "-1" }, 400);
  await send(root, "SAVE_PLAN", { ...draft, mode: "create", description: "测试内容" }, 400);
  await send(root, "SAVE_PLAN", { ...draft, domains: "-1" }, 400);
  await send(root, "SAVE_PLAN", { ...draft, hosting: "on" }, 400);
  await send(root, "SAVE_PLAN", { ...draft, domains: "3", seoScans: "40", effects: "on", hosting: "on" });
  t.after(async () => { await db.paidPlan.deleteMany({ where: { name: draft.name } }); await db.$disconnect(); });
  const saved = (await catalog("plans", draft.name))[0].plan;
  assert.equal(saved.amountMinor, 1900);
  assert.deepEqual([saved.domains, saved.seoScans, saved.effects, saved.hosting, saved.clientSites], [3, 40, true, true, false]);
  await send(root, "PUBLISH_PLAN", { reference: saved.id, revision: 1, confirm: saved.name }, 409);
  const update = { ...draft, id: saved.id, revision: "1", amount: "25" };
  await send(root, "SAVE_PLAN", update);
  await send(root, "SAVE_PLAN", update, 409);
  assert.equal((await catalog("plans", draft.name))[0].plan.amountMinor, 2500);
  assert.equal((await catalog("effects")).length, 6);
  assert.equal((await catalog("effects", "飘雪"))[0].slug, "snow");
  await send(viewer, "GRANT", grant, 403);
  await send(viewer, "list", { ...filter, view: "admins" }, 403);
  await send(viewer, "list", { ...filter, view: "orders" }, 403);
  await send(viewer, "list", { ...filter, view: "sites" }, 403);
  await send(viewer, "REMOVE_SITE", {}, 403);
  const target = await db.adminUser.findUniqueOrThrow({ where: { username: staff } });
  await send(root, "DISABLE_ADMIN", { reference: target.id });
  await send(viewer, "list", filter, 401);
  await send(root, "ENABLE_ADMIN", { reference: target.id });
  await send(root, "DISABLE_ADMIN", { reference: admin.id }, 409);
  await send(root, "logout");
  await send(root, "list", filter, 401);
});
