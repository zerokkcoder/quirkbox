import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { lightTrail, particles } from "../src/features/effects/particles.ts";
import { effects, ranges } from "../src/features/effects/catalog.ts";
import { isOpen, openNow } from "../src/features/effects/open-now.ts";
import { recentlyViewed } from "../src/features/effects/recently-viewed.ts";
import { readingMinutes, readingTime } from "../src/features/effects/reading-time.ts";
import { pagePreloader } from "../src/features/effects/page-preloader.ts";
import { faqAccordion } from "../src/features/effects/faq-accordion.ts";
import { quoteCard } from "../src/features/effects/quote-card.ts";
import { breathingBreak, breathingPhase } from "../src/features/effects/breathing-break.ts";
import { empathyLens } from "../src/features/effects/empathy-lens.ts";
import { readAloud } from "../src/features/effects/read-aloud.ts";
import { tableOfContents } from "../src/features/effects/table-of-contents.ts";
import { copyCode, codeLanguage } from "../src/features/effects/copy-code.ts";
import { backToTop, readingProgress } from "../src/features/effects/back-to-top.ts";
import { readingComfort } from "../src/features/effects/reading-comfort.ts";
import { localTime, formatLocalTime } from "../src/features/effects/local-time.ts";
import { readingProgressBar, articleProgress } from "../src/features/effects/reading-progress.ts";
import { carbonMeter, carbonEstimate, transferredBytes } from "../src/features/effects/carbon-meter.ts";
import { readingRuler, rulerTop } from "../src/features/effects/reading-ruler.ts";
import { tabWhisper, safeFaviconUrl } from "../src/features/effects/tab-whisper.ts";
import { quoteShare, quoteFragment } from "../src/features/effects/quote-share.ts";
import { imageZoom, zoomTarget } from "../src/features/effects/image-zoom.ts";
import { infiniteMarquee, wrapMarquee } from "../src/features/effects/infinite-marquee.ts";
import { beforeAfterSlider, sliderPosition } from "../src/features/effects/before-after-slider.ts";
import { typewriter, typewriterPhrases } from "../src/features/effects/typewriter.ts";
import { lightSwitch, lightFilter } from "../src/features/effects/light-switch.ts";
import { scrollReveal, countSpec, formatCount } from "../src/features/effects/scroll-reveal.ts";
import { tiltCards, tiltVector } from "../src/features/effects/tilt-cards.ts";
import { cookieJar, parseConsent, googleConsent } from "../src/features/effects/cookie-jar.ts";
import { exitPopup } from "../src/features/effects/exit-popup.ts";
import { shippingAmounts, shippingBar } from "../src/features/effects/shipping-bar.ts";
import { ageGate } from "../src/features/effects/age-gate.ts";
import { liteVideo, youtubeEmbed } from "../src/features/effects/lite-video.ts";
import { pageFeedback } from "../src/features/effects/page-feedback.ts";
import { anchorLinks } from "../src/features/effects/anchor-links.ts";
import { offlineNotice } from "../src/features/effects/offline-notice.ts";
import { contactButton } from "../src/features/effects/contact-button.ts";
import { newsletterSlide } from "../src/features/effects/newsletter-slide.ts";
import { linkPreview, footnotes } from "../src/features/effects/reading-cards.ts";
import { formAutosave } from "../src/features/effects/form-autosave.ts";
import { lightbox } from "../src/features/effects/lightbox.ts";
import { cartTimer } from "../src/features/effects/cart-timer.ts";
import { countFormat, countUp } from "../src/features/effects/count-up.ts";
import { sectionDots } from "../src/features/effects/section-dots.ts";
import { testimonialSlider } from "../src/features/effects/testimonial-slider.ts";
import { stickyBuyBar } from "../src/features/effects/sticky-buy-bar.ts";
import { socialProof } from "../src/features/effects/social-proof.ts";
import { starRating } from "../src/features/effects/star-rating.ts";
import { announcementBar } from "../src/features/effects/announcement-bar.ts";
import { imageHotspots } from "../src/features/effects/image-hotspots.ts";
import { wishlistHearts } from "../src/features/effects/wishlist-hearts.ts";
import { commandPalette } from "../src/features/effects/command-palette.ts";
import { pageAsteroids, pageBreakout, pageGravity } from "../src/features/effects/page-play.ts";
import { secretCode } from "../src/features/effects/secret-code.ts";
import { markerHighlight } from "../src/features/effects/marker-highlight.ts";
import { pageSnap, pageBurn } from "../src/features/effects/page-wipe.ts";
import { glassNav } from "../src/features/effects/glass-nav.ts";
import { glassToasts } from "../src/features/effects/glass-toasts.ts";
import { dynamicIsland } from "../src/features/effects/dynamic-island.ts";
import { pageTransitions } from "../src/features/effects/page-transitions.ts";
import { wrappedStory } from "../src/features/effects/wrapped-story.ts";
import { countdownParts, flipCountdown } from "../src/features/effects/flip-countdown.ts";
import { treasureHunt } from "../src/features/effects/treasure-hunt.ts";
import { idleScreensaver } from "../src/features/effects/idle-screensaver.ts";
import { loveBirds } from "../src/features/effects/love-birds.ts";
import { midnight } from "../src/features/effects/midnight.ts";
import { prizeWheel } from "../src/features/effects/prize-wheel.ts";
import { scratchCard } from "../src/features/effects/scratch-card.ts";
import { giftWrap } from "../src/features/effects/gift-wrap.ts";
import { champagne } from "../src/features/effects/champagne.ts";
import { discoBall } from "../src/features/effects/disco-ball.ts";
import { emojiBurst } from "../src/features/effects/emoji-burst.ts";
import { scrollSnowman } from "../src/features/effects/scroll-snowman.ts";
import { loveNote } from "../src/features/effects/love-note.ts";
import { santaHat } from "../src/features/effects/santa-hat.ts";
import { adventCalendar, daysToChristmas } from "../src/features/effects/advent-calendar.ts";
import { lionDance } from "../src/features/effects/lion-dance.ts";
import { fourSeasons } from "../src/features/effects/four-seasons.ts";
import { cupidsArrow } from "../src/features/effects/cupids-arrow.ts";
import { snowGlobe } from "../src/features/effects/snow-globe.ts";
import { snowballFight } from "../src/features/effects/snowball-fight.ts";
import { frostedWindow } from "../src/features/effects/frosted-window.ts";
import { liquidGlass } from "../src/features/effects/liquid-glass.ts";
import { magneticButtons } from "../src/features/effects/magnetic-buttons.ts";
import { textScramble } from "../src/features/effects/text-scramble.ts";
import { spotlight } from "../src/features/effects/spotlight.ts";
import { pageDoodle } from "../src/features/effects/page-doodle.ts";
import { customCursor } from "../src/features/effects/custom-cursor.ts";
import { blackHole } from "../src/features/effects/black-hole.ts";
import { glitch } from "../src/features/effects/glitch.ts";
import { parallax } from "../src/features/effects/parallax.ts";
import { origami } from "../src/features/effects/origami.ts";
import { tinyBuilders } from "../src/features/effects/tiny-builders.ts";
import { moonExplorer } from "../src/features/effects/moon-explorer.ts";
import { tinyTrain } from "../src/features/effects/tiny-train.ts";
import { livingGarden } from "../src/features/effects/living-garden.ts";
import { clawMachine } from "../src/features/effects/claw-machine.ts";
import { santaSleigh } from "../src/features/effects/santa-sleigh.ts";
import { spider } from "../src/features/effects/spider.ts";
import { mouseHouse } from "../src/features/effects/mouse-house.ts";
import { easterBunny } from "../src/features/effects/easter-bunny.ts";
import { googlyEyes } from "../src/features/effects/googly-eyes.ts";
import { snowFox } from "../src/features/effects/snow-fox.ts";
import { pocketDragon } from "../src/features/effects/pocket-dragon.ts";
import { climbingGoat } from "../src/features/effects/climbing-goat.ts";
import { nightOwl } from "../src/features/effects/night-owl.ts";
import { robin } from "../src/features/effects/robin.ts";
import { penguins } from "../src/features/effects/penguins.ts";
import { snowfall } from "../src/features/effects/snow.ts";
import { mount } from "../src/features/effects/runtime.ts";
import { cherryBlossoms, confetti, starTrail } from "../src/features/effects/free.ts";
import { glassRain } from "../src/features/effects/glass-rain.ts";
import { fireworks } from "../src/features/effects/fireworks.ts";
import { effectScript as freeScript, restoreSettings, validSettings } from "../src/features/effects/export.ts";

