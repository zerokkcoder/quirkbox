import assert from "node:assert/strict";
import test from "node:test";
import { isTableSeparator, splitTableRow, tableAlignments } from "./markdown-table.ts";

test("splitTableRow handles leading/trailing pipes and escaped pipes", () => {
  assert.deepEqual(splitTableRow("| a | b |"), ["a", "b"]);
  assert.deepEqual(splitTableRow("a | b"), ["a", "b"]);
  assert.deepEqual(splitTableRow("| a\\|b | c |"), ["a|b", "c"]);
});

test("isTableSeparator only accepts delimiter rows", () => {
  assert.equal(isTableSeparator("| --- | :---: |"), true);
  assert.equal(isTableSeparator("|---|"), true);
  assert.equal(isTableSeparator("| a | b |"), false);
  assert.equal(isTableSeparator("---"), false);
});

test("tableAlignments reads column alignment", () => {
  assert.deepEqual(tableAlignments("| :--- | :---: | ---: |"), ["left", "center", "right"]);
});
