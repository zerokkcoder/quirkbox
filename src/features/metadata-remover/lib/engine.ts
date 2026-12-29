import { crc32 } from "../../image-studio/lib/zip.ts";
import { exifDetails, exifKinds, gpsSummary, parseTiff, rewriteTiff, type ParsedTiff } from "./tiff.ts";

export type MetadataMode = "all" | "ai" | "location";

export type CleanOptions = {
  preserveDates: boolean;
  preserveAuthorship: boolean;
};

export type FindingKind =
  | "c2pa" | "ai-label" | "gps" | "device" | "date" | "author" | "software"
  | "comment" | "xmp" | "iptc" | "location" | "thumbnail" | "other";

export type Finding = {
  kind: FindingKind;
  offset: number;
  bytes: number;
  detail?: string;
};

export type CleanSuccess = {
  ok: true;
  format: "JPEG" | "PNG" | "WebP" | "MP4" | "MOV" | "M4V";
  mime: string;
  data: Uint8Array;
  findings: Finding[];
  removedBytes: number;
  clearedBytes: number;
  changed: boolean;
  payloadBytes: number;
  payloadDigestBefore: string;
  payloadDigestAfter: string;
  payloadUnchanged: boolean;
};

export type CleanFailure = { ok: false; reason: "unsupported" | "invalid" };
export type CleanResult = CleanSuccess | CleanFailure;

const encoder = new TextEncoder();
const AI_PATTERN = /c2pa|trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia|AI[-_ ]generated|generative AI|aigc|synthid/iu;
const LOCATION_PATTERN = /GPS(?:Latitude|Longitude|Altitude|ImgDirection|Position)|exif:GPS|geo:(?:lat|lon)|Location(?:Created|Shown)|Sublocation|Iptc4xmpCore:Location|photoshop:City|photoshop:State|photoshop:Country|©xyz|loci/iu;

function hasIptcLocation(payload: Uint8Array) {
  const locationDatasets = new Set([90, 92, 95, 100, 101]);
  for (let at = 0; at + 5 < payload.length; at += 1) {
    if (payload[at] !== 0x1c || payload[at + 1] !== 2 || !locationDatasets.has(payload[at + 2])) continue;
    const length = be16(payload, at + 3);
    if (!(length & 0x8000) && at + 5 + length <= payload.length) return true;
  }
  return false;
}

function ascii(bytes: Uint8Array, start = 0, end = bytes.length) {
  let output = "";
  const limit = Math.min(end, start + 4096);
  for (let index = start; index < limit; index += 1) output += String.fromCharCode(bytes[index]);
  return output;
}

function readText(bytes: Uint8Array) {
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes).replace(/\0/gu, " ");
}

function be16(bytes: Uint8Array, at: number) {
  return (bytes[at] << 8) | bytes[at + 1];
}

function be32(bytes: Uint8Array, at: number) {
  return ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
}

function le32(bytes: Uint8Array, at: number) {
  return (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0;
}

class Parts {
  private parts: Uint8Array[] = [];
  size = 0;

  add(part: Uint8Array) {
    this.parts.push(part);
    this.size += part.length;
  }

  finish() {
    const result = new Uint8Array(this.size);
    let at = 0;
    for (const part of this.parts) {
      result.set(part, at);
      at += part.length;
    }
    return result;
  }
}

function concatBytes(parts: Uint8Array[]) {
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    result.set(part, at);
    at += part.length;
  }
  return result;
}

function fnv(ranges: [number, number][], data: Uint8Array) {
  let value = 0x811c9dc5;
  let count = 0;
  for (const [start, end] of ranges) {
    for (let at = start; at < end; at += 1) {
      value ^= data[at];
      value = Math.imul(value, 0x01000193) >>> 0;
      count += 1;
    }
  }
  return `${count.toString(16)}-${value.toString(16).padStart(8, "0")}`;
}

function exifView(payload: Uint8Array) {
  if (payload.length >= 6 && ascii(payload, 0, 6) === "Exif\0\0") {
    return { prefix: payload.subarray(0, 6), tiff: payload.subarray(6) };
  }
  return { prefix: new Uint8Array(), tiff: payload };
}

