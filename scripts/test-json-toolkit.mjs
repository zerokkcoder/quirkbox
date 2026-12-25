import assert from "node:assert/strict";
import { test } from "node:test";
import { formatJson } from "../src/features/json-toolkit/lib/format.ts";
import { delimitedToJson, jsonToDelimited } from "../src/features/json-toolkit/lib/csv.ts";

const id = "9007199254740993";
const source = `{"z":${id},"a":[-${id},{"id":${id}}],"s":"${id}"}`;

test("format, sort, tree display and minify preserve numeric IDs and strings", () => {
  const formatted = formatJson(source, { sortKeys: true });
  assert.equal(formatted.ok, true);
  assert.ok(formatted.text.includes(`"id": ${id}`));
  assert.equal(JSON.stringify(formatted.value.z), id);
  assert.equal(formatJson(formatted.text, { minify: true }).text,
    `{"a":[-${id},{"id":${id}}],"s":"${id}","z":${id}}`);
  assert.equal(formatJson(id).text, id);
  assert.equal(formatJson('{"__proto__":1}', { sortKeys: true, minify: true }).text, '{"__proto__":1}');
  assert.equal(formatJson('{"id":}').ok, false);
});

test("unsupported browsers block rounded IDs in both output paths", (t) => {
  // A browser without reviver context still calls the reviver with two arguments.
  const parse = JSON.parse;
  t.mock.method(JSON, "parse", (text, revive) => parse(text, (key, value) => revive(key, value)));
  assert.match(formatJson(source).issue.message, /preserve/);
  assert.equal(jsonToDelimited(source, "csv", false).ok, false);
  assert.equal(formatJson('{"id":"123"}').ok, true);
});

test("raw and spreadsheet exports protect different boundaries", () => {
  const input = `[{"=flag":"  +1","id":${id},"n":-7,"data":{"id":${id}}}]`;
  for (const [format, sep] of [["csv", ","], ["tsv", "\t"]]) {
    const raw = jsonToDelimited(input, format, false);
    const safe = jsonToDelimited(input, format, true);
    const nested = `"{""id"":${id}}"`;
    assert.equal(raw.text, ["=flag", "id", "n", "data"].join(sep) + "\n" +
      ["  +1", id, "-7", nested].join(sep));
    assert.equal(safe.text, ["'=flag", "id", "n", "data"].join(sep) + "\n" +
      ["'  +1", "'" + id, "-7", nested].join(sep));
    assert.equal(JSON.parse(delimitedToJson(raw.text, format).text)[0].id, id);
    for (const value of ["=1", "+1", "-1", "@x", "\ttext", "\rtext", "\ntext", "  ＝1"]) {
      const text = jsonToDelimited(JSON.stringify({ value }), format, true).text;
      assert.equal(JSON.parse(delimitedToJson(text, format).text)[0].value, "'" + value);
    }
  }
  assert.equal(jsonToDelimited(id, "csv").ok, false);
  assert.equal(jsonToDelimited('{"=x":1,"\'=x":2}', "csv").ok, false);
  assert.equal(jsonToDelimited('[{"constructor":"x"},{}]', "csv").text, 'constructor\nx\n""');
});

test("quoted cells round-trip; ambiguous tables are rejected", () => {
  const row = { name: 'a,b"c\r\nd', ["__proto__"]: "x", note: "你好" };
  const csv = jsonToDelimited(JSON.stringify(row), "csv", false);
  assert.deepEqual(JSON.parse(delimitedToJson(csv.text, "csv").text), [row]);
  assert.equal(delimitedToJson('a\n""', "csv").text, '[\n  {\n    "a": ""\n  }\n]');
  for (const invalid of ['a\n"x', 'a\n"x"y', "a,a\n1,2", "a\n1,2"]) {
    assert.equal(delimitedToJson(invalid, "csv").ok, false);
  }
});
