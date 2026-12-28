import { effects, ranges, type Effect } from "./catalog.ts";
import type { Settings } from "./runtime.ts";

export function validSettings(value: unknown): value is Settings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const fields = value as Record<string, unknown>;
  return Object.keys(fields).length === Object.keys(ranges).length + 1 &&
    Object.hasOwn(fields, "color") && typeof fields.color === "string" && /^#[a-f\d]{6}$/i.test(fields.color) &&
    Object.entries(ranges).every(([key, [min, max]]) => {
      const n = fields[key];
      return Object.hasOwn(fields, key) && typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;
    });
}

export function restoreSettings(item: Effect, raw: string | null) {
  if (!raw) return item.defaults;
  try {
    const saved = JSON.parse(raw);
    if (saved?.version === item.version && saved.slug === item.slug && validSettings(saved.settings)) {
      return saved.settings as Settings;
    }
  } catch {}
  return item.defaults;
}

export function effectScript(item: Effect, source: string, settings: Settings, tier: Effect['tier'] = "free") {
  const known = effects.find(e => e.slug === item.slug && e.version === item.version);
  if (known?.tier !== tier || !validSettings(settings) ||
    !source.startsWith(`/* StarRudder ${known.slug} v${known.version} */`) || /<\/script/i.test(source)) {
    throw Error("Invalid effect export");
  }
  return source.replace("__SETTINGS__", JSON.stringify(settings));
}
