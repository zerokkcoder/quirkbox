import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { hashPassword } from "../src/features/admin/auth.ts";
import { siteConfig } from "../src/config/site.ts";
import { db } from "../src/lib/db.ts";
import { digest, verifyCode } from "../src/features/account/server/auth.ts";
import { expiredSitePlans, siteDomain, sitePlans, verifySite } from "../src/features/billing/sites.ts";
import { parseRules, releaseRules } from "../src/features/billing/release-rules.ts";
import { effects } from "../src/features/effects/catalog.ts";
import { grantsFor, orderFor, ordersFor } from "../src/features/billing/orders.ts";
import { accessFor, billingFor, consume } from "../src/features/seo-scan/lib/quota.ts";
import { proBundle, sandboxMerchant } from "../src/features/billing/pancake.ts";
import { applyPeriod } from "../src/features/billing/fulfillment.ts";
import { editions, lifetime } from "../src/features/billing/benefits.ts";
import { deliverExpiryReminders, expiryMessage, reminderFailure } from "../src/features/billing/expiry.ts";
import { price } from "../src/features/billing/money.ts";

test("release times round-trip across midnight and reject ambiguous paths and invalid dates", () => {
  const rules = { path: "/活动", start: "2030-01-01T00:00", end: "2030-01-01T01:00", utcOffset: 345 };
  const parsed = parseRules(rules);
  assert.equal(parsed.startsAt.toISOString(), "2029-12-31T18:15:00.000Z");
  assert.deepEqual(releaseRules(parsed), rules);
  for (const path of ["//host", "/../admin", "/a?b", "/a%2fb", "folder", "/a/*"]) assert.equal(parseRules({ ...rules, path }), null);
  for (const end of [rules.start, "2030-02-30T12:00", "invalid"]) assert.equal(parseRules({ ...rules, end }), null);
  assert.equal(parseRules({ ...rules, utcOffset: 900 }), null);
});

test("website domains accept public hostnames only", () => {
  assert.equal(siteDomain("https://BÜCHER.de/"), "xn--bcher-kva.de");
  assert.equal(siteDomain("WWW.Example.com."), "www.example.com");
  for (const value of ["localhost", "a.localhost", "127.0.0.1", "[::1]", "*.example.com", "https://a.com/path",
    "user@example.com", "example.com:443", "-bad.example.com", "example.com?x", "a..b"]) {
    assert.equal(siteDomain(value), null);
  }
});

