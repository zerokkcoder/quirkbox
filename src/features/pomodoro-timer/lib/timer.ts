export const modes = ["focus", "short", "long"] as const;
export type Mode = typeof modes[number];
export const defaults = { focus: 25, short: 5, long: 15, interval: 4, sound: true };
export type Settings = typeof defaults;

export const initial = {
  settings: defaults,
  mode: "focus" as Mode,
  duration: defaults.focus,
  remaining: defaults.focus * 60000,
  end: 0,
  round: 0,
  completed: null as Mode | null,
  day: "",
  count: 0,
  minutes: 0,
};
export type Timer = typeof initial;
export type Action = Mode | "toggle" | "reset" | "skip" | "sync" | Settings;

function within(value: number, max: number, min = 1) {
  return Number.isSafeInteger(value) && value >= min && value <= max;
}

export function restore(raw: string | null): Timer {
  if (!raw) return initial;
  try {
    const t = JSON.parse(raw);
    const s = t.settings;
    if (modes.every(m => within(s[m], 180)) && within(s.interval, 12) &&
        typeof s.sound === "boolean" && modes.includes(t.mode) &&
        (t.completed === null || modes.includes(t.completed)) &&
        within(t.duration, 180) && within(t.remaining, t.duration * 60000) &&
        within(t.end, 8640000000000000, 0) && within(t.round, s.interval, 0) &&
        typeof t.day === "string" && within(t.count, Number.MAX_SAFE_INTEGER, 0) &&
        within(t.minutes, Number.MAX_SAFE_INTEGER, 0)) return t;
  } catch {
    // Ignore malformed browser data.
  }
  return initial;
}

export function left(t: Timer, now: number) {
  return t.end ? Math.max(0, Math.min(t.remaining, t.end - now)) : t.remaining;
}

export function active(t: Timer) {
  return t.end !== 0 || t.remaining < t.duration * 60000;
}

function ready(t: Timer, mode: Mode): Timer {
  const duration = t.settings[mode];
  return { ...t, mode, duration, remaining: duration * 60000, end: 0, completed: null };
}

export function update(t: Timer, action: Action, now: number): Timer {
  const finished = t.end > 0 && now >= t.end;
  if (finished || action === "skip") {
    const focus = t.mode === "focus";
    const round = focus ? t.round + Number(finished) : t.mode === "long" ? 0 : t.round;
    const next = focus ? (round >= t.settings.interval ? "long" : "short") : "focus";
    const result = ready(t, next);
    result.round = round;
    if (finished) {
      result.completed = t.mode;
      if (focus) {
        result.day = new Date(t.end).toDateString();
        const sameDay = result.day === t.day;
        result.count = (sameDay ? t.count : 0) + 1;
        result.minutes = (sameDay ? t.minutes : 0) + t.duration;
      }
    }
    if (typeof action !== "object") return result;
    t = result;
  }

  if (typeof action === "object") {
    const changed = { ...t, settings: action, round: Math.min(t.round, action.interval - 1) };
    if (t.mode === "long") changed.round = Math.min(t.round, action.interval);
    return active(t) ? changed : { ...ready(changed, t.mode), completed: t.completed };
  }
  if (action === "sync") return t;
  if (action === "toggle") {
    return t.end ? { ...t, remaining: left(t, now), end: 0 }
      : { ...t, end: now + t.remaining, completed: null };
  }
  if (action === "reset") return ready(t, t.mode);
  return ready({ ...t, round: t.round === t.settings.interval ? 0 : t.round }, action);
}