function parsedExif(payload: Uint8Array) {
  const view = exifView(payload);
  const parsed = parseTiff(view.tiff);
  return parsed ? { ...view, parsed } : null;
}

function gpsDetail(gps: ReturnType<typeof gpsSummary>) {
  if (!gps) return undefined;
  return `${gps.latitude.toFixed(6)}, ${gps.longitude.toFixed(6)}${gps.altitude === null ? "" : ` · ${gps.altitude.toFixed(1)} m`}${gps.direction === null ? "" : ` · ${gps.direction.toFixed(1)}°`}${gps.timestamp ? ` · ${gps.timestamp}` : ""}`;
}

function addExifFindings(findings: Finding[], parsed: ParsedTiff, blockOffset: number, blockBytes: number) {
  const kinds = exifKinds(parsed);
  const details = exifDetails(parsed);
  const gps = gpsSummary(parsed);
  for (const kind of kinds) {
    const coordinate = kind === "gps" ? gpsDetail(gps) : undefined;
    findings.push({
      kind: kind === "ai" ? "ai-label" : kind,
      offset: blockOffset,
      bytes: 0,
      detail: coordinate ?? (details.length && kind === "device" ? details.join(" · ") : undefined),
    });
  }
  if (blockBytes > 0 && kinds.size) findings.push({ kind: "other", offset: blockOffset, bytes: blockBytes, detail: "EXIF block" });
}

function tiffForMode(parsed: ParsedTiff, mode: MetadataMode, options: CleanOptions) {
  if (mode === "location") return rewriteTiff(parsed, "location", options.preserveDates, options.preserveAuthorship);
  return rewriteTiff(parsed, "strip", options.preserveDates, options.preserveAuthorship);
}

