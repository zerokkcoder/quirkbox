import { createHash } from "node:crypto";
import { privateRoot } from "../src/features/billing/private-root.ts";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import ts from "typescript";
import { effects, ranges } from "../src/features/effects/catalog.ts";
import { createZip } from "../src/features/image-studio/lib/zip.ts";

// Keep the standalone entry and its installation API out of the preview bundle.
const renderers = { snow: "snowfall", "cherry-blossoms": "cherryBlossoms", confetti: "confetti", "star-trail": "starTrail",
  fireworks: "fireworks", "glass-rain": "glassRain" };
const install = process.argv.includes("--install");
const root = install ? await privateRoot(true) : null;
for (const item of effects) {
  const dir = `build/effects/${item.slug}/${item.version}`;
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}/package.json`, JSON.stringify({ type: "module", private: true, version: item.version }));
  await writeFile(`${dir}/catalog.js`, `export const ranges = ${JSON.stringify(ranges)};\n`);
  for (const name of ["runtime", "particles", item.slug]) {
    const sourceName = name === item.slug && item.tier === "free" && name !== "snow" ? "free" : name;
    const source = await readFile(`src/features/effects/${sourceName}.ts`, "utf8");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, rewriteRelativeImportExtensions: true },
    });
    await writeFile(`${dir}/${name}.js`, outputText);
  }
  const renderer = renderers[item.slug];
  await writeFile(`${dir}/index.js`, `import { mount as attach } from "./runtime.js";
import { ${renderer} } from "./${item.slug}.js";
import { ranges } from "./catalog.js";

function checked(base, changes) {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) throw new TypeError("Invalid settings");
  const next = { ...base };
  for (const [key, value] of Object.entries(changes)) {
    const valid = key === "color" ? typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)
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
  await writeFile(`${dir}/config.js`, `export default ${JSON.stringify(item.defaults, null, 2)};\n`);
  await writeFile(`${dir}/example.html`, `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>StarRudder · ${item.name.en}</title><link rel="stylesheet" href="./example.css">
<main></main><button type="button">Pause</button><script type="module" src="./example.js"></script></html>`);
  await writeFile(`${dir}/example.css`, `body{margin:0;background:radial-gradient(ellipse at bottom,${item.preview},#0a1126)}
main{height:100dvh}button{position:fixed;bottom:1rem;left:1rem;padding:.75rem 1.25rem;border-radius:2rem;border:0}`);
  await writeFile(`${dir}/example.js`, `import { mount } from "./index.js";
import config from "./config.js";
const fx = mount(document.querySelector("main"), config);
const button = document.querySelector("button");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
function pause(value) {
  fx.pause(value);
  button.textContent = value ? "Play" : "Pause";
  button.onclick = () => pause(!value);
}
pause(motion.matches);
motion.onchange = () => { if (motion.matches) pause(true); };
`);
  await writeFile(`${dir}/README.md`, `# ${item.name.en} · ${item.name.zh} v${item.version}

Serve this folder over HTTP or HTTPS and open example.html. Keep the ES modules together. Edit config.js and call mount(host, config) on a sized element. Use pause(true), pause(false), update(changes) and destroy() on the returned instance. Allow same-origin scripts and styles in your CSP.

用 HTTP 或 HTTPS 提供此目录并打开 example.html。保留所有模块的相对路径，在 config.js 设置参数。容器需要有尺寸。挂载后可暂停、恢复、更新参数，卸载时调用 destroy()。请在 CSP 中允许同源脚本和样式。
`);
  await writeFile(`${dir}/LICENSE.txt`, "Internal preview only. Commercial terms pending approval.\n内部预览构建，正式商用许可待确认。\n");
  assert.equal(typeof mount, "function");
  assert.throws(() => mount(null, { density: 121 }), RangeError);
  assert.throws(() => mount(null, { color: "url(x)" }), RangeError);
  const files = ["index.js", "config.js", "runtime.js", "catalog.js", "particles.js", item.slug + ".js",
    "example.html", "example.js", "example.css", "README.md", "LICENSE.txt"];
  const entries = await Promise.all(files.map(async name => ({ name, data: await readFile(`${dir}/${name}`) })));
  const filename = item.slug + "-" + item.version + ".zip";
  const zip = createZip(entries, new Date(1980, 0, 1));
  await writeFile(dir + "/" + filename, zip);
  if (root) {
    const digest = createHash("sha256").update(zip).digest("hex");
    for (const [name, content] of [[filename, zip], [filename + ".sha256", digest]]) {
      const file = root + "/" + name;
      try {
        await writeFile(file, content, { flag: "wx", mode: 0o600 });
      } catch (error) {
        if (error.code !== "EEXIST" || !(await readFile(file)).equals(Buffer.from(content))) throw error;
      }
    }
  }
  console.log(dir);
}