test("effect drafts accept only matching versions and complete safe settings", () => {
  const item = effects.find(e => e.slug === "snow");
  const settings = { ...item.defaults, density: 120, seed: 0 };
  const draft = { slug: item.slug, version: item.version, settings };
  assert.deepEqual(restoreSettings(item, JSON.stringify(draft)), settings);
  for (const raw of [null, "", "{", JSON.stringify({ ...draft, version: "9" }), JSON.stringify({ ...draft, slug: "confetti" })]) {
    assert.equal(restoreSettings(item, raw), item.defaults);
  }
  for (const value of [null, [], {}, { ...settings, density: 121 }, { ...settings, size: 0 },
    { ...settings, seed: 1.5 }, { ...settings, speed: "3" }, { ...settings, color: "</script>" },
    { ...settings, color: "url(https://example.org)" }, { ...settings, html: "<img>" }]) {
    assert.equal(validSettings(value), false);
    assert.equal(restoreSettings(item, JSON.stringify({ ...draft, settings: value })), item.defaults);
  }
  const template = (effect) => `/* StarRudder ${effect.slug} v${effect.version} */\n__SETTINGS__`;
  assert.ok(freeScript(item, template(item), settings).includes('"density":120'));
  assert.throws(() => freeScript(item, template(item) + "</script>", settings));
  for (const pro of effects.filter(e => e.tier !== "free")) assert.throws(() => freeScript(pro, template(pro), settings));
});

for (const [slug, create] of Object.entries({ "cherry-blossoms": cherryBlossoms, confetti, "star-trail": starTrail })) {
  test(slug + " respects seed, pause, size and particle limit", () => {
    const defaults = effects.find(item => item.slug === slug).defaults;
    const draw = create();
    function frame(seconds, changes = {}) {
      const positions = [];
      draw({
        save() {}, restore() {}, beginPath() {}, fill() {}, stroke() {}, fillRect() {},
        createLinearGradient: () => ({ addColorStop() {} }),
        moveTo() {}, lineTo() {}, bezierCurveTo() {}, quadraticCurveTo() {}, rotate() {}, scale() {},
        translate(x, y) { positions.push([x, y]); },
      }, 400, 200, seconds, { ...defaults, ...changes });
      return positions;
    }
    const start = frame(0);
    assert.equal(start.length, defaults.density);
    const next = frame(0.04);
    assert.notDeepEqual(next, start);
    assert.deepEqual(frame(0, { size: 32 }), next);
    assert.notDeepEqual(frame(0, { seed: 0 }), start);
    assert.deepEqual(frame(0), start);
    assert.equal(frame(0, { density: 999 }).length, ranges.density[1]);
    if (slug === "star-trail") {
      draw.pointer(0.25, 0.75);
      assert.deepEqual(frame(0, { seed: 77 })[0], [100, 150]);
    }
  });
}

