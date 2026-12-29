# StarRudder

StarRudder offers free [browser tools](https://starrudder.cc) without signup. Image processing runs locally. Features such as place search use network services.

星舵工坊提供免注册的[免费浏览器工具](https://starrudder.cc/zh)。图片在本地处理，地点搜索等功能需要联网。

The launch version includes:

- `Random Name Generator`: server-generated suggestions with optional on-device pronunciation.
- `Pixel Avatar Maker`: deterministic pixel portraits with PNG export.
- `Emoji Wallpaper Maker`: tiled PNG or JPG wallpapers in four portrait and landscape presets.
- `Travel Footprint`: map your home and footprints, style the routes, export PNG/JSON.
- `Color Palette Generator`: generate a palette from one seed color, with WCAG contrast checks, color-blind previews and CSS/Tailwind/PNG export.
- `Image Converter`: batch-convert images between PNG, JPG, WebP, AVIF, GIF, BMP and ICO with resizing and ZIP download — all in the browser.
- `QR Code Generator`: create scannable QR codes with custom colors, dot styles and an optional center logo, then export PNG or SVG — nothing uploaded.
- `Gradient Wallpaper Generator`: blend color stops into linear, radial or conic gradients, copy the CSS or export a high-res PNG wallpaper — all in the browser.
- `ASCII Art Generator`: turn short text (six dot-matrix styles plus a static Isometric2 FIGlet font, with horizontal/vertical spacing and flip) or a local image (character ramps, Braille, dithering, colour output) into character art, then copy plain text or export a PNG — all in the browser.
- `JSON Toolkit`: format, validate and minify JSON with line/column error locations, and convert JSON ↔ CSV/TSV — locally, with share links carrying settings only.
- `Password Generator`: generate strong passwords or memorable passphrases with the Web Crypto API — results live in the tab only, never in the URL.
- `Unix Timestamp Converter`: read epoch seconds, milliseconds, microseconds or nanoseconds as UTC and any IANA time zone — BigInt precision, no uploads.
- `LLM Price Compare`: compare per-million-token prices across AI models side by side, with a custom USD/CNY rate and lowest-price highlight — no uploads.
- `AI ROI Calculator`: estimate payback, ROI, NPV and break-even using adjustable examples. New links omit inputs and results. Legacy links may carry assumptions in the initial request.
- `Image to Text`: local OCR for screenshots (English, Simplified and Traditional Chinese) with drag-and-drop, editable results and txt export — images never leave the device.
- `Image Upscaler`: enlarge one image at a time with browser resizing or local AI.
- `Photo & Video Metadata Remover`: remove EXIF, GPS, C2PA and XMP metadata locally while preserving orientation and media payloads.
- `AI Image Label Remover`: inspect and clear file-level C2PA, IPTC and AI-labelled XMP metadata, with explicit limits for watermarks and platform labels.
- `Photo & Video Location Remover`: show embedded GPS coordinates and remove location metadata from supported images and videos without recompression.
- `Retro Snake`: a lightweight canvas Snake game with keyboard, swipe and on-screen controls, wall wrapping, adjustable speed and local high scores.
- `Retro Tetris`: a 10×20 canvas block puzzle with seven-bag pieces, ghost preview, wall kicks, line scoring, difficulty levels, sound effects and local high scores.
- `Unit Converter`: convert common units of measurement.
- `Percentage Calculator`: calculate ratios, percentage change and discounts.
- `Pomodoro Timer`: time focus sessions and breaks, with daily totals stored locally.
- `System Information`: inspect browser-visible hardware and export TXT, JSON or PNG locally.
- `Website Carbon Calculator`: estimate page emissions from transferred bytes or a local HAR and compare a lighter page.
- `Emoji Favicon Generator`: search Unicode emoji, preview browser tabs and export PNG, ICO or a site icon kit.
- `Cookie Banner Generator`: configure, preview and export self-contained consent code without a CDN.
- `Countdown Timer Generator`: create multilingual event and per-visitor countdowns with a live preview and standalone HTML.
- `Landed Cost Calculator`: estimate purchase costs including tax and shipping.
- `Resume ATS Checker`: check keyword coverage against a job description.
- `SEO, GEO & AEO Scanner`: audit a live URL or pasted HTML for SEO, GEO and AEO checks, including robots.txt AI crawlers, sitemap, llms.txt, structured data and prioritized fixes.
- **English and Simplified Chinese** use `/` and `/zh` respectively. Run `npm run llms:update` after editing tool descriptions.

## Scripts

The dev and production servers listen on port **4000** (`http://localhost:4000`).

Turbopack's development disk cache is disabled after repeated HMR restart messages on Windows. The first compile after starting the dev server may take longer. Production builds still use the disk cache.

```bash
npm run dev
npm test                       # includes offline billing and effects regression tests
npm run typecheck
npm run lint
npm run build
npm run verify:routes -- http://127.0.0.1:4000  # with the app running
npm run test:tools -- http://127.0.0.1:4000
npm run rates:update            # refresh model prices + USD→CNY rate into public/data/rates.json
npm run rates:update -- --dry-run  # preview changes without writing
```

Run `test:tools` against the local production server after `npm run build` and `npm start`. It exercises English tool workflows and failure cases, the offline trial sheet, and Chinese FAQ keyboard activation at 390 × 844. Set `CHROME_PATH` to the Chrome or Edge executable. Downloads and clipboard writes are captured in memory. Photon responses, name service failure and an unavailable upscaler worker are simulated. The narrow viewport check does not cover physical mobile devices.

`rates:update` pulls public prices from Models.dev and the reference FX rate
from Frankfurter, then preserves manually annotated CNY peak prices and promo
windows. Review the printed diff before committing the generated JSON.

`src/proxy.ts` rejects unsupported first path segments before rendering, so paths
like `/sitemap` or `/nope` return a real HTTP 404 (and `/en` redirects to `/`);
without it, `notFound()` after streaming starts would keep a 200 status.

## Stack

- Next.js 16 App Router
- TypeScript
- Tailwind CSS v4
- shadcn/ui (base-nova)

## Deployment

Use `npm ci --include=dev` with the committed lockfile. The overrides for `@prisma/config@6.19.3` address [deepmerge-ts](https://github.com/advisories/GHSA-ggr8-5vv4-36mx) and [effect](https://github.com/advisories/GHSA-7589-6fvf-x4pw) advisories. Recheck both pins when updating Prisma. Verify with `npm audit --offline=false --include=dev` and `npm audit --offline=false --omit=dev` against a reachable registry.

For the first public release, follow the [Chinese server deployment guide](DEPLOYMENT.md). Run `npm run build:production` on the server after applying migrations and initializing the administrator. The free release requires both `CHECKOUT_ENABLED=false` and `EFFECT_HOSTING_ENABLED=false`. When sign-in is enabled, the preflight also verifies SMTP without sending mail.

SEO Scan connects directly by default. If the server requires an outbound HTTP proxy, set `SEO_SCAN_PROXY` to its trusted HTTP origin in the server environment. For local development use `.env.development.local`. The proxy must support CONNECT to public IP addresses. Keep TLS verification enabled. Set `SEO_SCAN_LIVE=1` to include the public StarRudder smoke test in the SEO test suite.

### Accounts and SEO trials

Use Node 24, MySQL 8.0 (InnoDB) and a private `.env` based on `.env.example`. URL-encode credentials in DATABASE_URL. Set NEXT_PUBLIC_SITE_URL to the exact public origin before building. Terminate HTTPS at a trusted proxy that replaces X-Real-IP and X-Forwarded-For. Configure SMTP with implicit TLS on 465 or STARTTLS on other ports. SEND_REAL_EMAIL=true enables delivery. No OTPs are printed.

1. Run `npm ci` to generate Prisma Client. Stop old app and CLI writers before running `npm run db:migrate`.
2. The grants migration copies active grants once and retains SeoQuota.proUntil for reconciliation. Manual and legacy access comes from SeoGrant. Paid access requires a current, unsuspended SEO entitlement matching a successful charge on the same order, period number and exact start and end dates. Full refunds invalidate that charge. The scanner and admin console use the same criteria.
3. Run `npm run test:auth` on a development database. It creates and removes temporary records and simulates delivery. Build and start the app. The Node.js server schedules a cleanup at startup and every 24 hours while running. Use `npm run auth:cleanup` for a manual run. Both paths remove expired sessions, codes, rate limits and expired guest quotas without active grants. They only log aggregate counts. Expiry checks apply immediately, even when cleanup is delayed.

### Fixed-term expiry reminders

Deploy `202612280002_expiry_reminders` before starting the new build. Set `EXPIRY_REMINDERS_ENABLED=true` to enable the five-minute order maintenance job's reminder checks. Test records previews only. Production also requires `SEND_REAL_EMAIL=true` and working SMTP. When enabled, existing paid orders in the current window are eligible immediately.

For each eligible order, one notice is due with 6–7, 2–3 or 0–1 days remaining (lower bound excluded). Missed windows are skipped. A temporary SMTP 4xx rejection allows up to three total attempts at least 15 minutes apart within the window. Verify uncertain delivery with the mail provider before taking any action. Review the delivery state in the expanded admin order. The expiry filters group paid orders by payment end time, so a returning customer may also have an expired order.

Signed-in users can review active SEO sources, UTC expiry times and unused free scans under `/dashboard/billing` or `/zh/dashboard/billing`. Overlapping grants keep access active until the last valid grant expires. The scan and session APIs return the effective access without the source list.

To pause new sign-ins and registrations, set `LOGIN_ENABLED=false` in the server environment and restart Node. No rebuild is required. Both login code requests and verification stop. Existing sessions, account management, sign-out and anonymous tools stay available. Set it back to `true` (the default) and restart to resume.

### Effect and checkout rollout

Follow the [paid rollout guide](DEPLOYMENT.md). After migration, run `npm run waffo:check -- --production --save` to verify both environments and save matching versions locally. Then run `npm run build:paid`. The site offers one lifetime purchase.

| Setting | How to pause | What stays available |
| --- | --- | --- |
| `NEXT_PUBLIC_EFFECTS_GALLERY` | Set to `false` before building and deploy the resulting build. Both language versions of the gallery and details return 404. Public links, sitemap entries disappear. | Documentation, site management and existing embeds |
| `CHECKOUT_ENABLED` | Set to `false` and restart Node. The order page hides offers and new checkout requests return 503. | Existing payment links until provider expiry, callbacks, order lookups, refunds and grants |
| `EFFECT_HOSTING_ENABLED` | Set to `false` and restart Node. Embed GET and POST return uncached 404 responses. Existing script leases last at most 60 seconds. | Licenses and site configuration. Review changes made during the pause before resuming delivery. |

Set each switch back to `true` using the same release procedure. Apply compatible migrations first. Verify callback processing and reconciliation, then grants and hosting, then public pages. Open checkout last. For a rollback, close checkout first and keep the payment handlers and database intact. Never use a Test checkout switch to authorize production charges.

Email login merges the browser's trial usage into the account once. Three successful network scans are free. Pasted HTML stays free. To grant manual SEO Pro, use the latest reference from the contact email and run `npm run seo:pro -- REFERENCE YYYY-MM-DDTHH:mm:ssZ`. Replace the timestamp with `revoke` to revoke. A guest grant still depends on its one-year cookie until sign-in.

Setting an expiry replaces the current manual and legacy grants. Revocation marks those grants as revoked and keeps their history until deletion of the owning quota. Use the current account reference after sign-in. Do not roll back to a build that reads proUntil without reconciling grants and revocations first.

Live scans send a UUID v4 in the Idempotency-Key header. Within the same quota, retries of a completed operation return HTTP 409 with the current balance and do not consume another credit. Reports and URLs are not persisted for replay. A new scan gets a new key. Older clients without a key cannot deduplicate retries.

Use Node 24 for release checks. Prepare a separate directory for each revision and keep the previous working release available. Record the commit, environment configuration reference and `.next/BUILD_ID` for each release. Builds need access to Google Fonts.

```sh
npm ci
npm run verify:release
npm run start -- -H 127.0.0.1
```

The release command stops on the first failing test, translation key, model or OCR asset check, type check, lint or production build. Run `npm run verify:routes -- http://127.0.0.1:4000` in a second terminal against the newly started build. Use a free port if 4000 is occupied. Check the configured canonical origin separately. Switch traffic only after the checks pass.

To keep the development server on port 4000, set `$env:NEXT_DIST_DIR=".next-build"` in PowerShell before running `npm run verify:release`. Start the resulting build in the same shell with `node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 4100`. Pass `http://127.0.0.1:4100` to both `verify:routes` and `test:tools` in another terminal. The route check covers public sitemap entries, pricing, login and private dashboard and checkout redirects in both languages.

Run `npm run test:checkout` against the development server on port 4000 with the local Test merchant and both synced Test products active. It uses two disposable MySQL accounts and a temporary Chrome profile. The browser blocks checkout traffic and simulates a failed request and a retry. It checks keyboard activation, pending buttons, request contents and localized result pages, then verifies that checkout created no order.

A temporary lifetime order exercises pending payments, price changes, timeouts, failed payments, missing or suspended grants and expiry. Chrome follows the purchased plan from pricing to the original order in both languages, then switches accounts and checks that the order number disappears. Run `test:waffo` and `test:commerce` for payment and entitlement handling.

### Rollback and recovery drill

1. Use a disposable browser profile and a synthetic Travel Footprint map. Export JSON and keep a separate copy. Record the home, ordered places, coordinates and route styles. Real maps live in the browser and a server rollback cannot restore them.
2. On a failed release, switch the local proxy back to the previous known-good process or restart from its intact directory. Keep the same browser origin. Never overwrite a running build. Verify the served revision, rerun the route checks and retest the failing flow. Keep releases with known privacy regressions isolated from public traffic.
3. In the disposable profile, clear the sample map, reload, import the backup and reload again. Export and compare the complete `state` object with the backup, ignoring the export timestamp. Repeat after returning to the candidate. Stop the rollout on any mismatch. If real records are unreadable, download the original data before attempting recovery and keep it private.

### Orders and entitlements

Signed-in users can open `/dashboard/orders`, `/dashboard/licenses` and `/checkout/result?order=<uuid>` in both languages. The result page reads the current user's order from MySQL. URL parameters cannot confirm payment. Development uses Test orders. Production checkout charges real money. An active purchase of the same plan returns the original order. Previous fixed-term purchases keep their original conditions.

The migration adds six tables. Roll back to the previous application build while keeping these tables and migration history intact. Before requesting a deletion code and again during final verification, the server checks for open transactions, pending refunds, unresolved disputes, and unexpired paid grants. Wait for any legacy fixed term to expire. Account deletion permanently forfeits lifetime access. Deletion removes linked sites, releases and daily views, and detaches orders while retaining transaction records for reconciliation and disputes.

Run `npm run test:commerce` with the development server on port 4000 and the local database in `.env`. With a Test merchant configured, it checks that the Add website button submits the form and enforces the site limit through the API. The test creates and removes temporary accounts and transaction records without contacting a provider.

The Chrome checkout test and the final snow editor check in `scripts/test-effect-pages.mjs` restrict third-party cookies and simulate denied access to localStorage and sessionStorage. First-party session cookies remain available. The tests inspect the accessible names of the plan buttons and density slider. Safari, Firefox and manual screen reader testing are outside this release's acceptance scope.

### Order recovery drill

Run `npm run test:recovery` with the same local server, Waffo Test configuration and MySQL 8 clients on PATH. Alternatively pass the MySQL bin directory with `npm run test:recovery -- "D:\phpstudy_pro\Extensions\MySQL8.0.12\bin"`. The database account needs permission to create temporary tables.

The drill creates a disposable paid order missing its SEO grant. It checks the super administrator alert, looks up the payment, replays the stored success event, verifies duplicate handling and audit history, then checks that the alert clears. It dumps only the fixture order, payment, event and seven grants into memory and compares each restored row with its source using connection-local temporary tables. It removes the fixtures on exit. This covers selected rows only. A full backup restore still needs a separate recovery destination and checks of schema, foreign keys and application access.

For an actual Test alert, open 订单预警 → 权益缺失 and verify the order, payment amount and period against the provider. Resolve reconciliation differences first. Use 重放权益发放 only for a processed successful payment with a current period. Record the reason, check the audit result, confirm the original expiry date and refresh the alert list. If the period is missing or the alert persists, investigate the provider record before taking further action.

### Local database restore drill

Run `npm run test:restore -- "D:\phpstudy_pro\Extensions\MySQL8.0.12\bin"` with a trusted local MySQL 8 installation and the development database in `.env`. Schedule a quiet period without migrations or writes. The dump briefly takes table read locks to include MyISAM tables. The script keeps the logical dump in memory (64 MiB limit) and restores to a new loopback-only MySQL instance with a random password and port. It compares a second ordered dump, allowing equivalent column charset declarations, and checks Prisma reads, writes and foreign key rejection. It reports the export start time, import duration and elapsed time from import through verification. These timings exclude server preparation.

The script shuts down the temporary instance and removes its private data directory on completion. Keep the workspace private and check for leftover `.restore-*` directories after an interrupted run. This drill retains no backup and excludes server accounts and hosted files. Maintain separate protected backups for production.

### Waffo Pancake

Keep `WAFFO_LIVE_PROCESSING_ENABLED=false` and `WAFFO_ENV` empty on the free deployment. The live processing switch defaults to off and is independent of new checkout. The server requires both production mode and the production Waffo environment for live processing. A catalog configuration alone cannot start it. Webhook verification uses the matching SDK environment and rejects a generic `WAFFO_WEBHOOK_PUBLIC_KEY` in production.

`npm run test:waffo` exercises the live branch with simulated SDK responses, disposable signing keys and temporary MySQL orders. Checkout checks the offer environment, merchant, product and return URL. Reconciliation checks the environment on the order and every payment. Scheduled reconciliation, refund requests and mail delivery use the server-selected environment. Live behavior has only been exercised with local fixtures. The store is approved. Both live products and the webhook configuration passed read-only checks. Live delivery and payment acceptance remain pending.

The bilingual workspace at `/dashboard` and `/zh/dashboard` separates the lifetime license from SEO access and website management. The overview shows the license status and live SEO allowance without a domain quota, then the next setup step and three most recent scans. The usage page keeps ten scans. Desktop navigation collapses during client navigation. Mobile navigation opens in a dialog. Lifetime buyers can view daily impressions at `/dashboard/analytics` or `/zh/dashboard/analytics`. The effect picker is part of My websites.

The `202612270011_effect_sites` migration adds per-order website slots. Open `/dashboard/sites` or `/zh/dashboard/sites` with a paid test order. Each hostname uses one slot, including www. Publish the displayed TXT record at `_starrudder.<hostname>` and verify it after propagation. The site key is public and cannot authorize account changes. Unlinking frees the slot. DNS verification does not indicate the hosted script is installed.

Expired purchases appear in My websites as read-only history. For legacy purchases only, buying the same plan and edition on the same account carries verified sites from the last eligible purchase into the new order. The payment transaction keeps the same site keys, installed scripts, releases, schedules, pause settings and analytics. The next page load can use the restored access. Unverified, removed, refunded or revoked sites do not transfer. There is no retroactive migration of completed purchases.

New one-time orders store their hosted effect version and resources, domain allowance, client-site permission, unlimited SEO and duration in `Order.benefitSnapshot`. Checkout metadata includes the edition ID. The webhook and reconciliation checks match it before granting access. Orders from before migration `202612280003_order_benefits` use the original Pro or Business edition and the original metadata format. Keep sold editions immutable in `src/features/billing/benefits.ts`.

Migration `202612270012_effect_releases` adds revision history, pause and first-load state. After verification, preview and publish an entitled effect in My websites. Paste the generated script once before the closing body tag. Allow the StarRudder origin in both `script-src` and `connect-src`. Open the site and check the connection. Connected means the current revision reported its first mount, not continuous uptime. A rollback publishes the previous effect as a new revision. Pausing or changing the effect takes up to a minute under normal network conditions. Remove the script to uninstall.

Apply `202612270013_effect_rules`, regenerate Prisma Client and deploy the updated loader with the API. Existing releases remain site-wide. A public path such as `/blog` includes its descendants and excludes `/blogger`. Matching runs locally and ignores queries and fragments. Use only public paths. Older loaders cannot display scoped releases until refreshed.

Publishing immediately replaces the current version, including when the new start is in the future. The server checks the start (inclusive), end (exclusive) and license expiry. Open pages normally pick up changes within one minute. Times use a fixed UTC offset without daylight saving changes. Restoring creates a new revision with the previous path and schedule. If its end has passed, publish with a new end instead.

The Test snippet targets localhost port 4000. Install production scripts only after public HTTPS and DNS acceptance. The loader uses the browser Origin to match the registered hostname. The public key and browser origin are not account credentials. A load confirmation is informational and cannot grant access or change a release. Analytics are off by default. The loader sends no page path. Keep `build/hosted` alongside the server and outside the public web root.

For hosted installation, CSP and removal, see [the English guide](/docs#hosted) or [中文指南](/zh/docs#hosted). Allow the loader and module scripts and permit connections to the same StarRudder origin. With a nonce and `strict-dynamic`, put the matching per-response nonce on the loader.

Run `npm run test:hosted` with the Test merchant, local MySQL and the development server on port 4000. A temporary Chrome profile loads a separate loopback site with a nonce-based CSP. The test checks all paid effects against the local embed API, installation confirmation, offline interaction, expiry, blocked resources and removal. It creates and cleans up a simulated paid order and a verified local site. It skips public DNS and makes no payment.

Apply migration `202612270014_effect_views` and regenerate Prisma Client. On a verified lifetime or legacy Business website, enable analytics in My websites. Connect your consent manager to the loader on every page. Apply the current choice once the script loads, then forward every change, including withdrawals. If consent is unknown, leave it off.

```js
const loader = document.querySelector("script[data-site]");
function applyAnalyticsChoice(granted) {
  loader?.starRudderEffect?.setConsent(granted === true);
}
```

Only an explicit true permits an impression. GPC or DNT blocks it. The first connection acknowledgement remains independent. The loader reports at most once per visible mounted revision per page load. Refreshes can count again. Reports are best-effort and unsuitable for billing or unique visitor measurement. The dashboard shows 30 UTC days of totals grouped by site and effect. Disabling stops new counts. Withdrawal cannot undo anonymous totals. Unlinking deletes the site's totals.

### Hosted effect capacity

Chrome measured two HTTPS sessions on the public test site with Glass Rain v3, an already connected site and analytics off. HTTP/2 and gzip were active. The following estimates scale Chrome DevTools Protocol `Network.loadingFinished.encodedDataLength` for the loader, configuration and effect module. They exclude the host page, uploads, TLS overhead, retries and initial connection acknowledgement. These are development tunnel samples, not a production load test.

| 10,000 page loads | Requests | Download estimate |
| --- | ---: | ---: |
| Fresh connections, short visits | 30,000 | 54.14–54.23 MB |
| Reused connections, short visits | 30,000 | 48.23–48.32 MB |
| Five minutes per page, unchanged release | 80,000 | 54.38–60.83 MB |

Fresh responses used 1,840 bytes for the loader, 393–402 for configuration and 3,181 for the module. Repeat visits used 1,565, 123–132 and 3,135 bytes respectively. A full 60-second lease normally refreshes after 55 seconds, adding five configuration reads in five minutes. Each consented impression adds one POST when analytics are enabled. Initial mount confirmation is separate. Failed loads, shorter leases and release changes alter the totals.

In the original benchmark, the loader and six shared modules occupy 62,357 bytes on disk. No extra asset copies are created per visit. For a single site, effect and UTC day, 10,000 counted views update one aggregate row. Database indexes, logs and backups are separate. For short visits, estimate variable charges as 0.04823–0.05423 times the price per decimal GB plus 0.03 times the price per million requests. Add 0.000062357 times the monthly storage price per GB once per deployment. Use the host's actual included quotas and overage rates.

### Order confirmation and reconciliation

In **订单与收款**, super administrators can filter **对账差异** for unresolved inquiry discrepancies, **异常通知** for webhook exceptions. Review the event history and compare the original order, payment period, amount and refunds in Waffo before using **展开 → 手动同步订单**. A consistent inquiry resolves the previously observed discrepancies and retains their history. It does not clear webhook exceptions.

In Test, a closed first checkout with only failed first-period attempts and no established billing period can be recorded as failed. Uncertain results stay open for review. An overdue retry without a successful payment cannot extend access. When an inquiry confirms only failed attempts for the next period, the scheduler checks back after 15 minutes. A recovery event alone cannot replace the matching successful payment.

Orders expire at the end of the purchased term. There are no automatic charges.

Live confirmations use the current account email and HTTPS links to starrudder.cc. Test deliveries use only WAFFO_TEST_RECEIPT_TO or stay in preview.

The incremental `202612270010_order_delivery` migration adds optional checkout language, confirmation state and next check time. Regenerate Prisma Client and restart the server after migrating. Existing purchases do not trigger retroactive emails.

Apply `202612270015_admin_delivery` and regenerate Prisma Client before using the two super-admin actions in `/admin?view=orders`. Both require a reason. **操作审计** records the operator, time, reason and outcome.

- **对账差异 → 导出对账差异** downloads a UTF-8 CSV of all open order reconciliation differences across pages. Each row lists the environment, order ID, UTC timestamp, amount in minor units and reason. Buyer email and raw callbacks are excluded. Use the batch ID from the filename to find the audit entry.
- **购买确认邮件 → 补发购买确认邮件** uses the same environment-specific recipient rules for paid orders with a linked account and a successful first payment that has not been fully refunded. The original delivery record stays intact. Each request ID is single-use. A pending send blocks further attempts, and a 60-second cooldown applies per order. Check the SMTP logs if a send remains pending or unconfirmed.

After migration `202612270016_replay_grants` and Prisma Client regeneration, inspect **本期权益** under a payment. A super-admin can open **对账与退款记录 → 重放权益发放** for a processed Test `order.completed` event. Confirm the payment and period and enter a reason. The server checks the stored verified event against the current merchant, order, provider payment ID, amount and active period. Resolve open reconciliation differences, disputes and pending refunds first.

Replay only inserts missing grants for the original period. The order lock and unique grant keys preserve existing grants, including revoked ones. Payment state, billing dates and emails remain unchanged. The audit entry includes the order, event number, operator, time, reason and number of grants inserted or a blocked result. Raw webhook bodies are not stored. For a missing payment or period, use **展开 → 手动同步订单**.

In Test, the first successful grant queues one confirmation in the checkout language. The signed webhook returns before SMTP runs. The default is a preview in **订单与收款**. To route Test confirmations to a single designated test mailbox, configure `WAFFO_TEST_RECEIPT_TO` along with SMTP and `SEND_REAL_EMAIL=true`. Confirmations link only to the authenticated order page on `NEXT_PUBLIC_SITE_URL`. Keep that origin on the same environment as checkout. If delivery is unconfirmed, inspect the SMTP log before considering a resend. No automatic resend occurs after an uncertain SMTP handoff.

When transaction processing is enabled, due orders are checked on startup and every five minutes, up to 20 per pass. The job checks expired pending orders and paid or refunded orders with pending refund requests. Failed queries and pending orders still waiting for platform confirmation are eligible again after 15 minutes. Run `npm run waffo:reconcile` for one additional pass against the configured environment. This command can send emails and modify payment records. It can close expired unpaid orders and repair current-period grants, but never requests a refund. Merchant settlement statements and historical periods require separate reconciliation.

The `/api/waffo/webhook` endpoint handles `order.completed`, `refund.succeeded`, `refund.failed`, `chargeback.filed` and `chargeback.updated`. Verify signed delivery against the payment and grants in MySQL.

In Test, super administrators can use **订单与收款 → 展开 → 手动同步订单** to reconcile the purchase against Waffo. Retrying checkout after 30 minutes also checks the pending order. Both the local and remote order must be at least 30 minutes old before requesting cancellation of an unpaid pending order. A missing order or ambiguous payment stays open for review.

Digital purchases are generally non-refundable, subject to mandatory legal rights. Pricing and Test checkout link to the [purchase terms](/terms#digital-products). Order details direct customers to the support email configured in `siteConfig.contact`. Test orders grant no commercial rights.

**申请退款** requires explicit confirmation for live orders and sends a merchant refund request for the latest confirmed period. The reason is visible to the buyer. The server signs the [merchant refund ticket request](https://docs.waffo.ai/api-reference/endpoints/refunds/create-refund-ticket) directly because the installed SDK only exposes the customer ticket method. An unresolved request blocks resubmission. Check the order and the Waffo ticket before further action. A full refund revokes the corresponding period. Partial refunds retain access.

Apply `202612270017_chargeback` and regenerate Prisma Client before subscribing the Test endpoint to `chargeback.filed` and `chargeback.updated`. The handler matches signed notifications to a successful payment and records each case and event atomically. The newest provider timestamp controls the case summary. A missing deadline or amount on an update preserves the last reported value.

In **订单与收款**, use **退款处理中**, **退款失败** or **拒付记录**, or search by the Waffo chargeback ID. Review the amount, response deadline and channel status in Waffo before acting. Submit evidence there. Channel statuses are open-ended. Any recorded case blocks new merchant refund requests and manual grant replay on that payment, even after a status change. Customer complaints (`dispute.*`) are currently unsupported here.

Apply `202612270018_dispute_review` and regenerate Prisma Client. The first signed Test notification for each new chargeback saves a snapshot of order terms, payment, period, recorded grants, first confirmation status and site verification and connection times. **订单与交付快照** omits buyer email, domains, site keys and callback bodies. Connection timestamps describe the order's sites and may fall outside the disputed period. Older cases have no historical snapshot.

In **拒付记录**, a super-admin can use **暂停本期权益** or **解除本案暂停** after checking Waffo. Confirm the case and enter a reason. Each hold applies only to the matching active Test period. Hosted effects and unlimited SEO resume after the last hold clears, subject to the original expiry and revocations. Other purchases, refunds and payment status remain independent. Check **操作审计** for the order, case, operator, time, reason and result. Channel updates never change access automatically.

Apply `202612270019_dispute_decision` and regenerate Prisma Client. In **订单与收款 → 待结案**, open the Test case. **导出申诉证据** downloads a UTF-8 text file containing the original snapshot and a separate section with the last reported channel details. Review it locally before submitting evidence in Waffo. Cases without a snapshot cannot be exported.

After verifying the merchant outcome in Waffo, use **登记结案**. A win or a loss with access retained releases only this case's hold. For a loss with permanent revocation, enter the full case ID. This removes access for the active period and prevents reconciliation from reissuing those grants. No money moves. Decisions are final in this console. Subsequent notifications can update the channel status independently. Search **操作审计** by case ID for the decision and export history.

For local forwarding without a public endpoint, sign in to the matching Test merchant with the Pancake CLI. Run `npm run waffo:listen` in a separate terminal and wait for the ready message before paying. Use the built-in sandbox payment options only. The listener verifies the CLI's temporary signing key in its own process and calls the same handler as `POST /api/waffo/webhook`. Stop it after testing. Registering a public HTTPS endpoint is a separate check. Never use the CLI signing key for public callbacks.


`npm run db:migrate` includes `npm run plans:init`. It adds the [lifetime catalog entry](prisma/plans.json), leaving existing orders and retired plans intact. Binding conflicts roll back the seed. This step does not write to Waffo.

StarRudder costs USD 19.98 once for all current and future paid tools and effects, unlimited live SEO scans, unlimited personal and client domains and site analytics. Hosting and updates run for at least three years and continue while the service operates. If hosting ends, customers receive a self-hostable version. Follow the [read-only acceptance procedure](DEPLOYMENT.md) to run `npm run waffo:first-payment` with `ORDER_ID` and verify the payment, completion event, grants and SMTP handoff.

1. Use `WAFFO_ENV=test` locally. Run `npm run waffo:check` to compare the active Test product with the local plan and public price. This read-only check reports production permission and publication status. It can pass while publication is blocked. It does not verify live product content or enable payments.
2. Open /admin?view=plans as a super administrator. Save a local draft, bind an existing one-time product by product ID or create a new one. Write the description and benefits in English. Saving a binding updates the remote product. Existing media is retained. New products use a local brand cover. Changes to multi-currency prices require separate review.
3. The server SDK verifies the credential environment and store through a read before each catalog operation. Saving a plan only writes Test product content. A pending or unverified write must be checked against the merchant dashboard before another creation. Bind the existing ID to resolve an uncertain creation. Updating a product may activate a new Test version. Sync enables automatic description translation (shared across Test and Production) and verifies it without changing the name translation setting. Sync records the returned status without issuing a separate activation or deactivation request.
   Keep `WAFFO_ENV` blank on the free production deployment. For the approved production store, use `WAFFO_ENV=production`, `WAFFO_MERCHANT_ID`, `WAFFO_STORE_ID`, the Test key in `WAFFO_PRIVATE_KEY` and a separate production key in `WAFFO_PROD_PRIVATE_KEY`. Keys accept PEM or Base64 PKCS#8 and must stay server-side. Missing or reused keys block publication. Run `npm run waffo:check -- --production` for a read-only comparison including callback events. It does not save admin status or create payment sessions.
4. Click 核对版本 to compare the current local, Test and Production records. Only a matching active Test version with production permission and no live version can be published. A super administrator must click 发布到生产 and enter the plan name. Waffo supports first publication only. The server verifies the live result and audits the attempt and outcome. If interrupted, check versions before retrying. Existing live versions require separate changes in Waffo.
5. Run npm run test:admin for local administration checks and npm run test:waffo for SDK tests with mocked outbound HTTP and disposable MySQL records. Neither test creates a remote product.

### Website effect previews and private builds

Browse [/effects](/effects) or [/zh/effects](/zh/effects) to filter all 141 effects. Newest batches appear first. Gallery cards link straight to localized detail pages with a live scene, controls, usage tips and related effects. Each page includes canonical and alternate links, a scene-specific social image and WebPage and BreadcrumbList structured data. Only the selected animation runs. Settings are saved per effect and version in the current tab when session storage is available.

For website tools, put the matching markup in the page before loading the downloaded JS or hosted embed with `defer`. Use one example per tool.

```html
<!-- Scroll reveal. Elements already on screen are left alone. -->
<h2 data-sr-reveal="up">A heading that arrives as you scroll</h2>
<span data-sr-reveal-count="2400">2,400+</span>

<!-- Tilt cards. Put it on product cards, pricing boxes or images. -->
<article data-sr-tilt="10">Product card</article>

<!-- Cookie jar. Optional scripts stay inert until their category is allowed. -->
<script type="text/plain" data-sr-consent="analytics" src="/analytics.js"></script>

<!-- Infinite marquee. Put any logos, reviews or announcements inside. -->
<div data-sr-marquee>
  <span>StarRudder</span>
  <span>Daily ideas</span>
  <span>Customer stories</span>
</div>

<!-- Before/after slider. Use two marked images or data attributes on an empty box. -->
<div data-sr-before-after="16 / 9" data-sr-before="/before.webp" data-sr-after="/after.webp" data-sr-position="50"></div>

<!-- Typewriter. The original heading stays as the no-JavaScript fallback. -->
<h2 data-sr-typewriter="We build websites. | We shape ideas. | We bring pages to life.">We build websites.</h2>

<!-- Light switch needs no markup. This optional marker changes its side and cord length. -->
<span data-sr-light-switch="left" data-sr-light-length="120"></span>

<!-- Reading ruler needs no markup; its toggle button appears on the page. -->

<!-- Tab whisper. The marker is optional; both attributes override its defaults. -->
<span data-sr-tab-whisper="Your cart misses you" data-sr-tab-icon="auto"></span>

<!-- Quote share. Visitors select text inside the marked article. -->
<article data-sr-quote-share>
  <p>Select a sentence to copy it or create a link to the exact words.</p>
</article>

<!-- Image zoom. Mark an image directly or a wrapper containing images. -->
<img src="/lake.webp" alt="Mountain lake" data-sr-zoom>

<!-- Reading comfort. The Aa panel changes only the marked article. -->
<article data-sr-comfort>
  <p>Make this passage easier to read.</p>
</article>

<!-- Local time. Keep a machine-readable UTC value in datetime. -->
<time datetime="2026-07-04T13:30:00Z" data-sr-local-time>Saturday, 13:30 UTC</time>
<time datetime="2026-07-04T13:30:00Z" data-sr-local-time="time">13:30 UTC</time>

<!-- Reading progress. Only the marked article affects the bar and time left. -->
<article data-sr-progress>
  <p>Long article text goes here.</p>
</article>

<!-- Carbon meter. The empty container receives the estimated footprint label. -->
<div data-sr-carbon></div>

<!-- Read aloud. Mark the article paragraphs you want browser speech to read. -->
<article data-sr-read>
  <p>The lake is quiet in the morning.</p>
  <p>A wooden boardwalk leads toward the water.</p>
</article>

<!-- Table of contents. Use data-sr-toc="side" on the empty container for a sidebar. -->
<nav data-sr-toc="side" aria-label="Contents"></nav>
<article data-sr-toc-content>
  <h2>Before you go</h2>
  <p>Bring water and a light jacket.</p>
</article>

<!-- Copy code. The language label is optional; language-* classes also work. -->
<pre data-sr-code="JavaScript"><code>const ready = true;</code></pre>

<!-- Back to top needs no markup. -->

<!-- FAQ. Direct h2–h4 headings with plain text each followed by one answer. -->
<div data-sr-faq>
  <h2>When is check-in?</h2>
  <p>Pick up your key from 3 pm.</p>
  <h2>Is breakfast included?</h2>
  <p>Yes, from 7 to 10 am daily.</p>
</div>

<!-- Quote card. Visitors can select up to 160 characters from the marked text. -->
<blockquote data-sr-quote-card>The lake holds the last light of the day.</blockquote>

<!-- Breathing break. The button opens a dismissible 4–2–6 breathing timer. -->
<button type="button" data-sr-breathe>Pause for a breath</button>

<!-- Vision simulation. Mark the content region, not a fixed or full-page wrapper. -->
<article data-sr-lens>
  <img src="/colour-palette.webp" alt="Colour palette">
  <p>Choose a colour palette for the chart.</p>
</article>

<!-- Exit popup. Supply your own message and link. -->
<div hidden data-sr-exit>
  <h2>Before you go</h2>
  <a href="/guide">Read the guide</a>
</div>

<!-- Shipping bar. USD 32 in the cart, USD 50 threshold. -->
<div data-sr-shipping="5000" data-sr-cart="3200" data-sr-currency="USD"></div>

<!-- Age gate. Only the marked block is hidden. -->
<section hidden data-sr-age="18">Age-restricted content</section>

<!-- Lite video. Replace VIDEO_ID_11 with your 11-character YouTube ID. -->
<button type="button" data-sr-youtube="VIDEO_ID_11" aria-label="Play trail video">
  <img src="/trail.webp" alt="Trail video poster">
  Play
</button>

<!-- Page feedback. Replace the action with your own endpoint. -->
<form method="post" action="/feedback" data-sr-feedback>
  <input type="hidden" name="page" value="guide">
</form>

<!-- Anchor links -->
<h2 id="scenic-stops">Scenic stops</h2>

<!-- Contact button. Replace these examples with your contact details. -->
<a data-sr-contact href="mailto:hello@example.org">Email</a>
<a data-sr-contact href="https://example.org/booking">Book a visit</a>

<!-- Newsletter slide. Mark your existing signup form and keep its real endpoint. -->
<form hidden data-sr-newsletter action="/newsletter" method="post">
  <label>Email <input type="email" name="email" required></label>
  <button type="submit">Subscribe</button>
</form>

<!-- Link preview. The same-origin image is optional. -->
<a href="/guide" data-sr-preview="Walks by the lake" data-sr-image-src="/lake.webp">Guide</a>

<!-- Footnotes -->
<a href="#note-1" data-sr-note>[1]</a>
<p id="note-1">Source and context</p>

<!-- Form autosave. Only mark non-sensitive fields. -->
<form data-sr-autosave="trip-notes">
  <label>Notes <textarea name="notes" data-sr-draft></textarea></label>
</form>

<!-- Lightbox -->
<button type="button" data-sr-lightbox><img src="/lake.webp" alt="Mountain lake"></button>
<button type="button" data-sr-lightbox><img src="/peak.webp" alt="Snow peak"></button>

<!-- Cart timer. Use a non-sensitive identifier for each distinct hold. -->
<div data-sr-cart-timer="600" data-sr-cart-key="weekend"></div>

<!-- Count up -->
<span data-sr-count>2,400</span>
<span data-sr-count>98.5%</span>

<!-- Section dots -->
<section data-sr-section="Overview">Overview content</section>
<section data-sr-section="Details">Details content</section>

<!-- Testimonial slider. Replace the placeholders with approved quotes. -->
<div data-sr-testimonials>
  <span hidden data-sr-quote="Author A">First quote</span>
  <span hidden data-sr-quote="Author B">Second quote</span>
</div>

<!-- Sticky buy bar. Mark the existing product and cart controls. -->
<h1 data-sr-product>Trail flask</h1>
<span data-sr-price>$24</span>
<button type="button" data-sr-buy>Add to cart</button>

<!-- Social proof. Supply real public updates only. -->
<span hidden data-sr-proof>First public update</span>
<span hidden data-sr-proof>Second public update</span>

<!-- Star rating. Keep the number input inside its original form. -->
<label for="score">Rate your visit</label>
<input id="score" name="score" type="number" min="1" max="5" required data-sr-rating>

<!-- Open now. Use an IANA time zone and a daily 24-hour interval. -->
<div data-sr-hours="21:00-04:00" data-sr-zone="Asia/Shanghai"></div>

<!-- Recently viewed. Only mark titles on public pages. -->
<h1 data-sr-recent>Mountain trails</h1>
<div data-sr-history></div>

<!-- Reading time -->
<article data-sr-reading>Article text goes here.</article>

<!-- Announcement bar -->
<span hidden data-sr-announcement>New arrivals</span>
<span hidden data-sr-announcement>Free delivery this weekend</span>

<!-- Image hotspots. Match the wrapper to the rendered image. -->
<div data-sr-image>
  <img src="/lake.webp" alt="Lake and cabin" style="display:block;width:100%">
  <span hidden data-sr-spot="30,45">Lakeside cabin</span>
</div>

<!-- Wishlist hearts -->
<a href="/products/bag" data-sr-wish="Canvas tote">View tote</a>

<!-- Command palette. Links in nav are included automatically. -->
<button type="button" data-sr-palette>Search pages</button>
<a href="/pricing" data-sr-command="Pricing">See plans</a>
```

Scroll Reveal observes marked elements only once they are below the viewport at installation. It never sets initial hidden styles, so content already on screen stays untouched and search engines and no-JavaScript visitors receive every word. As elements enter view, they fade, slide or zoom in with a small stagger. Supported values are `up`, `fade`, `zoom`, `left` and `right`; `data-sr-reveal-delay` adds milliseconds. `data-sr-reveal-count="2400"` animates a number from its original text, preserving prefixes, suffixes, decimal places and comma grouping. Reduced motion leaves everything in its natural state. Removing the effect cancels pending work and restores number text and inline styles.

Tilt Cards adds pointer-driven 3D rotation to `data-sr-tilt` elements. The value sets the maximum angle from 4 to 20 degrees. A pointer-following glare sits inside the card without intercepting clicks, while the extra shadow moves opposite the pointer to suggest a moving light source. Cards keep their own base transform, shadow and transition and ease back to them on pointer leave. Touch input is left alone so scrolling remains natural, and reduced motion keeps cards flat. Removing the effect restores every inline declaration and removes the glare element.

Cookie Jar is a consent banner isolated in a shadow root so site CSS cannot change its layout. Accept All, Reject Optional and Customize are equally reachable. Optional categories are Analytics, Embedded content and Marketing; none is ticked on a first visit. The jar fills as categories are allowed and a small persistent cookie button reopens the choices later. Consent is stored as JSON in `localStorage` under `starrudder-cookie-consent-v1`, with strictly necessary storage kept available for that preference. Scripts marked `type="text/plain"` and `data-sr-consent="analytics|embeds|marketing"` are copied back into executable script elements only after their category is granted. Nonce and other attributes are preserved; use `data-sr-type="module"` for module scripts. Google Consent Mode v2 receives a denied default once per page and an update whenever choices change, including analytics storage, ad storage, ad user data, ad personalization and functionality storage. Previously loaded code cannot be un-executed after later withdrawal. Newly denied tags stop receiving updated consent, and reloading the page removes the active script.

Infinite Marquee turns the children of each `data-sr-marquee` container into a repeating flex row. It clones only decorative copies, removes duplicate IDs, marks copies hidden from assistive technology and makes their controls inert. Moving over the row or focusing it pauses motion. Dragging with a mouse or finger changes position and release continues with friction. While the container has focus, Space toggles the automatic pause and the arrow keys nudge the row. Reduced motion starts paused. The scrollbar stays hidden and vertical page scrolling remains available.

Before/After Slider uses an invisible native range control over two images, so pointer dragging, touch and keyboard arrows work together. Mark each source image with `data-sr-before` and `data-sr-after`. An empty container can instead use `data-sr-before`, `data-sr-after` and an optional `data-sr-before-after="16 / 9"` aspect ratio. `data-sr-position` sets the initial percentage from 0 to 100. The overlay clips the second image at the handle position and exposes `aria-valuetext`. Existing source images remain untouched underneath, and removal restores the container's original style.

Typewriter enhances real `data-sr-typewriter` headings. Separate phrases with `|`; the original heading text remains in the page without JavaScript. The script measures the longest phrase with a hidden copy and reserves that height to prevent jumping. A screen reader receives the complete set of phrases through the heading's accessible name while the animated text stays hidden. Typing, deletion, pause and caret blinking use one animation frame loop per heading. Reduced motion shows the first phrase in full, and removal restores the original child nodes and label.

Light Switch adds a real pull-cord button at the top edge. Clicking or pressing it toggles a local smart dark mode: the page uses an invert and 180 degree hue rotation, while images, video, canvas, iframes and image-only background elements receive the opposite filter so their colours are preserved. The choice is stored in `localStorage` under `starrudder-light-switch`. A marker with `data-sr-light-switch="left"` and `data-sr-light-length="120"` moves and resizes the cord. Returning to light mode restores every original CSS filter and adds a brief flicker unless reduced motion is enabled. A body-wide filter can shift fixed elements and is a smart fallback for sites without hand-written dark colours. Background photos behind text can also shift; test those layouts before publishing.

Reading Ruler adds a small toggle button at the bottom left. When enabled, two pointer-transparent layers dim everything above and below a clear horizontal band. Moving the pointer, dragging a finger, or using Arrow Up, Arrow Down, Home and End while the toggle has focus moves the band. The size setting controls the band height. Escape turns it off. Links, buttons and scrolling remain usable, and turning the ruler off removes both layers.

Tab Whisper changes `document.title` when the visitor blurs the page or switches tabs. Add `data-sr-tab-whisper="Your own message"` to a marker element to replace the default message, and optionally add `data-sr-tab-icon="auto"` for a generated icon or a safe same-origin, HTTPS or image data URL. The generated icon is a data URL, so a strict `img-src` policy must allow `data:` when using `auto`. It temporarily adds an icon link and disables existing icon links, then restores the exact title and icon relationships on focus or visibility return. Removing the effect also restores them. External icon URLs are fetched only by the browser when the visitor leaves.

Quote Share watches selections inside the first `data-sr-quote-share` article and places a small toolbar above the selected words. Copy Quote copies the normalized selection. Copy Link builds a Text Fragment URL ending in `#:~:text=` that asks supporting browsers to open the page at those words. The helper includes up to 300 selected characters, with hyphens encoded so they cannot act as fragment separators. Full quotes are still copied when a link is shortened. If the link clipboard is unavailable, a read-only field is selected for manual copying. The tool uploads nothing and changes no page content.

Image Zoom works on `data-sr-zoom` images or images inside a marked wrapper. A click or Enter/Space opens a dark modal backdrop and animates the existing image from its rendered rectangle to a viewport-fit target. Clicking, scrolling, dragging on touch, or Escape closes it and animates back to the image's current position. Reduced motion uses an immediate transition. Focus moves to the close control and returns to the original image. The image attributes and cursor are restored when the effect is removed.

Reading Comfort adds an `Aa` button that opens four toggles for larger text, more line and letter spacing, a plain typeface, and no animations. The controls affect only the first `data-sr-comfort` article. Animation suppression pauses existing Web Animations and disables CSS animations and transitions inside that article. Closing the panel keeps the chosen settings. Removing the effect restores the article's original styles and running animations.

Local Time reads `datetime` from marked `time` elements and replaces the visible fallback with text from the visitor's browser locale, time zone and 12 or 24 hour clock. The machine-readable `datetime` stays unchanged. The default shows date and time. Use `data-sr-local-time="date"` or `"time"` for one part, and keep a readable server-rendered fallback for visitors without JavaScript. Invalid dates keep their original text.

Reading Progress adds a thin top bar and a small label for the first `data-sr-progress` article. Progress follows how much of that article has passed the reading line, and the minutes left count only headings, paragraphs, quotes and list items still ahead using the same 200 words per minute model as Reading Time. It does not measure the rest of the page. The preview keeps scrolling available while hiding its scrollbar.

Carbon Meter estimates the emissions from loading the current page by adding `transferSize` from the Navigation and Resource Timing APIs. It uses the Sustainable Web Design 2022 factors of 0.396 kWh per GB and 442 g CO₂e per kWh, about 175 g CO₂e per GB. The value is a rough local estimate. Cached resources report zero transferred bytes, and cross-origin resources without Timing-Allow-Origin can omit their transfer size, so the result can be lower than an audit. It makes no network request. Add one or more empty `data-sr-carbon` containers, or let the effect place a small label at the bottom left.

Read Aloud adds a small player to the first `data-sr-read` article. It reads one heading, paragraph, quote or list item at a time with the browser's Web Speech voice, marks the current passage and pauses when the tab is hidden. Voice selection and availability come from the browser and operating system. No audio file is uploaded or stored, and unsupported browsers show a disabled player. Stop, navigation or removing the effect cancels its speech.

Table of Contents reads h2–h4 headings from the first `data-sr-toc-content` article and fills the `data-sr-toc` container. Missing IDs are added while it runs, and links update the URL fragment and mark the section in view. Inline is the default. Add `data-sr-toc="side"` to the empty container for a floating sidebar. Duplicate existing IDs are skipped.

Copy Code wraps every `pre` block on the page with a fixed control strip. The language label comes from `data-sr-code` or a `language-*` class. Long lines scroll inside the block while Copy stays in the corner. The button writes to the clipboard and falls back to a text selection when direct clipboard access fails. Removing the effect restores the original blocks and structure.

Back to Top installs automatically without markup. A round button appears after scrolling, its ring fills with progress and one click returns to the top. Smooth scrolling becomes an immediate jump with reduced motion. Focus moves to the page heading or main landmark when available. The preview stays scrollable while hiding its scrollbar.

FAQ accordion requires direct h2–h4 children with plain text and a following answer element. Headings that already contain links or other markup are skipped. The answers stay readable without JavaScript. Each question becomes a button with `aria-expanded` and keyboard navigation through Arrow Up, Arrow Down, Home and End. Opening one answer closes the others in the same group.

Quote card lets a visitor select text inside the first `data-sr-quote-card` element and save up to 160 characters as a PNG. The text is drawn on the canvas in the browser and the download stays local. A button in the selection bar preserves the selection when clicked. The exported image uses the page title and hostname as a credit. Escape dismisses the bar.

Breathing break opens a modal with an automatic inhale, hold and exhale cycle of 4, 2 and 6 seconds. Pause, Resume and Escape work while the timer is open. Leaving the tab pauses the cycle. With reduced motion enabled, the circle stays still and the text countdown continues.

Vision simulation applies a temporary SVG colour filter, grayscale, blur or low contrast to the first marked region. The simulation is a visual approximation and cannot certify accessibility. It keeps the region's original inline filter and restores its original style attribute when removed. Escape returns to the original view.

The exit popup shows one hidden block when a pointer leaves at the top or a touch gesture scrolls back up quickly. It keeps the original links and does not intercept navigation. It runs once per tab session when session storage is available, otherwise once per installation. Shipping uses a positive threshold and a nonnegative total in integer minor units. Update `data-sr-cart` when the eligible subtotal changes. The store still calculates shipping at checkout.

Age confirmation is a self-declaration. The hidden block is present in the HTML and stays hidden without the script. Enforce actual restrictions on the server. Only a positive answer is remembered for the age threshold in this tab session. No birth date is collected. Lite video uses your poster button and creates a YouTube privacy-enhanced iframe on click. Host the poster locally and allow `https://www.youtube-nocookie.com` in your site's frame-src policy. Provide a separate fallback link if needed.

Page feedback needs a dedicated POST form. Keep the existing page identifier, validation and CSRF protection. Yes posts `helpful=yes` immediately. No reveals a comment box and posts `helpful=no` plus an optional `comment` of up to 1,000 characters on confirmation. StarRudder does not collect the response. Anchor links use the IDs already on h2–h4 headings, omit query strings and allow manual copying. The demo copies example.org URLs.

Offline notice needs no markup. It reflects browser connectivity, which cannot guarantee that your server is reachable. The contact menu uses the text and destination of marked HTTPS, mailto, tel and sms links. The demo simulates contact actions.

The newsletter card opens after one third of the available scroll distance. Dismissal lasts for the tab session if session storage is available. StarRudder does not send email or provide a subscription endpoint. Link previews use supplied metadata and only load the optional image on demand. Footnotes show the text of a same-page target.

Autosave stores named text inputs and textareas marked with `data-sr-draft` in this browser's local storage, keyed by pathname and form ID. Give each field a distinct name. Drafts persist across visits and are readable by other scripts on the same origin. Avoid shared devices and private or sensitive fields. Returning visitors can restore empty fields or discard the draft. Reset clears it. After a successful submission, dispatch `form.dispatchEvent(new Event("sr:submitted"))` before leaving the page. A failed submission should keep the draft.

The lightbox groups marked buttons and uses the current image sources and alt text. Cart timers accept 1–86400 seconds and persist the first deadline in this tab's session storage. Use a new key for a new hold. Storage must be available. The timer only displays a deadline. Enforce inventory and expiry on your server. Count up uses plain text with optional comma groups and up to six decimal places. Section dots follow marked sections in document order.

The testimonial carousel starts manually. Social proof cycles through the supplied text without fetching orders. Publish only consented content. The sticky bar mirrors one product per page and clicks the original cart button. Never attach it to a direct payment action. It tracks text and disabled state changes on the marked elements. The rating control writes an integer from 1 to 5 to the original field and dispatches input and change events. Your server still handles validation and storage.

Opening hours can span midnight. Invalid hours, identical opening and closing times or unknown time zones suppress the card. Recently viewed saves up to five marked titles and URL paths in this tab's `sessionStorage` without queries or fragments. With storage disabled, only the current visit is available. Reading time uses visible text at installation. The page preloader needs no markup. It runs from script installation until load or eight seconds, with a brief completion effect for already loaded pages.

Hotspots use percentages from the left and top. The wishlist stores same-origin product URLs and names in `localStorage` under `starrudder.wishlist.v1`. Use public product links without secrets. With storage blocked, selections last only for the current page. The gallery demo uses memory only. Open the palette with Ctrl/Cmd + K, then use arrows, Enter or Escape.

All 141 effects support previews and hosting. With the dev server on port 4000, run `node --experimental-strip-types scripts/test-effect-demos.mjs` to check desktop and mobile layouts, reduced motion, pause, playback and colour changes in Chrome.

The glass navigation, glass toasts, dynamic island and page transition detail pages and offline HTML files show interactive demos. Install the hosted script or downloaded JS after the page markup to use the live behavior.

- Add `data-sr-nav` to an existing `nav` for a frosted surface and link or button highlights. Check text contrast against your own background.
- Add `data-sr-toast="Saved"` to a button to display a short plain-text notice on click. Use your application to confirm successful operations.
- Dynamic island tracks document scroll progress automatically on scrollable pages.
- Page transitions play on entry, history restoration from cache and hash changes. After client-side routing, use `window.dispatchEvent(new Event("sr:transition"))` to replay the transition.

For Page Asteroids, Prism Paddle or Page Gravity, put a button with `data-sr-play` outside a display panel marked `data-sr-target`. Use visible, non-interactive block children as pieces and leave room for movement below them. The first 32 eligible children participate. Install the hosted script or downloaded JS after the markup. The button toggles play. Escape, scrolling or resizing also restores the panel. Reduced motion disables the installed animation.

Secret code listens for ↑ ↑ ↓ ↓ ← → ← → B A outside editable fields. For touch input, add `data-sr-secret` to a button and tap it five times within three seconds. Marker highlight animates a `span` marked with `data-sr-marker` when it enters the viewport.

For Page Snap or Page Burn, add `data-sr-snap` or `data-sr-burn` to a trigger button and `data-sr-target` to a single display panel. Keep controls outside the panel. The temporary clipping effect ends automatically or on Escape. Install the hosted script or downloaded JS after the markup. Offline HTML contains interactive illustrations.

For magnetic buttons, mark each participating button or link with `data-sr-magnet`. The hosted effect leaves unmarked elements alone. Add `data-scramble="Hello"` to the text scramble installation script to display a short message near each tap. Standalone text exports use the detail page input.

Add `data-love-note="With love"` to the hosted script for a public note of up to 16 characters. Mark a target with `data-sr-hat` to position the Santa hat above it. Leave enough space for the hat.

Add `data-bunting="HAPPY BIRTHDAY"` to the hosted script for custom pennants. The detail page also embeds your text in standalone downloads. Rose petals rest on visible h1, h2 and h3 headings within their container or on the hosted page.

The four free effects export a transparent embed script, external JS and an offline HTML demo. See [/docs](/docs) or [/zh/docs](/zh/docs) for installation and CSP guidance. The demo background is separate from the exported overlay. Paid downloads use the settings shown on the detail page.

`npm run dev` and `npm run build` generate the free scripts in `build/free`. Run `npm run predev` before invoking Next directly or after editing the renderers during development. With a local server running, use `node --experimental-strip-types scripts/test-effect-pages.mjs http://127.0.0.1:4000` to check filtering, simulated login return, clipboard fallback and offline playback in Chrome.

The project uses original Canvas 2D drawings and procedural WebP scenery in `public/data/scenes`. The backgrounds were generated locally from seeded noise, gradients and geometry with NumPy and Pillow. The thumbnails combine those backgrounds with the paused first frame. No external photos, fonts, textures, audio or third-party animation code are included in the effect modules. The page UI and its icons stay in the application.

Run `npm run build:effects` to compile each renderer as standalone browser ES modules under `build/effects/<slug>/<version>/`. Serve the entire version directory locally for testing. Import `mount` from `index.js`, pass an element with a nonzero size and optional settings, then call `update(partialSettings)`, `pause(true)`, `pause(false)` or `destroy()` on the returned instance. The glass overlay simulates highlights and water flow without capturing the page behind it. Use a dedicated decorative host behind text and controls when contrast matters.

Keep build/paid and build/hosted outside the public root. POST /api/billing/downloads verifies an active grant. My websites provides a standalone copy of the published animation. Load that file with a deferred script tag instead of the hosted loader. Apply page and schedule constraints on your own site. Hosted analytics are not included.

### Effect performance checks

Start a local production server and run `npm run bench:effects -- http://127.0.0.1:4000`. This rebuilds the private staging modules and runs a disposable Chrome profile against an empty page and the Chinese pricing page. Close other heavy applications before comparing runs. The two viewports run on the same computer.

The script reports the sum of individually gzipped JavaScript modules, animation frame callbacks per second, total renderer main-thread task time in milliseconds per second, and change in live JavaScript heap in KiB after garbage collection. Each row uses a fresh navigation. The baseline row measures the same page without an effect. The heap measurement excludes GPU and canvas buffers and can include unrelated page initialization. Compare repeated runs before drawing conclusions about small differences.

The countdown generator keeps its own short, offline celebration inside the exported script. An active countdown finishing in a hidden tab waits for visibility. Opening an already expired export shows the final state immediately. Identical snippets in the same container share one countdown. Use distinct mount elements for separate copies.

### Administration

Sign in to the Chinese-only console at [/admin](/admin). The default [dashboard](/admin/dashboard) shows the four summary counts. Other views fetch only the selected list. Use the left sidebar or the mobile menu to browse accounts, SEO usage, effect drafts and plan benefits. Effect previews are read-only. Super administrators manage Test plans in the plans view. Super administrators can inspect payment attempts under 订单与收款. The console restores the selected menu from the view query parameter. Run `node --experimental-strip-types scripts/test-admin-menu.mjs` against the local dev server to check all ten lists, search, order warnings, responsive layouts and menu reloads with simulated admin responses. The public account and the administrator account use separate tables, credentials, cookies and sessions. The public login switch does not control administrator access.

Super administrators can open `/admin?view=sites` to search the current merchant and environment by domain, email, order ID or site key. Pausing is reversible by the owner. Restoring the previous release creates a new revision and preserves the pause state. Removing a site requires its exact domain and permanently deletes its release history and daily views. Each change requires a reason and records the site key, order ID and revision in the same transaction. Deploy migration `202612280001_admin_sites` and regenerate Prisma Client before using these actions.

Super administrators see order alerts on the dashboard. Select a count to inspect matching Test and production orders. Each alert counts distinct orders. Pending orders appear after 30 minutes. Payment and refund failures cover the last 24 hours. The entitlement check matches six effects and unlimited SEO to the current paid period and allows five minutes for missing period dates. It excludes fully refunded payments and disputes with suspended or permanently revoked access. Other alerts cover reconciliation differences, notifications awaiting review, and unresolved disputes.

The visible dashboard refreshes every minute while idle. Service counters cover the current UTC hour and the previous 23 hours. They count webhook signature failures (401), other unsuccessful webhook responses and hosted script handler errors (503). Normal script 404s are excluded. Migration 21 adds hourly counts by category only. Routine cleanup removes buckets older than seven days. Failed counter writes log a server error and are never backfilled.

### Feishu operations alerts

Create a custom bot in the intended Feishu group. Set `FEISHU_WEBHOOK_URL` to its HTTPS webhook on `open.feishu.cn`. Leave bot signature verification disabled. If you use keyword validation, allow `StarRudder`. Keep the webhook private. Restart the Node server after changes. A blank URL disables delivery. Operations alerts use Feishu exclusively.

Only a production Node process sends Feishu notifications. Run a single instance. It checks on startup and every five minutes. Order alerts include only LIVE orders, including missing grants. The admin dashboard retains both Test and LIVE orders. Service failure counts remain global. Failed monitoring queries trigger a separate warning. Each successful notification suppresses that category for an hour or until a check observes zero. Failed deliveries retry on the next check if the issue persists. Cooldowns are local to the process and reset on restart. Use independent uptime monitoring for server outages. Run `node --experimental-strip-types --test scripts/test-feishu.mjs` to test with simulated delivery.

After deploying migrations, run `npm run admin:init` once from the project root with a private writable `.env`. On an empty administrator table this creates the super administrator `admin` and appends a random temporary password under `ADMIN_INITIAL_PASSWORD`. Sign in, change the password, then remove that line. The initial value no longer works after the change. Rerunning setup never resets an existing account. Never reuse a development password in production. Use HTTPS and configure NEXT_PUBLIC_SITE_URL before building for production.

Super administrators can create and disable read-only administrators, set or revoke manual SEO Pro access, end user sessions and review audit records. Read-only administrators can inspect user and guest balances, grants and successful scan history. Searches use exact email, user ID or quota reference. Times in the console are local. Password changes end all sessions for that administrator. Sessions expire after eight hours.

With the local development server listening on 127.0.0.1:4000, run `npm run test:admin` to check permissions and audited operations against temporary records in the same development database.
