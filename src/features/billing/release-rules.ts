export type Rules = { path: string; start: string; end: string; utcOffset: number };

export function releaseRules(release?: { path: string | null; startsAt: Date | null; endsAt: Date | null; utcOffset: number }): Rules {
  const utcOffset = release?.utcOffset ?? 0;
  const local = (date?: Date | null) => date ? new Date(date.getTime() + utcOffset * 60000).toISOString().slice(0, 16) : "";
  return { path: release?.path ?? "", start: local(release?.startsAt), end: local(release?.endsAt), utcOffset };
}

export function parseRules(input: unknown) {
  if (!input || typeof input !== "object") return null;
  const { path, start, end, utcOffset } = input as Rules;
  if (typeof path !== "string" || typeof start !== "string" || typeof end !== "string" ||
    !Number.isInteger(utcOffset) || utcOffset < -720 || utcOffset > 840 || utcOffset % 15) return null;
  const prefix = path.trim().replace(/\/$/, "");
  if (prefix.length > 240 || (prefix && !/^\/(?!\/)/.test(prefix)) || path.includes("//") ||
    /[?#%\\*\s]|(?:^|\/)\.{1,2}(?:\/|$)/.test(prefix)) return null;
  function parse(value: string) {
    if (!/^[2-9]\d{3}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return null;
    const date = new Date(value + ":00Z");
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 16) !== value) return null;
    const instant = new Date(date.getTime() - utcOffset * 60000);
    return instant.getUTCFullYear() <= 9999 ? instant : null;
  }
  const startsAt = parse(start);
  const endsAt = parse(end);
  if ((start && !startsAt) || (end && !endsAt) || (startsAt && endsAt && startsAt >= endsAt)) return null;
  return { path: prefix || null, startsAt, endsAt, utcOffset };
}