test("mount replaces only its own layer, pauses and reduces load under 25 fps", t => {
  const frames = new Map();
  const layers = new Set();
  const host = { style: { position: "" }, clientWidth: 400, clientHeight: 200, append: canvas => layers.add(canvas) };
  let id = 0;
  const browser = {
    window: new EventTarget(),
    document: Object.assign(new EventTarget(), {
      createElement: () => ({
        style: {}, setAttribute() {}, remove() { layers.delete(this); },
        getContext: () => ({ scale() {}, clearRect() {} }),
      }),
    }),
    devicePixelRatio: 3,
    ResizeObserver: class { observe() {} disconnect() {} },
    getComputedStyle: host => ({ position: host.style.position || "static" }),
    matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
    requestAnimationFrame: callback => { frames.set(++id, callback); return id; },
    cancelAnimationFrame: key => frames.delete(key),
  };
  for (const [name, value] of Object.entries(browser)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => descriptor ? Object.defineProperty(globalThis, name, descriptor) : delete globalThis[name]);
    globalThis[name] = value;
  }
  const settings = effects.find(e => e.slug === "snow").defaults;
  let density;
  const draw = (_ctx, _w, _h, _dt, options) => { density = options.density; };
  const old = mount(host, draw, settings);
  const current = mount(host, draw, settings);
  const other = mount({ ...host }, draw, settings);
  old.destroy();
  old.pause(false);
  assert.equal(layers.size, 2);
  assert.equal(frames.size, 2);
  other.destroy();
  const [canvas] = layers;
  assert.equal(canvas.width, 800);
  for (let now = 50; now <= 2050; now += 50) {
    const [[key, tick]] = frames;
    frames.delete(key);
    tick(now);
  }
  assert.equal(canvas.width, 400);
  assert.equal(density, settings.density / 2);
  current.pause();
  current.update({ ...settings, density: 11 });
  assert.equal(density, 6);
  assert.equal(frames.size, 0);
  current.pause(false);
  document.hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(frames.size, 0);
  document.hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(frames.size, 1);
  current.destroy();
  assert.equal(host.style.position, "");
  assert.equal(frames.size, 0);
  assert.equal(layers.size, 0);

  t.mock.timers.enable({ apis: ["setTimeout"] });
  Object.assign(window, { setTimeout, clearTimeout });
  const saver = mount(host, idleScreensaver(), settings);
  for (const event of ["pointermove", "keydown", "scroll", "pointerdown", "wheel"]) {
    t.mock.timers.tick(29999);
    assert.equal(frames.size, 0);
    t.mock.timers.tick(1);
    assert.equal(frames.size, 1);
    document.dispatchEvent(new Event(event));
    assert.equal(frames.size, 0);
  }
  saver.destroy();
  document.dispatchEvent(new Event("keydown"));
  t.mock.timers.tick(30000);
  assert.equal(frames.size, 0);
});

test("flip countdown uses local calendar boundaries and rounds partial seconds up", () => {
  assert.deepEqual(countdownParts(new Date(2028,11,31,23,59,59,900),false),[0,0,0,1]);
  assert.deepEqual(countdownParts(new Date(2028,1,29,20,15,0),true),[0,3,45,0]);
  assert.deepEqual(countdownParts(new Date(2028,0,1),false),[366,0,0,0]);
});

function canvasStub(t) {
  let stamps = 0;
  const ctx = {
    save() {}, restore() {}, translate() {}, scale() {}, beginPath() {}, moveTo() {}, lineTo() {},
    quadraticCurveTo() {}, bezierCurveTo() {}, fillRect() {}, fill() {}, stroke() {}, arc() {}, ellipse() {},
    createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }),
    stamps: () => stamps,
  };
  globalThis.document = { createElement() { stamps++; return { getContext: () => ctx }; } };
  t.after(() => { delete globalThis.document; });
  return ctx;
}

test("hosted doodles ignore hover, keep strokes separate and expire", t => {
  const settings = effects.find(item => item.slug === "page-doodle").defaults;
  const draw = pageDoodle(false);
  const starts = [];
  const ctx = { ...canvasStub(t), moveTo(x,y) { starts.push([x,y]); } };
  draw.pointer(.4,.3,false);
  draw(ctx,100,100,0,settings);
  assert.deepEqual(starts, []);
  draw.burst(.1,.2);
  draw.pointer(.3,.4,true);
  draw.pointer(.6,.7,false);
  draw.burst(.8,.9);
  draw(ctx,100,100,.5,settings);
  assert.deepEqual(starts, [[10,20],[10,20],[80,90]]);
  starts.length = 0;
  draw(ctx,100,100,10,settings);
  assert.deepEqual(starts, []);
});

test("rain uses a single sprite per color and holds still when paused", t => {
  const ctx = canvasStub(t);
  const settings = effects.find(item => item.slug === "glass-rain").defaults;
  const draw = glassRain();
  function frame(dt, changes = {}) {
    const drops = [];
    draw({ ...ctx, drawImage(_stamp, ...coords) { drops.push(coords); } }, 500, 230, dt, { ...settings, ...changes });
    return drops;
  }
  const first = frame(0);
  assert.deepEqual(frame(0), first);
  assert.notDeepEqual(frame(0.04), first);
  for (let i = 0; i < 100; i++) frame(0.064, { speed: 100 });
  assert.equal(ctx.stamps(), 1);
  assert.ok(frame(0, { color: "#aeffaa" }).flat().every(Number.isFinite));
  assert.equal(ctx.stamps(), 2);
});