function jpeg(data: Uint8Array, mode: MetadataMode, options: CleanOptions): CleanSuccess | CleanFailure {
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return { ok: false, reason: "invalid" };
  const output = new Parts();
  const findings: Finding[] = [];
  const keptBefore: [number, number][] = [];
  const keptAfter: [number, number][] = [];
  const keep = (start: number, end: number) => {
    const after = output.size;
    output.add(data.subarray(start, end));
    keptBefore.push([start, end]);
    keptAfter.push([after, after + end - start]);
  };
  keep(0, 2);
  let at = 2;
  let foundScan = false;
  while (at < data.length) {
    if (data[at] !== 0xff) return { ok: false, reason: "invalid" };
    const start = at;
    while (at < data.length && data[at] === 0xff) at += 1;
    if (at >= data.length) return { ok: false, reason: "invalid" };
    const marker = data[at++];
    if (marker === 0xda) {
      if (at + 2 > data.length) return { ok: false, reason: "invalid" };
      const length = be16(data, at);
      if (length < 2 || at + length > data.length) return { ok: false, reason: "invalid" };
      let next = at + length;
      while (next < data.length) {
        if (data[next] !== 0xff) { next += 1; continue; }
        let codeAt = next + 1;
        while (codeAt < data.length && data[codeAt] === 0xff) codeAt += 1;
        if (codeAt >= data.length) return { ok: false, reason: "invalid" };
        const code = data[codeAt];
        if (code === 0 || (code >= 0xd0 && code <= 0xd7)) { next = codeAt + 1; continue; }
        break;
      }
      if (next >= data.length) return { ok: false, reason: "invalid" };
      keep(start, next);
      foundScan = true;
      at = next;
      continue;
    }
    if (marker === 0xd9) {
      keep(start, at);
      if (at < data.length) findings.push({ kind: "other", offset: at, bytes: data.length - at, detail: "data after JPEG EOI" });
      at = data.length;
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      keep(start, at);
      continue;
    }
    if (at + 2 > data.length) return { ok: false, reason: "invalid" };
    const length = be16(data, at);
    if (length < 2 || at + length > data.length) return { ok: false, reason: "invalid" };
    const end = at + length;
    const payloadStart = at + 2;
    const payload = data.subarray(payloadStart, end);
    const isApp = marker >= 0xe0 && marker <= 0xef;
    let remove = false;
    let replacement: Uint8Array | null = null;
    if (isApp) {
      if (marker === 0xe1 && payload.length >= 6 && ascii(payload, 0, 6) === "Exif\0\0") {
        const exif = parsedExif(payload);
        if (exif) {
          const kinds = exifKinds(exif.parsed);
          const mustRewrite = mode === "location" ? kinds.has("gps") : true;
          if (mustRewrite) {
            if (mode === "location") {
              const gps = gpsSummary(exif.parsed);
              findings.push({ kind: "gps", offset: start, bytes: 0, detail: gpsDetail(gps) });
              findings.push({ kind: "other", offset: start, bytes: payload.length, detail: "EXIF block" });
            } else addExifFindings(findings, exif.parsed, start, payload.length);
          }
          if (mustRewrite) {
            const tiff = tiffForMode(exif.parsed, mode, options);
            if (tiff) {
              const body = new Uint8Array(exif.prefix.length + tiff.length);
              body.set(exif.prefix);
              body.set(tiff, exif.prefix.length);
              if (body.length <= 65533) {
                replacement = new Uint8Array(4 + body.length);
                replacement[0] = 0xff;
                replacement[1] = 0xe1;
                replacement[2] = (body.length + 2) >>> 8;
                replacement[3] = (body.length + 2) & 255;
                replacement.set(body, 4);
              } else {
                const compact = rewriteTiff(exif.parsed, "strip", true, true);
                if (!compact) remove = true;
                else {
                  const compactBody = new Uint8Array(exif.prefix.length + compact.length);
                  compactBody.set(exif.prefix);
                  compactBody.set(compact, exif.prefix.length);
                  replacement = new Uint8Array(4 + compactBody.length);
                  replacement[0] = 0xff;
                  replacement[1] = 0xe1;
                  replacement[2] = (compactBody.length + 2) >>> 8;
                  replacement[3] = (compactBody.length + 2) & 255;
                  replacement.set(compactBody, 4);
                }
              }
            } else remove = true;
          }
        } else if (mode !== "location") remove = true;
      } else {
        const text = readText(payload);
        const isXmp = text.includes("http://ns.adobe.com/xap/1.0/");
        const isC2pa = marker === 0xeb && payload.length >= 2 && ascii(payload, 0, 2) === "JP";
        const isIptc = marker === 0xed;
        const isIcc = marker === 0xe2 && payload.length >= 12 && ascii(payload, 0, 12) === "ICC_PROFILE\0";
        const removableOther = !(marker === 0xe0 || marker === 0xee || isIcc || isXmp || isC2pa || isIptc);
        const hasLocation = (isXmp || isIptc || isC2pa || removableOther) && (LOCATION_PATTERN.test(text) || (isIptc && hasIptcLocation(payload)));
        if (isC2pa) findings.push({ kind: "c2pa", offset: start, bytes: payload.length });
        if (isXmp) findings.push({ kind: AI_PATTERN.test(text) ? "ai-label" : hasLocation ? "location" : "xmp", offset: start, bytes: payload.length, detail: hasLocation ? "XMP location" : undefined });
        if (isIptc) findings.push({ kind: hasLocation ? "location" : "iptc", offset: start, bytes: payload.length });
        if (removableOther) findings.push({ kind: hasLocation ? "location" : "comment", offset: start, bytes: payload.length });
        if (mode === "location") remove = hasLocation;
        else remove = isC2pa || isXmp || isIptc || removableOther;
      }
    } else if (marker === 0xfe) {
      const text = readText(payload);
      findings.push({ kind: AI_PATTERN.test(text) ? "ai-label" : LOCATION_PATTERN.test(text) ? "location" : "comment", offset: start, bytes: payload.length });
      remove = mode === "location" ? LOCATION_PATTERN.test(text) : true;
    }
    if (replacement) output.add(replacement);
    else if (remove) { /* Dropped without decoding or re-encoding the scan. */ }
    else keep(start, end);
    at = end;
  }
  if (!foundScan) return { ok: false, reason: "invalid" };
  const result = output.finish();
  const before = fnv(keptBefore, data);
  const after = fnv(keptAfter, result);
  return {
    ok: true, format: "JPEG", mime: "image/jpeg", data: result, findings,
    removedBytes: data.length - result.length, clearedBytes: data.length - result.length,
    changed: result.length !== data.length || findings.length > 0,
    payloadBytes: keptBefore.reduce((sum, [start, end]) => sum + end - start, 0),
    payloadDigestBefore: before, payloadDigestAfter: after, payloadUnchanged: before === after,
  };
}

