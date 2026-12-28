import { mkdir, readFile, writeFile } from "node:fs/promises";
import { Script } from "node:vm";
import ts from "typescript";
import { effects, ranges } from "../src/features/effects/catalog.ts";

const factories = { snow: "snowfall", "cherry-blossoms": "cherryBlossoms", confetti: "confetti", "star-trail": "starTrail", fireworks: "fireworks", "glass-rain": "glassRain" };
await mkdir("build/free", { recursive: true });
await mkdir("build/hosted", { recursive: true });
for (const item of effects) {
  if (item.tier === "demo") continue;
  const factory = factories[item.slug];
  if (!factory) throw Error(item.slug);
  const sources = [`const ranges = ${JSON.stringify(ranges)};`];
  for (const name of ["runtime", "particles", item.tier === "pro" || item.slug === "snow" ? item.slug : "free"]) {
    const code = await readFile(`src/features/effects/${name}.ts`, "utf8");
    const { outputText } = ts.transpileModule(code, {
      compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, removeComments: true },
    });
    // Bundle only the renderer and its local dependencies.
    sources.push(outputText.replace(/^import .* from "\.\/(catalog|particles)\.ts";$/gm, "").replace(/^export function /gm, "function "));
  }
  const hosted = `${sources.join("\n")}
export default host => mount(host, ${factory}(), ${JSON.stringify(item.defaults)}, document.documentElement);`;
  await writeFile(`build/hosted/${item.slug}-${item.version}.mjs`, hosted);
  if (item.tier !== "free") continue;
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
  await writeFile("build/free/" + item.slug + ".js", body);
}
