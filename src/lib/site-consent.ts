export const consentKey = "starrudder:consent:v1";
export const themeStorageKey = "starrudder-theme";
export const fxCacheKey = "starrudder:fx-cache";
export const ratesCacheKey = "starrudder:rates-cache";
export type Choice = { theme: boolean; cache: boolean };
let memory: Choice | undefined;

export function readChoice(): Choice | null {
  if (memory) return memory;
  try {
    const choice = JSON.parse(window.localStorage.getItem(consentKey) ?? "null");
    if (typeof choice?.theme === "boolean" && typeof choice.cache === "boolean" &&
        Number.isSafeInteger(choice.until) && choice.until > Date.now()) return choice;
  } catch {
    // Optional storage stays off if the decision is inaccessible.
  }
  return null;
}

export function saveChoice(choice: Choice, theme: string) {
  memory = undefined;
  try {
    window.localStorage.setItem(consentKey, JSON.stringify({
      theme: choice.theme, cache: choice.cache, until: Date.now() + 180 * 86400000,
    }));
  } catch {
    memory = choice;
    try { window.localStorage.removeItem(consentKey); } catch { /* Storage blocked. */ }
  }

  try {
    if (!choice.cache) {
      window.localStorage.removeItem(fxCacheKey);
      window.localStorage.removeItem(ratesCacheKey);
    }
    if (!choice.theme) window.localStorage.removeItem(themeStorageKey);
    else if (!memory) window.localStorage.setItem(themeStorageKey, theme);
  } catch {
    return false;
  }
  return !memory;
}
