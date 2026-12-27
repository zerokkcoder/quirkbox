import { mkdir, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";

export async function privateRoot(create = false) {
  const configured = process.env.EFFECTS_PRIVATE_DIR?.trim();
  if (configured && !isAbsolute(configured)) throw Error("Absolute path required");
  const root = configured || resolve("data/private-effects");
  const fromPublic = relative(await realpath("public"), root);
  if (!isAbsolute(fromPublic) && !fromPublic.startsWith(".." + sep)) throw Error("Private directory required");
  if (create) await mkdir(root, { recursive: true, mode: 0o700 });
  const canonical = await realpath(/* turbopackIgnore: true */ root);
  if (relative(canonical, root)) throw Error("Linked directory");
  return canonical;
}