function pngChunk(type: string, payload: Uint8Array) {
  const typeBytes = encoder.encode(type);
  const output = new Uint8Array(12 + payload.length);
  const view = new DataView(output.buffer);
  view.setUint32(0, payload.length);
  output.set(typeBytes, 4);
  output.set(payload, 8);
  view.setUint32(8 + payload.length, crc32(output.subarray(4, 8 + payload.length)));
  return output;
}

function png(data: Uint8Array, mode: MetadataMode, options: CleanOptions): CleanSuccess | CleanFailure {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (data.length < 12 || signature.some((value, index) => data[index] !== value)) return { ok: false, reason: "invalid" };
  const output = new Parts();
  output.add(data.subarray(0, 8));
  const findings: Finding[] = [];
  const keptBefore: [number, number][] = [];
  const keptAfter: [number, number][] = [];
  let at = 8;
  let sawEnd = false;
  while (at + 12 <= data.length) {
    const length = be32(data, at);
    const end = at + 12 + length;
    if (end > data.length) return { ok: false, reason: "invalid" };
    const type = ascii(data, at + 4, at + 8);
    const payload = data.subarray(at + 8, at + 8 + length);
    let remove = false;
    let replacement: Uint8Array | null = null;
    if (type === "caBX") {
      findings.push({ kind: "c2pa", offset: at, bytes: length });
      remove = mode !== "location" || AI_PATTERN.test(readText(payload));
    } else if (type === "eXIf") {
      const exif = parsedExif(payload);
      if (exif) {
        const kinds = exifKinds(exif.parsed);
        if (mode !== "location" || kinds.has("gps")) {
          if (mode === "location") {
            const gps = gpsSummary(exif.parsed);
            findings.push({ kind: "gps", offset: at, bytes: 0, detail: gpsDetail(gps) });
            findings.push({ kind: "other", offset: at, bytes: length, detail: "eXIf chunk" });
          } else addExifFindings(findings, exif.parsed, at, length);
          const tiff = tiffForMode(exif.parsed, mode, options);
          if (tiff) replacement = pngChunk("eXIf", new Uint8Array([...exif.prefix, ...tiff]));
          else remove = true;
        }
      } else if (mode !== "location") remove = true;
    } else if (["tEXt", "zTXt", "iTXt"].includes(type)) {
      const text = readText(payload);
      const keyword = text.split(/\0|\r|\n/u)[0].slice(0, 80);
      const ai = AI_PATTERN.test(text) || /AI-generated/iu.test(keyword);
      const location = LOCATION_PATTERN.test(text);
      findings.push({ kind: ai ? "ai-label" : location ? "location" : keyword.includes("XML") ? "xmp" : "comment", offset: at, bytes: length, detail: keyword });
      remove = mode === "location" ? keyword.includes("XML:com.adobe.xmp") && location : true;
    } else if (type === "tIME") {
      findings.push({ kind: "date", offset: at, bytes: length });
      remove = mode !== "location";
    }
    if (replacement) output.add(replacement);
    else if (remove) { /* Drop the full length + type + payload + CRC block. */ }
    else {
      const before = keptBefore;
      const start = output.size;
      output.add(data.subarray(at, end));
      before.push([at, end]);
      keptAfter.push([start, start + end - at]);
    }
    at = end;
    if (type === "IEND") { sawEnd = true; break; }
  }
  if (!sawEnd) return { ok: false, reason: "invalid" };
  if (at < data.length) {
    findings.push({ kind: "other", offset: at, bytes: data.length - at, detail: "data after PNG IEND" });
  }
  const result = output.finish();
  const before = fnv(keptBefore, data);
  const after = fnv(keptAfter, result);
  return {
    ok: true, format: "PNG", mime: "image/png", data: result, findings,
    removedBytes: data.length - result.length, clearedBytes: data.length - result.length,
    changed: result.length !== data.length || findings.length > 0,
    payloadBytes: keptBefore.reduce((sum, [start, end]) => sum + end - start, 0),
    payloadDigestBefore: before, payloadDigestAfter: after, payloadUnchanged: before === after,
  };
}