test("fireworks cap overlapping bursts and release spent shells", t => {
  const ctx = canvasStub(t);
  const draw = fireworks();
  const settings = effects.find(item => item.slug === "fireworks").defaults;
  function frame(dt) {
    const bursts = [];
    draw({ ...ctx, createRadialGradient(x, y) { bursts.push([x, y]); return ctx.createRadialGradient(); } },
      400, 200, dt, settings);
    return bursts;
  }
  assert.equal(frame(0).length, 2);
  for (let i = 0; i < 100; i++) draw.burst(0.2, 0.75);
  assert.equal(frame(0.05).length, 5);
  assert.deepEqual(frame(0)[2], [80, 150]);
  for (let i = 0; i < 35; i++) frame(0.064);
  assert.ok(frame(0).length < 5);
});

test("snow is reproducible, moves over time and caps the particle count", t => {
  const brush = canvasStub(t);
  const settings = effects.find(item => item.slug === "snow").defaults;
  const draw = snowfall();
  function frame(seconds, changes = {}) {
    const dots = [];
    const ctx = { ...brush, drawImage(_stamp, x, y, size) { dots.push([x, y, size, this.globalAlpha]); },
      arc(x, y, r) { dots.push([x, y, r, this.globalAlpha]); } };
    draw(ctx, 360, 200, seconds, { ...settings, ...changes });
    return dots;
  }
  const start = frame(0);
  assert.equal(start.length, settings.density);
  assert.deepEqual(frame(0), start);
  assert.notDeepEqual(frame(0.03), start);
  assert.notDeepEqual(frame(0, { seed: 0 }), start);
  assert.deepEqual(frame(0), start);
  assert.equal(frame(0, { density: 100000 }).length, ranges.density[1]);
});

test("Christmas countdown uses local dates across the year boundary and leap day", () => {
  assert.equal(daysToChristmas(new Date(2027,11,24,23,59)),1);
  assert.equal(daysToChristmas(new Date(2027,11,25)),0);
  assert.equal(daysToChristmas(new Date(2027,11,26)),365);
  assert.equal(daysToChristmas(new Date(2028,11,26)),364);
});

test("bunting, love note and text scramble accept short plain text and preserve literal replacement tokens", () => {
  const item = effects.find(e => e.slug === "bunting");
  const settings = { ...item.defaults, label: "生日快乐 $&" };
  assert.ok(validSettings(settings, item.slug));
  assert.ok(validSettings(settings, "text-scramble"));
  assert.ok(validSettings(settings, "love-note"));
  assert.ok(!validSettings(settings, "sparkler"));
  for (const label of [null, 42, "</script>", "a".repeat(17)]) {
    assert.ok(!validSettings({ ...settings, label }, item.slug));
    assert.ok(!validSettings({ ...settings, label }, "text-scramble"));
    assert.ok(!validSettings({ ...settings, label }, "love-note"));
  }
  const template = "/* StarRudder bunting v" + item.version + " */\n__SETTINGS__";
  assert.ok(freeScript(item, template, settings, "pro").includes(settings.label));
});

test("pointer trails replace idle motion, bound input and fade completely", () => {
  const trail = lightTrail();
  assert.ok(trail.step(0).points.length > 1);
  trail.pointer(.2,.4);
  assert.equal(trail.step(0).points.length, 1);
  for (let i = 0; i < 500; i++) trail.pointer(.3, .5);
  trail.burst(.8,.9);
  const frame = trail.step(.1);
  assert.deepEqual(frame.flash, { x: .8, y: .9, time: 0 });
  assert.equal(frame.points.length, 180);
  assert.equal(trail.step(1.5).points.length, 0);
});

test("hosted Cupid's arrow waits for a tap, lands at the requested point and fades", t => {
  globalThis.Path2D = class {};
  t.after(() => { delete globalThis.Path2D; });
  const settings = effects.find(item => item.slug === "cupids-arrow").defaults;
  for (const [w,h,x,y] of [[390,844,.18,.12],[1366,768,.85,.73]]) {
    const arrow = cupidsArrow();
    const ctx = { ...canvasStub(t), canvas: { parentElement: { style: { position: "fixed" } } },
      rotate() {}, translate(a,b) { landing ??= [a,b]; } };
    let landing;
    arrow(ctx,w,h,1,settings);
    assert.equal(landing, undefined);
    arrow.burst(x,y);
    arrow(ctx,w,h,1.2,settings);
    assert.deepEqual(landing, [x*w,y*h]);
    landing = undefined;
    arrow(ctx,w,h,1.5,settings);
    assert.equal(landing, undefined);
  }
});

