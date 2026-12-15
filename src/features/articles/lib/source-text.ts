import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";

export const MIN_SOURCE_CHARS = 300;

const TIMEOUT_MS = 10_000;
const MAX_BYTES = 2_000_000;
const MAX_REDIRECTS = 3;
const USER_AGENT = "Mozilla/5.0 (compatible; StarRudder/1.0)";

export function isPrivateAddress(address: string) {
  if (address.includes(":")) {
    const lower = address.toLowerCase();
    if (lower.startsWith("::ffff:")) return isPrivateAddress(lower.slice(7));
    return lower === "::" || lower === "::1" || /^f[cd]/.test(lower) || /^fe[89ab]/.test(lower);
  }
  const [a, b] = address.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

export function isPublicHttpUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (host === "localhost" || host.endsWith(".localhost")) return false;
    return isIP(host) === 0 ? true : !isPrivateAddress(host);
  } catch {
    return false;
  }
}

async function isSafeUrl(value: string) {
  if (!isPublicHttpUrl(value)) return false;
  const host = new URL(value).hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return true;
  // shortcut: DNS is checked before fetch, not pinned to the connection; rebinding is not blocked, pin the address if this matters
  try {
    const addresses = await lookup(host, { all: true });
    return addresses.every(({ address }) => !isPrivateAddress(address));
  } catch {
    return false;
  }
}

export function extractText(html: string) {
  const { document } = parseHTML(html);
  const article = new Readability(document).parse();
  return (article?.textContent ?? "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Returns "" instead of throwing, so the caller decides whether missing source text blocks generation. */
export async function fetchSourceText(value: string): Promise<string> {
  try {
    let current = value;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (!(await isSafeUrl(current))) return "";
      const response = await fetch(current, {
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml" },
        cache: "no-store",
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) return "";
        current = new URL(location, current).toString();
        continue;
      }
      if (!response.ok) return "";
      const type = response.headers.get("content-type") ?? "";
      if (!/text\/html|application\/xhtml/i.test(type)) return "";
      // shortcut: the body is buffered before the size check; stream it if hot-topic checks get slow
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > MAX_BYTES) return "";
      const utf8 = new TextDecoder("utf-8").decode(bytes);
      const charset =
        /charset=["']?([\w-]+)/i.exec(type)?.[1] ??
        /<meta[^>]+charset=["']?([\w-]+)/i.exec(utf8)?.[1] ??
        "utf-8";
      return extractText(charset.toLowerCase() === "utf-8" ? utf8 : new TextDecoder(charset).decode(bytes));
    }
    return "";
  } catch {
    return "";
  }
}
