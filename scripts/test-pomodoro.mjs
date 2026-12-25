import test from "node:test";
import assert from "node:assert/strict";
import { defaults, initial, left, restore, update } from "../src/features/pomodoro-timer/lib/timer.ts";

test("pause, reload and resume preserve milliseconds and the original duration", () => {
  const running = update(initial, "toggle", 1000);
  const paused = update(running, "toggle", 2345);
  const saved = restore(JSON.stringify(paused));
  assert.equal(left(saved, 50000), 1500000 - 1345);
  const changed = update(saved, { ...defaults, focus: 10 }, 50000);
  assert.equal(update(changed, "reset", 50000).duration, 10);
  const resumed = update(changed, "toggle", 50000);
  const done = update(resumed, "sync", resumed.end + 90000);
  assert.equal(done.minutes, 25);
  assert.equal(done.end, 0);
  assert.deepEqual(update(restore(JSON.stringify(done)), "sync", resumed.end + 90001), done);
});

test("only completed focus sessions count and every fourth earns a long break", () => {
  let t = initial;
  for (let i = 1; i <= 4; i++) {
    t = update(t, "toggle", i * 2000000);
    t = update(t, "sync", t.end);
    assert.equal(t.mode, i === 4 ? "long" : "short");
    assert.equal(t.count, i);
    t = update(t, "skip", i * 2000000 + 1500001);
  }
  assert.equal(t.round, 0);
  assert.equal(update(t, "skip", 10000000).count, 4);
});

test("credit the local end date even after sleeping past midnight", () => {
  const start = new Date(2026, 4, 1, 23, 30).getTime();
  const running = update(initial, "toggle", start);
  const done = update(running, "sync", start + 3600000);
  assert.equal(done.day, new Date(start).toDateString());
  const next = update(update(done, "focus", start + 3600000), "toggle", start + 3600000);
  assert.equal(update(next, "sync", next.end).count, 1);
});

test("invalid storage falls back to safe defaults", () => {
  for (const raw of ["{", "null", JSON.stringify({ ...initial, mode: "other" }),
    JSON.stringify({ ...initial, settings: { ...defaults, interval: 100000 } })]) {
    assert.equal(restore(raw), initial);
  }
});
