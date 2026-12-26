import { randomUUID, createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

export const trialLimit = 3;
const identifier = (token: string) => createHash("sha256").update(token).digest("hex");

// shortcut: SQLite on one persistent host, migrate to the account database before multi-host deployment.
export function openQuota(path: string) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS seo_trials (
      token TEXT PRIMARY KEY, reference TEXT UNIQUE NOT NULL, used INTEGER NOT NULL DEFAULT 0,
      expires INTEGER NOT NULL, pro_until INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS trial_expiry ON seo_trials(expires);`);
  const read = db.prepare("SELECT reference, used, pro_until FROM seo_trials WHERE token=? AND expires>?");
  const spend = db.prepare(`UPDATE seo_trials SET used=used+1
    WHERE token=? AND expires>? AND used<? AND pro_until<=? RETURNING used`);
  function status(token: string) {
    const now = Date.now();
    const row = read.get(identifier(token), now);
    if (!row) return null;
    return { reference: String(row.reference), remaining: trialLimit - Number(row.used), pro: Number(row.pro_until) > now };
  }
  function issue() {
    const token = randomUUID();
    db.prepare("DELETE FROM seo_trials WHERE expires<=?").run(Date.now());
    db.prepare("INSERT INTO seo_trials(token,reference,expires) VALUES(?,?,?)")
      .run(identifier(token), randomUUID(), Date.now() + 365 * 86400000);
    return token;
  }
  function consume(token: string) {
    const now = Date.now();
    const changed = spend.get(identifier(token), now, trialLimit, now);
    const current = status(token);
    return changed || current?.pro ? current : null;
  }
  function setExpiry(reference: string, until: number) {
    return db.prepare("UPDATE seo_trials SET pro_until=? WHERE reference=? AND expires>?")
      .run(until, reference, Date.now()).changes === 1;
  }
  return { issue, status, consume, setExpiry, close: () => db.close() };
}

let ledger: ReturnType<typeof openQuota> | undefined;
export function quota() {
  return ledger ??= openQuota(process.env.SEO_SCAN_DB || resolve("data", "seo-trials.sqlite"));
}
