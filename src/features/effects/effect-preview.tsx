import { useLayoutEffect, useRef, useState } from "react";
import { Monitor, Pause, Play, RotateCcw, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/lib/i18n";
import { restoreSettings } from "./export";
import { ExportPanel } from "./export-panel";
import type { Locale } from "@/config/site";
import { ranges, type Effect } from "./catalog";
import { mount, type Settings } from "./runtime";
import { snowfall } from "./snow";
import { cherryBlossoms, confetti, starTrail } from "./free";
import { fireworks } from "./fireworks";
import { glassRain } from "./glass-rain";

import { aurora } from "./aurora";
import { shootingStars } from "./shooting-stars";
import { waves } from "./waves";
import { fog } from "./fog";
import { lunarDisc } from "./moon-phase";
import { localSky } from "./local-sky";
import { constellation } from "./constellation";
import { bubblePop } from "./bubble-pop";
import { lanterns } from "./lanterns";
import { meshGradient } from "./mesh-gradient";

import { winter } from "./winter";
import { fairyLights } from "./fairy-lights";
import { koiPond } from "./koi-pond";
import { blackCat } from "./black-cat";
import { ghost } from "./ghost";
import { glowBorder } from "./glow-border";
import { fluidCursor } from "./fluid-cursor";

import { sparkler } from "./sparkler";
import { rosePetals } from "./rose-petals";
import { hearts } from "./hearts";
import { fairyDust } from "./fairy-dust";
import { bunting } from "./bunting";

import { openNow } from "./open-now";
import { recentlyViewed } from "./recently-viewed";
import { readingTime } from "./reading-time";
import { pagePreloader } from "./page-preloader";
import { faqAccordion } from "./faq-accordion";
import { quoteCard } from "./quote-card";
import { breathingBreak } from "./breathing-break";
import { empathyLens } from "./empathy-lens";
import { readAloud } from "./read-aloud";
import { tableOfContents } from "./table-of-contents";
import { copyCode } from "./copy-code";
import { backToTop } from "./back-to-top";
import { readingComfort } from "./reading-comfort";
import { localTime } from "./local-time";
import { readingProgressBar } from "./reading-progress";
import { carbonMeter } from "./carbon-meter";
import { readingRuler } from "./reading-ruler";
import { tabWhisper } from "./tab-whisper";
import { quoteShare } from "./quote-share";
import { imageZoom } from "./image-zoom";
import { infiniteMarquee } from "./infinite-marquee";
import { beforeAfterSlider } from "./before-after-slider";
import { typewriter } from "./typewriter";
import { lightSwitch } from "./light-switch";
import { scrollReveal } from "./scroll-reveal";
import { tiltCards } from "./tilt-cards";
import { cookieJar } from "./cookie-jar";
import { exitPopup } from "./exit-popup";
import { shippingBar } from "./shipping-bar";
import { ageGate } from "./age-gate";
import { liteVideo } from "./lite-video";
import { pageFeedback } from "./page-feedback";
import { anchorLinks } from "./anchor-links";
import { offlineNotice } from "./offline-notice";
import { contactButton } from "./contact-button";
import { newsletterSlide } from "./newsletter-slide";
import { linkPreview, footnotes } from "./reading-cards";
import { formAutosave } from "./form-autosave";
import { lightbox } from "./lightbox";
import { cartTimer } from "./cart-timer";
import { countUp } from "./count-up";
import { sectionDots } from "./section-dots";
import { testimonialSlider } from "./testimonial-slider";
import { stickyBuyBar } from "./sticky-buy-bar";
import { socialProof } from "./social-proof";
import { starRating } from "./star-rating";
import { announcementBar } from "./announcement-bar";
import { imageHotspots } from "./image-hotspots";
import { wishlistHearts } from "./wishlist-hearts";
import { commandPalette } from "./command-palette";
import { pageAsteroids, pageBreakout, pageGravity } from "./page-play";
import { secretCode } from "./secret-code";
import { markerHighlight } from "./marker-highlight";
import { pageSnap, pageBurn } from "./page-wipe";
import { glassNav } from "./glass-nav";
import { glassToasts } from "./glass-toasts";
import { dynamicIsland } from "./dynamic-island";
import { pageTransitions } from "./page-transitions";
import { wrappedStory } from "./wrapped-story";
import { flipCountdown } from "./flip-countdown";
import { treasureHunt } from "./treasure-hunt";
import { idleScreensaver } from "./idle-screensaver";
import { loveBirds } from "./love-birds";
import { midnight } from "./midnight";
import { prizeWheel } from "./prize-wheel";
import { scratchCard } from "./scratch-card";
import { giftWrap } from "./gift-wrap";
import { champagne } from "./champagne";
import { discoBall } from "./disco-ball";
import { emojiBurst } from "./emoji-burst";
import { scrollSnowman } from "./scroll-snowman";
import { loveNote } from "./love-note";
import { santaHat } from "./santa-hat";
import { adventCalendar } from "./advent-calendar";
import { lionDance } from "./lion-dance";
import { fourSeasons } from "./four-seasons";
import { cupidsArrow } from "./cupids-arrow";
import { snowGlobe } from "./snow-globe";
import { snowballFight } from "./snowball-fight";
import { frostedWindow } from "./frosted-window";
import { liquidGlass } from "./liquid-glass";
import { magneticButtons } from "./magnetic-buttons";
import { textScramble } from "./text-scramble";
import { spotlight } from "./spotlight";
import { pageDoodle } from "./page-doodle";
import { customCursor } from "./custom-cursor";
import { blackHole } from "./black-hole";
import { glitch } from "./glitch";
import { parallax } from "./parallax";
import { origami } from "./origami";
import { tinyBuilders } from "./tiny-builders";
import { moonExplorer } from "./moon-explorer";
import { tinyTrain } from "./tiny-train";
import { livingGarden } from "./living-garden";
import { clawMachine } from "./claw-machine";
import { santaSleigh } from "./santa-sleigh";
import { spider } from "./spider";
import { mouseHouse } from "./mouse-house";
import { easterBunny } from "./easter-bunny";
import { googlyEyes } from "./googly-eyes";
import { snowFox } from "./snow-fox";
import { pocketDragon } from "./pocket-dragon";
import { climbingGoat } from "./climbing-goat";
import { nightOwl } from "./night-owl";
import { robin } from "./robin";
import { penguins } from "./penguins";
import { paperBoats } from "./paper-boats";
import { icicles } from "./icicles";
import { redEnvelopes } from "./red-envelopes";

const renderers = {
  "open-now": openNow,
  "recently-viewed": recentlyViewed,
  "reading-time": readingTime,
  "page-preloader": pagePreloader,
  "faq-accordion": faqAccordion,
  "quote-card": quoteCard,
  "breathing-break": breathingBreak,
  "empathy-lens": empathyLens,
  "read-aloud": readAloud,
  "table-of-contents": tableOfContents,
  "copy-code": copyCode,
  "back-to-top": backToTop,
  "reading-comfort": readingComfort,
  "local-time": localTime,
  "reading-progress": readingProgressBar,
  "carbon-meter": carbonMeter,
  "reading-ruler": readingRuler,
  "tab-whisper": tabWhisper,
  "quote-share": quoteShare,
  "image-zoom": imageZoom,
  "infinite-marquee": infiniteMarquee,
  "before-after-slider": beforeAfterSlider,
  "typewriter": typewriter,
  "light-switch": lightSwitch,
  "scroll-reveal": scrollReveal,
  "tilt-cards": tiltCards,
  "cookie-jar": cookieJar,
  "exit-popup": exitPopup,
  "shipping-bar": shippingBar,
  "age-gate": ageGate,
  "lite-video": liteVideo,
  "page-feedback": pageFeedback,
  "anchor-links": anchorLinks,
  "offline-notice": offlineNotice,
  "contact-button": contactButton,
  "newsletter-slide": newsletterSlide,
  "link-preview": linkPreview,
  "footnotes": footnotes,
  "form-autosave": formAutosave,
  "lightbox": lightbox,
  "cart-timer": cartTimer,
  "count-up": countUp,
  "section-dots": sectionDots,
  "testimonial-slider": testimonialSlider,
  "sticky-buy-bar": stickyBuyBar,
  "social-proof": socialProof,
  "star-rating": starRating,
  "announcement-bar": announcementBar,
  "image-hotspots": imageHotspots,
  "wishlist-hearts": wishlistHearts,
  "command-palette": commandPalette,
  "page-asteroids": pageAsteroids,
  "page-breakout": pageBreakout,
  "page-gravity": pageGravity,
  "secret-code": secretCode,
  "marker-highlight": markerHighlight,
  "page-snap": pageSnap,
  "page-burn": pageBurn,
  "glass-nav": glassNav,
  "glass-toasts": glassToasts,
  "dynamic-island": dynamicIsland,
  "page-transitions": pageTransitions,
  "wrapped-story": wrappedStory,
  "flip-countdown": flipCountdown,
  "treasure-hunt": treasureHunt,
  "idle-screensaver": () => idleScreensaver(true),
  "love-birds": loveBirds,
  "midnight": midnight,
  "prize-wheel": prizeWheel,
  "scratch-card": scratchCard,
  "gift-wrap": giftWrap,
  "champagne": champagne,
  "disco-ball": discoBall,
  "emoji-burst": emojiBurst,
  "scroll-snowman": scrollSnowman,
  "love-note": loveNote,
  "santa-hat": santaHat,
  "advent-calendar": adventCalendar,
  "lion-dance": lionDance,
  "four-seasons": fourSeasons,
  "cupids-arrow": cupidsArrow,
  "snow-globe": snowGlobe,
  "snowball-fight": snowballFight,
  "frosted-window": frostedWindow,
  "liquid-glass": liquidGlass,
  "magnetic-buttons": magneticButtons,
  "text-scramble": textScramble,
  "spotlight": spotlight,
  "page-doodle": pageDoodle,
  "custom-cursor": customCursor,
  "black-hole": blackHole,
  "glitch": glitch,
  "parallax": parallax,
  "origami": origami,
  "tiny-builders": tinyBuilders,
  "moon-explorer": moonExplorer,
  "tiny-train": tinyTrain,
  "living-garden": livingGarden,
  "claw-machine": clawMachine,
  "santa-sleigh": santaSleigh,
  "spider": spider,
  "mouse-house": mouseHouse,
  "easter-bunny": easterBunny,
  "googly-eyes": googlyEyes,
  "snow-fox": snowFox,
  "pocket-dragon": pocketDragon,
  "climbing-goat": climbingGoat,
  "night-owl": nightOwl,
  "robin": robin,
  "penguins": penguins,
  "paper-boats": paperBoats,
  "icicles": icicles,
  "red-envelopes": redEnvelopes,
  "sparkler": sparkler,
  "rose-petals": rosePetals,
  "hearts": hearts,
  "fairy-dust": fairyDust,
  "bunting": bunting,
  "winter": winter,
  "fairy-lights": fairyLights,
  "koi-pond": koiPond,
  "black-cat": blackCat,
  "ghost": ghost,
  "glow-border": glowBorder,
  "fluid-cursor": fluidCursor,
  "aurora": aurora,
  "shooting-stars": shootingStars,
  "waves": waves,
  "fog": fog,
  "moon-phase": lunarDisc,
  "local-sky": localSky,
  "constellation": constellation,
  "bubble-pop": bubblePop,
  "lanterns": lanterns,
  "mesh-gradient": meshGradient,
  snow: snowfall, "cherry-blossoms": cherryBlossoms, confetti, "star-trail": starTrail, fireworks, "glass-rain": glassRain };

export default function EffectPreview({ item, locale, close, editor, selling = false }: {
  item: Effect;
  locale: Locale;
  close?: () => void;
  editor?: { labels: Messages["effects"]; source: string; commerce: Messages["commerce"] };
  selling?: boolean;
}) {
  const zh = locale === "zh";
  const fields = zh ? { density: "密度", speed: "速度", size: "尺寸", opacity: "不透明度", seed: "随机种子" }
    : { density: "Density", speed: "Speed", size: "Size", opacity: "Opacity", seed: "Seed" };
  const draw = useRef<ReturnType<typeof fireworks> | null>(null);
  const { slug, defaults } = item;
  const labelFields: Record<string, [string, string]> = {
    "love-note": [zh ? "情书文字" : "Note", "With love"],
    "text-scramble": [zh ? "扰动文字" : "Scramble text", "STARRUDDER"],
    bunting: [zh ? "旗帜文字" : "Pennant text", zh ? "生日快乐" : "HAPPY BIRTHDAY"],
  };
  const labelField = labelFields[slug];
  const dialog = useRef<HTMLDialogElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const instance = useRef<ReturnType<typeof mount> | null>(null);
  const storageKey = "starrudder.effect." + slug;
  const [settings, setSettings] = useState<Settings>(() => {
    if (editor) {
      try { return restoreSettings(item, sessionStorage.getItem(storageKey)); } catch {}
    }
    return defaults;
  });
  const [phone, setPhone] = useState(false);
  const [background, setBackground] = useState<"scene" | "dark" | "light">("scene");
  const initial = useRef(settings);
  function update(next: Settings) {
    setSettings(next);
    if (editor) {
      try { sessionStorage.setItem(storageKey, JSON.stringify({ slug, version: item.version, settings: next })); } catch {}
    }
  }
  const [paused, setPaused] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => { if (motion.matches) setPaused(true); };
    motion.addEventListener("change", stop);
    draw.current = renderers[slug]();
    instance.current = mount(scene.current!, draw.current, initial.current);
    return () => {
      instance.current?.destroy();
      motion.removeEventListener("change", stop);
      element?.close();
    };
  }, [slug]);
  useLayoutEffect(() => instance.current?.update(settings), [settings]);
  useLayoutEffect(() => instance.current?.pause(paused), [paused]);

  const stage = (
    <div ref={scene} data-sr-demo="" className={"relative overflow-hidden bg-cover bg-center " + (editor ?
        "w-full " + (phone ? "h-[clamp(17rem,46dvh,29rem)] max-w-[240px] rounded-2xl ring-4 ring-slate-600" : "h-[clamp(16rem,48vw,34rem)]") :
        "h-[clamp(10rem,32dvh,18rem)]")}
        style={background !== "scene" ? { backgroundColor: background === "dark" ? "#101828" : "#f1f5f9" } : { backgroundColor: item.preview, backgroundImage: `url(/data/scenes/${slug}.webp)` }}>
        {slug === "rose-petals" && <h2 aria-hidden className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-serif text-4xl tracking-wide text-rose-950 sm:text-5xl">StarRudder</h2>}
        {slug === "fireworks" && <button type="button" disabled={paused}
          className="absolute inset-0 cursor-crosshair focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
          aria-label={zh ? "燃放烟花" : "Launch fireworks"}
          onClick={e => { if (!e.detail) draw.current?.burst?.(0.5, 0.36); }} />}
        {(slug === "star-trail" || slug === "fireworks") && <span className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full bg-black/50 px-3 py-1 text-center text-xs text-white">
          {slug === "star-trail" ? (zh ? "移动鼠标或点按画面" : "Move the pointer or tap") : (zh ? "点按画面燃放烟花" : "Tap to launch fireworks")}
        </span>}
      </div>
  );
  const controls = (
    <div className={"grid grid-cols-2 gap-x-4 gap-y-3 p-4 text-sm sm:gap-x-7 sm:p-6 " + (editor ? "md:grid-cols-3" : "")}>
        {labelField && <label className="col-span-full grid gap-1 font-medium">
          {labelField[0]}{zh ? "（最多 16 字）" : " (up to 16 characters)"}
          <input className="h-10 rounded-xl border bg-background px-3" maxLength={16} placeholder={labelField[1]}
            value={settings.label ?? ""} onChange={e => update({ ...settings, label: e.target.value.replace(/[<>]/g, "") })} />
        </label>}
        <label className="flex items-center justify-between gap-2 font-medium">{zh ? "颜色" : "Color"}
          <span className="ml-auto hidden font-mono text-xs text-muted-foreground sm:block">{settings.color}</span>
          <input type="color" className="h-10 w-12 cursor-pointer rounded-lg border p-1" value={settings.color}
            onChange={e => update({ ...settings, color: e.target.value })} />
        </label>
        {(Object.keys(fields) as (keyof typeof fields)[]).map(key => (
          <label key={key} className="grid min-w-0 gap-1 font-medium">
            <span className="flex justify-between">{fields[key]}<span className="tabular-nums text-primary">{settings[key]}{key === "opacity" && "%"}</span></span>
            <input type="range" aria-label={fields[key]} className="h-6 w-full cursor-pointer accent-primary" min={ranges[key][0]} max={ranges[key][1]}
              value={settings[key]} onChange={e => update({ ...settings, [key]: e.target.valueAsNumber })} />
          </label>
        ))}
      </div>
  );

  if (editor) {
    const l = editor.labels;
    return <div className="grid min-w-0 gap-5">
      <section className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center gap-1">
          <h2 className="mr-auto flex items-center gap-2 text-sm font-semibold">
            <span aria-hidden className={`size-2 rounded-full ring-4 ${paused ? "bg-slate-400 ring-slate-400/15" : "bg-emerald-500 ring-emerald-500/15"}`} />{l.demo}
          </h2>
          <Button size="icon" variant={phone ? "ghost" : "secondary"} aria-pressed={!phone} aria-label={l.desktop} onClick={() => setPhone(false)}><Monitor /></Button>
          <Button size="icon" variant={phone ? "secondary" : "ghost"} aria-pressed={phone} aria-label={l.phone} onClick={() => setPhone(true)}><Smartphone /></Button>
          <Button variant="outline" className="ml-1 h-9" onClick={() => setPaused(!paused)}>{paused ? <><Play />{l.play}</> : <><Pause />{l.pause}</>}</Button>
        </div>
        <div className={"grid place-items-center overflow-hidden rounded-3xl bg-muted shadow-sm " + (phone ? "p-4" : "")}>{stage}</div>
        <div className="flex justify-center gap-1 p-3">
          {(["scene","light","dark"] as const).map(key => <Button key={key} variant={background === key ? "secondary" : "ghost"}
            aria-pressed={background === key} onClick={() => setBackground(key)}>{l[key]}</Button>)}
        </div>
      </section>
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[1fr_22rem]">
      <section className="min-w-0 rounded-3xl border bg-card shadow-sm">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h2 className="text-base font-bold">{l.controls}</h2>
          <Button variant="ghost" onClick={() => update(defaults)}><RotateCcw />{l.reset}</Button>
        </div>
        {controls}
      </section>
      <div className="min-w-0 rounded-3xl border bg-card shadow-sm">
        <ExportPanel item={item} locale={locale} labels={l} commerce={editor.commerce} source={editor.source} settings={settings} selling={selling} />
      </div>
      </div>
    </div>;
  }

  return (
    <dialog ref={dialog} aria-labelledby="effect-title" onCancel={event => { event.preventDefault(); close?.(); }}
      className="m-auto max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-2xl rounded-2xl border bg-card p-0 text-foreground shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm">
      <header className="flex items-center justify-between px-4 py-3 sm:px-6">
        <h2 id="effect-title" className="text-lg font-bold">{item.name[locale]}{zh ? "预览" : " preview"}</h2>
        <Button variant="ghost" size="icon" aria-label={zh ? "关闭预览" : "Close preview"} onClick={close}><X /></Button>
      </header>
      {stage}
      {controls}
      <footer className="sticky bottom-0 flex items-center justify-end gap-2 border-t bg-card px-4 py-3 sm:px-6">
        <span className="mr-auto text-xs text-muted-foreground">{zh ? "仅供预览" : "Preview only"}</span>
        <Button variant="outline" className="h-10" onClick={() => update(defaults)}><RotateCcw />{zh ? "重置" : "Reset"}</Button>
        <Button className="h-10" onClick={() => setPaused(!paused)}>{paused ? <><Play />{zh ? "播放" : "Play"}</> : <><Pause />{zh ? "暂停" : "Pause"}</>}</Button>
      </footer>
    </dialog>
  );
}
