import assert from "node:assert/strict";
import test from "node:test";
import { price } from "../src/features/billing/money.ts";
import { paidSeoPeriod } from "../src/features/billing/orders.ts";

// Node's test runner isolates this file from the database-backed suites.
process.env.WAFFO_STORE_ID = "STO_14zmvV0Fbo5KTNi9GOo3DJ";
const { cents, sandboxMerchant } = await import("../src/features/billing/pancake.ts");
const { applyPeriod } = await import("../src/features/billing/subscription.ts");

test("USD prices retain cents and reject invalid or overflowing amounts", () => {
  for (const [input, expected] of [["19", 1900], ["49.00", 4900], ["0.01", 1], ["1.1", 110], ["42949672.95", 4294967295]]) {
    assert.equal(cents(input), expected);
  }
  for (const input of ["0", "-1", 1, "12.345", "1e3", "42949672.96", " 12", "NaN"]) assert.equal(cents(input), null);
  assert.match(price({ currency: "USD", amountMinor: 1901 }, "zh"), /19\.01/);
});

test("production disables Test checkout even with a configured Test merchant", () => {
  Object.assign(process.env, { NODE_ENV: "test", WAFFO_ENV: "test", WAFFO_MERCHANT_ID: "MER_1234567890123456789012" });
  assert.equal(sandboxMerchant(), process.env.WAFFO_MERCHANT_ID);
  process.env.NODE_ENV = "production";
  assert.equal(sandboxMerchant(), null);
});

test("recurring grants require a successful charge and a complete period, and respect dispute decisions", async () => {
  const now = new Date("2028-02-29T00:00:00Z");
  const periodEnd = new Date("2028-03-29T00:00:00Z");
  const order = { id: "fixture", status: "PENDING", amountMinor: 1900 };
  const payment = { status: "SUCCEEDED", periodNumber: 2, orderId: order.id, paymentRequestId: "second",
    periodStart: now, periodEnd, refundedMinor: 0 };
  const cases = [];
  const grants = [];
  const tx = {
    dispute: { findMany: ({ where }) => {
      assert.equal(where.paymentRequestId, payment.paymentRequestId);
      return cases;
    } },
    entitlement: { createMany: ({ data, skipDuplicates }) => {
      assert.equal(skipDuplicates, true);
      grants.push(...data);
    } },
  };
  for (const change of [{ status: "PENDING" }, { status: "FAILED" }, { periodStart: null }, { periodEnd: null }]) {
    assert.equal(await applyPeriod(tx, order, { ...payment, ...change }, true, now), "PENDING");
  }
  assert.equal(await applyPeriod(tx, order, payment, false, now), "PENDING");
  assert.equal(grants.length, 0);
  cases.push({ held: true });
  assert.equal(await applyPeriod(tx, order, { ...payment, refundedMinor: 1 }, true, now), "PAID");
  assert.equal(new Set(grants.map(g => g.resource)).size, 7);
  assert.ok(grants.every(g => g.period === "2" && g.startsAt === now && g.expiresAt === periodEnd && g.suspended));
  assert.ok(grants.some(g => g.resource === "seo-unlimited"));
  assert.deepEqual(paidSeoPeriod(now), { resource: "seo-unlimited", period: { notIn: ["once", ""] },
    revokedAt: null, suspended: false, startsAt: { lte: now }, expiresAt: { gt: now } });
  cases.push({ decision: "lostRevoked" });
  await applyPeriod(tx, order, payment, true, now);
  assert.equal(grants.length, 7);
});

test("full refunds revoke only the refunded period and preserve independent grants", async () => {
  const now = new Date("2028-03-01T00:00:00Z");
  const order = { id: "fixture", status: "PAID", amountMinor: 4900 };
  for (const remaining of [0, 1]) {
    const tx = { entitlement: {
      updateMany: ({ where, data }) => {
        assert.deepEqual(where, { orderId: order.id, period: "1", revokedAt: null });
        assert.deepEqual(data, { revokedAt: now });
      },
      count: ({ where }) => {
        assert.deepEqual(where, { orderId: order.id, revokedAt: null, expiresAt: { gt: now } });
        return remaining;
      },
    } };
    assert.equal(await applyPeriod(tx, order, { periodNumber: 1, refundedMinor: 4900 }, true, now), remaining ? "PAID" : "REFUNDED");
  }
});
