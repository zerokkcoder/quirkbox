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

For the first public release, follow the [Chinese server deployment guide](DEPLOYMENT.md). Run `npm run build:production` on the server after applying migrations and initializing the administrator. The free release requires both `SUBSCRIPTION_CHECKOUT_ENABLED=false` and `EFFECT_HOSTING_ENABLED=false`. When sign-in is enabled, the preflight also verifies SMTP without sending mail.

SEO Scan connects directly by default. If the server requires an outbound HTTP proxy, set `SEO_SCAN_PROXY` to its trusted HTTP origin in the server environment. For local development use `.env.development.local`. The proxy must support CONNECT to public IP addresses. Keep TLS verification enabled. Set `SEO_SCAN_LIVE=1` to include the public StarRudder smoke test in the SEO test suite.

### Accounts and SEO trials

Use Node 24, MySQL 8.0 (InnoDB) and a private `.env` based on `.env.example`. URL-encode credentials in DATABASE_URL. Set NEXT_PUBLIC_SITE_URL to the exact public origin before building. Terminate HTTPS at a trusted proxy that replaces X-Real-IP and X-Forwarded-For. Configure SMTP with implicit TLS on 465 or STARTTLS on other ports. SEND_REAL_EMAIL=true enables delivery. No OTPs are printed.

1. Run `npm ci` to generate Prisma Client. Stop old app and CLI writers before running `npm run db:migrate`.
2. The grants migration copies active grants once and retains SeoQuota.proUntil for reconciliation. Manual and legacy access comes from SeoGrant. Subscription access requires a current, unsuspended SEO entitlement matching a successful charge on the same subscription order, period number and exact start and end dates. Full refunds invalidate that charge. The scanner and admin console use the same criteria.
3. Run `npm run test:auth` on a development database. It creates and removes temporary records and simulates delivery. Build and start the app. The Node.js server schedules a cleanup at startup and every 24 hours while running. Use `npm run auth:cleanup` for a manual run. Both paths remove expired sessions, codes, rate limits and expired guest quotas without active grants. They only log aggregate counts. Expiry checks apply immediately, even when cleanup is delayed.

Signed-in users can review active SEO sources, UTC expiry times and unused free scans under `/dashboard/billing` or `/zh/dashboard/billing`. Overlapping grants keep access active until the last valid grant expires. The scan and session APIs return the effective access without the source list.

To pause new sign-ins and registrations, set `LOGIN_ENABLED=false` in the server environment and restart Node. No rebuild is required. Both login code requests and verification stop. Existing sessions, account management, sign-out and anonymous tools stay available. Set it back to `true` (the default) and restart to resume.

### Single-account live Pro purchase

For a real USD 1/month Pro subscription, set the server-only `WAFFO_PRO_TEST_USER_ID` to one registered user's UUID. Leave it blank by default. The server verifies the catalog price and uses Waffo's price snapshot with the product's tax category for that account. Public pricing, Business and sandbox checkout stay unchanged. Cancel renewal in Orders after testing. Clearing the variable and restarting only changes new checkout sessions. See the [paid rollout guide](DEPLOYMENT.md).

### Effect and checkout rollout

Follow the [paid rollout guide](DEPLOYMENT.md) for the approved store. Use `npm run build:paid` with checkout closed first. Verify both versions in the admin panel before rebuilding with checkout enabled. Live checkout requires explicit processing, hosting and checkout switches. Keep `WAFFO_LIVE_PROCESSING_ENABLED=false` on the free deployment. There is no one-time purchase checkout.

| Setting | How to pause | What stays available |
| --- | --- | --- |
| `NEXT_PUBLIC_EFFECTS_GALLERY` | Set to `false` before building and deploy the resulting build. Both language versions of the gallery and details return 404. Public links, pricing previews and sitemap entries disappear. | Documentation, site management and existing embeds |
| `SUBSCRIPTION_CHECKOUT_ENABLED` | Set to `false` and restart Node. The order page hides offers and new checkout requests return 503. | Existing payment links until provider expiry, callbacks, order lookups, renewal management, refunds and grants |
| `EFFECT_HOSTING_ENABLED` | Set to `false` and restart Node. Embed GET and POST return uncached 404 responses. Existing script leases last at most 60 seconds. | Licenses and site configuration. Review changes made during the pause before resuming delivery. |

