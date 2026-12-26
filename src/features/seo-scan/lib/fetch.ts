import { lookup as dnsLookup } from "node:dns";
import { request as httpRequest, type IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP, type LookupFunction, type Socket } from "node:net";
import { connect as tlsConnect } from "node:tls";
import type { Transform } from "node:stream";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";
import { parseRobots } from "./robots.ts";
import type { LlmsFile, NetworkInfo, RedirectHop, RobotsFile, ScanInput, SitemapFile } from "./types.ts";
import { isPrivateIp, urlBlockedReason } from "./url.ts";

export type ScanErrorCode = "invalidUrl" | "blockedUrl" | "timeout" | "tooLarge" | "notHtml" | "connection" | "dns" | "tls" | "fetchFailed" | "badRequest" | "rateLimited" | "server";
export type ScanFailure = Error & { code: ScanErrorCode };

const failureCodes = new Set(["invalidUrl", "blockedUrl", "timeout", "tooLarge", "notHtml", "connection", "dns", "tls", "fetchFailed", "badRequest", "rateLimited", "server"]);

export function scanError(code: ScanErrorCode): ScanFailure {
  return Object.assign(new Error(code), { code });
}

export function errorCode(error: unknown): ScanErrorCode {
  if (error && typeof error === "object" && "code" in error) {
    const code = String((error as { code?: unknown }).code);
    if (failureCodes.has(code)) return code as ScanErrorCode;
    if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "dns";
    if (["ECONNRESET", "ECONNREFUSED", "EHOSTUNREACH", "ENETUNREACH"].includes(code)) return "connection";
    if (/CERT|TLS|SSL|SELF_SIGNED|UNABLE_TO_VERIFY/.test(code)) return "tls";
    if (code === "EBLOCKEDADDRESS") return "blockedUrl";
    if (code === "ETIMEDOUT" || code === "ABORT_ERR") return "timeout";
  }
  if (error instanceof Error && error.name === "TimeoutError") return "timeout";
  return "server";
}

function normalizeError(error: unknown): ScanFailure {
  const code = errorCode(error);
  return scanError(code === "server" ? "fetchFailed" : code);
}

/** Resolve at connect time and refuse any private, loopback, link-local or reserved address. */
const guardedLookup = ((hostname, options, callback) => {
  dnsLookup(hostname, { all: true, verbatim: true }, (error, addresses) => {
    if (error) {
      callback(error, "", 0);
      return;
    }
    if (!addresses.length) {
      const notFound: NodeJS.ErrnoException = Object.assign(new Error("No address"), { code: "ENOTFOUND" });
      callback(notFound, "", 0);
      return;
    }
    if (addresses.some((entry) => isPrivateIp(entry.address))) {
      const blocked: NodeJS.ErrnoException = Object.assign(new Error("Blocked address"), { code: "EBLOCKEDADDRESS" });
      callback(blocked, "", 0);
      return;
    }
    if (options?.all) {
      callback(null, addresses, 0);
      return;
    }
    const family = typeof options?.family === "number" && options.family !== 0 ? options.family : undefined;
    const chosen = (family ? addresses.find((entry) => entry.family === family) : undefined) ?? addresses[0];
    callback(null, chosen.address, chosen.family);
  });
}) as LookupFunction;

export type SafeGetOptions = {
  maxBytes: number;
  maxTransferBytes?: number;
  timeoutMs?: number;
  accept?: string;
};

export type SafeResponse = {
  url: string;
  status: number;
  statusText: string;
  httpVersion: string;
  headers: Record<string, string>;
  body: Buffer;
  transferBytes: number;
  decodedBytes: number;
  ttfbMs: number;
  totalMs: number;
  redirects: RedirectHop[];
};

const redirectStatuses = new Set([301, 302, 303, 307, 308]);
const userAgent = "StarRudder/1.0";

function flattenHeaders(res: IncomingMessage): Record<string, string> {
  const out: Record<string, string> = {};
  const raw = res.rawHeaders;
  for (let i = 0; i + 1 < raw.length; i += 2) {
    const key = raw[i].toLowerCase();
    out[key] = out[key] ? `${out[key]}, ${raw[i + 1]}` : raw[i + 1];
  }
  return out;
}