test("interactive scene taps change motion and paused redraws keep the same pose", t => {
  globalThis.Path2D = class {};
  t.after(() => { delete globalThis.Path2D; });
  for (const [slug, create] of [
    ["open-now", openNow],
    ["recently-viewed", recentlyViewed],
    ["reading-time", readingTime],
    ["page-preloader", pagePreloader],
    ["faq-accordion", faqAccordion],
    ["quote-card", quoteCard],
    ["breathing-break", breathingBreak],
    ["empathy-lens", empathyLens],
    ["read-aloud", readAloud],
    ["table-of-contents", tableOfContents],
    ["copy-code", copyCode],
    ["back-to-top", backToTop],
    ["reading-comfort", readingComfort],
    ["local-time", localTime],
    ["reading-progress", readingProgressBar],
    ["carbon-meter", carbonMeter],
    ["reading-ruler", readingRuler],
    ["tab-whisper", tabWhisper],
    ["quote-share", quoteShare],
    ["image-zoom", imageZoom],
    ["infinite-marquee", infiniteMarquee],
    ["before-after-slider", beforeAfterSlider],
    ["typewriter", typewriter],
    ["light-switch", lightSwitch],
    ["scroll-reveal", scrollReveal],
    ["tilt-cards", tiltCards],
    ["cookie-jar", cookieJar],
    ["exit-popup", exitPopup],
    ["shipping-bar", shippingBar],
    ["age-gate", ageGate],
    ["lite-video", liteVideo],
    ["page-feedback", pageFeedback],
    ["anchor-links", anchorLinks],
    ["offline-notice", offlineNotice],
    ["contact-button", contactButton],
    ["newsletter-slide", newsletterSlide],
    ["link-preview", linkPreview],
    ["footnotes", footnotes],
    ["form-autosave", formAutosave],
    ["lightbox", lightbox],
    ["cart-timer", cartTimer],
    ["count-up", countUp],
    ["section-dots", sectionDots],
    ["testimonial-slider", testimonialSlider],
    ["sticky-buy-bar", stickyBuyBar],
    ["social-proof", socialProof],
    ["star-rating", starRating],
    ["announcement-bar", announcementBar],
    ["image-hotspots", imageHotspots],
    ["wishlist-hearts", wishlistHearts],
    ["command-palette", commandPalette],
    ["page-asteroids", pageAsteroids],
    ["page-breakout", pageBreakout],
    ["page-gravity", pageGravity],
    ["secret-code", secretCode],
    ["marker-highlight", markerHighlight],
    ["page-snap", pageSnap],
    ["page-burn", pageBurn],
    ["glass-nav", glassNav],
    ["glass-toasts", glassToasts],
    ["dynamic-island", dynamicIsland],
    ["page-transitions", pageTransitions],
    ["wrapped-story", wrappedStory],
    ["flip-countdown", flipCountdown],
    ["treasure-hunt", treasureHunt],
    ["idle-screensaver", () => idleScreensaver(true)],
    ["love-birds", loveBirds],
    ["midnight", midnight],
    ["prize-wheel", prizeWheel],
    ["scratch-card", scratchCard],
    ["gift-wrap", giftWrap], ["champagne", champagne], ["disco-ball", discoBall], ["emoji-burst", emojiBurst],
    ["scroll-snowman", scrollSnowman], ["love-note", loveNote], ["santa-hat", santaHat], ["advent-calendar", adventCalendar],
    ["lion-dance", lionDance], ["four-seasons", fourSeasons], ["cupids-arrow", cupidsArrow],
    ["snow-globe", snowGlobe], ["snowball-fight", snowballFight], ["frosted-window", frostedWindow],
    ["liquid-glass", liquidGlass], ["magnetic-buttons", magneticButtons], ["text-scramble", textScramble],
    ["spotlight", spotlight], ["page-doodle", pageDoodle], ["custom-cursor", customCursor],
    ["black-hole", blackHole], ["glitch", glitch], ["parallax", parallax],
    ["origami", origami], ["tiny-builders", tinyBuilders], ["moon-explorer", moonExplorer],
    ["tiny-train", tinyTrain], ["living-garden", livingGarden], ["claw-machine", clawMachine],
    ["santa-sleigh", santaSleigh], ["spider", spider],
    ["mouse-house", mouseHouse], ["easter-bunny", easterBunny], ["googly-eyes", googlyEyes],
    ["snow-fox", snowFox], ["pocket-dragon", pocketDragon], ["climbing-goat", climbingGoat],
    ["night-owl", nightOwl], ["robin", robin], ["penguins", penguins],
  ]) {
    const { defaults } = effects.find(item => item.slug === slug);
    function pose(draw, dt) {
      const transforms = [];
      draw({
        save() {}, restore() {}, beginPath() {}, fill() {}, stroke() {}, clip() {},
        set fillStyle(color) {
          if (slug === "four-seasons") transforms.push(parseInt(color.slice(1),16));
        },
        fillText(glyph,x,y) { transforms.push(glyph.codePointAt(0),x,y); },
        fillRect(x,y,w,h) { transforms.push(x,y,w,h); },
        createRadialGradient: () => ({ addColorStop() {} }),
        createLinearGradient: () => ({ addColorStop() {} }),
        ellipse() {}, roundRect(x,y,w,h) { transforms.push(x,y,w,h); }, moveTo() {}, lineTo(x,y) { transforms.push(x,y); }, quadraticCurveTo() {},
        rotate(a) { transforms.push(a); },
        scale(x,y) { transforms.push(x,y); },
        translate(x,y) { transforms.push(x,y); },
      }, 320, 260, dt, defaults);
      assert.ok(transforms.every(Number.isFinite), slug);
      return transforms;
    }
    const draw = create();
    if (slug === "treasure-hunt") {
      const initial = pose(draw,0);
      const random = particles(defaults.seed);
      const islands = [[-104,36],[0,-69],[104,36]];
      const scale = Math.min(320/354,260/298);
      for(const i of [0,1,2].sort((a,b)=>random[a].x-random[b].x)) {
        const [x,y] = islands[i];
        draw.burst(.5+x*scale/320,.607+y*scale/260);
      }
      assert.notDeepEqual(pose(draw,0),initial);
      draw.burst(.5,.5);
      assert.deepEqual(pose(draw,0),initial);
      draw.burst(.5,.55);
    } else if (slug === "scratch-card") {
      const foil = pose(draw,0);
      draw.burst(0,0);
      assert.deepEqual(pose(draw,0),foil);
      draw.pointer(.5,.5,false);
      assert.deepEqual(pose(draw,0),foil);
      for(const y of [.39,.61]) for(const x of [.24,.41,.59,.76]) draw.pointer(x,y,true);
      assert.notDeepEqual(pose(draw,0),foil);
      draw.burst(.5,.5);
      assert.deepEqual(pose(draw,0),foil);
      draw.burst(.5,.5);
    } else if (slug === "advent-calendar") {
      const closed = pose(draw,0);
      draw.burst(.05,.05);
      assert.deepEqual(pose(draw,0),closed);
      const cell = 260 / 6.35;
      for (let i=0; i<24; i++) {
        const x = .5+(i%6-2.5)*cell/320;
        const y = .5+(Math.floor(i/6)-.93)*cell/260;
        draw.burst(x,y);
        assert.notDeepEqual(pose(draw,0),closed);
        draw.burst(x,y);
        assert.deepEqual(pose(draw,0),closed);
      }
      draw.burst(.55,.5);
    } else draw.burst(.9,.2);
    const tapped = pose(draw, .15);
    assert.notDeepEqual(tapped, pose(create(), .15), slug);
    assert.deepEqual(pose(draw, 0), tapped, slug);
    if (slug === "tiny-builders") {
      const cycle = create();
      for (let i=0;i<5;i++) {
        cycle.burst(.5,.5);
        pose(cycle,.5);
        cycle.burst(.5,.5);
        pose(cycle,2);
      }
      // Two starting floors, three lifts to the top, then two lifts on a fresh build.
      assert.deepEqual(pose(cycle,0),pose(create(),12.5));
    }
    if (slug === "origami") {
      const flock = create();
      for (let i=0;i<10;i++) flock.burst(.3,.4);
      const full = pose(flock,0).length;
      flock.burst(.6,.5);
      assert.equal(pose(flock,0).length,full);
      assert.deepEqual(pose(flock,6),pose(create(),6));
    }
    if (slug === "moon-explorer") {
      draw.burst(.5,.5);
      assert.deepEqual(pose(draw,1.25),pose(create(),1.4), "no second jump in midair");
    }
    if (slug === "claw-machine") {
      const single = create();
      single.burst(.9,.2);
      draw.burst(.1,.2);
      assert.deepEqual(pose(draw, .85), pose(single, 1), "a second tap cannot change the current catch");
      assert.deepEqual(pose(draw, 2.25), pose(create(), 3.25), "the claw and toys reset");
    }
    if (slug === "santa-sleigh") {
      for (let i=0; i<7; i++) draw.burst(.4,.5);
      const full = pose(draw, 0).length;
      draw.burst(.2,.3);
      assert.equal(pose(draw, 0).length, full);
      assert.deepEqual(pose(draw, 1.5), pose(create(), 1.65));
    }
  }
});

