import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createServer } from "node:net";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";

const source = new URL(process.env.DATABASE_URL);
assert.ok(process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1"].includes(source.hostname));
const database = decodeURIComponent(source.pathname.slice(1));
assert.match(database, /^\w+$/);
const bin = resolve(process.argv[2]);
const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP };
function run(tool, args, password, input) {
  const result = spawnSync(join(bin, tool), ["--no-defaults", ...args], {
    env: password ? { ...env, MYSQL_PWD: password } : env, input, windowsHide: true,
    timeout: 90000, maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status !== 0) throw Error(tool + " failed: " + (result.error?.code ??
    result.stderr.toString().match(/(?:ERROR |MY-|Error: )\d+/i)?.[0] ?? "check MySQL tools and privileges"));
  return result.stdout;
}
const socket = createServer().listen(0, "127.0.0.1");
await once(socket, "listening");
const { port } = socket.address();
socket.close();
assert.notEqual(port, Number(source.port || 3306));
const target = ["--protocol=TCP", "--host=127.0.0.1", "--port=" + port, "--user=root"];
const password = randomUUID();
const dump = ["--lock-tables", "--skip-comments", "--order-by-primary", "--no-tablespaces",
  "--set-gtid-purged=OFF", "--hex-blob", "--routines", "--events", "--triggers", "--databases", database];
const root = process.cwd();
const folder = mkdtempSync(join(root, ".restore-"));
const server = ["--basedir=" + dirname(bin), "--datadir=" + join(folder, "data"), "--secure-file-priv=NULL",
  "--skip-log-bin", "--mysqlx=OFF", "--event-scheduler=DISABLED"];
let child;
let client;
try {
  run("mysqld", [...server, "--initialize-insecure"]);
  const init = join(folder, "init.sql");
  writeFileSync(init, "ALTER USER 'root'@'localhost' IDENTIFIED BY '" + password + "';\n");
  child = spawn(join(bin, "mysqld"), ["--no-defaults", ...server, "--bind-address=127.0.0.1",
    "--port=" + port, "--init-file=" + init, "--console"], { env, stdio: "ignore", windowsHide: true });
  const sql = (input, ...args) => run("mysql", [...target, "--batch", "--skip-column-names", ...args], password, input);
  for (let i = 0; ; i++) {
    await wait(500);
    if (i >= 40 || child.exitCode !== null) throw Error("Temporary instance did not start");
    try {
      if (Number(sql("SELECT @@port;")) === port) break;
    } catch { /* MySQL is still starting. */ }
  }
  const point = new Date();
  const backup = run("mysqldump", ["--protocol=TCP", "--host=" + source.hostname,
    "--port=" + (source.port || 3306), "--user=" + decodeURIComponent(source.username), ...dump],
    decodeURIComponent(source.password));
  const start = Date.now();
  sql(backup);
  const restoreMs = Date.now() - start;
  const copy = run("mysqldump", [...target, ...dump], password);
  // MySQL 8.0.12 may spell out the charset already implied by a column collation on re-export.
  const normalize = bytes => bytes.toString("latin1").replace(/^(  `\w+` [a-z]+(?:\([^\r\n]*\))?) CHARACTER SET (\w+) COLLATE \2_/gm, "$1 COLLATE $2_");
  const original = normalize(backup);
  const restored = normalize(copy);
  if (original !== restored) {
    const rows = restored.split("\n");
    const lines = original.split("\n");
    const i = lines.findIndex((line, index) => line !== rows[index]);
    const table = lines.slice(0, i + 1).reverse().find(line => line.startsWith("CREATE TABLE"))?.match(/`(\w+)`/)?.[1];
    throw Error("Restored schema or rows differ at line " + (i + 1) + " in " + table);
  }
  client = new PrismaClient({ datasourceUrl: "mysql://root:" + password + "@127.0.0.1:" + port + "/" + database });
  const tables = Number(sql("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE();", database));
  const keys = Number(sql("SELECT COUNT(*) FROM information_schema.referential_constraints WHERE constraint_schema=DATABASE();", database));
  assert.ok(tables > 0 && keys > 0);
  const migrations = Number(sql("SELECT COUNT(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL;", database));
  await client.order.count();
  const email = randomUUID() + "@example.invalid";
  await client.$transaction(async tx => {
    const user = await tx.user.create({ data: { email, termsVersion: "restore-drill" } });
    assert.equal((await tx.user.findUniqueOrThrow({ where: { email } })).id, user.id);
    await tx.user.delete({ where: { id: user.id } });
  });
  await assert.rejects(client.session.create({ data: {
    digest: randomUUID(), userId: randomUUID(), expiresAt: new Date(),
  } }), { code: "P2003" });
  console.log({ point, tables, keys, migrations, restoreMs, verifiedMs: Date.now() - start });
} catch (error) {
  console.error(error instanceof Error && error.constructor === Error ? error.message : "Restore verification failed", error.code ?? "",
    error.stack?.match(/test-database-restore\.mjs:\d+/)?.[0]);
  process.exitCode = 1;
} finally {
  await client?.$disconnect();
  if (child?.pid && child.exitCode === null) {
    const exited = once(child, "exit");
    try { run("mysqladmin", [...target, "shutdown"], password); } catch { child.kill(); }
    await exited;
  }
  assert.equal(dirname(folder), root);
  rmSync(folder, { recursive: true, maxRetries: 5 });
}