Set each switch back to `true` using the same release procedure. Apply compatible migrations first. Verify callback processing and reconciliation, then grants and hosting, then public pages. Open checkout last. For a rollback, close checkout first and keep the payment handlers and database intact. Never use a Test checkout switch to authorize production charges.

Email login merges the browser's trial usage into the account once. Three successful network scans are free. Pasted HTML stays free. To grant manual SEO Pro, use the latest reference from the contact email and run `npm run seo:pro -- REFERENCE YYYY-MM-DDTHH:mm:ssZ`. Replace the timestamp with `revoke` to revoke. A guest grant still depends on its one-year cookie until sign-in. Online payments are disabled.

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

Run `npm run test:checkout` against the development server on port 4000 with the local Test merchant and both synced Test subscriptions active. It uses two disposable MySQL accounts and a temporary Chrome profile. It checks that switching accounts on a result page clears the previous order number and keeps the current language. The browser blocks checkout traffic and simulates a failed request and a retry. It checks keyboard activation, pending buttons, request contents and localized result pages, then verifies that checkout created no order. The separate account switch check uses a temporary cancelled order. Run the separate `test:waffo` and `test:commerce` suites for payment and entitlement handling.

### Rollback and recovery drill

1. Use a disposable browser profile and a synthetic Travel Footprint map. Export JSON and keep a separate copy. Record the home, ordered places, coordinates and route styles. Real maps live in the browser and a server rollback cannot restore them.
2. On a failed release, switch the local proxy back to the previous known-good process or restart from its intact directory. Keep the same browser origin. Never overwrite a running build. Verify the served revision, rerun the route checks and retest the failing flow. Keep releases with known privacy regressions isolated from public traffic.
3. In the disposable profile, clear the sample map, reload, import the backup and reload again. Export and compare the complete `state` object with the backup, ignoring the export timestamp. Repeat after returning to the candidate. Stop the rollout on any mismatch. If real records are unreadable, download the original data before attempting recovery and keep it private.

### Orders and entitlements

Signed-in users can open `/dashboard/orders`, `/dashboard/licenses` and `/checkout/result?order=<uuid>` in both languages. The result page reads the current user's order from MySQL. URL parameters cannot confirm payment. Development reads sandbox orders and production reads live orders. Test subscription checkout is available from the Orders page for signed-in users. It never charges real money. In Test, the order owner can stop or resume renewal and review active effect licenses. The old downloads page redirects to licenses. The public production pricing pages link to Orders. Live checkout can charge real money. The Test embed is for local evaluation.

The migration adds six tables. Roll back to the previous application build while keeping these tables and migration history intact. Before requesting a deletion code and again during final verification, the server checks for open transactions, pending refunds, unresolved disputes, subscriptions awaiting cancellation or confirmation, and unexpired subscription grants. Cancel renewal in Orders and wait for the subscription to end. Deletion removes linked sites, releases and daily views, and detaches orders while retaining transaction records for reconciliation and disputes.

Run `npm run test:commerce` with the development server on port 4000 and the local database in `.env`. The test creates and removes temporary accounts and transaction records without contacting a provider.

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

`npm run test:waffo` exercises the live branch with simulated SDK responses, disposable signing keys and temporary MySQL orders. Checkout checks the offer environment, merchant, product and return URL. Reconciliation checks the environment on the subscription and every payment. Scheduled reconciliation, renewal controls, refund requests and mail delivery use the server-selected environment. Live behavior has only been exercised with local fixtures. The store is approved. Both live products and the webhook configuration passed read-only checks. Live delivery and payment acceptance remain pending.

The bilingual workspace at `/dashboard` and `/zh/dashboard` separates website subscriptions from SEO access. It shows domain verification, the three most recent scans and the next setup step. The usage page keeps ten scans. Desktop navigation collapses during client navigation. Mobile navigation opens in a dialog. Business subscribers can view daily impressions at `/dashboard/analytics` or `/zh/dashboard/analytics`. The effect picker is part of My websites.

