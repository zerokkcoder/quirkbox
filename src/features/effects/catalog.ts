export const ranges = {
  density: [1, 120],
  speed: [1, 100],
  size: [1, 32],
  opacity: [1, 100],
  seed: [0, 65535],
} as const;

export const effects = [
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
