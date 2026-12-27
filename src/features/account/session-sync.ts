import { effects } from "../effects/catalog.ts";
import { siteConfig } from "../../config/site.ts";

export const guestHistoryKey = "starrudder.seo-scan.history.v1";

export function clearAccountHistory(reference?: string) {
  if (!reference) return;
  try {
    window.localStorage.removeItem(guestHistoryKey + "." + reference);
  } catch {
    // Storage may be unavailable in private browsing.
  }
}

// Use the same channel for sending and listening so the initiating tab keeps its redirect.
let channel: BroadcastChannel | undefined;
export function sessionChannel() {
  try {
    return channel ??= new BroadcastChannel("starrudder-session");
  } catch {
    // Visibility and page restoration checks also work without cross-tab messaging.
  }
}

export function loginDestination(next: string | null, fallback: string) {
  if (siteConfig.effectsGallery && next && effects.some(({ slug }) => next === "/effects/" + slug || next === "/zh/effects/" + slug)) return next;
  return next && /^\/(zh\/)?(pricing|dashboard(\/(billing|security|orders|analytics|sites|licenses|downloads))?|tools\/[a-z0-9-]+)$/.test(next) ? next : fallback;
}
