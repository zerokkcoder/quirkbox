export const ranges = {
  density: [1, 120],
  speed: [1, 100],
  size: [1, 32],
  opacity: [1, 100],
  seed: [0, 65535],
} as const;

export const effects = [
  {
    slug: "aurora", category: "nature", name: { zh: "极光帷幕", en: "Aurora curtains" }, tier: "demo", version: "0.1.0",
    preview: "#122347", defaults: { color: "#5fffd5", density: 78, speed: 18, size: 18, opacity: 93, seed: 45 },
  },
  {
    slug: "shooting-stars", category: "nature", name: { zh: "流星长夜", en: "Meteor shower" }, tier: "demo", version: "0.1.0",
    preview: "#151637", defaults: { color: "#91caff", density: 100, speed: 34, size: 5, opacity: 98, seed: 72 },
  },
  {
    slug: "waves", category: "nature", name: { zh: "潮汐叠浪", en: "Tidal layers" }, tier: "demo", version: "0.1.0",
    preview: "#2498b4", defaults: { color: "#169cbd", density: 55, speed: 21, size: 25, opacity: 92, seed: 48 },
  },
  {
    slug: "fog", category: "nature", name: { zh: "山间浮雾", en: "Mountain mist" }, tier: "demo", version: "0.1.0",
    preview: "#324962", defaults: { color: "#f1fcff", density: 68, speed: 22, size: 21, opacity: 84, seed: 16 },
  },
  {
    slug: "moon-phase", category: "nature", name: { zh: "今夜月相", en: "Lunar phase" }, tier: "demo", version: "0.1.0",
    preview: "#15182c", defaults: { color: "#ffefd4", density: 85, speed: 20, size: 23, opacity: 97, seed: 25 },
  },
  {
    slug: "local-sky", category: "nature", name: { zh: "此刻天空", en: "Sky by the hour" }, tier: "demo", version: "0.1.0",
    preview: "#303766", defaults: { color: "#ffedbf", density: 84, speed: 30, size: 19, opacity: 100, seed: 37 },
  },
  {
    slug: "constellation", category: "interactive", name: { zh: "星图连线", en: "Star map" }, tier: "demo", version: "0.1.0",
    preview: "#141840", defaults: { color: "#98deff", density: 79, speed: 16, size: 6, opacity: 96, seed: 31 },
  },
  {
    slug: "bubble-pop", category: "interactive", name: { zh: "虹彩泡泡", en: "Iridescent bubbles" }, tier: "demo", version: "0.1.0",
    preview: "#295970", defaults: { color: "#82eeff", density: 26, speed: 32, size: 25, opacity: 94, seed: 91 },
  },
  {
    slug: "lanterns", category: "celebration", name: { zh: "万家灯火", en: "Wish lanterns" }, tier: "demo", version: "0.1.0",
    preview: "#381639", defaults: { color: "#ff562b", density: 32, speed: 24, size: 28, opacity: 99, seed: 82 },
  },
  {
    slug: "mesh-gradient", category: "interactive", name: { zh: "流彩渐变", en: "Silk gradient" }, tier: "demo", version: "0.1.0",
    preview: "#432069", defaults: { color: "#7af2e7", density: 86, speed: 14, size: 20, opacity: 95, seed: 7 },
  },
  {
    slug: "snow", category: "nature", name: { zh: "飘雪", en: "Snowfall" }, tier: "free", version: "0.1.0",
    preview: "#16356b", defaults: { color: "#ffffff", density: 64, speed: 18, size: 4, opacity: 86, seed: 42 },
  },
  {
    slug: "cherry-blossoms", category: "nature", name: { zh: "樱花", en: "Cherry blossoms" }, tier: "free", version: "0.1.0",
    preview: "#6d345a", defaults: { color: "#ffcfdf", density: 28, speed: 22, size: 12, opacity: 92, seed: 17 },
  },
  {
    slug: "confetti", category: "celebration", name: { zh: "庆祝彩带", en: "Confetti" }, tier: "free", version: "0.1.0",
    preview: "#413286", defaults: { color: "#ffcf60", density: 84, speed: 48, size: 9, opacity: 100, seed: 75 },
  },
  {
    slug: "star-trail", category: "interactive", name: { zh: "鼠标星光", en: "Star trail" }, tier: "free", version: "0.1.0",
    preview: "#09566b", defaults: { color: "#92fff6", density: 20, speed: 36, size: 7, opacity: 94, seed: 9 },
  },
  {
    slug: "fireworks", category: "celebration", name: { zh: "互动烟花", en: "Interactive fireworks" }, tier: "pro", version: "0.1.0",
    preview: "#301c4d", defaults: { color: "#ffae72", density: 72, speed: 58, size: 3, opacity: 98, seed: 88 },
  },
  {
    slug: "glass-rain", category: "nature", name: { zh: "玻璃雨滴", en: "Rain on glass" }, tier: "pro", version: "0.1.0",
    preview: "#23495b", defaults: { color: "#d0f4ff", density: 42, speed: 12, size: 14, opacity: 70, seed: 32 },
  },
] as const;

export type Effect = typeof effects[number];
