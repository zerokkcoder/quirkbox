export function rendererName(slug) {
  if (slug === "snow") return "snowfall";
  if (slug === "moon-phase") return "lunarDisc";
  return slug.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}
