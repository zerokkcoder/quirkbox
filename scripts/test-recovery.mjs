import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { db } from "../src/lib/db.ts";
import { digest } from "../src/features/account/server/auth.ts";
import { hashPassword } from "../src/features/admin/auth.ts";
import { editions } from "../src/features/billing/benefits.ts";
import { proBundle, sandboxMerchant, storeId } from "../src/features/billing/pancake.ts";

const url = new URL(process.env.DATABASE_URL);
assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && sandboxMerchant(), "Requires local MySQL and Waffo Test");
const database = decodeURIComponent(url.pathname.slice(1));
assert.match(database, /^\w+$/);
function run(tool, args, input) {
  const program = process.argv[2] ? join(process.argv[2], tool) : tool;
  const result = spawnSync(program, ["--no-defaults", "--protocol=TCP", "--host=" + url.hostname,
    "--port=" + (url.port || 3306), "--user=" + decodeURIComponent(url.username), ...args, database,
    ...(tool === "mysqldump" ? [input] : [])], {
    input: tool === "mysql" ? input : undefined, encoding: "utf8",
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, MYSQL_PWD: decodeURIComponent(url.password) },
  });
  assert.equal(result.status, 0, tool + " failed: " + (result.error?.code ?? result.stderr.match(/ERROR \d+/)?.[0] ?? "check client and privileges"));
  return result.stdout;
}

function restore(table, where, count) {
  const copy = "drill_" + randomUUID().replaceAll("-", "");
  const dump = run("mysqldump", ["--compact", "--no-create-info", "--skip-triggers", "--skip-lock-tables",
    "--skip-extended-insert", "--set-gtid-purged=OFF", "--no-tablespaces", "--where=" + where], table);
  const prefix = new RegExp("^INSERT INTO `" + table + "` VALUES ", "i");
  const rows = dump.split(/\r?\n/).filter(line => prefix.test(line));
  assert.equal(rows.length, count, table + " dump size");
  const mysql = sql => run("mysql", ["--batch", "--skip-column-names"], sql);
  const source = mysql("SELECT * FROM `" + table + "` WHERE " + where + " ORDER BY 1,2;");
  const restored = mysql("CREATE TEMPORARY TABLE " + copy + " LIKE `" + table + "`;\n" +
    rows.map(row => row.replace(prefix, "INSERT INTO " + copy + " VALUES ")).join("\n") +
    "\nSELECT * FROM " + copy + " ORDER BY 1,2;");
  assert.ok(source && restored === source, table + " restore mismatch");
  console.log("Restored and compared", table, count);
}

const token = randomUUID();
const actorId = randomUUID();
const origin = "http://127.0.0.1:4000";
async function admin(body, status = 200) {
  const response = await fetch(origin + "/api/admin", {
    method: "POST", headers: { origin, "content-type": "application/json", cookie: "sr-admin=" + token },
    body: JSON.stringify(body),
  });
  assert.equal(response.status, status);
  return response.json();
}

const id = randomUUID();
const userId = randomUUID();
const paymentRequestId = randomUUID();
const providerId = "PAY_" + randomUUID().replaceAll("-", "");
const eventType = "order.completed";
const amountMinor = 1900;
const startsAt = new Date(Date.now() - 60000);
const expiresAt = new Date(Date.now() + 600000);
try {
  await db.$transaction(async tx => {
    await tx.adminUser.create({ data: { id: actorId, username: actorId, passwordHash: await hashPassword(randomUUID()),
      superAdmin: true, mustChange: false, sessions: { create: { digest: digest(token), expiresAt } } } });
    await tx.user.create({ data: { id: userId, email: userId + "@example.invalid", termsVersion: "test" } });
    await tx.order.create({ data: { id, userId, environment: "SANDBOX", merchantId: sandboxMerchant(),
      sku: proBundle.sku, benefitSnapshot: editions[0], termsVersion: "test", priceVersion: "test", amountMinor, currency: "USD",
      status: "PAID", billingPeriod: "days30", providerOrderId: "ORD_" + id,
      payments: { create: { paymentRequestId, providerId, status: "SUCCEEDED", periodNumber: 1,
        periodStart: startsAt, periodEnd: expiresAt, events: { create: { eventType, amountMinor,
          eventId: [storeId, eventType, providerId].join(":"), providerStatus: "succeeded", processedAt: startsAt } } } },
      entitlements: { create: proBundle.resources.map(resource => ({ resource, version: proBundle.version, period: "1", startsAt, expiresAt })) },
    } });
  });
  const orders = async query => (await admin({ action: "list", view: "orders", query, page: 0 })).rows;
  const flagged = async () => (await orders("权益缺失")).some(row => row.id === id);
  assert.ok(await flagged());
  const [order] = await orders(providerId);
  assert.equal(order.id, id);
  const [payment] = order.payments;
  assert.ok(payment.activePayment && payment.canReplay);
  const request = { action: "REPLAY_GRANTS", eventId: String(payment.events[0].id), reference: id,
    reason: "恢复演练", requestId: randomUUID(), confirm: "yes" };
  assert.equal((await admin(request)).notice, "replayRestored");
  assert.equal((await admin(request, 409)).error, "replayDuplicate");
  assert.equal((await admin({ ...request, requestId: randomUUID() })).notice, "replayUnchanged");
  assert.ok(!await flagged());
  assert.equal(await db.adminAudit.count({ where: { actorId, reference: id, action: request.action, result: "1" } }), 1);
  console.log("PASS alert, lookup, repair, duplicate, audit and clearance");
  restore("Order", "id='" + id + "'", 1);
  restore("Payment", "orderId='" + id + "'", 1);
  restore("PaymentEvent", "paymentRequestId='" + paymentRequestId + "'", 1);
  restore("Entitlement", "orderId='" + id + "'", 7);
} finally {
  await db.$transaction([
    db.adminAudit.deleteMany({ where: { actorId } }),
    db.authLimit.deleteMany({ where: { key: digest("admin-delivery:" + actorId) } }),
    db.adminUser.deleteMany({ where: { id: actorId } }),
    db.paymentEvent.deleteMany({ where: { paymentRequestId } }),
    db.entitlement.deleteMany({ where: { orderId: id } }),
    db.payment.deleteMany({ where: { paymentRequestId } }),
    db.order.deleteMany({ where: { id } }),
    db.user.deleteMany({ where: { id: userId } }),
  ]);
  await db.$disconnect();
}
