import assert from "node:assert/strict";
import { test } from "node:test";
import { feedbackStatus, feedbackStatusLabels, feedbackStatuses, parseFeedbackInput } from "../src/features/feedback/lib/validation.ts";

test("feedback input trims bounded user content and keeps page context", () => {
  assert.deepEqual(parseFeedbackInput({ kind: "idea", message: "  Add a transcript export  ", contact: "  user@example.com  ", page: "/zh/tools", locale: "zh" }), {
    kind: "idea", message: "Add a transcript export", contact: "user@example.com", page: "/zh/tools", locale: "zh",
  });
  assert.equal(parseFeedbackInput({ kind: "bug", message: "Five!", contact: "", page: "/", locale: "en" })?.contact, null);
});

test("feedback input rejects short messages, bad types and unsafe contact or page values", () => {
  const base = { kind: "bug", message: "Enough detail", contact: "", page: "/tools", locale: "en" };
  for (const value of [
    { ...base, kind: "admin" },
    { ...base, message: "tiny" },
    { ...base, message: "x".repeat(2001) },
    { ...base, contact: "bad\ncontact" },
    { ...base, page: "https://example.com/tools" },
    { ...base, page: "//example.com/tools" },
    { ...base, page: "/tools with spaces" },
    { ...base, locale: "fr" },
    null,
  ]) assert.equal(parseFeedbackInput(value), null);
});

test("admin feedback statuses are finite and fully labelled", () => {
  assert.deepEqual([...feedbackStatuses], ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]);
  for (const status of feedbackStatuses) {
    assert.equal(feedbackStatus(status), status);
    assert(feedbackStatusLabels[status]);
  }
  assert.equal(feedbackStatus("DONE"), null);
});
