import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { db } from "../src/lib/db.ts";
import { digest, emailAddress, issueCode, session, verifyCode } from "../src/features/account/server/auth.ts";
import { createGuest, guestToken, claimGuest, consume, accessFor } from "../src/features/seo-scan/lib/quota.ts";

test("email challenges, sessions and one-time trial transfer", async t => {
  const ip = randomUUID();
  const emails = Array.from({ length: 6 }, () => randomUUID() + "@example.invalid");
  const [email, other, changed, expired, locked, failed] = emails;
  const tokens = [];
  const limits = ["send-ip:" + ip, ...emails.flatMap(e => ["send:" + e, "hour:" + e])].map(digest);
  t.after(async () => {
    await db.user.deleteMany({ where: { email: { in: emails } } });
    await db.emailCode.deleteMany({ where: { email: { in: emails } } });
    await db.authLimit.deleteMany({ where: { key: { in: limits } } });
    await db.seoQuota.deleteMany({ where: { token: { in: tokens.map(guestToken) } } });
    await db.$disconnect();
  });
  async function challenge(email, purpose = "login", binding = "") {
    const input = { email, purpose, binding };
    let code;
    const token = await issueCode(input, ip, false, async (_, value) => { code = value; });
    assert.ok(token && /^\d{6}$/.test(code));
    return [input, token, code];
  }
  assert.equal(emailAddress("  " + email.toUpperCase()), email);
  assert.equal(emailAddress("a@b.com\nb@b.com"), null);
  await assert.rejects(issueCode({ email: failed, purpose: "login", binding: "" }, ip, false, async () => { throw Error(); }), /delivery/);
  assert.equal(await db.emailCode.count({ where: { email: failed } }), 0);
  const old = await challenge(expired);
  await db.emailCode.update({ where: { email: expired }, data: { expiresAt: new Date(0) } });
  assert.equal(await verifyCode(...old), null);
  const wrong = await challenge(locked);
  for (let i = 0; i < 5; i++) assert.equal(await verifyCode(wrong[0], "invalid", wrong[2]), null);
  assert.equal(await verifyCode(...wrong), null);

  const first = await challenge(email);
  assert.equal(await issueCode(first[0], ip, false, async () => {}), null);
  const logins = (await Promise.all([verifyCode(...first), verifyCode(...first)])).filter(Boolean);
  assert.equal(logins.length, 1);
  const active = await session(logins[0].token);
  assert.equal(active.user.email, email);
  const owner = { userId: active.userId };
  const second = await session((await verifyCode(...await challenge(other))).token);
  const guest = await createGuest();
  tokens.push(guest);
  const visitor = { token: guestToken(guest) };
  await consume(visitor);
  await consume(visitor);
  await Promise.all([claimGuest(owner.userId, guest), claimGuest(owner.userId, guest)]);
  assert.equal((await accessFor(owner)).remaining, 1);
  assert.equal(await consume(visitor), null);
  const last = await Promise.all([consume(owner), consume(owner)]);
  assert.equal(last.filter(Boolean).length, 1);
  assert.equal(await consume(owner), null);
  const paid = await createGuest();
  tokens.push(paid);
  const proUntil = new Date(Date.now() + 3600000);
  await db.seoQuota.update({ where: { token: guestToken(paid) }, data: { proUntil } });
  await claimGuest(owner.userId, paid);
  await claimGuest(second.userId, paid);
  assert.deepEqual((await consume(owner)).proUntil, proUntil);
  assert.equal((await accessFor({ userId: second.userId })).pro, false);
  assert.equal(await consume({ token: guestToken(paid) }), null);

  const { reference } = await accessFor(owner);
  const usage = await db.seoUsage.findMany({ where: { reference }, orderBy: { id: "asc" } });
  assert.deepEqual(usage.map(row => row.pro), [false, false, false, true]);
  assert.equal(await db.seoUsage.count({ where: { quota: { userId: second.userId } } }), 0);

  const change = await challenge(changed, "change", active.digest);
  assert.equal(await verifyCode({ ...change[0], binding: second.digest }, change[1], change[2]), null);
  const updated = await verifyCode(...change);
  assert.equal(await session(logins[0].token), null);
  const fresh = await session(updated.token);
  assert.equal(fresh.user.email, changed);
  assert.equal(fresh.userId, owner.userId);
  await db.authLimit.delete({ where: { key: digest("send:" + changed) } });
  await verifyCode(...await challenge(changed, "delete", fresh.digest));
  assert.equal(await session(updated.token), null);
  assert.equal(await accessFor(owner), null);
  assert.equal(await db.seoUsage.count({ where: { reference } }), 0);
});
