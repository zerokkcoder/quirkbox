import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import ts from "typescript";
import { effects, ranges } from "../src/features/effects/catalog.ts";

// Keep the standalone entry and its installation API out of the preview bundle.
import { rendererName, rendererSource, rendererDependencies } from "./renderer-name.mjs";
for (const item of effects) {
  const dir = `build/effects/${item.slug}/${item.version}`;
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}/package.json`, JSON.stringify({ type: "module", private: true, version: item.version }));
  await writeFile(`${dir}/catalog.js`, `export const ranges = ${JSON.stringify(ranges)};\n`);
  for (const name of ["runtime", "particles", ...rendererDependencies(item), item.slug]) {
    const sourceName = name === item.slug ? rendererSource(item) : name;
    const source = await readFile(`src/features/effects/${sourceName}.ts`, "utf8");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, rewriteRelativeImportExtensions: true },
    });
    await writeFile(`${dir}/${name}.js`, outputText);
  }
  const renderer = rendererName(item.slug);
  await writeFile(`${dir}/index.js`, `import { mount as attach } from "./runtime.js";
import { ${renderer} } from "./${item.slug}.js";
import { ranges } from "./catalog.js";

function checked(base, changes) {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) throw new TypeError("Invalid settings");
  const next = { ...base };
  for (const [key, value] of Object.entries(changes)) {
    const valid = key === "label" ? ${["bunting", "text-scramble", "love-note"].includes(item.slug)} && typeof value === "string" && value.length <= 16 && !/[<>]/.test(value)
      : key === "color" ? typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)
      : Object.hasOwn(ranges, key) && Number.isInteger(value) && value >= ranges[key][0] && value <= ranges[key][1];
    if (!valid) throw new RangeError(key);
    next[key] = value;
  }
  return next;
}

export function mount(host, options = {}) {
  let settings = checked(${JSON.stringify(item.defaults)}, options);
  const layer = attach(host, ${renderer}(), settings);
  return { ...layer, update(changes) {
    settings = checked(settings, changes);
    layer.update(settings);
  }};
}
`);
  const { mount } = await import(pathToFileURL(`${dir}/index.js`));
  assert.equal(typeof mount, "function");
  assert.throws(() => mount(null, { density: 121 }), RangeError);
  assert.throws(() => mount(null, { color: "url(x)" }), RangeError);
  console.log(dir);
}