function riffChunk(type: string, payload: Uint8Array) {
  const output = new Uint8Array(8 + payload.length + (payload.length & 1));
  output.set(encoder.encode(type), 0);
  new DataView(output.buffer).setUint32(4, payload.length, true);
  output.set(payload, 8);
  return output;
}

function webp(data: Uint8Array, mode: MetadataMode, options: CleanOptions): CleanSuccess | CleanFailure {
  if (data.length < 12 || ascii(data, 0, 4) !== "RIFF" || ascii(data, 8, 12) !== "WEBP") return { ok: false, reason: "invalid" };
  const declared = le32(data, 4) + 8;
  if (declared > data.length || declared < 12) return { ok: false, reason: "invalid" };
  const output = new Parts();
  output.add(new Uint8Array(12));
  const findings: Finding[] = [];
  const keptBefore: [number, number][] = [];
  const keptAfter: [number, number][] = [];
  let at = 12;
  const rawChunks: { start: number; end: number; type: string; payload: Uint8Array }[] = [];
  while (at + 8 <= declared) {
    const type = ascii(data, at, at + 4);
    const length = le32(data, at + 4);
    const payloadStart = at + 8;
    const end = payloadStart + length + (length & 1);
    if (end > declared) return { ok: false, reason: "invalid" };
    rawChunks.push({ start: at, end, type, payload: data.subarray(payloadStart, payloadStart + length) });
    at = end;
  }
  if (at !== declared || !rawChunks.length) return { ok: false, reason: "invalid" };

  const retainedExif = (payload: Uint8Array) => {
    const exif = parsedExif(payload);
    if (!exif) return mode === "location";
    const kinds = exifKinds(exif.parsed);
    if (mode === "location" && !kinds.has("gps")) return true;
    return rewriteTiff(exif.parsed, mode === "location" ? "location" : "strip", options.preserveDates, options.preserveAuthorship) !== null;
  };

  for (const chunk of rawChunks) {
    const { start, end, type, payload } = chunk;
    let remove = false;
    let replacement: Uint8Array | null = null;
    if (type === "VP8X" && payload.length >= 10) {
      const nextFlags = payload[0];
      let flags = nextFlags;
      for (const candidate of rawChunks) {
        if (candidate.type === "EXIF" && !retainedExif(candidate.payload)) flags &= ~0x08;
        if (candidate.type === "XMP " && (mode !== "location" || LOCATION_PATTERN.test(readText(candidate.payload)))) flags &= ~0x04;
      }
      if (flags !== nextFlags) {
        const copy = payload.slice();
        copy[0] = flags;
        replacement = riffChunk("VP8X", copy);
      }
    } else if (type === "EXIF") {
      const exif = parsedExif(payload);
      if (exif) {
        const kinds = exifKinds(exif.parsed);
        if (mode !== "location" || kinds.has("gps")) {
          if (mode === "location") {
            const gps = gpsSummary(exif.parsed);
            findings.push({ kind: "gps", offset: start, bytes: 0, detail: gpsDetail(gps) });
            findings.push({ kind: "other", offset: start, bytes: payload.length, detail: "EXIF chunk" });
          } else addExifFindings(findings, exif.parsed, start, payload.length);
          const tiff = tiffForMode(exif.parsed, mode, options);
          if (tiff) replacement = riffChunk("EXIF", new Uint8Array([...exif.prefix, ...tiff]));
          else remove = true;
        }
      } else if (mode !== "location") remove = true;
    } else if (type === "XMP ") {
      const text = readText(payload);
      const ai = AI_PATTERN.test(text);
      const location = LOCATION_PATTERN.test(text);
      findings.push({ kind: ai ? "ai-label" : location ? "location" : "xmp", offset: start, bytes: payload.length });
      remove = mode === "ai" ? true : mode === "location" ? location : true;
    } else if (type === "C2PA" || type === "c2pa") {
      findings.push({ kind: "c2pa", offset: start, bytes: payload.length });
      remove = mode !== "location" || AI_PATTERN.test(readText(payload));
    }
    if (replacement) output.add(replacement);
    else if (remove) { /* No image chunk is decoded or rewritten. */ }
    else {
      const after = output.size;
      output.add(data.subarray(start, end));
      keptBefore.push([start, end]);
      keptAfter.push([after, after + end - start]);
    }
  }
  const result = output.finish();
  new DataView(result.buffer).setUint32(4, result.length - 8, true);
  const before = fnv(keptBefore, data);
  const after = fnv(keptAfter, result);
  return {
    ok: true, format: "WebP", mime: "image/webp", data: result, findings,
    removedBytes: data.length - result.length, clearedBytes: data.length - result.length,
    changed: result.length !== data.length || findings.length > 0,
    payloadBytes: keptBefore.reduce((sum, [start, end]) => sum + end - start, 0),
    payloadDigestBefore: before, payloadDigestAfter: after, payloadUnchanged: before === after,
  };
}

