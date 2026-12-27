import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { siteConfig } from "../src/config/site.ts";
import { db } from "../src/lib/db.ts";
import { cleanExpired } from "../src/features/account/server/cleanup.ts";
import { digest, emailAddress, issueCode, loginEnabled, session, signOutOthers, verifyCode } from "../src/features/account/server/auth.ts";
import { createGuest, guestToken, claimGuest, consume, accessFor, alreadyUsed, setManualPro } from "../src/features/seo-scan/lib/quota.ts";

test("the server can pause and resume sign-in without rebuilding", t => {
  const original = process.env.LOGIN_ENABLED;
  t.after(() => {
    if (original === undefined) delete process.env.LOGIN_ENABLED;
    else process.env.LOGIN_ENABLED = original;
  });
  delete process.env.LOGIN_ENABLED;
  assert.equal(loginEnabled(), true);
  process.env.LOGIN_ENABLED = "false";
  assert.equal(loginEnabled(), false);
  process.env.LOGIN_ENABLED = "true";
  assert.equal(loginEnabled(), true);
});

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
  const wrongCode = wrong[2] === "000000" ? "111111" : "000000";
  for (let i = 0; i < 5; i++) assert.equal(await verifyCode(wrong[0], wrong[1], wrongCode), null);
  assert.equal(await verifyCode(...wrong), null);

  const first = await challenge(email);
  assert.equal(await issueCode(first[0], ip, false, async () => {}), null);
  const logins = (await Promise.all([verifyCode(...first), verifyCode(...first)])).filter(Boolean);
  assert.equal(logins.length, 1);
  const active = await session(logins[0].token);
  assert.equal(active.user.email, email);
  assert.equal(active.user.termsVersion, siteConfig.termsVersion);
  const owner = { userId: active.userId };
  const second = await session((await verifyCode(...await challenge(other))).token);
  const guest = await createGuest();
  tokens.push(guest);
  const visitor = { token: guestToken(guest) };
  const firstId = randomUUID();
  const concurrent = await Promise.all([consume(visitor, firstId), consume(visitor, firstId)]);
  assert.equal(concurrent.filter(result => result === "duplicate").length, 1);
  assert.equal((await accessFor(visitor)).remaining, 2);
  assert.ok(await alreadyUsed((await accessFor(visitor)).reference, firstId));
  await consume(visitor, randomUUID());
  await Promise.all([claimGuest(owner.userId, guest), claimGuest(owner.userId, guest)]);
  assert.equal((await accessFor(owner)).remaining, 1);
  assert.equal(await consume(visitor, randomUUID()), null);

  // Simulate the resend cooldown elapsing for this test address.
  await db.authLimit.delete({ where: { key: digest("send:" + email) } });
  const anotherLogin = await verifyCode(...await challenge(email));
  const device = await session(anotherLogin.token);
  assert.equal(device.userId, owner.userId);
  assert.equal((await accessFor({ userId: device.userId })).remaining, 1);
  await signOutOthers(active);
  assert.equal(await session(anotherLogin.token), null);
  assert.ok(await session(logins[0].token));
  assert.ok(await db.session.findUnique({ where: { digest: second.digest } }));

  const ids = [randomUUID(), randomUUID()];
  const last = await Promise.all(ids.map(id => consume(owner, id)));
  assert.equal(await consume(owner, ids[last.findIndex(Boolean)]), "duplicate");
  assert.equal(last.filter(Boolean).length, 1);
  assert.equal(await consume(owner, randomUUID()), null);
  const paid = await createGuest();
  tokens.push(paid);
  const proUntil = new Date(Date.now() + 3600000);
  const paidRef = (await accessFor({ token: guestToken(paid) })).reference;
  await db.seoGrant.create({ data: { reference: paidRef, origin: paidRef, expiresAt: proUntil, source: "LEGACY" } });
  await claimGuest(owner.userId, paid);
  await claimGuest(second.userId, paid);
  await assert.rejects(setManualPro(paidRef, proUntil), /Unknown or expired/);
  const proId = randomUUID();
  assert.deepEqual((await consume(owner, proId)).proUntil, proUntil);
  assert.equal(await consume(owner, proId), "duplicate");
  assert.equal((await accessFor({ userId: second.userId })).pro, false);
  assert.equal(await consume({ token: guestToken(paid) }, randomUUID()), null);

  const { reference } = await accessFor(owner);
  const usage = await db.seoUsage.findMany({ where: { reference }, orderBy: { id: "asc" } });
  assert.deepEqual(usage.map(row => row.pro), [false, false, false, true]);
  assert.equal(await db.seoUsage.count({ where: { quota: { userId: second.userId } } }), 0);

  const original = await db.seoGrant.findUniqueOrThrow({ where: { id: usage[3].grantId } });
  assert.equal(original.origin, paidRef);
  assert.equal(original.reference, reference);
  assert.equal(original.source, "LEGACY");
  const renewed = new Date(proUntil.getTime() + 3600000);
  await setManualPro(reference, renewed);
  assert.deepEqual((await accessFor(owner)).proUntil, renewed);
  assert.equal((await consume(owner, randomUUID())).remaining, 0);
  await setManualPro(reference, null);
  assert.equal(await consume(owner, randomUUID()), null);
  assert.equal(await db.seoGrant.count({ where: { reference, revokedAt: { not: null } } }), 2);

  const otherOwner = { userId: second.userId };
  const otherRef = (await accessFor(otherOwner)).reference;
  await setManualPro(otherRef, proUntil);
  assert.equal((await consume(otherOwner, proId)).remaining, 3);
  await setManualPro(otherRef, null);
  assert.equal((await consume(otherOwner, randomUUID())).remaining, 2);

  await setManualPro(reference, renewed);
  const beforeChange = await accessFor(owner);
  const scans = await db.seoUsage.count({ where: { reference } });
  const change = await challenge(changed, "change", active.digest);
  assert.equal(await verifyCode({ ...change[0], binding: second.digest }, change[1], change[2]), null);
  const updated = await verifyCode(...change);
  assert.equal(await session(logins[0].token), null);
  const fresh = await session(updated.token);
  assert.equal(fresh.user.email, changed);
  assert.equal(fresh.userId, owner.userId);
  assert.deepEqual(await accessFor({ userId: fresh.userId }), beforeChange);
  assert.equal(await db.seoUsage.count({ where: { quota: { userId: fresh.userId } } }), scans);
  await db.authLimit.delete({ where: { key: digest("send:" + changed) } });
  await verifyCode(...await challenge(changed, "delete", fresh.digest));
  assert.equal(await session(updated.token), null);
  assert.equal(await accessFor(owner), null);
  assert.equal(await db.seoUsage.count({ where: { reference } }), 0);
  assert.equal(await db.seoGrant.count({ where: { reference } }), 0);
  assert.equal((await accessFor(otherOwner)).remaining, 2);
  assert.equal(await db.seoUsage.count({ where: { reference: otherRef } }), 2);
});