The `202612270011_effect_sites` migration adds per-order website slots. Open `/dashboard/sites` or `/zh/dashboard/sites` with a paid test subscription. Each hostname uses one slot, including www. Publish the displayed TXT record at `_starrudder.<hostname>` and verify it after propagation. The site key is public and cannot authorize account changes. Unlinking frees the slot. DNS verification does not indicate the hosted script is installed.

Expired subscriptions appear in My websites as read-only history with the last published effect and a link to the original order. For an overdue renewal, check the original order first. A successful renewal on that order restores access to the saved configuration. A separate purchase requires linking the domain again and replacing the installation script.

Migration `202612270012_effect_releases` adds revision history, pause and first-load state. After verification, preview and publish an entitled effect in My websites. Paste the generated script once before the closing body tag. Allow the StarRudder origin in both `script-src` and `connect-src`. Open the site and check the connection. Connected means the current revision reported its first mount, not continuous uptime. A rollback publishes the previous effect as a new revision. Pausing or changing the effect takes up to a minute under normal network conditions. Remove the script to uninstall.

Apply `202612270013_effect_rules`, regenerate Prisma Client and deploy the updated loader with the API. Existing releases remain site-wide. A public path such as `/blog` includes its descendants and excludes `/blogger`. Matching runs locally and ignores queries and fragments. Use only public paths. Older loaders cannot display scoped releases until refreshed.

Publishing immediately replaces the current version, including when the new start is in the future. The server checks the start (inclusive), end (exclusive) and subscription expiry. Open pages normally pick up changes within one minute. Times use a fixed UTC offset without daylight saving changes. Restoring creates a new revision with the previous path and schedule. If its end has passed, publish with a new end instead.

The Test snippet targets localhost port 4000. Install production scripts only after public HTTPS and DNS acceptance. The loader uses the browser Origin to match the registered hostname. The public key and browser origin are not account credentials. A load confirmation is informational and cannot grant access or change a release. Analytics are off by default. The loader sends no page path. Keep `build/hosted` alongside the server and outside the public web root.

Apply migration `202612270014_effect_views` and regenerate Prisma Client. On a verified Business website, enable analytics in My websites. Connect your consent manager to the loader on every page. Apply the current choice once the script loads, then forward every change, including withdrawals. If consent is unknown, leave it off.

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

The loader and six shared modules occupy 62,357 bytes on disk. No extra asset copies are created per visit. For a single site, effect and UTC day, 10,000 counted views update one aggregate row. Database indexes, logs and backups are separate. For short visits, estimate variable charges as 0.04823–0.05423 times the price per decimal GB plus 0.03 times the price per million requests. Add 0.000062357 times the monthly storage price per GB once per deployment. Use the host's actual included quotas and overage rates.

### Order confirmation and reconciliation

In **订单与收款**, super administrators can filter **对账差异** for unresolved inquiry discrepancies, **异常通知** for webhook exceptions and **续费待付款** for overdue subscriptions. Review the event history and compare the original order, payment period, amount and refunds in Waffo before using **核对订单**. A consistent inquiry resolves the previously observed discrepancies and retains their history. It does not clear webhook exceptions.

In Test, a closed first checkout with only failed first-period attempts and no established billing period can be recorded as failed. Uncertain results stay open for review. An overdue retry without a successful payment cannot extend access. When an inquiry confirms only failed attempts for the next period, the scheduler checks back after 15 minutes. A recovery event alone cannot replace the matching successful payment.

The order list and detail page show the estimated next charge for active subscriptions with a current paid period. The date uses the Waffo period end in UTC and the amount uses the original order price. Reconciliation checks `willRenew` against the remote status. Canceling, canceled, past-due and expired subscriptions have no upcoming charge estimate.

The maintenance job also checks for renewal or non-renewal reminders within 72 hours of the paid period end. It checks for newly past-due subscriptions and expired periods within a 24-hour window. Each notification type is claimed once per payment in `PaymentEvent`. Check **订单与收款** for the preview and delivery state. Live confirmations and notices use the current email of the purchasing account and HTTPS links to starrudder.cc. Test deliveries use only WAFFO_TEST_RECEIPT_TO or stay in preview. Previews do not resend when settings change. A job outage beyond the notification window can miss reminders.

