import test from "node:test";
import assert from "node:assert/strict";
import { deadline, validate } from "../src/features/countdown-timer-generator/lib/timer.ts";
import { generate, documentHtml } from "../src/features/countdown-timer-generator/lib/generate.ts";

const config = {
  mode: "fixed", date: "2027-01-01T00:00", zone: "Asia/Shanghai", lang: "zh",
  heading: "</script><script>alert(1)</script>", message: "Done", layout: "inline",
  mount: "clock", button: "Open", url: "/event", colors: {}, effect: "none",
};

test("fixed deadlines respect fractional offsets, invalid dates and DST transitions", () => {
  assert.equal(deadline(config.date, config.zone), Date.UTC(2026, 11, 31, 16));
  assert.equal(deadline(config.date, "Asia/Kathmandu"), Date.UTC(2026, 11, 31, 18, 15));
  for (const date of ["2026-02-29T12:00", "2026-03-08T02:30", "2026-11-01T01:30"]) {
    assert.equal(deadline(date, "America/New_York"), null);
  }
});

test("export keeps user text inside script data and rejects unsafe targets", () => {
  const html = documentHtml(config);
  assert.equal(html.match(/<\/script>/g).length, 1);
  assert.ok(html.includes('<div id="clock"></div>'));
  assert.ok(html.includes(String(Date.UTC(2026, 11, 31, 16))));
  assert.ok(generate({ ...config, zone: "local" }).includes('"local":"2027-01-01T00:00"'));
  for (const url of ["javascript:void(0)", "//example.com", "/\\evil", "https://user@host"]) {
    assert.equal(validate({ ...config, url }), "invalidLink");
  }
  assert.throws(() => documentHtml({ ...config, mount: 'a" onclick="x' }));
});

test("personal duration and campaign validation", () => {
  const personal = { ...config, mode: "personal", campaign: "summer", minutes: 1 };
  assert.equal(validate(personal), null);
  assert.equal(validate({ ...personal, campaign: "" }), "invalidDuration");
  for (const minutes of [0, 1.5, 525601]) assert.throws(() => generate({ ...personal, minutes }));
  assert.ok(generate(personal, "test").includes('"preview":"test"'));
  assert.ok(generate(personal).includes('"preview":null'));
});
