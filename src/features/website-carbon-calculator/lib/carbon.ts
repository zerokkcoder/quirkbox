export const swdRate = 148.2; // SWD v4: (0.194 operational + 0.106 embodied) × 494.
export const maxHarBytes = 20_000_000;

export function estimate(mb: number, views: number, rate: number, reduction: number) {
  if (!Number.isFinite(mb) || mb <= 0 || mb > 100000 ||
      !Number.isSafeInteger(views) || views < 0 || views > 1e12 ||
      !Number.isFinite(rate) || rate <= 0 || rate > 1e6 ||
      !Number.isInteger(reduction) || reduction < 0 || reduction > 100) return null;

  const perView = mb / 1000 * rate;
  const monthly = perView * views;
  const annual = monthly * 12;
  const saved = annual * reduction / 100;
  return { perView, monthly, annual, saved, target: annual - saved,
    targetMb: mb * (100 - reduction) / 100, savedGB: mb / 1000 * views * 12 * reduction / 100 };
}

function resource(mime: string) {
  if (mime.startsWith("image/")) return "images";
  if (/javascript|ecmascript/.test(mime)) return "scripts";
  if (mime.includes("font") || mime.includes("woff")) return "fonts";
  if (/^(audio|video)\//.test(mime)) return "media";
  if (/text\/(css|html)/.test(mime)) return "markup";
  return "other";
}

function bytes(n: unknown): n is number {
  return typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
}

export function readHar(text: string) {
  const entries = JSON.parse(text)?.log?.entries;
  if (!Array.isArray(entries)) throw Error("HAR");
  const sizes = { images: 0, scripts: 0, fonts: 0, media: 0, markup: 0, other: 0 };
  let total = 0, skipped = 0, approximate = 0;
  for (const entry of entries) {
    const r = entry?.response;
    let size = r?._transferSize;
    if (!bytes(size)) {
      if (!bytes(r?.bodySize)) {
        skipped++;
        continue;
      }
      // Decoded content.size can overstate network traffic.
      size = r.bodySize + (bytes(r.headersSize) ? r.headersSize : 0);
      approximate++;
    }
    total += size;
    if (total > 100_000_000_000) throw Error("HAR");
    const mime = r?.content?.mimeType;
    sizes[resource(typeof mime === "string" ? mime.toLowerCase() : "")] += size;
  }
  if (!total) throw Error("HAR");
  return { sizes, total, skipped, approximate, requests: entries.length - skipped };
}
