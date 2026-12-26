import { wrapPngInIco } from "@/features/image-studio/lib/encode";
import { createZip } from "@/features/image-studio/lib/zip";

export const sizes = [16, 32, 48, 180, 192, 512];
export const fontName = "StarRudderEmoji";

export function drawIcon(canvas: HTMLCanvasElement, emoji: string, color: string, radius: number, scale: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas");
  const side = canvas.width;
  ctx.clearRect(0, 0, side, side);
  ctx.beginPath();
  ctx.roundRect(0, 0, side, side, side * radius / 100);
  ctx.fillStyle = color || "transparent";
  ctx.fill();
  ctx.font = `${side}px ${fontName}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#000";
  const m = ctx.measureText(emoji);
  const extent = Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight,
    m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
  const zoom = side * scale / 100 / extent;
  const center = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent > 0
    ? m.actualBoundingBoxAscent - m.actualBoundingBoxDescent
    : m.fontBoundingBoxAscent - m.fontBoundingBoxDescent;
  ctx.save();
  ctx.translate(side / 2, side / 2);
  ctx.scale(zoom, zoom);
  ctx.fillText(emoji, 0, center / 2);
  ctx.restore();
}

export function resized(source: HTMLCanvasElement, size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, size, size);
  return canvas;
}

async function png(source: HTMLCanvasElement, size: number) {
  const blob = await new Promise<Blob>((resolve, reject) =>
    resized(source, size).toBlob(b => b ? resolve(b) : reject(Error("PNG"))));
  return new Uint8Array(await blob.arrayBuffer());
}

export async function exportIcon(source: HTMLCanvasElement, format: "png" | "ico" | "zip", size: number) {
  if (format === "png") return new Blob([await png(source, size)], { type: "image/png" });
  const ico = wrapPngInIco(await png(source, 48), 48, 48);
  if (format === "ico") return new Blob([new Uint8Array(ico)], { type: "image/x-icon" });

  const entries = await Promise.all(sizes.map(async n => ({
    name: n === 180 ? "apple-touch-icon.png" : `favicon-${n}.png`, data: await png(source, n),
  })));
  const encoder = new TextEncoder();
  const manifest = { icons: [192, 512].map(n => ({
    src: `/favicon-${n}.png`, sizes: `${n}x${n}`, type: "image/png",
  })) };
  const html = [
    '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    ...[16, 32, 48].map(n => `<link rel="icon" type="image/png" sizes="${n}x${n}" href="/favicon-${n}.png">`),
    '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">',
  ].join("\n");
  const zip = createZip([...entries,
    { name: "favicon.ico", data: ico },
    { name: "head.html", data: encoder.encode(html) },
    { name: "site.webmanifest", data: encoder.encode(JSON.stringify(manifest, null, 2)) },
  ]);
  return new Blob([new Uint8Array(zip)], { type: "application/zip" });
}
