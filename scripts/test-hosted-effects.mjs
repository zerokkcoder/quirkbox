import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { db } from "../src/lib/db.ts";
import { sandboxMerchant, proBundle } from "../src/features/billing/pancake.ts";
import { effects } from "../src/features/effects/catalog.ts";
import { base, withChrome } from "./chrome.mjs";

const merchantId = sandboxMerchant();
assert.ok(merchantId && base.origin === "http://127.0.0.1:4000" && process.env.NODE_ENV !== "production");
assert.ok(["localhost", "127.0.0.1"].includes(new URL(process.env.DATABASE_URL).hostname));
const paid = effects.filter(item => item.tier === "pro");
assert.ok(paid.length);
const id = randomUUID();
const startsAt = new Date(Date.now() - 60000);
const expiresAt = new Date(Date.now() + 600000);
const server = createServer((req, res) => {
  const nonce = randomUUID();
  const connect = req.url === "/blocked" ? "'none'" : base.origin;
  const media = ["/lightbox","/image-zoom","/tab-whisper","/before-after-slider","/light-switch"].includes(req.url) ? "img-src data:;" :
    req.url === "/lite-video" ? "frame-src https://www.youtube-nocookie.com;" : "";
  res.setHeader("Content-Security-Policy", `default-src 'none'; ${media} script-src 'nonce-${nonce}' 'strict-dynamic'; connect-src ${connect}; base-uri 'none'`);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  const tag = req.url === "/removed" ? "" :
    `<script nonce="${nonce}" defer src="${base.origin}/embed/v1.js" data-site="${id}" data-love-note="见字如面" data-scramble="星舵" data-bunting="生日快乐" referrerpolicy="no-referrer"></script>`;
  const fixture = {
    "/faq-accordion": '<section data-sr-faq><h2>First</h2><p id="original">Answer</p><h2>Second</h2><p><a href="#next">Link</a></p></section>',
    "/quote-card": '<article data-sr-quote-card>Selected passage</article>',
    "/breathing-break": '<button type="button" data-sr-breathe>Breathe</button>',
    "/empathy-lens": '<div data-sr-lens>Sample</div>',
    "/read-aloud": '<article data-sr-read><p>First paragraph.</p><p>Second paragraph.</p><p>Third paragraph.</p></article>',
    "/table-of-contents": '<aside data-sr-toc="side"></aside><article data-sr-toc-content><section data-sr-section><h2>One</h2><p>First section.</p></section><section data-sr-section><h2>Two</h2><p>Second section.</p></section><section data-sr-section><h2>Three</h2><p>Third section.</p></section></article>',
    "/copy-code": '<pre data-sr-code="TypeScript"><code>const answer = "'+"x".repeat(260)+'";</code></pre>',
    "/back-to-top": '<main><h1>Top</h1><div data-sr-section>Long page</div><div data-sr-section>Another screen</div></main>',
    "/reading-comfort": '<article data-sr-comfort><p id="comfort-copy">Comfort sample</p></article>',
    "/local-time": '<time data-sr-local-time datetime="2026-07-04T13:30:00Z">Original UTC text</time><time data-sr-local-time="time" datetime="2026-07-04T14:45:00Z">Original time</time><time data-sr-local-time datetime="not a date">Keep invalid</time>',
    "/reading-progress": '<article data-sr-progress>'+Array.from({length:4},(_,i)=>'<section data-sr-section><h2>Part '+(i+1)+'</h2><p>'+'word '.repeat(180)+'</p></section>').join('')+'</article>',
    "/carbon-meter": '<div data-sr-carbon></div>',
    "/reading-ruler": '<p id="ruler-copy">Ruler sample text</p>',
    "/tab-whisper": '<span data-sr-tab-whisper="Your cart misses you" data-sr-tab-icon="auto"></span>',
    "/quote-share": '<article data-sr-quote-share>First selected sentence. Second sentence.</article>',
    "/image-zoom": '<img data-sr-zoom alt="Lake" width="120" height="80" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=">',
    "/infinite-marquee": '<div data-sr-marquee><span>First item</span><span>Second item</span></div>',
    "/before-after-slider": '<div data-sr-before-after="2 / 1" data-sr-before="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" data-sr-after="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" data-sr-position="35"></div>',
    "/typewriter": '<h2 data-sr-typewriter="First phrase | Longer second phrase">Original heading</h2>',
    "/light-switch": '<span data-sr-light-switch="right" data-sr-light-length="120"></span><p>Switch sample</p><img id="light-photo" alt="Photo" width="40" height="30" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=">',
    "/scroll-reveal": '<div id="visible-reveal" data-sr-reveal="fade">Visible reveal</div><section data-sr-section></section><section data-sr-section><h2 data-sr-reveal="up">Arriving title</h2><span data-sr-reveal-count="2400">2,400+</span></section>',
    "/tilt-cards": '<article data-sr-tilt="12"><span>Product</span></article>',
    "/cookie-jar": '<script nonce="'+nonce+'" type="text/plain" data-sr-consent="analytics">window.analyticsRuns=(window.analyticsRuns||0)+1</script>',
    "/exit-popup": '<div hidden data-sr-exit>Before you go</div>',
    "/shipping-bar": '<div data-sr-shipping="5000" data-sr-cart="3200" data-sr-currency="USD"></div>',
    "/age-gate": '<div hidden data-sr-age="18">Restricted</div>',
    "/lite-video": '<button type="button" data-sr-youtube="abcdefgh_-1">Watch</button><button type="button" data-sr-youtube="../bad">Ignore</button>',
    "/page-feedback": '<form method="post" data-sr-feedback><input type="hidden" name="page" value="guide"></form>',
    "/anchor-links": '<h2 id="lake trail">Guide</h2><h3>Skip</h3>',
    "/contact-button": '<a hidden data-sr-contact href="mailto:demo@example.invalid">Email</a><a hidden data-sr-contact href="data:text/plain,skip">Skip</a>',
    "/newsletter-slide": '<form hidden data-sr-newsletter><input type="email"></form>',
    "/link-preview": '<a data-sr-preview="Lake walks" href="#lake">Guide</a><a data-sr-preview="External" href="https://example.invalid/">External</a>',
    "/footnotes": '<a data-sr-note href="#fn" aria-describedby="extra">1</a><span id="fn">&lt;b&gt;Note&lt;/b&gt;</span>',
    "/form-autosave": '<form data-sr-autosave="sample"><textarea data-sr-draft name="message"></textarea><input data-sr-draft type="password" name="pw" value="excluded"><input data-sr-draft name="cc" autocomplete="cc-number" value="excluded"><input name="private" value="excluded"></form>',
    "/lightbox": ["First", "Second"].map(alt => `<button type="button" data-sr-lightbox><img alt="${alt}" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="></button>`).join(""),
    "/cart-timer": '<div data-sr-cart-timer="300" data-sr-cart-key="sample"></div>',
    "/count-up": '<span data-sr-count>2,400</span><span data-sr-count>invalid</span>',
    "/section-dots": '<section data-sr-section="One">Intro</section><section data-sr-section="Two">Details</section>',
    "/testimonial-slider": '<div data-sr-testimonials><span hidden data-sr-quote="Mia">First</span><span hidden data-sr-quote="Sam">&lt;b&gt;Second&lt;/b&gt;</span></div>',
    "/sticky-buy-bar": '<span data-sr-product>Flask</span><span data-sr-price>$24</span><button data-sr-buy>Buy</button>',
    "/social-proof": '<span hidden data-sr-proof>New review</span><span hidden data-sr-proof>New comment</span>',
    "/star-rating": '<form><input type="number" min="1" max="5" name="score" required data-sr-rating></form>',
    "/open-now": '<div data-sr-hours="21:00-04:00" data-sr-zone="Asia/Shanghai"></div>',
    "/recently-viewed": '<h1 data-sr-recent>Lake</h1><div data-sr-history></div>',
    "/reading-time": `<article data-sr-reading>One<span hidden>${"word ".repeat(500)}</span></article>`,
    "/announcement-bar": '<span hidden data-sr-announcement>First</span><span hidden data-sr-announcement>&lt;b&gt;Second&lt;/b&gt;</span>',
    "/image-hotspots": '<div data-sr-image><span hidden data-sr-spot="100,100">Edge</span><span hidden data-sr-spot="500,0">Invalid</span></div>',
    "/wishlist-hearts": '<a data-sr-wish href="/item">Bag</a><a data-sr-wish href="https://example.invalid/">Foreign</a>',
    "/command-palette": '<button data-sr-palette>Search</button><a data-sr-command href="#pricing">Pricing</a>',
  }[req.url] || "";
  res.end(`<!doctype html><button id="host-click">Host page</button>${fixture}<nav data-sr-nav><a href="#next">Next</a></nav><div data-sr-target><span data-sr-marker>Original</span></div><script nonce="${nonce}">
    window.violations = [];
    document.querySelectorAll("[data-sr-section]").forEach(s => s.style.height = "100vh");
    if (location.pathname === "/page-preloader") {
      new MutationObserver(records => {
        if (records.some(r => [...r.addedNodes].some(n => n.style?.height === "4px" && n.style.pointerEvents === "none"))) window.sawLoader = true;
      }).observe(document.body, { childList: true });
    }
    document.querySelector("[data-sr-image]")?.style.setProperty("height", "160px");
    if (location.pathname === "/tilt-cards") {
      const card = document.querySelector("[data-sr-tilt]");
      card.style.borderRadius = "16px";
      card.style.boxShadow = "0 6px 18px rgb(10 20 40 / 25%)";
      window.tiltOriginalStyle = card.getAttribute("style");
      window.tiltOriginalShadow = card.style.boxShadow;
    }
    document.addEventListener("securitypolicyviolation", e => violations.push(e.effectiveDirective));
    document.querySelector("button").onclick = () => window.clicked = true;
    if (location.pathname === "/read-aloud") {
      window.speechLog = [];
      speechSynthesis.speak = utterance => { window.speechActive = utterance; window.speechLog.push(utterance.text); };
      speechSynthesis.cancel = () => { window.speechActive = null; };
      speechSynthesis.pause = () => { window.speechPaused = true; };
      speechSynthesis.resume = () => { window.speechPaused = false; };
      window.finishSpeech = () => {
        const utterance = window.speechActive;
        window.speechActive = null;
        utterance?.onend?.();
      };
    }
    if (location.pathname === "/reading-comfort") {
      window.comfortMotion = document.querySelector("[data-sr-comfort] p").animate(
        [{ opacity: 1 }, { opacity: .4 }, { opacity: 1 }],
        { duration: 10000, iterations: Infinity }
      );
    }
  </script>${tag}`);
});