The incremental `202612270010_order_delivery` migration adds optional checkout language, confirmation state and next check time. Regenerate Prisma Client and restart the server after migrating. Existing purchases do not trigger retroactive emails.

Apply `202612270015_admin_delivery` and regenerate Prisma Client before using the two super-admin actions in `/admin?view=orders`. Both require a reason. **操作审计** records the operator, time, reason and outcome.

- **对账差异 → 导出对账差异** downloads a UTF-8 CSV of all open order reconciliation differences across pages. Each row lists the environment, order ID, UTC timestamp, amount in minor units and reason. Buyer email and raw callbacks are excluded. Use the batch ID from the filename to find the audit entry.
- **购买确认邮件 → 补发购买确认邮件** uses the same environment-specific recipient rules for paid Pro and Business orders with a linked account and a successful first payment that has not been fully refunded. The original delivery record stays intact. Each request ID is single-use. A pending send blocks further attempts, and a 60-second cooldown applies per order. Check the SMTP logs if a send remains pending or unconfirmed.

After migration `202612270016_replay_grants` and Prisma Client regeneration, inspect **本期权益** under a subscription payment. A super-admin can open **对账、订阅与退款记录 → 重放权益发放** for a processed Test `subscription.payment_succeeded` event. Confirm the payment and period and enter a reason. The server checks the stored verified event against the current merchant, order, provider payment ID, amount and active period. Resolve open reconciliation differences, disputes and pending refunds first.

Replay only inserts missing grants for the original period. The order lock and unique grant keys preserve existing grants, including revoked ones. Payment state, billing dates and emails remain unchanged. The audit entry includes the order, event number, operator, time, reason and number of grants inserted or a blocked result. Raw webhook bodies are not stored. For a missing payment or period, use **核对订单**.

In Test, the first successful subscription grant queues one confirmation in the checkout language. The signed webhook returns before SMTP runs. The default is a preview in **订单与收款**. To route Test confirmations to a single designated test mailbox, configure `WAFFO_TEST_RECEIPT_TO` along with SMTP and `SEND_REAL_EMAIL=true`. Confirmations link only to the authenticated order page on `NEXT_PUBLIC_SITE_URL`. Keep that origin on the same environment as checkout. If delivery is unconfirmed, inspect the SMTP log before considering a resend. No automatic resend occurs after an uncertain SMTP handoff.

When transaction processing is enabled, due orders are checked on startup and every five minutes, up to 20 per pass. Eligible subscriptions are checked daily. Failed queries and pending orders still waiting for platform confirmation are eligible again after 15 minutes. Run `npm run waffo:reconcile` for one additional pass against the configured environment. This command can send emails and modify payment records. It can close expired unpaid orders and repair current-period grants, but never requests a refund. Merchant settlement statements and historical periods require separate reconciliation.

For a public Test callback, point the Test store's HTTPS webhook at `/api/waffo/webhook` and keep the CLI listener stopped. Subscribe to `subscription.activated`, `subscription.payment_succeeded`, `subscription.renewed`, `subscription.canceling`, `subscription.uncanceled`, `subscription.canceled`, `subscription.recovered`, `subscription.past_due`, `refund.succeeded` and `refund.failed`. Confirm a bad signature returns 401 and check signed events against the payment and grants in MySQL. Remove or update temporary URLs before releasing the domain.

In Test, super administrators can use **订单与收款 → 核对订单** to reconcile the current subscription period against Waffo. Retrying checkout after 30 minutes also checks the pending order. Both the local and remote order must be at least 30 minutes old before requesting cancellation of an unpaid pending subscription. A missing order or ambiguous payment stays open for review.