type Box = { start: number; size: number; type: string; header: number };

function boxes(data: Uint8Array, start: number, end: number, fullBox = false): Box[] | null {
  const output: Box[] = [];
  let at = start + (fullBox ? 4 : 0);
  while (at < end) {
    if (at + 8 > end) return null;
    let size = be32(data, at);
    const type = ascii(data, at + 4, at + 8);
    let header = 8;
    if (size === 1) {
      if (at + 16 > end) return null;
      const hi = be32(data, at + 8);
      const lo = be32(data, at + 12);
      if (hi) return null;
      size = lo;
      header = 16;
    } else if (size === 0) size = end - at;
    if (size < header || at + size > end) return null;
    output.push({ start: at, size, type, header });
    at += size;
  }
  return at === end ? output : null;
}

function freeBox(size: number) {
  const output = new Uint8Array(size);
  new DataView(output.buffer).setUint32(0, size);
  output.set(encoder.encode("free"), 4);
  return output;
}

function uuidKind(data: Uint8Array, box: Box) {
  const id = Array.from(data.subarray(box.start + box.header, box.start + box.header + 16))
    .map(byte => byte.toString(16).padStart(2, "0")).join("");
  if (id === "d8fec3d61b0e483c92975828877ec481") return "c2pa";
  if (id === "be7acfcb97a942e89c71999491e3afac") return "xmp";
  return "other";
}

