import { mkdir, readFile, writeFile } from "node:fs/promises";
import { Script } from "node:vm";
import ts from "typescript";
import { effects, ranges } from "../src/features/effects/catalog.ts";

import { rendererName, rendererSource, rendererDependencies } from "./renderer-name.mjs";
await mkdir("build/paid", { recursive: true });
await mkdir("build/free", { recursive: true });
await mkdir("build/hosted", { recursive: true });
for (const item of effects) {
  const factory = rendererName(item.slug);
  const sources = [`const ranges = ${JSON.stringify(ranges)};`];
  for (const name of ["runtime", "particles", ...rendererDependencies(item), rendererSource(item)]) {
    const code = await readFile(`src/features/effects/${name}.ts`, "utf8");
    const { outputText } = ts.transpileModule(code, {
      compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, removeComments: true },
    });
    // Bundle only the renderer and its local dependencies.
    sources.push(outputText.replace(/^import .* from "\.\/(catalog|particles|runtime|site-tool)\.ts";$/gm, "").replace(/^export function /gm, "function "));
  }
  const overlay = ["local-sky", "mesh-gradient"].includes(item.slug) ? { ...item.defaults, opacity: 18 } : item.defaults;
  // Composite dense scenes once so overlapping strokes cannot obscure the host page.
  const translucent = ["black-hole", "glitch", "parallax", "spotlight", "frosted-window"].includes(item.slug);
  const waitForInput = ["page-doodle", "custom-cursor", "text-scramble", "magnetic-buttons"].includes(item.slug);
  const hosted = `${sources.join("\n")}
export default host => {
  const layer = mount(host, ${factory}(${waitForInput ? "false" : ""}), ${JSON.stringify(overlay)}, document.documentElement);
  ${translucent ? 'host.lastElementChild.style.opacity = "0.18";' : ""}
  return layer;
};`;
  await writeFile(`build/hosted/${item.slug}-${item.version}.mjs`, hosted);
  const body = `/* StarRudder ${item.slug} v${item.version} */
(() => {
"use strict";
${sources.join("\n")}
const host = document.currentScript.parentElement;
host.starRudderEffect?.destroy();
host.starRudderEffect = mount(host, ${factory}(), __SETTINGS__);
})();`;
  if (/<\/script/i.test(body)) throw Error("Unsafe script boundary");
  new Script(body);
  await writeFile(`build/${item.tier === "free" ? "free" : "paid"}/${item.slug}.js`, body);
}