/** Decode bytes with the header charset, a meta charset sniff, or UTF-8 as fallback. */
export function decodeBody(body: Buffer, contentType?: string): string {
  let charset = (contentType || "").match(/charset=["']?([\w-]+)/i)?.[1];
  if (!charset) {
    const head = body.subarray(0, 2048).toString("latin1");
    charset = head.match(/<meta[^>]+charset=["']?\s*([\w-]+)/i)?.[1];
  }
  if (charset) {
    try {
      return new TextDecoder(charset).decode(body);
    } catch {
      // Unknown label: fall through to UTF-8.
    }
  }
  return new TextDecoder("utf-8").decode(body);
}

// CONNECT to the checked IP so a proxy cannot resolve the hostname a second time.
async function tunnel(url: URL, proxy: string, signal: AbortSignal) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const address = isIP(host) ? host : await new Promise<string>((resolve, reject) => {
    signal.addEventListener("abort", () => reject(scanError("timeout")), { once: true });
    guardedLookup(host, { family: 0 }, (err, ip) => err ? reject(err) : resolve(String(ip)));
  });
  const port = url.port || (url.protocol === "https:" ? "443" : "80");
  const authority = (isIP(address) === 6 ? "[" + address + "]" : address) + ":" + port;
  return new Promise<Socket>((resolve, reject) => {
    const connect = httpRequest(proxy, {
      method: "CONNECT", path: authority, headers: { host: authority }, agent: false,
      signal,
    });
    connect.once("error", reject);
    connect.once("connect", (response, socket, head) => {
      if (response.statusCode !== 200 || head.length) {
        socket.destroy();
        reject(scanError("connection"));
        return;
      }
      resolve(socket);
    });
    connect.end();
  });
}

async function openRequest(url: URL, opts: SafeGetOptions) {
  const timeoutMs = opts.timeoutMs ?? 10000;
  const request = url.protocol === "https:" ? httpsRequest : httpRequest;
  const proxy = process.env.SEO_SCAN_PROXY;
  const signal = AbortSignal.timeout(timeoutMs);
  const socket = proxy ? await tunnel(url, proxy, signal) : null;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const req = request(url, {
    method: "GET",
    signal,
    ...(socket ? {
      createConnection: () => url.protocol === "https:"
        ? tlsConnect({ socket, host, servername: isIP(host) ? undefined : host })
        : socket,
    } : { agent: false as const, lookup: guardedLookup }),
    headers: {
      "user-agent": userAgent,
      accept: opts.accept ?? "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
      "accept-encoding": "gzip, deflate, br",
      "accept-language": "en,zh;q=0.8",
    },
  });
  const response = new Promise<IncomingMessage>((resolve, reject) => {
    req.once("error", (error) => reject(normalizeError(error)));
    req.once("response", (res) => resolve(res));
  });
  req.end();
  return { req, response };
}

async function readBody(
  req: Awaited<ReturnType<typeof openRequest>>["req"],
  res: IncomingMessage,
  opts: SafeGetOptions,
  started: number,
): Promise<{ body: Buffer; transferBytes: number; decodedBytes: number; totalMs: number }> {
  const headers = flattenHeaders(res);
  const encoding = (headers["content-encoding"] || "").split(",")[0].trim().toLowerCase();
  let decoder: Transform | null = null;
  if (encoding === "gzip" || encoding === "x-gzip") decoder = createGunzip();
  else if (encoding === "deflate") decoder = createInflate();
  else if (encoding === "br") decoder = createBrotliDecompress();

  let transferBytes = 0;
  let source: AsyncIterable<unknown> = res;
  if (decoder) {
    res.on("data", (chunk: Buffer) => { transferBytes += chunk.length; });
    res.on("error", (error) => decoder?.destroy(error));
    res.pipe(decoder);
    source = decoder;
  }

  const chunks: Buffer[] = [];
  let decodedBytes = 0;
  const maxTransfer = opts.maxTransferBytes ?? opts.maxBytes * 4;
  try {
    for await (const chunk of source) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array);
      decodedBytes += buffer.length;
      if (!decoder) transferBytes = decodedBytes;
      if (decodedBytes > opts.maxBytes || transferBytes > maxTransfer) throw scanError("tooLarge");
      chunks.push(buffer);
    }
  } catch (error) {
    req.destroy();
    decoder?.destroy();
    throw normalizeError(error);
  }
  return { body: Buffer.concat(chunks), transferBytes, decodedBytes, totalMs: Math.round(performance.now() - started) };
}

/** Fetch a public http(s) URL with DNS/private-network guards, manual redirects, size and time caps. */
export async function safeGet(target: URL, opts: SafeGetOptions): Promise<SafeResponse> {
  let current = target;
  const redirects: RedirectHop[] = [];
  for (let hop = 0; hop <= 5; hop++) {
    const reason = urlBlockedReason(current);
    if (reason) throw scanError(reason === "invalidUrl" || reason === "scheme" ? "invalidUrl" : "blockedUrl");
    const started = performance.now();
    const { req, response } = await openRequest(current, opts);
    try {
      const res = await response;
      const ttfbMs = Math.round(performance.now() - started);
      const status = res.statusCode ?? 0;
      const headers = flattenHeaders(res);
      const location = headers.location;
      if (redirectStatuses.has(status) && location) {
        res.resume();
        const ms = Math.round(performance.now() - started);
        req.destroy();
        if (hop === 5) throw scanError("fetchFailed");
        let next: URL;
        try {
          next = new URL(location, current);
        } catch {
          throw scanError("fetchFailed");
        }
        if (next.protocol !== "http:" && next.protocol !== "https:") throw scanError("blockedUrl");
        const nextReason = urlBlockedReason(next);
        if (nextReason) throw scanError("blockedUrl");
        redirects.push({ url: current.toString(), status, ms });
        current = next;
        continue;
      }
      const body = await readBody(req, res, opts, started);
      return {
        url: current.toString(),
        status,
        statusText: res.statusMessage ?? "",
        httpVersion: `HTTP/${res.httpVersion}`,
        headers,
        body: body.body,
        transferBytes: body.transferBytes,
        decodedBytes: body.decodedBytes,
        ttfbMs,
        totalMs: body.totalMs,
        redirects,
      };
    } catch (error) {
      throw normalizeError(error);
    }
  }
  throw scanError("fetchFailed");
}

type AuxResult = { url: string; status: number; text: string };

async function fetchAux(url: URL, timeoutMs: number, accept: string, maxBytes: number): Promise<AuxResult> {
  const res = await safeGet(url, { maxBytes, maxTransferBytes: maxBytes * 3, timeoutMs, accept });
  return { url: res.url, status: res.status, text: decodeBody(res.body, res.headers["content-type"]) };
}

type Settled = { ok: true; value: AuxResult } | { ok: false; error: string };

async function settle(url: URL, timeoutMs: number, accept: string, maxBytes: number): Promise<Settled> {
  try {
    return { ok: true, value: await fetchAux(url, timeoutMs, accept, maxBytes) };
  } catch (error) {
    return { ok: false, error: errorCode(error) };
  }
}

/** Fetch the page plus robots.txt, sitemap and llms.txt, and return raw inputs for analyze(). */
export async function fetchScanInput(target: URL): Promise<ScanInput> {
  const reason = urlBlockedReason(target);
  if (reason) throw scanError(reason === "invalidUrl" || reason === "scheme" ? "invalidUrl" : "blockedUrl");

  const page = await safeGet(target, {
    maxBytes: 2_000_000,
    maxTransferBytes: 4_000_000,
    timeoutMs: 12000,
    accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
  });
  if (page.status >= 400) {
    throw Object.assign(scanError("fetchFailed"), { upstreamStatus: page.status });
  }
  const mime = (page.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
  if (mime && mime !== "text/html" && mime !== "application/xhtml+xml") throw scanError("notHtml");
  const html = decodeBody(page.body, page.headers["content-type"]);

  const finalUrl = new URL(page.url);
  const origin = `${finalUrl.protocol}//${finalUrl.host}`;
  const robotsUrl = new URL("/robots.txt", origin);
  const llmsUrl = new URL("/llms.txt", origin);

  const [robotsSettled, llmsSettled] = await Promise.all([
    settle(robotsUrl, 8000, "text/plain,*/*;q=0.5", 300_000),
    settle(llmsUrl, 8000, "text/plain,*/*;q=0.5", 300_000),
  ]);

  let robots: RobotsFile;
  let parsedRobots: ReturnType<typeof parseRobots> | null = null;
  if (robotsSettled.ok) {
    robots = { url: robotsUrl.toString(), status: robotsSettled.value.status, text: robotsSettled.value.text };
    if (robotsSettled.value.status >= 200 && robotsSettled.value.status < 300) parsedRobots = parseRobots(robotsSettled.value.text);
  } else {
    robots = { url: robotsUrl.toString(), error: robotsSettled.error };
  }

  let sitemapUrl = new URL("/sitemap.xml", origin);
  let sitemapSource: "robots" | "default" = "default";
  const declared = parsedRobots?.sitemaps
    .map((raw) => {
      try {
        return new URL(raw);
      } catch {
        return null;
      }
    })
    .find((url): url is URL => Boolean(url && (url.protocol === "http:" || url.protocol === "https:") && !urlBlockedReason(url)));
  if (declared) {
    sitemapUrl = declared;
    sitemapSource = "robots";
  }
  const sitemapSettled = await settle(sitemapUrl, 8000, "application/xml,text/xml,text/plain;q=0.5,*/*;q=0.5", 1_000_000);
  const sitemap: SitemapFile = sitemapSettled.ok
    ? { url: sitemapUrl.toString(), status: sitemapSettled.value.status, text: sitemapSettled.value.text, source: sitemapSource }
    : { url: sitemapUrl.toString(), error: sitemapSettled.error, source: sitemapSource };

  const llms: LlmsFile = llmsSettled.ok
    ? { url: llmsUrl.toString(), status: llmsSettled.value.status, text: llmsSettled.value.text }
    : { url: llmsUrl.toString(), error: llmsSettled.error };

  const network: NetworkInfo = {
    status: page.status,
    statusText: page.statusText,
    httpVersion: page.httpVersion,
    ttfbMs: page.ttfbMs,
    totalMs: page.totalMs,
    transferBytes: page.transferBytes,
    decodedBytes: page.decodedBytes,
    headers: Object.fromEntries(Object.entries(page.headers).filter(([key]) =>
      /^(cache-control|content-(encoding|type|length|security-policy)|strict-transport-security|referrer-policy|x-(robots-tag|frame-options|content-type-options)|last-modified|vary)$/.test(key))),
    redirects: page.redirects,
  };

  return {
    mode: "url",
    requestedUrl: target.toString(),
    finalUrl: page.url,
    baseUrl: page.url,
    network,
    html,
    robots,
    sitemap,
    llms,
    fetchedAt: new Date().toISOString(),
  };
}