try {
  await db.user.create({ data: { id, email: id + "@example.invalid", termsVersion: "test",
    orders: { create: { id, environment: "SANDBOX", merchantId, status: "PAID", sku: proBundle.sku,
      billingPeriod: "days30", providerOrderId: randomUUID(), termsVersion: "test", priceVersion: "test",
      amountMinor: 100, currency: "USD",
      payments: { create: { status: "SUCCEEDED", periodNumber: 1, periodStart: startsAt, periodEnd: expiresAt } },
      entitlements: { create: [...proBundle.resources, "seo-unlimited"].map(resource => ({ resource, version: proBundle.version, period: "1", startsAt, expiresAt })) },
      sites: { create: { key: id, domain: "127.0.0.1", slot: 1, verifiedAt: startsAt } },
    } },
  } });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  // Compile the dev route before the loader's six-second timeout starts.
  assert.equal((await fetch(base.origin + "/api/embed/" + id + "?rules=1", { headers: { origin } })).status, 404,
    "a verified site without a release must stay inactive");
  await withChrome(async send => {
    const read = async expression => {
      const result = await send("Runtime.evaluate", { expression, returnByValue: true });
      assert.ok(!result.exceptionDetails, expression);
      return result.result.value;
    };
    async function ready(expression) {
      for (let n = 0; n < 120; n++) {
        if (await read(expression)) return;
        await wait(100);
      }
      assert.fail(expression + " CSP " + JSON.stringify(await read("window.violations")));
    }
    async function visit(path) {
      await send("Page.navigate", { url: origin + path });
      await ready(`location.pathname === "${path}" && document.readyState === "complete"`);
    }
    async function clickHost() {
      const y = await read('document.getElementById("host-click").getBoundingClientRect().top + 10');
      for (const type of ["mousePressed", "mouseReleased"]) {
        await send("Input.dispatchMouseEvent", { type, x: 30, y, button: "left", clickCount: 1 });
      }
      assert.equal(await read("window.clicked"), true);
      await read("window.clicked = false");
    }
    await send("Network.enable");
    await send("Emulation.setFocusEmulationEnabled", { enabled: true });
    for (const [i, item] of paid.entries()) {
      const revision = i + 1;
      const endsAt = i === paid.length - 1 ? new Date(Date.now() + 6500) : null;
      await db.effectSite.update({ where: { key: id }, data: { revision, connectedAt: null,
        releases: { create: { revision, effect: item.slug, version: item.version, endsAt } } } });
      if (item.slug === "lite-video") await send("Network.setBlockedURLs", { urls: ["*youtube-nocookie.com*"] });
      await visit("/" + item.slug);
      const widget = item.category === "website" || ["glass-nav","glass-toasts","dynamic-island","page-transitions","secret-code","marker-highlight","page-snap","page-burn","page-asteroids","page-breakout","page-gravity"].includes(item.slug);
      await ready(widget ? 'document.querySelector("[data-sr-widget]")?.clientWidth === document.documentElement.clientWidth'
        : 'document.querySelector("canvas")?.clientWidth === innerWidth');
      if (["black-hole", "glitch", "parallax", "spotlight", "frosted-window"].includes(item.slug)) {
        assert.equal(await read('getComputedStyle(document.querySelector("canvas")).opacity'), "0.18");
      }
      assert.deepEqual(await read("violations"), []);
      assert.equal(await read('document.querySelectorAll("canvas,[data-sr-widget]").length'), 1);
      await ready('performance.getEntriesByType("resource").some(r => r.name.includes("&revision=") && r.initiatorType === "fetch")');
      assert.ok((await db.effectSite.findUniqueOrThrow({ where: { key: id } })).connectedAt);
      if (item.slug === "faq-accordion") {
        await read('document.querySelector("h2 button").click()');
        assert.equal(await read('document.querySelector("#original").hidden'), false);
        await read('document.querySelector("h2 button").focus()');
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowDown" });
        assert.equal(await read('document.activeElement.ariaLabel'), "Second");
        await read('document.activeElement.click()');
        assert.equal(await read('document.querySelector("#original").hidden'), true);
        assert.ok(await read('document.querySelector("[data-sr-faq] a").offsetWidth > 0'));
      }
      if (item.slug === "quote-card") {
        await read(`HTMLAnchorElement.prototype.click = function(){ window.png = this.href.slice(0,22) };
          getSelection().selectAllChildren(document.querySelector("article"))`);
        await ready('document.querySelector("[role=status]")?.textContent === "16 / 160"');
        await read(`window.quoteBar = document.querySelector("[role=status]").parentElement;
          const range = document.createRange(); range.selectNodeContents(document.querySelector("article"));
          range.setEnd(document.querySelector("article").firstChild, 5);
          getSelection().removeAllRanges(); getSelection().addRange(range)`);
        await ready('document.querySelector("[role=status]")?.textContent === "5 / 160"');
        assert.equal(await read('window.quoteBar === document.querySelector("[role=status]").parentElement'), true);
        await read('document.querySelector("button[aria-label]").click()');
        assert.equal(await read('window.png'), "data:image/png;base64,");
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape" });
        await ready('!document.querySelector("[role=status]")');
        await read('getSelection().removeAllRanges()');
      }
      if (item.slug === "breathing-break") {
        await read('document.querySelector("[data-sr-breathe]").click()');
        await ready('document.querySelector("dialog[open] [role=status]")?.textContent === "Inhale"');
        await read('document.querySelector("[aria-label=Pause]").click()');
        await ready('document.querySelector("[aria-label=Resume],[aria-label=Start]")');
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", windowsVirtualKeyCode: 27 });
        await ready('!document.querySelector("dialog[open]")');
      }
      if (item.slug === "empathy-lens") {
        await read('document.querySelector("select").selectedIndex=2;document.querySelector("select").dispatchEvent(new Event("change"))');
        assert.ok(await read('document.querySelector("[data-sr-lens]").style.filter.includes("sr-lens-")'));
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape" });
        assert.equal(await read('document.querySelector("[data-sr-lens]").style.filter'), "");
      }
      if (item.slug === "read-aloud") {
        await read('document.querySelector("[role=region] button").click()');
        await ready('document.querySelector("[data-sr-read-now]")?.textContent === "First paragraph." && document.querySelector("[role=status]").textContent === "Paragraph 1 of 3"');
        await read("window.finishSpeech()");
        await ready('document.querySelector("[data-sr-read-now]")?.textContent === "Second paragraph." && document.querySelector("[role=status]").textContent === "Paragraph 2 of 3"');
        await read('document.querySelector("[role=region] button").click()');
        assert.equal(await read("window.speechPaused"), true);
        await read('document.querySelector("[role=region] button").click()');
        assert.equal(await read("window.speechPaused"), false);
      }
      if (item.slug === "table-of-contents") {
        assert.equal(await read('getComputedStyle(document.querySelector("[data-sr-toc] > div")).position'), "fixed");
        await ready('document.querySelector("[data-sr-toc] [aria-current=location]")?.textContent === "One"');
        await read('window.scrollTo(0, document.querySelectorAll("[data-sr-toc-content] h2")[1].getBoundingClientRect().top + window.scrollY - 40); window.dispatchEvent(new Event("scroll"))');
        await ready('document.querySelector("[data-sr-toc] [aria-current=location]")?.textContent === "Two"');
        assert.equal(await read('document.querySelectorAll("[data-sr-toc] a").length'), 3);
        await read('window.scrollTo(0, 0)');
      }
      if (item.slug === "copy-code") {
        assert.equal(await read('document.querySelector("[data-sr-code-wrap] span[aria-hidden=true]").textContent'), "TypeScript");
        const before = await read('document.querySelector("pre").scrollLeft = 80, document.querySelector("[data-sr-code-wrap] button").getBoundingClientRect().left');
        assert.equal(await read('document.querySelector("pre").scrollLeft > 0 && document.querySelector("[data-sr-code-wrap] button").getBoundingClientRect().left === ' + before), true);
        await read('Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async text => { window.copiedCode = text; } } }); document.querySelector("[data-sr-code-wrap] button").click()');
        await ready('window.copiedCode?.includes("xxxxxxxx") && document.querySelector("[data-sr-code-wrap] button").textContent === "Copied"');
      }
      if (item.slug === "back-to-top") {
        await read('window.scrollTo(0, 900); setTimeout(() => window.dispatchEvent(new Event("scroll")), 50); true');
        await new Promise(resolve => setTimeout(resolve, 200));
        await ready('!document.querySelector("button[aria-label]").hidden');
        assert.ok(await read('getComputedStyle(document.querySelector("button[aria-label]")).background.includes("conic-gradient")'));
        await read('window.__realScrollTo = window.scrollTo; window.scrollTo = value => { window.scrollArg = value; }; document.querySelector("button[aria-label]").click()');
        assert.deepEqual(await read("window.scrollArg"), { top: 0, behavior: "smooth" });
        assert.equal(await read('document.activeElement.tagName + ":" + document.activeElement.getAttribute("tabindex")'), "MAIN:-1");
        await read('window.scrollTo = window.__realScrollTo; window.scrollTo(0, 0); true');
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      if (item.slug === "reading-comfort") {
        await read('document.querySelector("button[aria-controls]").click()');
        assert.equal(await read('document.querySelector("[role=group]").hidden'), false);
        const baseFont=await read('parseFloat(getComputedStyle(document.querySelector("[data-sr-comfort]")).fontSize)');
        await read('document.querySelectorAll("[role=group] button")[0].click()');
        assert.ok(await read('parseFloat(getComputedStyle(document.querySelector("[data-sr-comfort]")).fontSize)')>baseFont);
        await read('document.querySelectorAll("[role=group] button")[1].click()');
        assert.ok(await read('parseFloat(getComputedStyle(document.querySelector("[data-sr-comfort]")).letterSpacing) > 0'));
        await read('document.querySelectorAll("[role=group] button")[2].click()');
        assert.ok(await read('getComputedStyle(document.querySelector("[data-sr-comfort]")).fontFamily.includes("Arial")'));
        await read('document.querySelectorAll("[role=group] button")[3].click()');
        assert.equal(await read("window.comfortMotion.playState"), "paused");
      }
      if (item.slug === "local-time") {
        await ready('document.querySelectorAll("time[data-sr-local-time]")[0].textContent !== "Original UTC text"');
        assert.ok(await read('document.querySelectorAll("time[data-sr-local-time]")[0].textContent.includes("2026")'));
        assert.ok(await read('!document.querySelectorAll("time[data-sr-local-time]")[1].textContent.includes("2026")'));
        assert.equal(await read('document.querySelectorAll("time[data-sr-local-time]")[2].textContent'), "Keep invalid");
        assert.equal(await read('document.querySelectorAll("time[data-sr-local-time]")[0].getAttribute("datetime")'), "2026-07-04T13:30:00Z");
      }
      if (item.slug === "reading-progress") {
        await ready('document.querySelector("[data-sr-progress-bar]")?.dataset.srProgressValue !== undefined');
        const initial=await read('Number(document.querySelector("[data-sr-progress-bar]").dataset.srProgressValue)');
        const initialLabel=await read('document.querySelector("[data-sr-progress-label]").textContent');
        await read('window.scrollTo(0, 900); setTimeout(() => window.dispatchEvent(new Event("scroll")), 50); true');
        await new Promise(resolve => setTimeout(resolve, 180));
        assert.ok(await read('Number(document.querySelector("[data-sr-progress-bar]").dataset.srProgressValue)')>initial);
        assert.ok(await read('parseFloat(document.querySelector("[data-sr-progress-bar] > div").style.width)>0'));
        assert.notEqual(await read('document.querySelector("[data-sr-progress-label]").textContent'),initialLabel);
        await read('window.scrollTo(0, 0); setTimeout(() => window.dispatchEvent(new Event("scroll")), 50); true');
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      if (item.slug === "carbon-meter") {
        await ready('document.querySelector("[data-sr-carbon] [data-sr-carbon-badge]")?.textContent.includes("g CO₂e")');
        assert.ok(await read('Number(document.querySelector("[data-sr-carbon-badge]").dataset.srCarbonValue)>=0'));
        assert.ok(await read('document.querySelector("[data-sr-carbon-badge]").textContent.includes("transferred")'));
        const resources=await read('performance.getEntriesByType("resource").length');
        await new Promise(resolve => setTimeout(resolve, 80));
        assert.equal(await read('performance.getEntriesByType("resource").length'), resources);
      }
      if (item.slug === "reading-ruler") {
        await read('document.querySelector("[data-sr-ruler]").click()');
        await ready('document.querySelectorAll("[data-sr-ruler-mask]").length === 3 && document.querySelector("[data-sr-ruler]").getAttribute("aria-pressed") === "true"');
        await read('window.dispatchEvent(new PointerEvent("pointermove",{clientY:420}))');
        await ready('parseFloat(document.querySelector("[data-sr-ruler-mask=top]").style.height) > 0');
        assert.ok(await read('parseFloat(document.querySelector("[data-sr-ruler-mask=top]").style.height) < innerHeight'));
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape" });
        await ready('document.querySelectorAll("[data-sr-ruler-mask]").length === 0 && document.querySelector("[data-sr-ruler]").getAttribute("aria-pressed") === "false"');
        await read('document.querySelector("[data-sr-ruler]").click()');
        await ready('document.querySelectorAll("[data-sr-ruler-mask]").length === 3');
      }
      if (item.slug === "tab-whisper") {
        await read('window.whisperTitle = document.title; window.dispatchEvent(new Event("blur"))');
        await ready('document.title === "Your cart misses you" && !!document.querySelector("[data-sr-tab-whisper-icon]")');
        await read('window.dispatchEvent(new Event("focus"))');
        await ready('document.title === window.whisperTitle && !document.querySelector("[data-sr-tab-whisper-icon]")');
        await read('window.dispatchEvent(new Event("blur"))');
        await ready('document.title === "Your cart misses you"');
      }
      if (item.slug === "quote-share") {
        await read('Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{window.sharedQuote=text}}}); getSelection().selectAllChildren(document.querySelector("[data-sr-quote-share]"))');
        await ready('!!document.querySelector("[role=toolbar]")');
        await read('document.querySelectorAll("[role=toolbar] button")[0].click()');
        await ready('window.sharedQuote?.startsWith("First selected sentence")');
        await read('document.querySelectorAll("[role=toolbar] button")[1].click()');
        await ready('window.sharedQuote?.includes("#:~:text=First%20selected%20sentence")');
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape" });
        await ready('!document.querySelector("[role=toolbar]")');
      }
      if (item.slug === "image-zoom") {
        await read('document.querySelector("img[data-sr-zoom]").click()');
        await ready('!!document.querySelector("[role=dialog][aria-modal=true] [data-sr-zoom-clone]")');
        await ready('document.querySelector("[data-sr-zoom-clone]").getBoundingClientRect().width > 120');
        assert.equal(await read('document.activeElement.getAttribute("aria-label")'), "Close image preview");
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape" });
        await ready('!document.querySelector("[role=dialog][aria-modal=true]")');
        await read('const image=document.querySelector("img[data-sr-zoom]"); image.focus(); image.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))');
        await ready('!!document.querySelector("[role=dialog][aria-modal=true]")');
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape" });
        await ready('!document.querySelector("[role=dialog][aria-modal=true]")');
      }
      if (item.slug === "infinite-marquee") {
        assert.ok(await read('document.querySelectorAll("[data-sr-marquee] [aria-hidden=true]").length >= 1'));
        await read('(()=>{const box=document.querySelector("[data-sr-marquee]");box.dispatchEvent(new PointerEvent("pointerenter",{pointerType:"mouse"}))})()');
        const pausedAt=await read('document.querySelector("[data-sr-marquee] > div").style.transform');
        await new Promise(resolve=>setTimeout(resolve,140));
        assert.equal(await read('document.querySelector("[data-sr-marquee] > div").style.transform'),pausedAt);
        await read('document.querySelector("[data-sr-marquee]").dispatchEvent(new PointerEvent("pointerleave",{pointerType:"mouse"}))');
        await ready('document.querySelector("[data-sr-marquee] > div").style.transform !== ' + JSON.stringify(pausedAt));
        const beforeDrag=await read('document.querySelector("[data-sr-marquee] > div").style.transform');
        await read('(()=>{const box=document.querySelector("[data-sr-marquee]");box.dispatchEvent(new PointerEvent("pointerdown",{pointerId:1,isPrimary:true,button:0,clientX:400,bubbles:true}));box.dispatchEvent(new PointerEvent("pointermove",{pointerId:1,isPrimary:true,clientX:300,bubbles:true}));box.dispatchEvent(new PointerEvent("pointerup",{pointerId:1,isPrimary:true,clientX:300,bubbles:true}));box.focus();box.dispatchEvent(new KeyboardEvent("keydown",{key:" ",bubbles:true,cancelable:true}));return true})()');
        await new Promise(resolve=>setTimeout(resolve,140));
        const dragged=await read('document.querySelector("[data-sr-marquee] > div").style.transform');
        assert.notEqual(dragged,beforeDrag);
        await new Promise(resolve=>setTimeout(resolve,120));
        assert.equal(await read('document.querySelector("[data-sr-marquee] > div").style.transform'),dragged);
        await read('document.querySelector("[data-sr-marquee]").dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true,cancelable:true})); true');
        assert.notEqual(await read('document.querySelector("[data-sr-marquee] > div").style.transform'),dragged);
      }
      if (item.slug === "before-after-slider") {
        assert.equal(await read('document.querySelector("input[type=range]").value'),"35");
        assert.ok(await read('document.querySelector("input[type=range]").getAttribute("aria-valuetext").startsWith("35%")'));
        await read('const input=document.querySelector("input[type=range]"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(input,"70"); input.dispatchEvent(new Event("input",{bubbles:true})); input.focus(); true');
        assert.ok(await read('getComputedStyle(document.querySelector("[data-sr-before-after] > div > div")).clipPath.includes("70%")'));
        await send("Input.dispatchKeyEvent", { type:"keyDown", key:"ArrowLeft" });
        assert.equal(await read('document.querySelector("input[type=range]").value'),"69");
      }
      if (item.slug === "typewriter") {
        await ready('document.querySelector("[data-sr-typewriter]").getAttribute("aria-label") === "First phrase Longer second phrase"');
        assert.ok(await read('parseFloat(document.querySelector("[data-sr-typewriter]").style.minHeight) > 0'));
        await ready('document.querySelector("[data-sr-typewriter] span[aria-hidden=true]").textContent === "First phrase"');
        await ready('document.querySelector("[data-sr-typewriter] span[aria-hidden=true]").textContent === "Longer second phrase"');
      }
      if (item.slug === "light-switch") {
        await ready('!!document.querySelector("[data-sr-light-switch-button]")');
        assert.equal(await read('document.querySelector("[data-sr-light-switch-button]").style.right'),"22px");
        await read('document.querySelector("[data-sr-light-switch-button]").click()');
        await ready('document.querySelector("body").style.filter.includes("invert(1) hue-rotate(180deg)") && document.querySelector("#light-photo").style.filter.includes("invert(1) hue-rotate(180deg)")');
        assert.equal(await read('localStorage.getItem("starrudder-light-switch")'),"dark");
        assert.equal(await read('document.querySelector("[data-sr-light-switch-button]").getAttribute("aria-pressed")'),"true");
        await read('document.querySelector("[data-sr-light-switch-button]").click()');
        await ready('!document.querySelector("body").style.filter && !document.querySelector("#light-photo").style.filter');
        assert.equal(await read('localStorage.getItem("starrudder-light-switch")'),"light");
        await read('document.querySelector("[data-sr-light-switch-button]").click()');
        await ready('document.querySelector("body").style.filter.includes("invert(1)")');
        await visit("/light-switch");
        await ready('document.querySelector("[data-sr-light-switch-button]")?.getAttribute("aria-pressed") === "true" && document.querySelector("body").style.filter.includes("invert(1)")');
        await read('document.querySelector("[data-sr-light-switch-button]").click()');
        await ready('!document.querySelector("body").style.filter');
      }
      if (item.slug === "scroll-reveal") {
        assert.equal(await read('getComputedStyle(document.querySelector("#visible-reveal")).opacity'),"1");
        assert.equal(await read('document.querySelector("#visible-reveal").getAnimations().length'),0);
        assert.equal(await read('getComputedStyle(document.querySelector("h2[data-sr-reveal]")).opacity'),"1");
        await read('window.scrollTo(0, document.querySelector("h2[data-sr-reveal]").getBoundingClientRect().top + window.scrollY - 340); setTimeout(() => window.dispatchEvent(new Event("scroll")), 50); true');
        await ready('document.querySelector("h2[data-sr-reveal]").getAnimations().length > 0');
        await new Promise(resolve=>setTimeout(resolve,160));
        assert.notEqual(await read('document.querySelector("[data-sr-reveal-count]").textContent'),"2,400+");
        await ready('document.querySelector("[data-sr-reveal-count]").textContent === "2,400+"');
        await ready('document.querySelector("h2[data-sr-reveal]").getAnimations().length === 0');
        await read('window.scrollTo(0, 0); setTimeout(() => window.dispatchEvent(new Event("scroll")), 50); true');
        await new Promise(resolve=>setTimeout(resolve,120));
      }
      if (item.slug === "tilt-cards") {
        await ready('!!document.querySelector("[data-sr-tilt] > [aria-hidden=true]")');
        await read('(()=>{const card=document.querySelector("[data-sr-tilt]");const rect=card.getBoundingClientRect();card.dispatchEvent(new PointerEvent("pointermove",{pointerType:"mouse",clientX:rect.right-1,clientY:rect.top+1,bubbles:true}))})()');
        assert.match(await read('document.querySelector("[data-sr-tilt]").style.transform'),/perspective\(900px\).*rotateX\(5\..*rotateY\(5\./);
        assert.equal(await read('document.querySelector("[data-sr-tilt] > [aria-hidden=true]").style.opacity'),"1");
        assert.ok(await read('document.querySelector("[data-sr-tilt]").style.boxShadow.includes("6px 18px")'));
        await read('document.querySelector("[data-sr-tilt]").dispatchEvent(new PointerEvent("pointerleave",{pointerType:"mouse"}))');
        await new Promise(resolve=>setTimeout(resolve,340));
        assert.equal(await read('document.querySelector("[data-sr-tilt]").style.transform'),"");
        assert.equal(await read('document.querySelector("[data-sr-tilt]").style.boxShadow'),await read("window.tiltOriginalShadow"));
      }
      if (item.slug === "cookie-jar") {
        const shadow='document.querySelector("[data-sr-cookie-root]").shadowRoot';
        await ready(shadow+'.querySelector("[data-sr-cookie-banner]").style.display !== "none"');
        assert.equal(await read("window.analyticsRuns"),undefined);
        assert.equal(await read('window.dataLayer.some(item=>Array.from(item).join("|").includes("consent|default"))'),true);
        assert.equal(await read('(()=>{const root='+shadow+';const a=root.querySelector("[data-sr-cookie-action=accept]").getBoundingClientRect(),r=root.querySelector("[data-sr-cookie-action=reject]").getBoundingClientRect();return Math.abs(a.width-r.width)<2&&Math.abs(a.height-r.height)<2})()'),true);
        assert.equal(await read('[...('+shadow+').querySelectorAll("input[type=checkbox]")].every(input=>!input.checked)'),true);
        await read('('+shadow+').querySelector("[data-sr-cookie-action=reject]").click()');
        await ready('('+shadow+').querySelector("[data-sr-cookie-launcher]").style.display !== "none"');
        assert.equal(await read("window.analyticsRuns"),undefined);
        assert.equal(await read('JSON.parse(localStorage.getItem("starrudder-cookie-consent-v1")).analytics'),false);
        assert.equal(await read('window.dataLayer.some(item=>Array.from(item)[1]==="update"&&Array.from(item)[2].analytics_storage==="denied")'),true);
        await read('('+shadow+').querySelector("[data-sr-cookie-launcher]").click()');
        await ready('('+shadow+').querySelector("[data-sr-cookie-action=save]").getBoundingClientRect().width > 0');
        await read('('+shadow+').querySelector("input[name=sr-cookie-analytics]").click();('+shadow+').querySelector("[data-sr-cookie-action=save]").click()');
        await ready('window.analyticsRuns === 1');
        assert.equal(await read('JSON.parse(localStorage.getItem("starrudder-cookie-consent-v1")).analytics'),true);
        assert.equal(await read('window.dataLayer.some(item=>Array.from(item)[1]==="update"&&Array.from(item)[2].analytics_storage==="granted")'),true);
        await read('('+shadow+').querySelector("[data-sr-cookie-launcher]").click()');
        await ready('('+shadow+').querySelector("[data-sr-cookie-action=accept]").getBoundingClientRect().width > 0');
        await read('('+shadow+').querySelector("[data-sr-cookie-action=accept]").click()');
        await ready('JSON.parse(localStorage.getItem("starrudder-cookie-consent-v1")).marketing === true');
        assert.equal(await read("window.analyticsRuns"),1);
        assert.equal(await read('window.dataLayer.some(item=>Array.from(item)[1]==="update"&&Array.from(item)[2].ad_storage==="granted")'),true);
        await visit("/cookie-jar");
        await ready('document.querySelector("[data-sr-cookie-root]")?.shadowRoot?.querySelector("[data-sr-cookie-launcher]").style.display !== "none" && window.analyticsRuns === 1');
        assert.equal(await read('document.querySelector("[data-sr-cookie-root]").shadowRoot.querySelector("[data-sr-cookie-banner]").style.display'),"none");
        assert.deepEqual(await read("violations"),[]);
      }
      if (item.slug === "exit-popup") {
        const leave = 'document.documentElement.dispatchEvent(new PointerEvent("pointerleave",{pointerType:"mouse",clientY:0}))';
        await read(leave);
        await ready('document.querySelector("dialog[open] [data-sr-exit]")?.hidden === false');
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", windowsVirtualKeyCode: 27 });
        await ready('!document.querySelector("dialog") && document.querySelector("[data-sr-exit]").hidden');
        await visit("/exit-popup");
        await ready('document.querySelector("[data-sr-widget]")');
        await read(leave);
        assert.equal(await read('!!document.querySelector("dialog")'), false);
      }
      if (item.slug === "shipping-bar") {
        await ready('document.querySelector("[role=status]")?.textContent.includes("$18.00")');
        await read('document.querySelector("[data-sr-cart]").dataset.srCart="5000"');
        await ready('document.querySelector("[role=status]").textContent === "Free shipping unlocked"');
        await read('document.querySelector("[data-sr-cart]").dataset.srCart="-1"');
        await ready('!document.querySelector("[role=status]")');
        await read('document.querySelector("[data-sr-cart]").dataset.srCart="0"');
        await ready('document.querySelector("[role=status]")?.textContent.includes("$50.00")');
      }
      if (item.slug === "age-gate") {
        await read('document.querySelector("[aria-label=No]").click()');
        assert.equal(await read('document.querySelector("[data-sr-age]").hidden'), true);
        await read('document.querySelector("button[aria-label]").click();document.querySelector("[aria-label=Yes]").click()');
        assert.equal(await read('document.querySelector("[data-sr-age]").hidden'), false);
        await visit("/age-gate");
        await ready('document.querySelector("[data-sr-widget]") && !document.querySelector("[data-sr-age]").hidden');
      }
      if (item.slug === "lite-video") {
        await read('document.querySelectorAll("[data-sr-youtube]")[1].click()');
        assert.equal(await read('!!document.querySelector("iframe")'), false);
        await read('document.querySelector("[data-sr-youtube]").click()');
        assert.equal(await read('document.querySelector("iframe").src'), "https://www.youtube-nocookie.com/embed/abcdefgh_-1?autoplay=1");
      }
      if (item.slug === "page-feedback") {
        await read(`document.querySelector("form").onsubmit = e => {
          e.preventDefault();
          window.fields = Object.fromEntries(new FormData(e.target));
        }`);
        await read('document.querySelector("[aria-label=No]").click()');
        await read('document.querySelector("textarea").value="Missing map";document.querySelector("button[type=submit]").click()');
        assert.deepEqual(await read("window.fields"), { page: "guide", helpful: "no", comment: "Missing map" });
        await read('document.querySelector("[aria-label=Yes]").click()');
        assert.deepEqual(await read("window.fields"), { page: "guide", helpful: "yes" });
      }
      if (item.slug === "anchor-links") {
        await read(`history.replaceState(null, "", "?private=1#old");
          Object.defineProperty(navigator, "clipboard", {value: {writeText: async url => {window.copied = url;}}});
          document.querySelector("h2 button").click()`);
        assert.equal(await read("window.copied"), origin + "/anchor-links#lake%20trail");
        assert.equal(await read('!!document.querySelector("h3 button")'), false);
        await read('navigator.clipboard.writeText = async () => {throw Error("blocked")};document.querySelector("h2 button").click()');
        await ready('document.activeElement.readOnly && document.activeElement.value === window.copied');
      }
      if (item.slug === "offline-notice") {
        await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
        await ready('document.querySelector("[role=status]")?.innerText.includes("offline")');
        await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
        await ready('document.querySelector("[role=status]")?.innerText.includes("Back online")');
        await ready('!document.querySelector("[role=status]")');
      }
      if (item.slug === "contact-button") {
        await read('document.querySelector("[aria-expanded=false]").click()');
        assert.equal(await read('document.activeElement.protocol'), "mailto:");
        assert.equal(await read('document.querySelectorAll("a[href^=data]").length'), 1);
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape" });
        await ready('document.activeElement.ariaExpanded === "false"');
      }
      if (item.slug === "newsletter-slide") {
        assert.equal(await read('document.querySelector("form").hidden'), true);
        await read('document.body.style.height="250vh";scrollTo(0,innerHeight)');
        await ready('document.querySelector("aside form")?.hidden === false');
        await read('document.querySelector("aside button").click();scrollTo(0,0)');
        assert.equal(await read('document.querySelector("form").hidden'), true);
        await visit("/newsletter-slide");
        await ready('document.querySelector("[data-sr-widget]")');
        await read('document.body.style.height="250vh";scrollTo(0,innerHeight)');
        await wait(150);
        assert.equal(await read('!!document.querySelector("aside")'), false);
        await read('scrollTo(0,0)');
      }
      if (item.slug === "link-preview") {
        await read('document.querySelector("[data-sr-preview]").focus()');
        await ready('document.querySelector("[role=tooltip]")?.innerText.includes("Lake walks")');
        await read('document.querySelector("[data-sr-preview]").click()');
        await ready('location.hash === "#lake"');
        await read('document.querySelectorAll("[data-sr-preview]")[1].focus()');
        await ready('document.querySelector("[role=tooltip]").hidden');
      }
      if (item.slug === "footnotes") {
        await read('document.querySelector("[data-sr-note]").click()');
        assert.equal(await read('location.hash'), "");
        assert.equal(await read('document.querySelector("[role=tooltip] div div").textContent'), "<b>Note</b>");
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape" });
        await ready('document.querySelector("[role=tooltip]").hidden');
        assert.equal(await read('document.querySelector("[data-sr-note]").getAttribute("aria-describedby")'), "extra");
      }
      if (item.slug === "form-autosave") {
        await read('document.querySelector("input[type=password]").type="text";document.querySelector("textarea").value="Draft";document.querySelector("textarea").dispatchEvent(new Event("input"))');
        assert.equal(await read('JSON.stringify(localStorage).includes("excluded")'), false);
        await visit("/form-autosave");
        await ready('document.querySelector("form button")?.hidden === false');
        assert.equal(await read('document.querySelector("textarea").value'), "");
        await read('document.querySelector("form button").click()');
        assert.equal(await read('document.querySelector("textarea").value'), "Draft");
        await read('document.querySelector("form").dispatchEvent(new Event("sr:submitted"))');
        assert.equal(await read('JSON.stringify(localStorage).includes("Draft")'), false);
      }
      if (item.slug === "lightbox") {
        await read('document.querySelector("[data-sr-lightbox]").click()');
        await ready('document.querySelector("dialog[open] img")?.naturalWidth === 1');
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowLeft" });
        assert.equal(await read('document.querySelector("dialog img").alt'), "Second");
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", windowsVirtualKeyCode: 27 });
        await ready('!document.querySelector("dialog[open]") && document.activeElement === document.querySelector("[data-sr-lightbox]")');
      }
      if (item.slug === "cart-timer") {
        const key = "starrudder.cart.v1.sample";
        const deadline = await read(`sessionStorage.getItem("${key}")`);
        assert.ok(Number(deadline) > Date.now());
        await visit("/cart-timer");
        await ready('document.querySelector("[role=timer]")');
        assert.equal(await read(`sessionStorage.getItem("${key}")`), deadline);
        await read(`sessionStorage.setItem("${key}", "1")`);
        await visit("/cart-timer");
        await ready('document.querySelector("[role=timer]")?.textContent === "00:00"');
      }
      if (item.slug === "count-up") {
        await ready('document.querySelector("[data-sr-count] [aria-hidden=true]")');
        await ready('document.querySelector("[data-sr-count]").textContent === "2,400"');
        assert.equal(await read('document.querySelectorAll("[data-sr-count]")[1].textContent'), "invalid");
      }
      if (item.slug === "section-dots") {
        await read('document.querySelector("[aria-label=Two]").click()');
        await ready('document.querySelector("[aria-label=Two]").ariaCurrent === "location"');
        await ready('document.querySelector("[data-sr-section=Two]").getBoundingClientRect().top <= 1');
        await read('scrollTo({top:0,behavior:"instant"})');
        await ready('scrollY === 0 && document.querySelector("[aria-label=One]").ariaCurrent === "location"');
      }
      if (item.slug === "testimonial-slider") {
        await read('document.querySelector("[aria-label=Next]").click()');
        assert.equal(await read('document.querySelector("blockquote").textContent'), "“<b>Second</b>”");
        await read('document.querySelector("[aria-label=Previous]").focus()');
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowRight" });
        assert.equal(await read('document.activeElement.ariaLabel'), "Review 1");
      }
      if (item.slug === "sticky-buy-bar") {
        assert.ok(await read("document.documentElement.scrollHeight <= innerHeight"));
        await read('window.buys=0;document.querySelector("[data-sr-buy]").onclick=()=>window.buys++;document.body.style.height="250vh";scrollTo(0,300)');
        const action = 'document.querySelector("button[aria-label]")';
        await ready(action + '.offsetWidth > 0');
        assert.ok(await read('document.documentElement.scrollWidth === document.documentElement.clientWidth'));
        await read(action + '.click();document.querySelector("[data-sr-buy]").disabled=true;document.querySelector("[data-sr-price]").textContent="$30"');
        await ready(action + '.disabled && ' + action + '.parentElement.textContent.includes("$30")');
        await read(action + '.click();scrollTo(0,0)');
        assert.equal(await read("window.buys"), 1);
        await ready(action + '.offsetWidth === 0');
      }
      if (item.slug === "social-proof") {
        await read('document.querySelector("[aria-label=Next]").click()');
        assert.equal(await read('document.querySelector("[aria-live]").textContent'), "New comment");
        await read('document.querySelector("[aria-label=Dismiss]").click()');
        assert.equal(await read('!!document.querySelector("[aria-live]")'), false);
      }
      if (item.slug === "star-rating") {
        assert.equal(await read('document.querySelector("form").reportValidity()'), false);
        await read('document.querySelectorAll("[role=radio]")[2].click()');
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowRight" });
        assert.equal(await read('new FormData(document.querySelector("form")).get("score")'), "4");
        await read('document.querySelector("form").reset()');
        await ready('!document.querySelector("[aria-checked=true]")');
        await read('document.querySelector("input").readOnly=true;document.querySelector("[role=radio]").click()');
        assert.equal(await read('document.querySelector("input").value'), "");
      }
      if (item.slug === "open-now") {
        await ready('document.querySelector("[data-sr-hours] [role=status]")?.textContent.length > 0');
        assert.ok(await read('document.querySelector("[data-sr-hours]").textContent.includes("Asia/Shanghai")'));
      }
      if (item.slug === "recently-viewed") {
        await visit("/recently-viewed");
        await ready('document.querySelector("[data-sr-history] a")?.pathname === "/recently-viewed"');
        assert.equal(await read('document.querySelectorAll("[data-sr-history] a").length'), 1);
        await read('document.querySelector("[data-sr-history] button").click()');
        assert.equal(await read('sessionStorage.getItem("starrudder.recent.v1")'), null);
      }
      if (item.slug === "reading-time") {
        assert.equal(await read('document.querySelector("[data-sr-reading] div").innerText.includes("1 min read")'), true);
      }
      if (item.slug === "page-preloader") {
        await ready('window.sawLoader && ![...document.body.children].some(n => n.style.height === "4px")');
      }
      if (item.slug === "announcement-bar") {
        await read('document.querySelector("[aria-label=Next]").click()');
        assert.equal(await read('document.querySelector("[role=region] span").textContent'), "<b>Second</b>");
        await read('document.querySelector("[role=region] button:nth-of-type(3)").click()');
        await ready('document.querySelector("[role=region] button:nth-of-type(3)").textContent === "▶"');
        await read('document.querySelector("[aria-label=Dismiss]").click()');
        assert.equal(await read('!!document.querySelector("[role=region]")'), false);
      }
      if (item.slug === "image-hotspots") {
        assert.equal(await read('document.querySelectorAll("[data-sr-image] button").length'), 1);
        await read('document.querySelector("[aria-label=Edge]").click()');
        await ready('document.querySelector("[data-sr-card]")?.getBoundingClientRect().right <= innerWidth');
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape" });
        await ready('!document.querySelector("[data-sr-card]")');
      }
      if (item.slug === "wishlist-hearts") {
        assert.equal(await read('document.querySelectorAll("[aria-pressed]").length'), 1);
        await read('document.querySelector("[aria-pressed]").click()');
        await visit("/wishlist-hearts");
        await ready('document.querySelector("[aria-pressed]")?.ariaPressed === "true"');
        await read('document.querySelector("button[aria-label=Wishlist]").click()');
        assert.equal(await read('document.querySelector("dialog[open] a").pathname'), "/item");
        await read('document.querySelector("dialog button[aria-label^=Remove]").click();document.querySelector("dialog").close()');
        assert.equal(await read('localStorage.getItem("starrudder.wishlist.v1")'), "[]");
      }
      if (item.slug === "command-palette") {
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "k", modifiers: 2 });
        await ready('document.activeElement === document.querySelector("dialog input")');
        await send("Input.insertText", { text: "pric" });
        assert.equal(await read('document.querySelectorAll("dialog a").length'), 1);
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter" });
        await ready('location.hash === "#pricing" && !document.querySelector("dialog[open]")');
      }
      if (["page-asteroids","page-breakout","page-gravity"].includes(item.slug)) {
        await read(`(() => {
          const panel=document.querySelector("[data-sr-target]");
          panel.style.cssText="width:400px;height:260px";
          panel.firstChild.style.cssText="display:block;width:100%;height:64px";
          document.querySelector("button").dataset.srPlay="";
        })()`);
        await clickHost();
        await ready('document.querySelector("[data-sr-widget] canvas")?.width > 0');
        const animated = 'document.querySelector("[data-sr-target] span").getAnimations().length';
        await ready(animated + ' === 1');
        if (item.slug === "page-gravity") {
          await read(`(() => {
            const item=document.querySelector("[data-sr-target] span").getBoundingClientRect();
            const host=document.querySelector("[data-sr-widget]");
            const box=host.getBoundingClientRect();
            for(const [type,y] of [["pointerdown",item.top+item.height/2],["pointermove",box.top+140]]) {
              host.dispatchEvent(new PointerEvent(type,{isPrimary:true,buttons:1,clientX:box.left+200,clientY:y}));
            }
          })()`);
          const top = 'document.querySelector("[data-sr-target] span").getBoundingClientRect().top-document.querySelector("[data-sr-widget]").getBoundingClientRect().top';
          await ready("Math.abs((" + top + ") - 108) < 2");
          await read('window.dispatchEvent(new PointerEvent("pointerup"))');
          await ready(top + " > 150");
        }
        await read('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}))');
        assert.equal(await read(animated), 0);
        assert.equal(await read('!!document.querySelector("canvas")'), false);
        await clickHost();
        await ready('!!document.querySelector("canvas")');
        await read('document.dispatchEvent(new Event("scroll"))');
        assert.equal(await read('!!document.querySelector("canvas")'), false);
        assert.equal(await read('document.querySelector("[data-sr-target]").textContent'), "Original");
      }
      if (item.slug === "secret-code") {
        const keys = JSON.stringify(["ArrowUp","ArrowUp","ArrowDown","ArrowDown","ArrowLeft","ArrowRight","ArrowLeft","ArrowRight","b","a"]);
        const enter = target => keys + '.forEach(key=>' + target + '.dispatchEvent(new KeyboardEvent("keydown",{key,bubbles:true})))';
        await read('document.body.append(document.createElement("input"))');
        await read(enter('document.querySelector("input")'));
        assert.equal(await read('document.querySelector("[data-sr-widget]").childElementCount'), 0);
        await read(enter("document.body"));
        await ready('document.querySelector("[data-sr-widget]").textContent === "★"');
        await ready('!document.querySelector("[data-sr-widget]").childElementCount');
        await read('document.querySelector("button").dataset.srSecret=""');
        for(let j=0;j<5;j++)await clickHost();
        await ready('document.querySelector("[data-sr-widget]").textContent === "★"');
      }
      if (item.slug === "marker-highlight") {
        await ready('document.querySelector("[data-sr-marker]").getAnimations().length === 1');
        await read('window.firstStroke=document.querySelector("[data-sr-marker]").getAnimations()[0];true');
        await read('document.querySelector("[data-sr-marker]").dispatchEvent(new PointerEvent("pointerenter"))');
        await ready('document.querySelector("[data-sr-marker]").getAnimations()[0] !== firstStroke');
      }
      if (item.slug === "page-snap" || item.slug === "page-burn") {
        const attr = item.slug === "page-snap" ? "srSnap" : "srBurn";
        await read('document.querySelector("button").dataset.' + attr + '=""');
        const masked = 'getComputedStyle(document.querySelector("[data-sr-target]")).clipPath !== "none"';
        await clickHost();
        await ready(masked);
        await read('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}))');
        assert.equal(await read(masked), false);
        await clickHost();
        await ready(masked);
        await ready('!(' + masked + ')');
        assert.equal(await read('document.querySelector("[data-sr-target]").textContent'), "Original");
      }
      if (item.slug === "glass-nav") {
        assert.equal(await read('document.querySelector("nav").getAnimations().length'), 1);
        await send("Emulation.setFocusEmulationEnabled",{enabled:true});
        await read('document.querySelector("nav a").focus()');
        await ready('document.querySelector("nav a").getAnimations().length === 1');
        await read('document.querySelector("nav a").click()');
        await ready('location.hash === "#next"');
      }
      if (item.slug === "glass-toasts") {
        await read('document.querySelector("button").dataset.srToast = "<b>Saved</b>"');
        await clickHost();
        await ready('document.querySelector("[role=status]")?.textContent === "<b>Saved</b>"');
        assert.equal(await read('!!document.querySelector("[role=status] b")'), false);
        await read('for(let i=0;i<5;i++)document.querySelector("button").click()');
        assert.equal(await read('document.querySelector("[role=status]").childElementCount'), 3);
      }
      if (item.slug === "dynamic-island") {
        await read('document.body.style.height="300vh"; scrollTo(0,document.body.scrollHeight)');
        await ready('document.querySelector("[data-sr-widget]").textContent === "100%"');
        await read('scrollTo(0,0)');
        await ready('document.querySelector("[data-sr-widget]").textContent === "0%"');
      }
      if (item.slug === "page-transitions") {
        await ready('!document.querySelector("[data-sr-widget]").childElementCount');
        await read('location.hash="next"');
        await ready('document.querySelector("[data-sr-widget]").childElementCount > 0');
        await ready('!document.querySelector("[data-sr-widget]").childElementCount');
        await read('window.dispatchEvent(new Event("sr:transition"))');
        await ready('document.querySelector("[data-sr-widget]").childElementCount > 0');
      }
      if (item.slug === "love-note") {
        assert.equal(await read('document.querySelector("canvas").parentElement.dataset.loveNote'), "见字如面");
      }
      if (item.slug === "scroll-snowman" || item.slug === "santa-hat") {
        const right = `(() => {
          const c = document.querySelector("canvas");
          return c.getContext("2d").getImageData(c.width/2,0,c.width/2,c.height).data.some((v,i)=>i%4===3 && v>0);
        })()`;
        if (item.slug === "scroll-snowman") {
          await read('document.body.style.height="300vh"');
          await ready("!" + right);
          await read("scrollTo(0,document.body.scrollHeight)");
          await ready(right);
          await read("scrollTo(0,0)");
        } else {
          await ready(right);
          await read(`const target = document.createElement("button");
            target.style.marginTop="180px";
            target.textContent="Target";
            target.dataset.srHat="";
            document.body.append(target)`);
          await ready("!" + right);
          await read("target.remove()");
        }
      }
      if (item.slug === "frosted-window") {
        const alpha = `(() => {
          const c = document.querySelector("canvas");
          return c.getContext("2d").getImageData(c.width/2,c.height/2,1,1).data[3];
        })()`;
        assert.ok(await read(alpha) > 25);
        const [x,y] = await read("[innerWidth/2,innerHeight/2]");
        await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
        await ready(alpha + " < 8");
      }
      if (item.slug === "page-doodle") {
        const move = (x, buttons) => send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y: 120, buttons });
        const pixel = x => `(() => {
          const c = document.querySelector("canvas"), scale = c.width / innerWidth;
          return c.getContext("2d").getImageData(${x} * scale,120 * scale,1,1).data[3];
        })()`;
        await move(100, 0);
        await send("Input.dispatchMouseEvent", { type:"mousePressed", x:100, y:120, button:"left", buttons:1 });
        await move(200, 1);
        await send("Input.dispatchMouseEvent", { type:"mouseReleased", x:200, y:120, button:"left" });
        await move(300, 0);
        await ready(pixel(150));
        assert.equal(await read(pixel(250)), 0);
      }
      if (item.slug === "liquid-glass") {
        await ready('getComputedStyle(document.querySelector("canvas")).backdropFilter.includes("blur")');
        assert.ok(await read('getComputedStyle(document.querySelector("canvas")).maskImage.startsWith("radial-gradient")'));
      }
      if (item.slug === "magnetic-buttons") {
        const move = x => send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y: 18 });
        await move(22);
        assert.equal(await read('document.querySelector("button").getAnimations().length'), 0);
        await read('document.querySelector("button").dataset.srMagnet = ""');
        await move(25);
        await ready('document.querySelector("button").getAnimations().length === 1');
        await clickHost();
        await ready('document.querySelector("button").getAnimations().length === 0');
      }
      if (item.slug === "text-scramble") {
        assert.equal(await read('document.querySelector("canvas").parentElement.dataset.scramble'), "星舵");
        await clickHost();
        await ready('document.querySelector("canvas").getContext("2d").getImageData(0,0,300,180).data.some(v=>v)');
      }
      if (item.slug === "bunting") assert.equal(await read('document.querySelector("canvas").parentElement.dataset.bunting'), "生日快乐");
      await clickHost();
      await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
      try {
        await clickHost();
        if (endsAt) await ready('!document.querySelector("canvas,[data-sr-widget]")');
        else await read('document.querySelector("script[data-site]").starRudderEffect.destroy()');
        assert.equal(await read('document.querySelectorAll("canvas,[data-sr-widget]").length'), 0);
        if (item.slug === "faq-accordion") {
          assert.equal(await read('document.querySelectorAll("[data-sr-faq] [hidden]").length'), 0);
          assert.equal(await read('document.querySelectorAll("[data-sr-faq] [id]").length'), 1);
        }
        if (item.slug === "empathy-lens") {
          assert.equal(await read('!!document.querySelector("select,filter")'), false);
          assert.equal(await read('document.querySelector("[data-sr-lens]").getAttribute("style")'), null);
        }
        if (item.slug === "read-aloud") {
          assert.equal(await read('!!document.querySelector("[data-sr-read-now], [data-sr-read] p[style]")'), false);
        }
        if (item.slug === "table-of-contents") {
          assert.equal(await read('document.querySelectorAll("[data-sr-toc] > div, [data-sr-toc-content] [id]").length'), 0);
        }
        if (item.slug === "copy-code") {
          assert.equal(await read('!!document.querySelector("[data-sr-code-wrap]")'), false);
          assert.equal(await read('document.querySelector("pre").getAttribute("style")'), null);
        }
        if (item.slug === "back-to-top") assert.equal(await read('document.querySelector("main").getAttribute("tabindex")'), null);
        if (item.slug === "reading-comfort") {
          assert.equal(await read('!!document.querySelector("[role=group], button[aria-controls]")'), false);
          assert.equal(await read('document.querySelector("[data-sr-comfort]").getAttribute("style")'), null);
          assert.equal(await read("window.comfortMotion.playState"), "running");
        }
        if (item.slug === "local-time") {
          assert.deepEqual(await read('[...document.querySelectorAll("time[data-sr-local-time]")].map(node => node.textContent)'), ["Original UTC text","Original time","Keep invalid"]);
        }
        if (item.slug === "reading-progress") {
          assert.equal(await read('!!document.querySelector("[data-sr-progress-bar], [data-sr-progress-label]")'), false);
          assert.equal(await read('document.querySelectorAll("[data-sr-progress] section").length'), 4);
        }
        if (item.slug === "carbon-meter") assert.equal(await read('document.querySelector("[data-sr-carbon]").children.length'), 0);
        if (item.slug === "reading-ruler") assert.equal(await read('document.querySelectorAll("[data-sr-ruler], [data-sr-ruler-mask]").length'), 0);
        if (item.slug === "tab-whisper") {
          assert.equal(await read('document.title'), await read("window.whisperTitle"));
          assert.equal(await read('!!document.querySelector("[data-sr-tab-whisper-icon]")'), false);
        }
        if (item.slug === "quote-share") assert.equal(await read('!!document.querySelector("[role=toolbar]")'), false);
        if (item.slug === "image-zoom") {
          assert.equal(await read('!!document.querySelector("[role=dialog][aria-modal=true]")'), false);
          assert.deepEqual(await read('["role","tabindex","aria-label","aria-haspopup","style"].map(name=>document.querySelector("img[data-sr-zoom]").getAttribute(name))'), [null,null,null,null,null]);
        }
        if (item.slug === "infinite-marquee") {
          assert.equal(await read('document.querySelector("[data-sr-marquee]").children.length'), 2);
          assert.deepEqual(await read('["tabindex","role","aria-label","style"].map(name=>document.querySelector("[data-sr-marquee]").getAttribute(name))'), [null,null,null,null]);
        }
        if (item.slug === "before-after-slider") {
          assert.equal(await read('!!document.querySelector("[data-sr-before-after] > div")'), false);
          assert.equal(await read('document.querySelector("[data-sr-before-after]").getAttribute("style")'), null);
        }
        if (item.slug === "typewriter") {
          assert.equal(await read('document.querySelector("[data-sr-typewriter]").textContent'), "Original heading");
          assert.deepEqual(await read('["aria-label","style"].map(name=>document.querySelector("[data-sr-typewriter]").getAttribute(name))'), [null,null]);
        }
        if (item.slug === "light-switch") {
          assert.equal(await read('!!document.querySelector("[data-sr-light-switch-button]")'), false);
          assert.equal(await read('document.querySelector("body").getAttribute("style")'), null);
          assert.equal(await read('document.querySelector("#light-photo").getAttribute("style")'), null);
        }
        if (item.slug === "scroll-reveal") {
          assert.equal(await read('document.querySelector("#visible-reveal").getAnimations().length'),0);
          assert.equal(await read('document.querySelector("h2[data-sr-reveal]").getAnimations().length'),0);
          assert.equal(await read('document.querySelector("[data-sr-reveal-count]").textContent'),"2,400+");
          assert.equal(await read('document.querySelector("[data-sr-reveal-count]").getAttribute("style")'),null);
        }
        if (item.slug === "tilt-cards") {
          assert.equal(await read('document.querySelector("[data-sr-tilt]").getAttribute("style")'),await read("window.tiltOriginalStyle"));
          assert.equal(await read('document.querySelectorAll("[data-sr-tilt] > [aria-hidden=true]").length'),0);
        }
        if (item.slug === "cookie-jar") assert.equal(await read('!!document.querySelector("[data-sr-cookie-root]")'),false);
        if (item.slug === "age-gate") assert.equal(await read('document.querySelector("[data-sr-age]").hidden'), true);
        if (item.slug === "lite-video") {
          assert.equal(await read('document.querySelectorAll("[data-sr-youtube]").length'), 2);
          assert.equal(await read('!!document.querySelector("iframe")'), false);
          await send("Network.setBlockedURLs", { urls: [] });
        }
        if (item.category === "website") {
          assert.equal(await read('document.querySelectorAll("dialog,button[aria-label],[role=tooltip],[role=timer],[role=region],[data-sr-rating][hidden],[data-sr-reading] div,[data-sr-hours] div,[data-sr-history] div").length'), 0);
        }
        if (widget) {
          assert.equal(await read('document.querySelector("[data-sr-target]").getAnimations({subtree:true}).length'), 0);
          assert.equal(await read('document.querySelector("nav").getAnimations({subtree:true}).length'), 0);
          assert.equal(await read('!!document.querySelector("[role=status]")'), false);
          assert.deepEqual(await read("violations"), []);
        }
        await clickHost();
      } finally {
        await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      }
      console.log("PASS", item.slug, "strict CSP, offline host interaction and teardown");
    }
    await send("Network.setBlockedURLs", { urls: ["*/embed/v1.js"] });
    await visit("/no-loader");
    assert.equal(await read('!!document.querySelector("script[data-site]").starRudderEffect'), false);
    await clickHost();
    await send("Network.setBlockedURLs", { urls: [] });
    await visit("/blocked");
    await ready('window.violations?.includes("connect-src")');
    assert.equal(await read('document.querySelectorAll("canvas,[data-sr-widget]").length'), 0);
    await clickHost();
    await visit("/removed");
    assert.equal(await read('performance.getEntriesByType("resource").some(r => r.name.includes("/embed/"))'), false);
    await clickHost();
    console.log("PASS blocked configuration and clean uninstall");
  });
} finally {
  server.close();
  await db.$transaction([
    db.entitlement.deleteMany({ where: { orderId: id } }),
    db.payment.deleteMany({ where: { orderId: id } }),
    db.order.deleteMany({ where: { id } }),
    db.user.deleteMany({ where: { id } }),
  ]);
  await db.$disconnect();
}
