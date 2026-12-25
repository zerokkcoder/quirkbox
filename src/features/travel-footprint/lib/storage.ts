import { normalizeEnum, normalizeLineWidth } from "./line-styles.ts";
import {
  DEFAULT_TRAVEL_FOOTPRINT_STATE,
  type FootprintSpot,
  type TravelFootprintState,
} from "./types.ts";

export const travelFootprintStorageKey = "starrudder:travel-footprint:v1";
/** Legacy key from the QuirkBox era. Read as a fallback, removed only on explicit clear. */
export const legacyTravelFootprintStorageKey = "quirkbox:travel-footprint:v1";

/** Guards against pathological payloads; a longer list is treated as corrupt. */
export const maxSpots = 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readSpot(value: unknown): FootprintSpot | null {
  if (!isRecord(value)) {
    return null;
  }

  const { id, name, longitude, latitude } = value;

  if (typeof id !== "string" || id.length === 0) {
    return null;
  }

  if (typeof name !== "string") {
    return null;
  }

  if (typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return null;
  }

  if (typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return null;
  }

  return { id, name, longitude, latitude };
}

/** Reject partial data instead of saving a map with silently missing places. */
export function parseTravelFootprintState(value: unknown): TravelFootprintState | null {
  if (!isRecord(value) || !Array.isArray(value.spots) || value.spots.length > maxSpots) return null;
  const home = value.home == null ? null : readSpot(value.home);
  if (value.home != null && !home) return null;
  const spots: FootprintSpot[] = [];
  for (const item of value.spots) {
    const spot = readSpot(item);
    if (!spot) return null;
    spots.push(spot);
  }

  return {
    home,
    spots,
    lineStyle: normalizeEnum("lineStyle", value.lineStyle),
    lineColor: normalizeEnum("lineColor", value.lineColor),
    lineWidth: normalizeLineWidth(value.lineWidth),
    animation: normalizeEnum("animation", value.animation),
    lineShape: normalizeEnum("lineShape", value.lineShape),
    connectMode: normalizeEnum("connectMode", value.connectMode),
  };
}

export function readTravelFootprintState() {
  let raw: string | null = null;
  try {
    const current = window.localStorage.getItem(travelFootprintStorageKey);
    raw = current ?? window.localStorage.getItem(legacyTravelFootprintStorageKey);
    if (raw === null) return { state: DEFAULT_TRAVEL_FOOTPRINT_STATE, error: null };
    const state = parseTravelFootprintState(JSON.parse(raw));
    if (state) {
      const migrated = current !== null || writeTravelFootprintState(state);
      return { state, error: migrated ? null : "writeFailed" as const };
    }
  } catch {
    // Keep unreadable data intact until the user explicitly clears it.
  }
  return { state: DEFAULT_TRAVEL_FOOTPRINT_STATE, error: "readFailed" as const, raw };
}

export function writeTravelFootprintState(state: TravelFootprintState): boolean {
  if (state.spots.length > maxSpots) return false;
  try {
    window.localStorage.setItem(travelFootprintStorageKey, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearTravelFootprintState(): boolean {
  try {
    // Remove the fallback first so a failed clear cannot restore an older map.
    window.localStorage.removeItem(legacyTravelFootprintStorageKey);
    window.localStorage.removeItem(travelFootprintStorageKey);
    return true;
  } catch {
    return false;
  }
}
