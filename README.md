# StarRudder · 星舵工坊

StarRudder is a collection of free tools that run entirely in your browser, built with Next.js 16, TypeScript, Tailwind CSS v4, and shadcn/ui. No account, no uploads, no stored data — [starrudder.cc](https://starrudder.cc).

星舵工坊是一组完全在浏览器中执行的免费工具。免注册、不上传、不保存任何用户数据，打开即可使用。

See [docs/brand.md](docs/brand.md) for the full brand guide (中文 / English).

The launch version includes:

- `Random Name Generator`: culture-aware name suggestions with browser pronunciation.
- `Pixel Avatar Maker`: deterministic pixel portraits with PNG export.
- `Emoji Wallpaper Maker`: tiled emoji wallpapers at 4K, in any aspect ratio.
- `Travel Footprint`: map your home and footprints, style the routes, export PNG/JSON.
- `Color Palette Generator`: generate a palette from one seed color, with WCAG contrast checks, color-blind previews and CSS/Tailwind/PNG export.
- `Image Converter`: batch-convert images between PNG, JPG, WebP, AVIF, GIF, BMP and ICO with resizing and ZIP download — all in the browser.
- `QR Code Generator`: create scannable QR codes with custom colors, dot styles and an optional center logo, then export PNG or SVG — nothing uploaded.
- `Gradient Wallpaper Generator`: blend color stops into linear, radial or conic gradients, copy the CSS or export a high-res PNG wallpaper — all in the browser.
- `ASCII Art Generator`: turn short text (six dot-matrix styles plus a static Isometric2 FIGlet font, with horizontal/vertical spacing and flip) or a local image (character ramps, Braille, dithering, colour output) into character art, then copy plain text or export a PNG — all in the browser.
- `JSON Toolkit`: format, validate and minify JSON with line/column error locations, and convert JSON ↔ CSV/TSV — locally, with share links carrying settings only.
- `Password Generator`: generate strong passwords or memorable passphrases with the Web Crypto API — results live in the tab only, never in the URL.
- `Unix Timestamp Converter`: read epoch seconds, milliseconds, microseconds or nanoseconds as UTC and any IANA time zone — BigInt precision, no uploads.
- `LLM Price Compare`: compare per-million-token prices across 20 AI models side by side, with a custom USD/CNY rate and lowest-price highlight — no uploads.
- `AI ROI Calculator`: estimate payback, ROI, NPV and break-even from industry defaults with finance-ready year-by-year cash flows — assumptions stay in a shareable URL, nothing uploaded.
- `Image to Text`: local OCR for screenshots (English, Simplified and Traditional Chinese) with drag-and-drop, editable results and txt export — images never leave the device.
- `English + Traditional Chinese`: English is the default route; Traditional Chinese lives under `/zh-Hant`.

## Scripts

The dev and production servers listen on port **4000** (`http://localhost:4000`).

```bash
npm run dev
npm run lint
npm run build
npm run db:push                 # apply prisma/schema.prisma to MySQL
npm run db:seed                 # generate ADMIN_SESSION_SECRET + seed the admin account
npm run rates:update            # refresh model prices + USD→CNY rate into public/data/rates.json
npm run rates:update -- --dry-run  # preview changes without writing
```

`rates:update` pulls public prices from Models.dev and the reference FX rate
from Frankfurter, then preserves manually annotated CNY peak prices and promo
windows. Review the printed diff before committing the generated JSON.

`db:seed` writes a random `ADMIN_SESSION_SECRET` into `.env` when it is empty.
Set `ADMIN_PASSWORD` before seeding to choose the admin password; otherwise the
generated one is printed once. Re-running the seed leaves an existing admin
account alone unless `ADMIN_PASSWORD` is set, so remove it after the first run if
you do not want later seeds to reset the password.

`src/proxy.ts` rejects unsupported first path segments before rendering, so paths
like `/sitemap` or `/nope` return a real HTTP 404 (and `/en` redirects to `/`);
without it, `notFound()` after streaming starts would keep a 200 status.
`src/app/sitemap.ts` uses the newest nav `updated_at` as `lastModified`, so the
output stays stable between admin edits.

## Stack

- Next.js 16 App Router
- TypeScript
- Tailwind CSS v4
- shadcn/ui (base-nova)

## Deployment

Set `NEXT_PUBLIC_SITE_URL` and `DATABASE_URL` before production deploys so metadata, sitemap URLs and Prisma are correct.

Install, apply the database schema, seed the admin account, build and restart the Node process on the server:

```sh
npm ci
npm run db:push
npm run db:seed
npm run build
# restart the process manager that runs `npm run start`
```

`next start` reads the build once at boot. Uploading new source or replacing `.next` while the old process is still running keeps serving the previous build, so always rebuild **and** restart.
