#!/usr/bin/env node
/**
 * Refresh public/data/rates.json from open, keyless upstreams.
 *
 *   npm run rates:update           # write the file
 *   npm run rates:update -- --dry-run  # print the diff only
 *
 * Sources:
 * - Models.dev  https://models.dev/api.json  (per-1M-token USD prices, release dates)
 * - Frankfurter https://api.frankfurter.dev  (ECB-backed USD→CNY reference rate)
 *
 * Manual annotations in rates.json (CNY peak prices, promoUntil + regular
 * prices, source/confidence) are preserved by the pure logic in
 * update-rates-lib.mjs. Fetch failures never overwrite a good file.
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { mergeRates, validateRates } from "./update-rates-lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const dataFile = resolve(here, "../public/data/rates.json");
const fxDataFile = resolve(here, "../public/data/fx-rates.json");
const modelsUrl = "https://models.dev/api.json";
const fxUrl = "https://api.frankfurter.dev/v1/latest?base=USD&symbols=CNY";
// One Frankfurter call returns every symbol; the landed-cost tool needs CNY
// per unit of each shopping currency, derived via USD cross rates.
const multiFxUrl = "https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR,GBP,JPY,KRW,HKD,CNY";
const dryRun = process.argv.includes("--dry-run");

async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`${url} → HTTP ${response.status}`);
  return response.json();
}

async function fetchFx() {
  try {
    const payload = await getJson(fxUrl);
    const rate = payload?.rates?.CNY;
    if (typeof rate !== "number" || rate <= 0) throw new Error("missing CNY rate");
    return { rate, date: payload.date };
  } catch (error) {
    console.warn(`  ! fx fetch failed: ${error.message}`);
    return null;
  }
}

async function fetchModels() {
  try {
    const payload = await getJson(modelsUrl);
    if (!payload || typeof payload !== "object") throw new Error("empty payload");
    return payload;
  } catch (error) {
    console.warn(`  ! models.dev fetch failed: ${error.message}`);
    return null;
  }
}

/** CNY per 1 unit of each currency, computed from USD-based ECB rates. */
async function fetchShoppingFx() {
  try {
    const payload = await getJson(multiFxUrl);
    const r = payload?.rates;
    if (!r || typeof r.CNY !== "number" || r.CNY <= 0) throw new Error("missing CNY rate");
    const round = (n) => Number(n.toPrecision(6));
    return {
      updatedAt: typeof payload.date === "string" ? payload.date : "",
      rates: {
        CNY: 1,
        USD: round(r.CNY),
        EUR: round(r.CNY / r.EUR),
        GBP: round(r.CNY / r.GBP),
        JPY: round(r.CNY / r.JPY),
        KRW: round(r.CNY / r.KRW),
        HKD: round(r.CNY / r.HKD),
      },
    };
  } catch (error) {
    console.warn(`  ! shopping FX fetch failed: ${error.message}`);
    return null;
  }
}

async function main() {
  const current = JSON.parse(await readFile(dataFile, "utf8"));
  console.log("Fetching upstream rates…");
  const [upstream, fx, shoppingFx] = await Promise.all([
    fetchModels(),
    fetchFx(),
    fetchShoppingFx(),
  ]);

  const now = new Date();
  const merged = mergeRates({ current, upstream, fx, now });
  const errors = validateRates(merged.data);
  if (errors.length > 0) {
    console.error("Refusing to write — validation failed:");
    for (const error of errors) console.error(`  - ${error}`);
    process.exitCode = 1;
    return;
  }

  console.log(`\nChanges (${merged.changes.length}):`);
  for (const change of merged.changes) console.log(`  ${change}`);
  for (const warning of merged.warnings) console.warn(`  ! ${warning}`);
  if (merged.changes.length === 0 && merged.warnings.length === 0) {
    console.log("  (no changes)");
  }
  console.log(
    `\nModels: ${current.llmPricing.length} → ${merged.data.llmPricing.length}` +
      ` | USD→CNY: ${current.meta.exchangeRate} → ${merged.data.meta.exchangeRate}`
  );

  if (shoppingFx) {
    console.log(`Shopping FX (${shoppingFx.updatedAt}): ${JSON.stringify(shoppingFx.rates)}`);
  }

  if (dryRun) {
    console.log("\nDry run — files not written.");
    return;
  }
  await writeFile(dataFile, `${JSON.stringify(merged.data, null, 2)}\n`, "utf8");
  console.log(`\nWrote ${dataFile}`);

  if (shoppingFx) {
    const currentFx = JSON.parse(await readFile(fxDataFile, "utf8"));
    const nextFx = {
      ...currentFx,
      meta: {
        ...currentFx.meta,
        updatedAt: shoppingFx.updatedAt || currentFx.meta.updatedAt,
        source: "Frankfurter / ECB reference rates (run npm run rates:update to refresh)",
      },
      rates: shoppingFx.rates,
    };
    await writeFile(fxDataFile, `${JSON.stringify(nextFx, null, 2)}\n`, "utf8");
    console.log(`Wrote ${fxDataFile}`);
  }
}

main().catch((error) => {
  console.error(`Unexpected failure: ${error.message}`);
  process.exitCode = 1;
});