test("lunar phase wraps at new moon and reaches full near half a cycle", async () => {
  const { moonPhase } = await import("../src/features/effects/moon-phase.ts");
  const epoch = Date.UTC(2000, 0, 6, 18, 14);
  assert.equal(moonPhase(epoch), 0);
  assert.ok(Math.abs(moonPhase(epoch + 14.7653 * 86400000) - 0.5) < 0.001);
  assert.ok(moonPhase(epoch - 1000) > 0.99);
});

test("effects have unique routes, localized names and valid defaults", () => {
  assert.equal(new Set(effects.map(item => item.slug)).size, effects.length);
  assert.deepEqual(effects.slice(0,15).map(item=>item.slug),[
    "scroll-reveal","tilt-cards","cookie-jar",
    "infinite-marquee","before-after-slider","typewriter","light-switch",
    "reading-ruler","tab-whisper","quote-share","image-zoom",
    "reading-comfort","local-time","reading-progress","carbon-meter",
  ]);
  assert.equal(effects.filter(item => item.tier === "free").length, 4);
  const progress = readFileSync("STARRUDDER_EFFECTS.md", "utf8");
  const completed = [...progress.matchAll(/· \[([a-z-]+)\]\(src\/features\/effects\//g)].map(match => match[1]);
  assert.deepEqual(completed.sort(), effects.map(item => item.slug).sort());
  const remaining = (progress.match(/\]\(https:\/\/fluri\.xyz\/[^)]+\) \| 待开发 \|/g) ?? []).length;
  assert.ok(progress.includes("已完成 " + effects.length + " 项同类效果，" + remaining + " 项待开发"));
  assert.equal(completed.length + remaining, 141);
  for (const section of progress.split(/^## /m)) {
    const heading = section.match(/^([^\r\n]+)（(\d+)）/);
    if (!heading) continue;
    const [, category, total] = heading;
    const rows = section.split("\n").filter(line => line.startsWith("| ["));
    const summary = progress.split("\n").find(line => line.startsWith("| " + category + " |"));
    assert.equal(rows.length, Number(total), category);
    assert.equal(summary?.split("|").at(-2).trim(), String(rows.filter(row => row.includes("| 待开发 |")).length), category);
  }
  for (const { slug, name, defaults, preview, version } of effects) {
    assert.match(slug, /^[a-z]+(?:-[a-z]+)*$/);
    assert.match(version, /^\d+\.\d+\.\d+$/);
    assert.ok(name.en.trim() && name.zh.trim());
    for (const color of [defaults.color, preview]) assert.match(color, /^#[a-f0-9]{6}$/i);
    for (const [key, [min, max]] of Object.entries(ranges)) {
      assert.ok(Number.isInteger(defaults[key]) && defaults[key] >= min && defaults[key] <= max, slug + "." + key);
    }
  }
});

test("store hours include opening, exclude closing and support overnight shifts", () => {
  assert.equal(isOpen("09:00-18:00", "09:00"), true);
  assert.equal(isOpen("09:00-18:00", "18:00"), false);
  assert.equal(isOpen("21:00-04:00", "01:00"), true);
  assert.equal(isOpen("21:00-04:00", "21:00"), true);
  assert.equal(isOpen("21:00-04:00", "12:00"), false);
  for (const hours of ["25:00-04:00", "09:60-17:00", "09:00-09:00", ""]) {
    assert.equal(isOpen(hours, "10:00"), undefined);
  }
});

test("reading estimates count mixed scripts and round up once", () => {
  assert.equal(readingMinutes("… !"), 0);
  assert.equal(readingMinutes("风".repeat(400)), 1);
  assert.equal(readingMinutes("wind ".repeat(201)), 2);
  assert.equal(readingMinutes("wind ".repeat(99) + "wind" + "山".repeat(201)), 2);
});

test("count up keeps the original precision, grouping, signs and suffixes", () => {
  for (const [text, half] of [["2,400","1,200"], ["98.5%","49.2%"], ["$1.2M","$0.6M"], ["-3.00","-1.50"]]) {
    const format = countFormat(text);
    assert.equal(format(.5), half);
    assert.equal(format(1), text);
  }
  for (const text of ["", "1,23", "5.2.0", "3–5", "123456789123456789"]) assert.equal(countFormat(text), undefined);
});

test("shipping uses nonnegative integer minor units and caps progress", () => {
  assert.deepEqual(shippingAmounts("5000", "3200"), { remaining: 1800, progress: .64 });
  assert.deepEqual(shippingAmounts("5000", "5000"), { remaining: 0, progress: 1 });
  assert.deepEqual(shippingAmounts("5000", "6000"), { remaining: 0, progress: 1 });
  assert.deepEqual(shippingAmounts("1", "0"), { remaining: 1, progress: 0 });
  assert.equal(shippingAmounts("0", "100"), undefined);
  for (const value of [undefined, "", "-1", "3.5", "1e3", "9007199254740992"]) {
    assert.equal(shippingAmounts("5000", value), undefined);
  }
});

test("lite video accepts only a single YouTube ID on the privacy-enhanced host", () => {
  assert.equal(youtubeEmbed("abcdefgh_-1"), "https://www.youtube-nocookie.com/embed/abcdefgh_-1?autoplay=1");
  for (const id of ["short", "../abcdefgh", "abcd?abcde1", "https://example.org"]) assert.equal(youtubeEmbed(id), undefined);
});

test("breathing phase counts down through a continuous twelve-second cycle", () => {
  assert.deepEqual(breathingPhase(0), { phase: 0, left: 4, fill: 0 });
  assert.deepEqual(breathingPhase(4), { phase: 1, left: 2, fill: 1 });
  assert.deepEqual(breathingPhase(6), { phase: 2, left: 6, fill: 1 });
  assert.equal(breathingPhase(11.9).left, 1);
  assert.equal(breathingPhase(9).fill, .5);
  assert.deepEqual(breathingPhase(12), breathingPhase(0));
});

test("reading progress stays bounded and code language names are safe labels", () => {
  assert.equal(readingProgress(-20, 1000), 0);
  assert.equal(readingProgress(250, 1000), .25);
  assert.equal(readingProgress(1200, 1000), 1);
  assert.equal(readingProgress(50, 0), 0);
  assert.equal(readingProgress(Number.NaN, 1000), 0);
  assert.equal(codeLanguage(" TypeScript! ", "language-js"), "TypeScript");
  assert.equal(codeLanguage("", "hljs language-c++"), "c++");
  assert.equal(codeLanguage("", "example"), "");
});

test("local time honours locale, time zone and display modes", () => {
  const us=formatLocalTime("2026-07-04T13:30:00Z","datetime","en-US","UTC");
  const germany=formatLocalTime("2026-07-04T13:30:00Z","time","de-DE","UTC");
  assert.match(us??"",/Jul 4, 2026/);
  assert.match(us??"",/1:30\s?PM/);
  assert.match(us??"",/UTC/);
  assert.match(germany??"",/13:30/);
  assert.equal(formatLocalTime("2026-07-04T13:30:00Z","date","en-US","UTC"),"Jul 4, 2026");
  assert.equal(formatLocalTime("not a date","datetime","en-US","UTC"), undefined);
  assert.equal(formatLocalTime("2026-07-04T13:30:00Z","time","en-US","Not/AZone"), undefined);
});

test("article progress and carbon estimates stay bounded and ignore invalid byte counts", () => {
  assert.equal(articleProgress(50,0,100), .5);
  assert.equal(articleProgress(-10,0,100), 0);
  assert.equal(articleProgress(120,0,100), 1);
  assert.equal(articleProgress(10,0,0), 0);
  assert.equal(articleProgress(Number.NaN,0,100), 0);
  assert.equal(transferredBytes([{transferSize:1200},{transferSize:Number.NaN},{transferSize:-3},{}]), 1200);
  assert.ok(Math.abs(carbonEstimate(1_000_000_000)-175.032)<.001);
  assert.equal(carbonEstimate(-20), 0);
  assert.equal(carbonEstimate(Number.NaN), 0);
});

test("reading ruler keeps its clear band inside the viewport", () => {
  assert.equal(rulerTop(100,200,40),80);
  assert.equal(rulerTop(10,200,40),0);
  assert.equal(rulerTop(195,200,40),160);
  assert.equal(rulerTop(100,0,40),0);
  assert.equal(rulerTop(Number.NaN,200,40),0);
});

test("tab whisper favicon accepts safe image sources only", () => {
  assert.equal(safeFaviconUrl("/call.png","https://starrudder.cc/effects"),"https://starrudder.cc/call.png");
  assert.equal(safeFaviconUrl("https://cdn.example/call.png","https://starrudder.cc/effects"),"https://cdn.example/call.png");
  assert.equal(safeFaviconUrl("data:image/png;base64,AA","https://starrudder.cc/effects"),"data:image/png;base64,AA");
  assert.equal(safeFaviconUrl("javascript:alert(1)","https://starrudder.cc/effects"),undefined);
  assert.equal(safeFaviconUrl("http://cdn.example/call.png","https://starrudder.cc/effects"),undefined);
  assert.equal(safeFaviconUrl("https://user:pass@example.org/a.png","https://starrudder.cc/effects"),undefined);
  assert.equal(safeFaviconUrl("data:text/html,bad","https://starrudder.cc/effects"),undefined);
});

test("quote links use safe text fragments and zoom targets stay within bounds", () => {
  assert.equal(quoteFragment(" a  b-c ,d "),"#:~:text=a%20b%2Dc%20%2Cd");
  assert.equal(quoteFragment("abcdef",3),"#:~:text=abc");
  assert.equal(quoteFragment("   "),"");
  assert.deepEqual(zoomTarget(100,50,1000,600,20),{left:100,top:100,width:800,height:400});
  const wide=zoomTarget(1000,500,800,600,20);
  assert.equal(wide.width,760);
  assert.equal(wide.height,380);
  assert.equal(wide.left,20);
  assert.equal(wide.top,110);
  assert.deepEqual(zoomTarget(0,50,800,600),{left:0,top:0,width:0,height:0});
});

test("marquee offsets wrap in both directions", () => {
  assert.equal(wrapMarquee(110,100),10);
  assert.equal(wrapMarquee(-10,100),90);
  assert.equal(wrapMarquee(240,100),40);
  assert.equal(wrapMarquee(20,0),0);
  assert.equal(wrapMarquee(Number.NaN,100),0);
});

test("before and after slider clamps stored positions", () => {
  assert.equal(sliderPosition("35"),35);
  assert.equal(sliderPosition(120),100);
  assert.equal(sliderPosition(-5),0);
  assert.equal(sliderPosition(undefined),50);
  assert.equal(sliderPosition("bad",48),48);
});

test("typewriter phrases trim separators and retain fallback text", () => {
  assert.deepEqual(typewriterPhrases("  One idea  | Two ideas | ","Fallback"),["One idea","Two ideas"]);
  assert.deepEqual(typewriterPhrases("", "Fallback phrase"),["Fallback phrase"]);
  assert.deepEqual(typewriterPhrases(" | | ", "Fallback"),["Fallback"]);
  assert.deepEqual(typewriterPhrases(" | ","   "),[]);
});

test("light switch dark filter is reversible and composes existing filters", () => {
  assert.equal(lightFilter(),"invert(1) hue-rotate(180deg)");
  assert.equal(lightFilter(" blur(2px) "),"invert(1) hue-rotate(180deg) blur(2px)");
});

test("scroll reveal count formatting keeps prefixes, suffixes and grouping", () => {
  assert.deepEqual(countSpec("$2,400+","2400"),{prefix:"$",suffix:"+",target:2400,grouped:true,decimals:0});
  assert.equal(formatCount(countSpec("$2,400+","2400"),1200),"$1,200+");
  const percent=countSpec("98.5%","98.5");
  assert.equal(formatCount(percent,49.26),"49.3%");
  assert.equal(countSpec("No number","12"),undefined);
  assert.equal(countSpec("12","bad"),undefined);
});

test("tilt vectors stay bounded and move shadows opposite the pointer", () => {
  assert.deepEqual(tiltVector(.5,.5,12),{rotateX:0,rotateY:0,shadowX:0,shadowY:0});
  assert.deepEqual(tiltVector(1,0,12),{rotateX:6,rotateY:6,shadowX:-9,shadowY:9});
  assert.deepEqual(tiltVector(2,-1,12),tiltVector(1,0,12));
});

test("cookie consent parsing and Google Consent Mode mapping are strict", () => {
  assert.deepEqual(parseConsent('{"analytics":true,"embeds":false,"marketing":true}'),{analytics:true,embeds:false,marketing:true});
  assert.equal(parseConsent('{"analytics":true}'),undefined);
  assert.equal(parseConsent("not json"),undefined);
  assert.equal(parseConsent(null),undefined);
  const denied=googleConsent({analytics:false,embeds:false,marketing:false});
  assert.equal(denied.analytics_storage,"denied");
  assert.equal(denied.ad_user_data,"denied");
  assert.equal(denied.functionality_storage,"denied");
  assert.equal(denied.security_storage,"granted");
  const granted=googleConsent({analytics:true,embeds:true,marketing:true});
  assert.equal(granted.analytics_storage,"granted");
  assert.equal(granted.ad_personalization,"granted");
  assert.equal(granted.functionality_storage,"granted");
});