test("cleanup removes only expired records and preserves unexpired grants", async () => {
  const rollback = new Error("roll back cleanup fixtures");
  const past = new Date(0);
  const future = new Date(Date.now() + 3600000);
  const id = randomUUID();
  const key = digest(id);
  const email = id + "@example.invalid";
  try {
    await assert.rejects(db.$transaction(async tx => {
      const user = await tx.user.create({ data: {
        email, termsVersion: "test", quota: { create: {} },
        sessions: { create: { digest: key, expiresAt: future } },
      } });
      await tx.emailCode.create({ data: { email, digest: key, purpose: "login", sentAt: new Date(), expiresAt: future } });
      await tx.authLimit.create({ data: { key, resetAt: future } });
      const guest = await tx.seoQuota.create({ data: { token: key, expiresAt: future } });
      const session = { digest: key };
      const quota = { reference: guest.reference };
      await cleanExpired(tx);
      assert.ok(await tx.session.findUnique({ where: session }));
      assert.ok(await tx.emailCode.findUnique({ where: { email } }));
      assert.ok(await tx.authLimit.findUnique({ where: { key } }));
      assert.ok(await tx.seoQuota.findUnique({ where: quota }));

      await tx.session.update({ where: session, data: { expiresAt: past } });
      await tx.emailCode.update({ where: { email }, data: { expiresAt: past } });
      await tx.authLimit.update({ where: { key }, data: { resetAt: past } });
      await tx.seoQuota.update({ where: quota, data: { expiresAt: past } });
      const grant = await tx.seoGrant.create({ data: {
        ...quota, origin: guest.reference, source: "MANUAL", expiresAt: future,
      } });
      await cleanExpired(tx);
      assert.equal(await tx.session.findUnique({ where: session }), null);
      assert.equal(await tx.emailCode.findUnique({ where: { email } }), null);
      assert.equal(await tx.authLimit.findUnique({ where: { key } }), null);
      assert.ok(await tx.seoQuota.findUnique({ where: quota }));

      await tx.seoGrant.update({ where: { id: grant.id }, data: { revokedAt: new Date() } });
      await cleanExpired(tx);
      assert.equal(await tx.seoQuota.findUnique({ where: quota }), null);
      assert.ok(await tx.seoQuota.findUnique({ where: { userId: user.id } }));
      throw rollback;
    }, { timeout: 20000 }), error => error === rollback);
  } finally {
    await db.$disconnect();
  }
});