Digital purchases are generally non-refundable, subject to mandatory legal rights. Pricing and Test checkout link to the [purchase terms](/terms#digital-products). Order details direct customers to the support email configured in `siteConfig.contact`. Turning off renewal stops the next charge and keeps access through the paid period. Test orders grant no commercial rights.

**申请退款** requires explicit confirmation for live orders and sends a merchant refund request for the latest confirmed period. The reason is visible to the buyer. The server signs the [merchant refund ticket request](https://docs.waffo.ai/api-reference/endpoints/refunds/create-refund-ticket) directly because the installed SDK only exposes the customer ticket method. An unresolved request blocks resubmission. Check the order and the Waffo ticket before further action. A full refund revokes the corresponding period. Partial refunds retain access. Refunding a payment does not stop renewal.

Apply `202612270017_chargeback` and regenerate Prisma Client before subscribing the Test endpoint to `chargeback.filed` and `chargeback.updated`. The handler matches signed notifications to a successful subscription payment and records each case and event atomically. The newest provider timestamp controls the case summary. A missing deadline or amount on an update preserves the last reported value.

In **订单与收款**, use **退款处理中**, **退款失败** or **拒付记录**, or search by the Waffo chargeback ID. Review the amount, response deadline and channel status in Waffo before acting. Submit evidence there. Channel statuses are open-ended. Any recorded case blocks new merchant refund requests and manual grant replay on that payment, even after a status change. Customer complaints (`dispute.*`) are currently unsupported here.

Apply `202612270018_dispute_review` and regenerate Prisma Client. The first signed Test notification for each new chargeback saves a snapshot of order terms, payment, period, recorded grants, first confirmation status and site verification and connection times. **订单与交付快照** omits buyer email, domains, site keys and callback bodies. Connection timestamps describe the order's sites and may fall outside the disputed period. Older cases have no historical snapshot.

In **拒付记录**, a super-admin can use **暂停本期权益** or **解除本案暂停** after checking Waffo. Confirm the case and enter a reason. Each hold applies only to the matching active Test period. Hosted effects and unlimited SEO resume after the last hold clears, subject to the original expiry and revocations. Other purchases, refunds, renewal settings and payment status remain independent. Check **操作审计** for the order, case, operator, time, reason and result. Channel updates never change access automatically.

Apply `202612270019_dispute_decision` and regenerate Prisma Client. In **订单与收款 → 待结案**, open the Test case. **导出申诉证据** downloads a UTF-8 text file containing the original snapshot and a separate section with the last reported channel details. Review it locally before submitting evidence in Waffo. Cases without a snapshot cannot be exported.

After verifying the merchant outcome in Waffo, use **登记结案**. A win or a loss with access retained releases only this case's hold. For a loss with permanent revocation, enter the full case ID. This removes access for the active period and prevents reconciliation from reissuing those grants. No money moves and renewal remains unchanged. Decisions are final in this console. Subsequent notifications can update the channel status independently. Search **操作审计** by case ID for the decision and export history.

For local forwarding without a public endpoint, sign in to the matching Test merchant with the Pancake CLI. Run `npm run waffo:listen` in a separate terminal and wait for the ready message before paying. Use the built-in sandbox payment options only. The listener verifies the CLI's temporary signing key in its own process and calls the same handler as `POST /api/waffo/webhook`. Stop it after testing. Registering a public HTTPS endpoint is a separate check. Never use the CLI signing key for public callbacks.


Running `npm run db:migrate` also runs `npm run plans:init`. The latter inserts missing Pro (USD 19 monthly) and Business (USD 49 yearly) rows from [the catalog seed](prisma/plans.json). It preserves the plan UUIDs and shared Waffo IDs, leaves existing rows untouched and rolls back the seed on binding conflicts. Keep this file in the deployment. It is a bootstrap snapshot, not a continuous copy of changes between databases. No remote writes occur during deployment.

Use [the plan manager](/admin?view=plans) to check versions after initialization. Free has editable Chinese and English descriptions and benefits on both pricing pages. Its lifetime trial stays at three successful live scans. The Chinese admin list uses translated paid product text from Waffo. Pro and Business include unlimited scans during a paid period. The access check requires a valid `seo-unlimited` entitlement for a recurring period, a paid order and a successful payment in the matching merchant and environment. Expired, revoked and refunded periods do not consume or replenish the free balance. Plan settings alone do not issue grants. Test checkout now records Pro monthly and Business yearly periods. Webhook reconciliation issues time-bounded effects and `seo-unlimited` entitlements only after matching successful payment and period boundaries. For an existing first-period production order, follow the [read-only acceptance procedure](DEPLOYMENT.md) to run `npm run waffo:first-payment` with `ORDER_ID`. It compares the live Waffo inquiry with the local payment, both webhook events, grants and SMTP handoff. It never invokes reconciliation or sends a receipt.

1. Use `WAFFO_ENV=test` locally. Run `npm run waffo:check` to compare both active Test products with the local plans and public prices. This read-only check reports production permission and publication status. It can pass while publication is blocked. It does not verify live product content or enable payments.
2. Open /admin?view=plans as a super administrator. Save a local draft, bind an existing subscription by product ID or create a new one. Write the description and benefits in English. Saving a binding updates the remote product. Existing media is retained. New products use a local brand cover. Changes to multi-currency prices and trials require separate review.
3. The server SDK verifies the credential environment and store through a read before each catalog operation. Saving a plan only writes Test product content. A pending or unverified write must be checked against the merchant dashboard before another creation. Bind the existing ID to resolve an uncertain creation. Updating a product may activate a new Test version. Sync enables automatic description translation (shared across Test and Production) and verifies it without changing the name translation setting. Sync records the returned status without issuing a separate activation or deactivation request.
   Keep `WAFFO_ENV` blank on the free production deployment. For the approved production store, use `WAFFO_ENV=production`, `WAFFO_MERCHANT_ID`, `WAFFO_STORE_ID`, the Test key in `WAFFO_PRIVATE_KEY` and a separate production key in `WAFFO_PROD_PRIVATE_KEY`. Keys accept PEM or Base64 PKCS#8 and must stay server-side. Missing or reused keys block publication. Run `npm run waffo:check -- --production` for a read-only comparison including callback subscriptions. It does not save admin status or create payment sessions.
4. Click 核对版本 to compare the current local, Test and Production records. Only a matching active Test version with production permission and no live version can be published. A super administrator must click 发布到生产 and enter the plan name. Waffo supports [first publication only](https://docs.waffo.ai/api-reference/endpoints/subscription-products/publish-product). The server verifies the live result and audits the attempt and outcome. If interrupted, check versions before retrying. Existing live versions require separate changes in Waffo.
5. Run npm run test:admin for local administration checks and npm run test:waffo for SDK tests with mocked outbound HTTP and disposable MySQL records. Neither test creates a remote product.

### Website effect previews and private builds

Browse [/effects](/effects) or [/zh/effects](/zh/effects) to filter six effects and open an editor. The pricing page and admin catalog use the same renderer. Only the selected animation runs. Settings are saved per effect and version in the current tab when session storage is available.

The four free editors export a transparent embed script, external JS and an offline HTML demo. See [/docs](/docs) or [/zh/docs](/zh/docs) for installation and CSP guidance. The demo background is separate from the exported overlay. Pro editors only offer previews.

`npm run dev` and `npm run build` generate the free scripts in `build/free`. Run `npm run predev` before invoking Next directly or after editing the renderers during development. With a local server running, use `node --experimental-strip-types scripts/test-effect-pages.mjs http://127.0.0.1:4000` to check filtering, simulated login return, clipboard fallback and offline playback in Chrome.

The project uses original Canvas 2D drawings and procedural WebP scenery in `public/data/scenes`. The backgrounds were generated locally from seeded noise, gradients and geometry with NumPy and Pillow. The thumbnails combine those backgrounds with the paused first frame. No external photos, fonts, textures, audio or third-party animation code are included in the effect modules. The page UI and its icons stay in the application.

Run `npm run build:effects` to compile each Pro renderer as standalone browser ES modules under `build/effects/<slug>/<version>/`. Serve the entire version directory locally for testing. Import `mount` from `index.js`, pass an element with a nonzero size and optional settings, then call `update(partialSettings)`, `pause(true)`, `pause(false)` or `destroy()` on the returned instance. The glass overlay simulates highlights and water flow without capturing the page behind it. Use a dedicated decorative host behind text and controls when contrast matters.

Paid effects are hosted online only. Pro covers one owned domain. Business covers up to three domains including client sites. Authorization and hosting end at expiry. The server reads the six hosted modules from `build/hosted` after checking domain, release, order and current payment. The old paid ZIP endpoint has been removed. Keep historical archives outside the web root. Free exports remain available.

### Effect performance checks

Start a local production server and run `npm run bench:effects -- http://127.0.0.1:4000`. This rebuilds the private staging modules and runs a disposable Chrome profile against an empty page and the Chinese pricing page. Close other heavy applications before comparing runs. The two viewports run on the same computer.

The script reports the sum of individually gzipped JavaScript modules, animation frame callbacks per second, total renderer main-thread task time in milliseconds per second, and change in live JavaScript heap in KiB after garbage collection. Each row uses a fresh navigation. The baseline row measures the same page without an effect. The heap measurement excludes GPU and canvas buffers and can include unrelated page initialization. Compare repeated runs before drawing conclusions about small differences.

The countdown generator keeps its own short, offline celebration inside the exported script. An active countdown finishing in a hidden tab waits for visibility. Opening an already expired export shows the final state immediately. Identical snippets in the same container share one countdown. Use distinct mount elements for separate copies.

### Administration

Sign in to the Chinese-only console at [/admin](/admin). The default [dashboard](/admin/dashboard) shows the four summary counts. Other views fetch only the selected list. Use the left sidebar or the mobile menu to browse accounts, SEO usage, effect drafts and plan benefits. Effect previews are read-only. Super administrators manage Test plans in the plans view. Super administrators can inspect payment attempts under 订单与收款. The console restores the selected menu from the view query parameter. Run `node --experimental-strip-types scripts/test-admin-menu.mjs` against the local dev server to test menu reloads with simulated admin responses. The public account and the administrator account use separate tables, credentials, cookies and sessions. The public login switch does not control administrator access.

Super administrators see eight order alerts on the dashboard. Select a count to inspect matching Test and production orders. Each alert counts distinct orders. Pending orders appear after 30 minutes. Payment and refund failures cover the last 24 hours. The entitlement check matches six effects and unlimited SEO to the current paid period and allows five minutes for missing period dates. It excludes fully refunded payments and disputes with suspended or permanently revoked access. Other alerts cover reconciliation differences, notifications awaiting review, past-due renewals and unresolved disputes.

The visible dashboard refreshes every minute while idle. Service counters cover the current UTC hour and the previous 23 hours. They count webhook signature failures (401), other unsuccessful webhook responses and hosted script handler errors (503). Normal script 404s are excluded. Migration 21 adds hourly counts by category only. Routine cleanup removes buckets older than seven days. Failed counter writes log a server error and are never backfilled.

### Feishu operations alerts

Create a custom bot in the intended Feishu group. Set `FEISHU_WEBHOOK_URL` to its HTTPS webhook on `open.feishu.cn`. Leave bot signature verification disabled. If you use keyword validation, allow `StarRudder`. Keep the webhook private. Restart the Node server after changes. A blank URL disables delivery. Operations alerts use Feishu exclusively.

Configure one persistent Node process. It checks the dashboard on startup and every five minutes, even when the console is closed. A positive count triggers an alert with category totals including Test and production data. Failed monitoring queries trigger a separate warning. Each successful notification suppresses that category for an hour or until a check observes zero. Failed deliveries retry on the next check if the issue persists. Cooldowns are local to the process and reset on restart. Use independent uptime monitoring for server outages. Run `node --experimental-strip-types --test scripts/test-feishu.mjs` to test with simulated delivery.

After deploying migrations, run `npm run admin:init` once from the project root with a private writable `.env`. On an empty administrator table this creates the super administrator `admin` and appends a random temporary password under `ADMIN_INITIAL_PASSWORD`. Sign in, change the password, then remove that line. The initial value no longer works after the change. Rerunning setup never resets an existing account. Never reuse a development password in production. Use HTTPS and configure NEXT_PUBLIC_SITE_URL before building for production.

Super administrators can create and disable read-only administrators, set or revoke manual SEO Pro access, end user sessions and review audit records. Read-only administrators can inspect user and guest balances, grants and successful scan history. Searches use exact email, user ID or quota reference. Times in the console are local. Password changes end all sessions for that administrator. Sessions expire after eight hours.

With the local development server listening on 127.0.0.1:4000, run `npm run test:admin` to check permissions and audited operations against temporary records in the same development database.
