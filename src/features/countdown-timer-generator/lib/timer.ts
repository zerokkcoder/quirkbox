export const languages = {
  en: ["English", "Days", "Hours", "Minutes", "Seconds"],
  zh: ["简体中文", "天", "时", "分", "秒"],
  ja: ["日本語", "日", "時間", "分", "秒"],
  ko: ["한국어", "일", "시간", "분", "초"],
  fr: ["Français", "Jours", "Heures", "Minutes", "Secondes"],
  de: ["Deutsch", "Tage", "Stunden", "Minuten", "Sekunden"],
  es: ["Español", "Días", "Horas", "Minutos", "Segundos"],
  pt: ["Português", "Dias", "Horas", "Minutos", "Segundos"],
  it: ["Italiano", "Giorni", "Ore", "Minuti", "Secondi"],
  nl: ["Nederlands", "Dagen", "Uren", "Minuten", "Seconden"],
  pl: ["Polski", "Dni", "Godziny", "Minuty", "Sekundy"],
  cs: ["Čeština", "Dny", "Hodiny", "Minuty", "Sekundy"],
  sk: ["Slovenčina", "Dni", "Hodiny", "Minúty", "Sekundy"],
};

export const themes = {
  midnight: { bg: "#151933", fg: "#f4f5ff", accent: "#a9f4e1" },
  berry: { bg: "#841637", fg: "#fff5ec", accent: "#ffdfa3" },
  mint: { bg: "#084338", fg: "#effff5", accent: "#c2f891" },
  cream: { bg: "#fff4dd", fg: "#472d21", accent: "#a63623" },
};

export type Timer = {
  mode: "fixed" | "personal";
  date: string;
  zone: string;
  minutes: number;
  campaign: string;
  heading: string;
  message: string;
  lang: keyof typeof languages;
  layout: "top" | "bottom" | "left" | "right" | "inline";
  mount: string;
  flip: boolean;
  colors: typeof themes.midnight;
  effect: "none" | "fireworks" | "confetti" | "hide";
  url: string;
  button: string;
};

export function wallTime(ms: number, zone: string) {
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone === "local" ? undefined : zone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });
  const p = Object.fromEntries(format.formatToParts(ms).map(part => [part.type, part.value]));
  return p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute;
}

export function deadline(date: string, zone: string) {
  if (!/^[1-9]\d{3}-\d\d-\d\dT\d\d:\d\d$/.test(date)) return null;
  const utc = Date.parse(date + "Z");
  if (!Number.isFinite(utc) || new Date(utc).toISOString().slice(0, 16) !== date) return null;
  if (zone === "local") return new Date(date).getTime();
  // Check offsets on both sides of a DST change and reject gaps and repeated hours.
  const candidates = new Set<number>();
  for (const sample of [utc - 86400000, utc + 86400000]) {
    const offset = Date.parse(wallTime(sample, zone) + "Z") - sample;
    if (wallTime(utc - offset, zone) === date) candidates.add(utc - offset);
  }
  return candidates.size === 1 ? [...candidates][0] : null;
}

export function validate(c: Timer) {
  if (c.mode === "fixed" && deadline(c.date, c.zone) === null) return "invalidDate";
  if (c.mode === "personal" && (!Number.isInteger(c.minutes) || c.minutes < 1 ||
      c.minutes > 525600 || !/^[a-z0-9_-]{1,64}$/i.test(c.campaign))) return "invalidDuration";
  if (!c.heading.trim() || (c.effect !== "hide" && !c.message.trim())) return "invalidText";
  if (c.layout === "inline" && c.mount && !/^[a-z][\w-]*$/i.test(c.mount)) return "invalidMount";
  if (c.url) {
    try {
      const link = new URL(c.url, "https://example.org");
      if (!c.button.trim() || /[\s\\]/.test(c.url) || !/^(https?:\/\/|\/(?!\/))/i.test(c.url) ||
          !["https:", "http:"].includes(link.protocol) || link.username || link.password) return "invalidLink";
    } catch {
      return "invalidLink";
    }
  }
  return null;
}
