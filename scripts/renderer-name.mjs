export function rendererDependencies(item) {
  return item.category === "website" ? ["site-tool", ...(item.slug === "reading-progress" ? ["reading-time"] : [])] : [];
}

export function rendererSource(item) {
  if (item.slug === "link-preview" || item.slug === "footnotes") return "reading-cards";
  if (["page-asteroids", "page-breakout", "page-gravity"].includes(item.slug)) return "page-play";
  if (item.slug === "page-snap" || item.slug === "page-burn") return "page-wipe";
  return item.tier === "free" && item.slug !== "snow" ? "free" : item.slug;
}

export function rendererName(slug) {
  if (slug === "snow") return "snowfall";
  if (slug === "moon-phase") return "lunarDisc";
  if (slug === "reading-progress") return "readingProgressBar";
  return slug.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}