function mp4(data: Uint8Array, mode: MetadataMode): CleanSuccess | CleanFailure {
  if (data.length < 12 || ascii(data, 4, 8) !== "ftyp") return { ok: false, reason: "invalid" };
  const ftypEnd = Math.min(data.length, be32(data, 0) || data.length);
  const ftyp = ascii(data, 8, ftypEnd).replace(/\0/gu, " ");
  if (/avif|avis|heic|heix|hevc|mif1|msf1/iu.test(ftyp)) return { ok: false, reason: "unsupported" };
  const quicktime = /qt  /u.test(ftyp);
  const format = quicktime ? "MOV" : /M4V/iu.test(ftyp) ? "M4V" : "MP4";
  const top = boxes(data, 0, data.length);
  if (!top) return { ok: false, reason: "invalid" };
  const output = new Parts();
  const findings: Finding[] = [];
  const mediaRanges: [number, number][] = [];

  const contentOf = (box: Box) => data.subarray(box.start + box.header, box.start + box.size);
  const locationIn = (box: Box) => /^(©xyz|loci|gps |GPS )$/u.test(box.type) || LOCATION_PATTERN.test(readText(contentOf(box)));
  const removeReason = (box: Box, uuid: string): FindingKind | null => {
    const text = readText(contentOf(box));
    const ai = AI_PATTERN.test(text);
    const location = locationIn(box);
    if (uuid === "c2pa" || ["c2pa", "jumbf", "jumb"].includes(box.type)) {
      return mode === "location" ? (location ? "location" : null) : "c2pa";
    }
    if (uuid === "xmp" || ["xml ", "XMP_"].includes(box.type)) {
      return mode === "location" ? (location ? "location" : null) : ai ? "ai-label" : "xmp";
    }
    if (["©xyz", "loci", "gps ", "GPS "].includes(box.type)) return "location";
    if (["udta", "meta"].includes(box.type)) {
      if (mode === "location") return location ? "location" : null;
      return ai ? "ai-label" : location ? "location" : "other";
    }
    return location && mode === "location" ? "location" : null;
  };
  const blocked = (box: Box, kind: FindingKind, detail = box.type) => {
    findings.push({ kind, offset: box.start, bytes: box.size - box.header, detail });
    return freeBox(box.size);
  };
  const rewriteContainer = (box: Box): Uint8Array => {
    const children = boxes(data, box.start + box.header, box.start + box.size);
    if (!children) return data.subarray(box.start, box.start + box.size);
    const inner = new Parts();
    for (const child of children) inner.add(rewriteBox(child));
    return concatBytes([data.subarray(box.start, box.start + box.header), inner.finish()]);
  };
  const rewriteUdta = (box: Box): Uint8Array => {
    const children = boxes(data, box.start + box.header, box.start + box.size);
    if (!children) {
      const kind = locationIn(box) ? "location" : mode === "location" ? null : removeReason(box, "");
      return kind ? blocked(box, kind) : data.subarray(box.start, box.start + box.size);
    }
    const inner = new Parts();
    for (const child of children) {
      const uuid = child.type === "uuid" ? uuidKind(data, child) : "";
      const kind = child.type === "udta" || child.type === "meta"
        ? removeReason(child, uuid)
        : ["uuid", "xml ", "XMP_", "c2pa", "jumbf", "jumb", "©xyz", "loci", "gps ", "GPS "].includes(child.type)
          ? removeReason(child, uuid) : null;
      inner.add(kind ? blocked(child, kind) : data.subarray(child.start, child.start + child.size));
    }
    return concatBytes([data.subarray(box.start, box.start + box.header), inner.finish()]);
  };
  const rewriteBox = (box: Box): Uint8Array => {
    if (box.type === "moov" || box.type === "trak") return rewriteContainer(box);
    if (box.type === "udta") return mode === "location" ? rewriteUdta(box) : blocked(box, removeReason(box, "") ?? "other");
    const uuid = box.type === "uuid" ? uuidKind(data, box) : "";
    const metadataType = ["uuid", "xml ", "XMP_", "meta", "c2pa", "jumbf", "jumb", "©xyz", "loci", "gps ", "GPS "].includes(box.type);
    const kind = metadataType ? removeReason(box, uuid) : null;
    if (kind) return blocked(box, kind);
    if (box.type === "mdat") mediaRanges.push([box.start, box.start + box.size]);
    return data.subarray(box.start, box.start + box.size);
  };

  for (const box of top) output.add(rewriteBox(box));
  const result = output.finish();
  if (result.length !== data.length || !mediaRanges.length) return { ok: false, reason: "invalid" };
  const before = fnv(mediaRanges, data);
  const after = fnv(mediaRanges, result);
  const cleared = findings.reduce((sum, item) => sum + item.bytes, 0);
  return {
    ok: true, format, mime: format === "MOV" ? "video/quicktime" : "video/mp4", data: result, findings,
    removedBytes: 0, clearedBytes: cleared, changed: findings.length > 0,
    payloadBytes: mediaRanges.reduce((sum, [start, end]) => sum + end - start, 0),
    payloadDigestBefore: before, payloadDigestAfter: after, payloadUnchanged: before === after,
  };
}

export function cleanMetadata(data: Uint8Array, mode: MetadataMode, options: CleanOptions): CleanResult {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return jpeg(data, mode, options);
  if (data.length >= 8 && data[0] === 137 && data[1] === 80 && data[2] === 78 && data[3] === 71) return png(data, mode, options);
  if (data.length >= 12 && ascii(data, 0, 4) === "RIFF" && ascii(data, 8, 12) === "WEBP") return webp(data, mode, options);
  if (data.length >= 12 && ascii(data, 4, 8) === "ftyp") return mp4(data, mode);
  return { ok: false, reason: "unsupported" };
}