test("expiry mail uses localized order links and retries only temporary SMTP rejections", () => {
  assert.match(expiryMessage("pro-v1", "zh", new Date()).text, /zh\/dashboard\/orders#all-access-v1/);
  assert.match(expiryMessage("business-v1", "en", new Date()).text, /cc\/dashboard\/orders#all-access-v1/);
  assert.equal(reminderFailure({ responseCode: 451 }, 2), "retry");
  assert.equal(reminderFailure({ responseCode: 451 }, 3), "failed");
  assert.equal(reminderFailure({ responseCode: 550 }, 1), "failed");
  assert.equal(reminderFailure(new Error("timeout"), 1), "unconfirmed");
});

test("private orders, scoped payment identifiers and independent licenses", async t => {
  assert.notEqual(process.env.NODE_ENV, "production");
  const merchantId = randomUUID();
  const scope = { environment: "SANDBOX", merchantId };
  const email = merchantId + "@example.invalid";
  const token = randomUUID();
  const expiresAt = new Date(Date.now() + 600000);
  const binding = digest(token);
  const user = await db.user.create({ data: { email, termsVersion: "test", quota: { create: {} },
    sessions: { create: { digest: binding, expiresAt } } } });
  const userId = user.id;
  const adminToken = randomUUID();
  const adminId = randomUUID();
  t.after(async () => {
    const where = { merchantId };
    await db.adminAudit.deleteMany({ where: { actorId: adminId } });
    await db.authLimit.deleteMany({ where: { key: { in: [digest("download:" + userId), digest("admin-delivery:" + adminId), digest("admin-sites:" + adminId)] } } });
    await db.adminUser.deleteMany({ where: { id: adminId } });
    await db.paymentEvent.deleteMany({ where });
    await db.refund.deleteMany({ where });
    await db.dispute.deleteMany({ where });
    await db.entitlement.deleteMany({ where: { order: where } });
    await db.payment.deleteMany({ where });
    await db.order.deleteMany({ where });
    await db.emailCode.deleteMany({ where: { email } });
    await db.user.deleteMany({ where: { id: userId } });
    await db.$disconnect();
  });
  for (const prefix of ["", "/zh"]) {
    const response = await fetch("http://localhost:4000" + prefix + "/dashboard", { headers: { cookie: "sr-session=" + token } });
    assert.equal(response.status, 200);
    const markup = (await response.text()).replace(/<script[\s\S]*?<\/script>/g, "");
    assert.ok(markup.includes(prefix ? "尚未授权" : "Not licensed"));
    assert.ok(markup.includes(prefix ? "SEO 联网扫描" : "Live SEO scans"));
    assert.ok(!markup.includes(prefix ? "已用域名" : "Domains used"));
  }
  await db.adminUser.create({ data: {
    id: adminId, username: merchantId, passwordHash: await hashPassword(randomUUID()), mustChange: false, superAdmin: true,
    sessions: { create: { digest: digest(adminToken), expiresAt } },
  } });
  assert.deepEqual(await grantsFor(userId), []);
  const data = { ...scope, userId, sku: "fixture", termsVersion: "test", priceVersion: "test", amountMinor: 1234, currency: "USD" };
  assert.match(price(data, "en"), /12\.34/);
  assert.match(price({ ...data, currency: "JPY" }, "en"), /1,234/);
  assert.match(price({ ...data, currency: "KWD" }, "en"), /1\.234/);
  const testMerchant = sandboxMerchant();
  if (testMerchant) {
    const startsAt = new Date(Date.now() - 60000);
    const scoped = { ...scope, merchantId: testMerchant };
    const fixture = await db.order.create({ data: { ...data, ...scoped, status: "PAID", sku: proBundle.sku, billingPeriod: "days30", providerOrderId: randomUUID(),
      payments: { create: { status: "SUCCEEDED", periodNumber: 1, periodStart: startsAt, periodEnd: expiresAt } },
      entitlements: { create: { resource: proBundle.resources[0], version: proBundle.version, period: "1", startsAt, expiresAt } },
    }, include: { entitlements: true } });
    const id = fixture.entitlements[0].id;
    const url = "http://localhost:4000/api/billing/downloads/" + id;
    const download = () => fetch(url, { headers: { cookie: "sr-session=" + token } });
    const where = { orderId: fixture.id };
    try {
      assert.equal((await fetch(url)).status, 404);
      assert.equal((await download()).status, 404);
      assert.equal((await grantsFor(userId, fixture.id)).length, 1);
      const winter = effects.find(e => e.slug === "winter");
      const requestFile = (slug = winter.slug, settings = winter.defaults, cookie = token) =>
        fetch("http://localhost:4000/api/billing/downloads", { method: "POST",
          headers: { cookie: "sr-session=" + cookie, origin: "http://localhost:4000", "content-type": "application/json" },
          body: JSON.stringify({ slug, settings }) });
      assert.equal((await requestFile("winter", winter.defaults, "")).status, 401);
      assert.equal((await requestFile()).status, 403);
      assert.equal((await requestFile("../snow")).status, 404);
      assert.equal((await requestFile("winter", { ...winter.defaults, color: "</script>" })).status, 400);
      const paidGrant = await db.entitlement.create({ data: { ...where, resource: "fireworks", version: proBundle.version, period: "1", startsAt, expiresAt } });
      for (const [index, item] of effects.filter(e => e.tier === "pro" && e.slug !== "glass-rain").entries()) {
        if (index % 40 === 0) await db.authLimit.deleteMany({ where: { key: digest("download:" + userId) } });
        const settings = { ...item.defaults, density: 91 };
        if (item.slug === "bunting") {
          assert.equal((await requestFile(item.slug, { ...settings, label: "</script>" })).status, 400);
          settings.label = "生日快乐";
        }
        const file = await requestFile(item.slug, settings);
        assert.equal(file.status, 200, item.slug);
        assert.equal(file.headers.get("cache-control"), "private, no-store");
        const script = await file.text();
        if (settings.label) assert.ok(script.includes(settings.label));
        assert.ok(script.startsWith("/* StarRudder " + item.slug) && script.includes('"density":91'));
      }
      assert.equal((await requestFile("glass-rain")).status, 403);
      await db.payment.updateMany({ where, data: { refundedMinor: data.amountMinor } });
      assert.equal((await requestFile()).status, 403);
      await db.payment.updateMany({ where, data: { refundedMinor: 0 } });
      for (const change of [{ suspended: true }, { suspended: false, expiresAt: startsAt }, { expiresAt, revokedAt: new Date() }]) {
        await db.entitlement.update({ where: { id: paidGrant.id }, data: change });
        assert.equal((await requestFile()).status, 403);
      }
      await db.entitlement.delete({ where: { id: paidGrant.id } });
      const { reference } = await accessFor({ userId });
      const manual = await db.seoGrant.create({ data: { reference, origin: reference, source: "MANUAL", expiresAt: new Date(+expiresAt - 60000) } });
      const seo = await db.entitlement.create({ data: { ...where, resource: "seo-unlimited", version: proBundle.version, period: "1", startsAt, expiresAt } });
      await db.order.update({ where: { id: fixture.id }, data: { checkoutLocale: "zh" } });
      const flag = process.env.EXPIRY_REMINDERS_ENABLED;
      try {
        process.env.EXPIRY_REMINDERS_ENABLED = "false";
        await deliverExpiryReminders();
        assert.equal(await db.expiryReminder.count({ where }), 0);
        process.env.EXPIRY_REMINDERS_ENABLED = "true";
        for (const days of [7, 3, 1]) {
          const end = days === 1 ? expiresAt : new Date(Date.now() + (days - 0.5) * 86400000);
          await db.payment.updateMany({ where, data: { periodEnd: end } });
          await db.entitlement.updateMany({ where, data: { expiresAt: end, suspended: true } });
          await deliverExpiryReminders();
          assert.equal(await db.expiryReminder.count({ where: { ...where, days } }), 0);
          await db.entitlement.updateMany({ where, data: { suspended: false } });
          await Promise.all([deliverExpiryReminders(), deliverExpiryReminders()]);
          assert.equal(await db.expiryReminder.count({ where: { ...where, days, status: "preview", attempts: 1 } }), 1);
        }
        await db.expiryReminder.updateMany({ where: { ...where, days: 1 }, data: { status: "retry", updatedAt: new Date(0) } });
        await deliverExpiryReminders();
        assert.equal(await db.expiryReminder.count({ where: { ...where, days: 1, status: "preview", attempts: 2 } }), 1);
      } finally {
        if (flag === undefined) delete process.env.EXPIRY_REMINDERS_ENABLED;
        else process.env.EXPIRY_REMINDERS_ENABLED = flag;
      }
      const combined = await billingFor(userId);
      assert.deepEqual(combined.sources.map(s => s.source), ["Pro", "MANUAL"]);
      assert.deepEqual(combined.access.proUntil, expiresAt);
      assert.ok(!("sources" in await accessFor({ userId })));
      for (const prefix of ["/zh", ""]) {
        const billing = await fetch("http://localhost:4000" + prefix + "/dashboard/billing", {
          headers: { cookie: "sr-session=" + token }, redirect: "manual",
        });
        assert.equal(billing.status, 200);
        const page = await billing.text();
        assert.ok(page.includes(prefix ? "人工授权" : "Manual grant"));
        assert.ok(page.includes(manual.expiresAt.toISOString()) && page.includes(expiresAt.toISOString()));
        const response = await fetch("http://localhost:4000" + prefix + "/dashboard/licenses", {
          headers: { cookie: "sr-session=" + token }, redirect: "manual",
        });
        assert.equal(response.status, 200);
        assert.match(response.headers.get("cache-control"), /no-store/);
        const html = await response.text();
        assert.ok(html.includes(fixture.id));
        assert.ok(!html.includes("/api/billing/downloads/"));
      }
      await db.entitlement.update({ where: { id: seo.id }, data: { suspended: true } });
      assert.deepEqual((await accessFor({ userId })).proUntil, manual.expiresAt);
      await db.seoGrant.update({ where: { id: manual.id }, data: { revokedAt: new Date() } });
      assert.equal((await accessFor({ userId })).pro, false);
      await db.entitlement.delete({ where: { id: seo.id } });
      const base = "http://localhost:4000";
      const sitesPage = await fetch(base + "/zh/dashboard/sites", { headers: { cookie: "sr-session=" + token } });
      const domainForm = (await sitesPage.text()).split('name="domain"')[1]?.split("</form>")[0];
      assert.match(domainForm ?? "", /<button\b[^>]*type="submit"/);
      const postSite = async (fields, cookie = token) => (await fetch(base + "/api/me/sites", {
        method: "POST", headers: { origin: base, "content-type": "application/json", cookie: "sr-session=" + cookie },
        body: JSON.stringify({ orderId: fixture.id, action: "add", ...fields }),
      })).status;
      const permanentEnd = new Date("9999-12-31T00:00:00Z");
      const permanent = await db.order.create({ data: { ...data, ...scoped, status: "PAID", amountMinor: 1998,
        sku: lifetime.sku, billingPeriod: lifetime.period, benefitSnapshot: lifetime, providerOrderId: randomUUID(),
        payments: { create: { status: "SUCCEEDED", periodNumber: 1, periodStart: startsAt, periodEnd: permanentEnd } },
        entitlements: { create: [...lifetime.resources, lifetime.seo].map(resource => ({
          resource, version: lifetime.version, period: "1", startsAt, expiresAt: permanentEnd })) },
        sites: { createMany: { data: Array.from({ length: 255 }, (_, i) => ({ slot: i + 1, domain: i + ".example.com" })) } },
      } });
      const membership = { orderId: permanent.id };
      try {
        assert.equal(await postSite({ ...membership, domain: "client.example.com" }), 201);
        const [unlimited] = await sitePlans(userId, permanent.id);
        assert.equal(unlimited.limit, null);
        assert.equal(unlimited.sites.at(-1).slot, 256);
        assert.equal(unlimited.effects.length, effects.length);
        assert.equal((await accessFor({ userId })).proUntil.getUTCFullYear(), 9999);
        assert.equal((await requestFile("glass-rain")).status, 200);
        for (const prefix of ["", "/zh"]) {
          const response = await fetch(base + prefix + "/dashboard", { headers: { cookie: "sr-session=" + token } });
          assert.equal(response.status, 200);
          const html = await response.text();
          const markup = html.replace(/<script[\s\S]*?<\/script>/g, "");
          assert.ok(markup.includes(prefix ? "买断授权" : "Lifetime license"));
          assert.ok(markup.includes(prefix ? "已授权" : "Licensed"));
          assert.ok(markup.includes(prefix ? "已包含在买断授权中" : "Included with lifetime access"));
          assert.ok(!markup.includes(prefix ? "已用域名" : "Domains used"));
        }
      } finally {
        await db.entitlement.deleteMany({ where: membership });
        await db.payment.deleteMany({ where: membership });
        await db.order.delete({ where: { id: permanent.id } });
      }
      assert.equal(await postSite({}, randomUUID()), 401);
      assert.equal(await postSite({ domain: "localhost" }), 400);
      const added = await Promise.all(["a.example.com", "b.example.com"].map(domain => postSite({ domain })));
      assert.deepEqual(added.sort(), [201, 409]);
      const [plan] = await sitePlans(userId, fixture.id);
      assert.equal(plan.limit, 1);
      assert.equal(plan.sites.length, 1);
      assert.deepEqual(await sitePlans(randomUUID(), fixture.id), []);
      const site = plan.sites[0];
      const secondToken = randomUUID();
      const second = await db.user.create({ data: {
        email: randomUUID() + "@example.invalid", termsVersion: "test", quota: { create: {} },
        sessions: { create: { digest: digest(secondToken), expiresAt } },
      } });
      try {
        const headers = { cookie: "sr-session=" + secondToken };
        const api = base + "/api/billing/orders/" + fixture.id;
        for (const path of ["/dashboard/sites", "/dashboard/licenses", "/dashboard/orders"]) {
          const page = await fetch(base + path, { headers, redirect: "manual" });
          assert.equal(page.status, 200);
          assert.match(page.headers.get("cache-control"), /no-store/);
          const html = await page.text();
          for (const value of [email, fixture.id, site.key, site.domain]) assert.ok(!html.includes(value), path);
        }
        const remove = { action: "remove", key: site.key };
        assert.equal((await fetch(api, { headers })).status, 404);
        assert.equal(await postSite(remove, secondToken), 404);
        await db.session.update({ where: { digest: digest(secondToken) }, data: { expiresAt: new Date(0) } });
        assert.equal((await fetch(api, { headers })).status, 401);
        assert.equal(await postSite(remove, secondToken), 401);
        assert.equal((await sitePlans(userId, fixture.id))[0].sites[0].key, site.key);
      } finally {
        await db.authLimit.deleteMany({ where: { key: digest("sites:" + second.id) } });
        await db.user.delete({ where: { id: second.id } });
      }
      const publish = { action: "publish", key: site.key, revision: 0, effect: proBundle.resources[0] };
      assert.equal(await postSite(publish), 409);
      assert.equal(await verifySite(site, { resolveTxt: async () => [["starrudder=wrong"]] }), false);
      assert.equal(await verifySite(site, { resolveTxt: async name => {
        assert.equal(name, "_starrudder." + site.domain + ".");
        return [["starrudder=", site.key]];
      } }), true);
      const origin = "https://" + site.domain;
      const endpoint = base + "/api/embed/" + site.key;
      const load = (revision = 0, method = "GET") => fetch(endpoint + (revision ? "?revision=" + revision : ""), {
        method, headers: { origin },
      });
      assert.equal(await postSite({ ...publish, effect: "fireworks" }), 400);
      assert.equal(await postSite(publish), 204);
      const exportedSite = await fetch(base + "/api/billing/downloads", { method: "POST",
        headers: { origin: base, cookie: "sr-session=" + token, "content-type": "application/json" },
        body: JSON.stringify({ site: site.key }) });
      assert.equal(exportedSite.status, 200);
      const standalone = await exportedSite.text();
      assert.ok(standalone.includes("attach(layer)") && !standalone.includes("export default"));
      new Function(standalone);
      assert.equal(await postSite({ action: "enableAnalytics", key: site.key, revision: 1 }), 403);
      assert.equal(await postSite(publish), 409);
      assert.equal((await fetch(endpoint)).status, 404);
      assert.equal((await fetch(endpoint, { headers: { origin: origin + ".example.org" } })).status, 404);
      const config = await load();
      assert.equal(config.headers.get("access-control-allow-origin"), origin);
      assert.match(config.headers.get("cache-control"), /no-store/);
      assert.deepEqual(Object.keys(await config.json()).sort(), ["confirm", "revision", "ttl"]);
      assert.equal((await load(2)).status, 404);
      assert.match(await (await load(1)).text(), /export default host/);
      assert.equal((await load(1, "POST")).status, 204);
      assert.ok((await sitePlans(userId, fixture.id))[0].sites[0].connectedAt);
      assert.equal((await (await load()).json()).confirm, false);
      assert.equal(await postSite({ action: "pause", key: site.key, revision: 1 }), 204);
      assert.equal((await load(1)).status, 404);
      assert.equal(await postSite({ action: "resume", key: site.key, revision: 1 }), 204);
      assert.equal((await load()).status, 200);
      await db.payment.updateMany({ where, data: { refundedMinor: data.amountMinor } });
      assert.equal((await load(1)).status, 404);
      await db.payment.updateMany({ where, data: { refundedMinor: 0 } });
      const rules = { path: "/blog", start: "", end: "", utcOffset: 480 };
      assert.equal(await postSite({ ...publish, revision: 1, rules: { ...rules, end: "2001-01-01T00:00" } }), 400);
      assert.equal(await postSite({ ...publish, revision: 1, rules }), 204);
      assert.equal((await load()).status, 404);
      const loadRules = () => fetch(endpoint + "?rules=1", { headers: { origin } });
      assert.equal((await (await loadRules()).json()).path, "/blog");
      assert.equal(await postSite({ ...publish, revision: 2, rules: { ...rules, start: "2099-01-01T00:00" } }), 204);
      assert.equal((await loadRules()).status, 404);
      assert.equal((await fetch(endpoint + "?rules=1&revision=3", { headers: { origin } })).status, 404);
      for (const prefix of ["/zh", ""]) {
        const overview = await fetch(base + prefix + "/dashboard", { headers: { cookie: "sr-session=" + token } });
        assert.match(overview.headers.get("cache-control"), /no-store/);
        const home = await overview.text();
        assert.ok(home.includes('data-testid="account-quota"'));
        assert.ok(home.includes(prefix ? "将在 24 小时内到期" : "Expires within 24 hours"));
        assert.ok(home.includes(prefix ? "测试订单" : "Test order"));
        assert.ok(home.includes(prefix + "/dashboard/sites"));
        assert.ok(!home.includes(site.key));
        for (const [nav] of home.matchAll(/<(?:aside|dialog)\b[\s\S]*?<\/(?:aside|dialog)>/g)) {
          assert.ok(!nav.includes('href="' + prefix + '/effects"'));
        }
        const page = await fetch(base + prefix + "/dashboard/sites", { headers: { cookie: "sr-session=" + token } });
        assert.match(page.headers.get("cache-control"), /no-store/);
        assert.ok((await page.text()).includes(site.key));
      }
      const manage = (action, fields = {}) => fetch(base + "/api/admin", {
        method: "POST", headers: { origin: base, "content-type": "application/json", cookie: "sr-admin=" + adminToken },
        body: JSON.stringify({ action, reference: site.key, orderId: fixture.id, revision: "3", paused: "false", confirm: "yes",
          reason: "Site support test", requestId: randomUUID(), ...fields }),
      });
      const expiring = await manage("list", { view: "orders", page: 0, query: "7 天内到期" });
      const expiringOrder = (await expiring.json()).rows.find(o => o.id === fixture.id);
      assert.deepEqual(expiringOrder.reminders.map(r => r.days), [7, 3, 1]);
      assert.match(expiringOrder.reminders[0].preview, /zh\/dashboard\/orders#all-access-v1/);
      const listSites = await manage("list", { view: "sites", page: 0, query: fixture.id });
      const [row] = (await listSites.json()).rows;
      assert.equal(row.key, site.key);
      assert.equal(row.order.user.email, email);
      assert.equal((await manage("PAUSE_SITE", { reason: "" })).status, 400);
      assert.equal((await manage("PAUSE_SITE", { orderId: randomUUID() })).status, 409);
      assert.equal((await manage("PAUSE_SITE", { revision: "2" })).status, 409);
      const requestId = randomUUID();
      assert.equal((await manage("PAUSE_SITE", { requestId })).status, 200);
      assert.equal((await manage("RESUME_SITE", { paused: "true", requestId })).status, 409);
      assert.equal((await manage("ROLLBACK_SITE", { paused: "true" })).status, 200);
      assert.equal((await loadRules()).status, 404);
      assert.equal((await manage("RESUME_SITE", { revision: "4", paused: "true" })).status, 200);
      assert.equal((await (await loadRules()).json()).path, "/blog");
      assert.equal((await manage("REMOVE_SITE", { revision: "4" })).status, 400);
      assert.equal((await manage("REMOVE_SITE", { revision: "4", confirm: site.domain })).status, 200);
      const auditRows = await db.adminAudit.findMany({ where: { actorId: adminId, reference: site.key }, orderBy: { id: "asc" } });
      assert.deepEqual(auditRows.map(a => a.action), ["PAUSE_SITE", "ROLLBACK_SITE", "RESUME_SITE", "REMOVE_SITE"]);
      assert.ok(auditRows.every(a => a.result === fixture.id && a.reason === "Site support test"));
      assert.equal(await postSite({ action: "verify", key: site.key }), 404);
      assert.equal((await load()).status, 404);
      await db.order.update({ where: { id: fixture.id }, data: { sku: "business-v1", billingPeriod: "days365" } });
      for (const domain of ["one.example.com", "two.example.com", "three.example.com"]) {
        assert.equal(await postSite({ domain }), 201);
      }
      assert.equal(await postSite({ domain: "four.example.com" }), 409);
      const [business] = await sitePlans(userId, fixture.id);
      const tracked = business.sites[0];
      assert.equal(tracked.analytics, false);
      await verifySite(tracked, { resolveTxt: async () => [["starrudder=" + tracked.key]] });
      assert.equal(await postSite({ ...publish, key: tracked.key }), 204);
      const analytics = action => postSite({ action, key: tracked.key, revision: 1 });
      const tracking = base + "/api/embed/" + tracked.key;
      const headers = { origin: "https://" + tracked.domain };
      const view = (extra = {}) => fetch(tracking + "?revision=1&view=consented", {
        method: "POST", headers: { ...headers, ...extra },
      });
      assert.equal((await view()).status, 404);
      assert.equal(await analytics("enableAnalytics"), 204);
      assert.equal((await (await fetch(tracking, { headers })).json()).analytics, true);
      for (const extra of [{ dnt: "1" }, { "sec-gpc": "1" }, { origin: "https://other.example.com" }]) {
        assert.equal((await view(extra)).status, 404);
      }
      assert.equal((await fetch(tracking + "?revision=1", { method: "POST", headers })).status, 204);
      const totals = () => db.effectDailyView.findMany({ where: { siteKey: tracked.key } });
      assert.deepEqual(await totals(), []);
      const results = await Promise.all([view(), view()]);
      assert.deepEqual(results.map(result => result.status), [204, 204]);
      assert.deepEqual((await totals()).map(row => [row.effect, row.views]), [[publish.effect, 2]]);
      for (const prefix of ["/zh", ""]) {
        const response = await fetch(base + prefix + "/dashboard/analytics", { headers: { cookie: "sr-session=" + token } });
        assert.equal(response.status, 200);
        assert.match(response.headers.get("cache-control"), /no-store/);
        const text = await response.text();
        assert.ok(text.includes(tracked.domain) && text.includes(prefix ? "查看每日展示次数" : "View daily impressions"));
      }
      assert.equal(await analytics("disableAnalytics"), 204);
      assert.equal((await view()).status, 404);
      assert.equal((await totals())[0].views, 2);
      await db.payment.updateMany({ where, data: { periodNumber: 2 } });
      assert.deepEqual(await grantsFor(userId, fixture.id), []);
      await db.payment.updateMany({ where, data: { periodNumber: 1, refundedMinor: data.amountMinor } });
      assert.deepEqual(await grantsFor(userId, fixture.id), []);
      assert.deepEqual(await sitePlans(userId, fixture.id), []);
      assert.equal(await postSite({ domain: "four.example.com" }), 404);
      await db.payment.updateMany({ where, data: { refundedMinor: 0 } });
      await db.entitlement.update({ where: { id }, data: { revokedAt: new Date() } });
      assert.deepEqual(await grantsFor(userId, fixture.id), []);

      const boundary = new Date(Date.now() - 1000);
      await db.payment.updateMany({ where, data: { periodEnd: boundary } });
      await db.entitlement.update({ where: { id }, data: { expiresAt: boundary, revokedAt: null } });
      assert.deepEqual(await expiredSitePlans(randomUUID()), []);
      const ended = await manage("list", { view: "orders", page: 0, query: "已到期" });
      assert.ok((await ended.json()).rows.some(o => o.id === fixture.id));
      const [past] = await expiredSitePlans(userId);
      assert.equal(past.name, "Business");
      assert.equal(past.sites[0].domain, tracked.domain);
      assert.equal(past.sites[0].releases[0].effect, publish.effect);
      assert.equal(await postSite({ action: "pause", key: tracked.key, revision: 1 }), 404);
      const workspace = async path => {
        const response = await fetch(base + path, { headers: { cookie: "sr-session=" + token } });
        assert.equal(response.status, 200);
        assert.match(response.headers.get("cache-control"), /no-store/);
        return response.text();
      };
      for (const prefix of ["", "/zh"]) {
        const page = await workspace(prefix + "/dashboard/sites");
        assert.ok(page.includes(tracked.domain) && !page.includes(tracked.key));
        assert.ok(page.includes(prefix + "/checkout/result?order=" + fixture.id));
        assert.ok(page.includes(prefix ? ">查看买断方案<" : ">View lifetime access<"));
      }
      const expiredHome = await workspace("/zh/dashboard");
      assert.ok(expiredHome.includes(">已过期授权与网站<") && expiredHome.includes("/zh/dashboard/orders#all-access-v1"));
      const moduleUrl = tracking + "?rules=1&revision=1";
      assert.equal((await fetch(tracking, { headers })).status, 404);
      assert.equal((await fetch(moduleUrl, { headers })).status, 404);
      assert.equal((await fetch(moduleUrl, { headers, method: "POST" })).status, 404);
      assert.equal((await download()).status, 404);
      const replacement = await db.payment.create({ data: { ...scoped, ...where, status: "PENDING",
        periodNumber: 2, periodStart: boundary, periodEnd: expiresAt } });
      const replacementGrant = await db.entitlement.create({ data: { ...where, resource: publish.effect, version: proBundle.version,
        period: "2", startsAt: boundary, expiresAt } });
      assert.equal((await fetch(tracking, { headers })).status, 404);
      await db.payment.update({ where: { paymentRequestId: replacement.paymentRequestId }, data: { status: "SUCCEEDED" } });
      assert.deepEqual(await expiredSitePlans(userId), []);
      assert.ok((await workspace("/dashboard/sites")).includes(tracked.key));
      const restored = await fetch(tracking, { headers });
      assert.equal(restored.status, 200);
      assert.equal((await restored.json()).revision, 1);
      assert.equal((await fetch(moduleUrl, { headers })).status, 200);
      assert.equal((await download()).status, 404);
      assert.equal((await grantsFor(userId, fixture.id))[0].id, replacementGrant.id);
      assert.equal((await totals())[0].views, 2);
      await db.entitlement.delete({ where: { id: replacementGrant.id } });
      await db.payment.delete({ where: { paymentRequestId: replacement.paymentRequestId } });
      assert.equal((await fetch(moduleUrl, { headers })).status, 404);
      const repurchase = await db.order.create({ data: { ...data, ...scoped, sku: "business-v1", billingPeriod: "days365",
        benefitSnapshot: editions[1], providerOrderId: randomUUID(),
        payments: { create: { status: "SUCCEEDED", periodNumber: 1, periodStart: new Date(), periodEnd: expiresAt } },
      }, include: { payments: true } });
      const nextOrder = { orderId: repurchase.id };
      try {
        await db.$transaction(async tx => {
          const status = await applyPeriod(tx, repurchase, repurchase.payments[0], true, new Date());
          await tx.order.update({ where: { id: repurchase.id }, data: { status } });
        });
        assert.equal((await fetch(moduleUrl, { headers })).status, 200);
        assert.equal((await totals())[0].views, 2);
        const [renewed] = await sitePlans(userId, repurchase.id);
        assert.equal(renewed.limit, 3);
        assert.deepEqual(renewed.sites.map(s => s.key), [tracked.key]);
        assert.equal(await postSite({ action: "remove", key: tracked.key }), 404);
        assert.equal(await postSite({ action: "remove", key: tracked.key, ...nextOrder }), 204);
        assert.deepEqual(await totals(), []);
      } finally {
        await db.entitlement.deleteMany({ where: nextOrder });
        await db.payment.deleteMany({ where: nextOrder });
        await db.order.delete({ where: { id: repurchase.id } });
      }
    } finally {
      await db.entitlement.deleteMany({ where });
      await db.payment.deleteMany({ where });
      await db.order.delete({ where: { id: fixture.id } });
    }
  }
  const paid = await db.order.create({ data: { ...data, status: "PAID" } });
  const orderId = paid.id;
  const payment = { ...scope, orderId, status: "SUCCEEDED", providerId: randomUUID() };
  await db.payment.create({ data: { ...scope, orderId, status: "FAILED" } });
  const { paymentRequestId } = await db.payment.create({ data: payment });
  const duplicate = { code: "P2002" };
  await assert.rejects(db.payment.create({ data: payment }), duplicate);
  await db.payment.create({ data: { ...payment, providerId: randomUUID() } });
  const event = { ...scope, paymentRequestId, eventId: randomUUID(), eventType: "fixture", providerStatus: "test" };
  await db.paymentEvent.create({ data: event });
  await assert.rejects(db.paymentEvent.create({ data: event }), duplicate);
  await db.paymentEvent.create({ data: { ...event, environment: "LIVE", paymentRequestId: null } });
  const refund = { ...scope, paymentRequestId, amountMinor: 1, operatorId: randomUUID(), reason: "test", refundRequestId: randomUUID() };
  await db.refund.create({ data: refund });
  const caseId = "CHB_" + randomUUID().replaceAll("-", "");
  await db.dispute.create({ data: { ...scope, paymentRequestId, providerId: caseId, amountMinor: 1234, status: "OPEN", respondBy: expiresAt } });
  await db.refund.create({ data: { ...refund, refundRequestId: randomUUID(), status: "FAILED" } });
  await assert.rejects(db.refund.create({ data: refund }), duplicate);
  const originalMerchant = process.env.WAFFO_MERCHANT_ID;
  process.env.WAFFO_MERCHANT_ID = merchantId;
  try {
    const owner = { userId };
    for (const sku of ["pro-v1", "business-v1"]) {
      const startsAt = new Date(Date.now() - 60000);
      const period = await db.order.create({ data: { ...data, sku, status: "PAID",
        providerOrderId: randomUUID(), billingPeriod: sku === "pro-v1" ? "days30" : "days365",
        entitlements: { create: { resource: "seo-unlimited", version: proBundle.version, period: "2", startsAt, expiresAt } } } });
      assert.equal((await accessFor(owner)).pro, false);
      const charge = { ...scope, orderId: period.id, status: "SUCCEEDED", periodStart: startsAt, periodEnd: expiresAt };
      await db.payment.create({ data: { ...charge, periodNumber: 1 } });
      assert.equal((await accessFor(owner)).pro, false);
      const current = await db.payment.create({ data: { ...charge, periodNumber: 2, refundedMinor: data.amountMinor } });
      const where = { paymentRequestId: current.paymentRequestId };
      assert.equal((await accessFor(owner)).pro, false);
      await db.payment.update({ where, data: { refundedMinor: 1, periodEnd: new Date(+expiresAt + 1000) } });
      assert.equal((await accessFor(owner)).pro, false);
      await db.payment.update({ where, data: { periodEnd: expiresAt } });
      assert.deepEqual((await billingFor(userId)).sources, [{ source: sku === "pro-v1" ? "Pro" : "Business", expiresAt }]);
      for (let i = 0; i < 4; i++) {
        const access = await consume(owner, randomUUID());
        assert.equal(access.pro, true);
        assert.equal(access.remaining, 3);
        assert.deepEqual(access.proUntil, expiresAt);
      }
      await db.entitlement.updateMany({ where: { orderId: period.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
      assert.equal((await accessFor(owner)).pro, false);
      await db.entitlement.updateMany({ where: { orderId: period.id }, data: { expiresAt } });
      await db.order.update({ where: { id: period.id }, data: { status: "REFUNDED" } });
      assert.equal((await accessFor(owner)).pro, false);
    }
    assert.equal((await consume(owner, randomUUID())).remaining, 2);
  } finally {
    if (originalMerchant === undefined) delete process.env.WAFFO_MERCHANT_ID;
    else process.env.WAFFO_MERCHANT_ID = originalMerchant;
  }
  const grant = { resource: "glass-rain", version: "0.1.0" };
  await db.entitlement.create({ data: { ...grant, orderId } });
  await assert.rejects(db.entitlement.create({ data: { ...grant, orderId } }), duplicate);
  const past = new Date(Date.now() - 60000);
  for (const [status, extra] of [["FAILED", {}], ["REFUNDED", {}], ["DISPUTED", {}], ["PAID", { expiresAt: past }],
    ["PAID", { startsAt: expiresAt }], ["PAID", { revokedAt: past }], ["PAID", { expiresAt, period: "test" }]]) {
    await db.order.create({ data: { ...data, status, payments: { create: { status: status === "FAILED" ? "FAILED" : "SUCCEEDED" } },
      entitlements: { create: { ...grant, ...extra } } } });
  }
  assert.equal((await grantsFor(userId)).length, 2);
  assert.equal((await grantsFor(userId, orderId)).length, 1);
  assert.deepEqual(await grantsFor(randomUUID(), orderId), []);
  const origin = "http://127.0.0.1:4000";
  const list = async (query, view = "orders") => {
    const response = await fetch(origin + "/api/admin", {
      method: "POST", headers: { origin, "content-type": "application/json", cookie: "sr-admin=" + adminToken },
      body: JSON.stringify({ action: "list", view, query, page: 0 }),
    });
    assert.equal(response.status, 200);
    return response.json();
  };
  const alerts = async () => (await list("", "dashboard")).alerts.orders;
  const before = await alerts();
  const monitor = await db.order.create({ data: { ...data, sku: proBundle.sku, billingPeriod: "days30",
    createdAt: new Date(Date.now() - 31 * 60000), payments: { create: {
      status: "SUCCEEDED", periodNumber: 1, periodStart: past, periodEnd: expiresAt,
    } } }, include: { payments: true } });
  const flagged = async query => (await list(query)).rows.some(row => row.id === monitor.id);
  assert.ok(await flagged("订单积压"));
  await db.order.update({ where: { id: monitor.id }, data: { status: "PAID" } });
  assert.ok(!await flagged("订单积压"));
  const monitorId = monitor.payments[0].paymentRequestId;
  const dispute = await db.dispute.create({ data: { ...scope, providerId: randomUUID(), paymentRequestId: monitorId, held: true, status: "OPEN" } });
  assert.ok(!await flagged("权益缺失"));
  await db.dispute.update({ where: { id: dispute.id }, data: { held: false, decision: "won" } });
  assert.ok(await flagged("权益缺失"));
  const resources = [...proBundle.resources, "seo-unlimited"];
  await db.entitlement.createMany({ data: resources.map(resource => ({ resource, version: proBundle.version, orderId: monitor.id,
    period: resource === "seo-unlimited" ? "2" : "1", startsAt: past, expiresAt })) });
  assert.equal((await alerts()).权益缺失, before.权益缺失 + 1);
  await db.entitlement.updateMany({ where: { orderId: monitor.id, period: "2" }, data: { period: "1" } });
  assert.ok(!await flagged("权益缺失"));
  assert.equal((await alerts()).权益缺失, before.权益缺失);
  await db.entitlement.deleteMany({ where: { orderId: monitor.id } });
  await db.payment.update({ where: { paymentRequestId: monitorId }, data: { refundedMinor: monitor.amountMinor } });
  assert.ok(!await flagged("权益缺失"));
  await db.order.update({ where: { id: monitor.id }, data: { status: "REFUNDED" } });
  await db.paymentEvent.create({ data: { ...event, eventId: randomUUID(), eventType: "reconcile.review", providerStatus: "payment" } });
  await db.paymentEvent.create({ data: { ...event, eventId: randomUUID(), providerStatus: "review" } });
  for (const query of [email, payment.providerId, orderId, "对账差异", "异常通知", caseId, "拒付记录", "待结案", "退款处理中", "退款失败", "近期支付失败", "近期退款失败"]) {
    const row = (await list(query)).rows.find(item => item.id === orderId);
    assert.equal(row.payments.length, 3);
    const disputed = row.payments.find(p => p.paymentRequestId === paymentRequestId);
    assert.equal(disputed.disputes[0].providerId, caseId);
    assert.equal(disputed.disputes[0].respondBy, expiresAt.toISOString());
    assert.equal(disputed.canReplay, false);
    assert.equal(row.statusLabel, "已付款");
  }
  await db.order.update({ where: { id: orderId }, data: { sku: '=fixture,"test"' } });
  await db.paymentEvent.create({ data: { ...event, eventId: randomUUID(), eventType: "reconcile.review", processedAt: new Date() } });
  const reason = "核对差异";
  const exported = await fetch(origin + "/api/admin", {
    method: "POST", headers: { origin, "content-type": "application/json", cookie: "sr-admin=" + adminToken },
    body: JSON.stringify({ action: "EXPORT_REVIEWS", reason }),
  });
  assert.equal(exported.status, 200);
  assert.match(exported.headers.get("cache-control"), /no-store/);
  const { reference, csv } = await exported.json();
  assert.equal(csv.split(orderId).length, 2);
  assert.ok(csv.includes(`"'=fixture,""test"""`) && !csv.includes(email));
  const audit = await db.adminAudit.findFirstOrThrow({ where: { actorId: adminId, reference, reason, action: "EXPORT_REVIEWS" } });
  assert.equal(Number(audit.result), csv.split("\r\n").length - 1);
  await db.order.update({ where: { id: orderId }, data: { sku: data.sku } });
  const other = randomUUID();
  assert.equal(await orderFor(other, orderId), null);
  assert.equal(await orderFor(userId, [orderId]), null);
  assert.deepEqual(await ordersFor(other, 0), []);
  assert.deepEqual(await grantsFor(other), []);
  assert.equal((await orderFor(userId, orderId)).status, "PAID");
  const request = async (id, cookie = token, prefix = "/zh") => {
    const response = await fetch("http://127.0.0.1:4000" + prefix + "/checkout/result?status=PAID&order=" + id,
      { headers: { cookie: "sr-session=" + cookie }, redirect: "manual" });
    assert.match(response.headers.get("cache-control"), /no-store/);
    return response.text();
  };
  for (const prefix of ["/zh", ""]) {
    const html = await request(orderId, token, prefix);
    assert.ok(html.includes("fixture"));
    assert.match(html, prefix ? /原则上不予退款/ : /generally non-refundable/);
    assert.doesNotMatch(html, /申请退款|request a refund/i);
    assert.deepEqual(Array.from(html.matchAll(/href="(mailto:[^"]+\?subject=[^"]+)"/g), m => m[1]),
      ["mailto:" + siteConfig.contact + "?subject=StarRudder%20" + orderId]);
  }
  assert.ok(!(await request(other)).includes("fixture"));
  assert.ok(!(await request(orderId, randomUUID())).includes("fixture"));
  const challenge = { email, binding, purpose: "delete" };
  await db.emailCode.create({ data: { email, purpose: "delete", sentAt: new Date(), expiresAt, digest: digest(token + binding + "123456") } });
  await assert.rejects(verifyCode(challenge, token, "123456"), /unsettled/);
  await db.order.updateMany({ where: { merchantId, status: "DISPUTED" }, data: { status: "REFUNDED" } });
  await assert.rejects(verifyCode(challenge, token, "123456"), /unsettled/);
  await db.entitlement.updateMany({ where: { order: { merchantId }, period: "test" }, data: { revokedAt: new Date() } });
  assert.equal((await grantsFor(userId)).length, 1);
  await assert.rejects(verifyCode(challenge, token, "123456"), /unsettled/);
  await db.refund.update({ where: { refundRequestId: refund.refundRequestId }, data: { status: "FAILED" } });
  await assert.rejects(verifyCode(challenge, token, "123456"), /unsettled/);
  await db.dispute.updateMany({ where: { paymentRequestId }, data: { decision: "won" } });
  await db.refund.update({ where: { refundRequestId: refund.refundRequestId }, data: { status: "PENDING" } });
  await assert.rejects(verifyCode(challenge, token, "123456"), /unsettled/);
  await db.refund.update({ where: { refundRequestId: refund.refundRequestId }, data: { status: "FAILED" } });
  const site = await db.effectSite.create({ data: { orderId, slot: 1, domain: "deletion.example.com",
    releases: { create: { revision: 1, effect: "snow", version: proBundle.version } },
    views: { create: { day: new Date(), effect: "snow" } },
  } });
  assert.equal(await db.effectSite.count({ where: { key: site.key } }), 1);
  assert.deepEqual(await verifyCode(challenge, token, "123456"), { token: null });
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: orderId } })).userId, null);
  assert.equal(await db.payment.count({ where: { paymentRequestId } }), 1);
  assert.equal(await db.effectSite.count({ where: { key: site.key } }), 0);
  assert.equal(await db.effectRelease.count({ where: { siteKey: site.key } }), 0);
  assert.equal(await db.effectDailyView.count({ where: { siteKey: site.key } }), 0);
  assert.deepEqual(await grantsFor(userId), []);
});
