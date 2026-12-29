const TYPE_SIZES = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4] as const;

export type TiffEndian = "little" | "big";

export type TiffEntry = {
  tag: number;
  type: number;
  count: number;
  data: Uint8Array;
  field: Uint8Array;
};

export type TiffIfd = {
  offset: number;
  entries: TiffEntry[];
};

export type ParsedTiff = {
  endian: TiffEndian;
  ifd0: TiffIfd;
  exif: TiffIfd | null;
  gps: TiffIfd | null;
};

function u16(bytes: Uint8Array, offset: number, endian: TiffEndian) {
  return endian === "little" ? bytes[offset] | (bytes[offset + 1] << 8) : (bytes[offset] << 8) | bytes[offset + 1];
}

function u32(bytes: Uint8Array, offset: number, endian: TiffEndian) {
  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 4);
  return view.getUint32(0, endian === "little");
}

function put16(bytes: Uint8Array, offset: number, value: number, endian: TiffEndian) {
  if (endian === "little") {
    bytes[offset] = value & 255;
    bytes[offset + 1] = value >>> 8;
  } else {
    bytes[offset] = value >>> 8;
    bytes[offset + 1] = value & 255;
  }
}

function put32(bytes: Uint8Array, offset: number, value: number, endian: TiffEndian) {
  if (endian === "little") {
    bytes[offset] = value & 255;
    bytes[offset + 1] = (value >>> 8) & 255;
    bytes[offset + 2] = (value >>> 16) & 255;
    bytes[offset + 3] = value >>> 24;
  } else {
    bytes[offset] = value >>> 24;
    bytes[offset + 1] = (value >>> 16) & 255;
    bytes[offset + 2] = (value >>> 8) & 255;
    bytes[offset + 3] = value & 255;
  }
}

function packed32(value: number, endian: TiffEndian) {
  const bytes = new Uint8Array(4);
  put32(bytes, 0, value, endian);
  return bytes;
}

function parseIfd(bytes: Uint8Array, offset: number, endian: TiffEndian): TiffIfd | null {
  if (offset < 8 || offset + 2 > bytes.length) return null;
  const count = u16(bytes, offset, endian);
  if (count > 4096 || offset + 2 + count * 12 + 4 > bytes.length) return null;
  const entries: TiffEntry[] = [];
  for (let index = 0; index < count; index += 1) {
    const at = offset + 2 + index * 12;
    const tag = u16(bytes, at, endian);
    const type = u16(bytes, at + 2, endian);
    const amount = u32(bytes, at + 4, endian);
    const unit = TYPE_SIZES[type] ?? 0;
    const length = unit * amount;
    if (!unit || amount > 10_000_000 || !Number.isSafeInteger(length)) continue;
    const field = bytes.slice(at + 8, at + 12);
    let data: Uint8Array;
    if (length <= 4) {
      data = field.slice(0, length);
    } else {
      const valueOffset = u32(bytes, at + 8, endian);
      if (valueOffset + length > bytes.length) continue;
      data = bytes.subarray(valueOffset, valueOffset + length);
    }
    entries.push({ tag, type, count: amount, data, field });
  }
  return { offset, entries };
}

export function parseTiff(bytes: Uint8Array): ParsedTiff | null {
  if (bytes.length < 10) return null;
  const endian: TiffEndian | null =
    bytes[0] === 0x49 && bytes[1] === 0x49 ? "little" :
    bytes[0] === 0x4d && bytes[1] === 0x4d ? "big" : null;
  if (!endian || u16(bytes, 2, endian) !== 42) return null;
  const ifd0 = parseIfd(bytes, u32(bytes, 4, endian), endian);
  if (!ifd0) return null;
  const exifPointer = ifd0.entries.find(entry => entry.tag === 0x8769);
  const gpsPointer = ifd0.entries.find(entry => entry.tag === 0x8825);
  const exif = exifPointer ? parseIfd(bytes, u32(exifPointer.data, 0, endian), endian) : null;
  const gps = gpsPointer ? parseIfd(bytes, u32(gpsPointer.data, 0, endian), endian) : null;
  return { endian, ifd0, exif, gps };
}

export function tiffString(entry: TiffEntry, endian: TiffEndian) {
  if (entry.type === 2) {
    return new TextDecoder().decode(entry.data).replace(/\0+$/u, "").trim();
  }
  if (entry.type === 7) {
    return new TextDecoder().decode(entry.data.subarray(0, 2048)).replace(/\0+$/u, "").trim();
  }
  if ([3, 4, 8, 9].includes(entry.type)) {
    const values: number[] = [];
    const unit = TYPE_SIZES[entry.type];
    for (let at = 0; at + unit <= entry.data.length && values.length < 8; at += unit) {
      values.push(entry.type === 3 ? u16(entry.data, at, endian) :
        entry.type === 8 ? new DataView(entry.data.buffer, entry.data.byteOffset + at, 2).getInt16(0, endian === "little") :
        u32(entry.data, at, endian));
    }
    return values.join(", ");
  }
  return "";
}

function rational(entry: TiffEntry, index: number, endian: TiffEndian) {
  const at = index * 8;
  if (at + 8 > entry.data.length) return null;
  const top = u32(entry.data, at, endian);
  const bottom = u32(entry.data, at + 4, endian);
  return bottom ? top / bottom : null;
}

function degrees(entry: TiffEntry | undefined, endian: TiffEndian, negative: boolean) {
  if (!entry) return null;
  const parts = [rational(entry, 0, endian), rational(entry, 1, endian), rational(entry, 2, endian)];
  if (parts.every(part => part === null)) return null;
  const value = (parts[0] ?? 0) + (parts[1] ?? 0) / 60 + (parts[2] ?? 0) / 3600;
  return negative ? -value : value;
}

export type GpsSummary = {
  latitude: number;
  longitude: number;
  altitude: number | null;
  direction: number | null;
  timestamp: string | null;
};

export function gpsSummary(tiff: ParsedTiff): GpsSummary | null {
  if (!tiff.gps) return null;
  const map = new Map(tiff.gps.entries.map(entry => [entry.tag, entry]));
  const text = (tag: number) => {
    const entry = map.get(tag);
    return entry ? tiffString(entry, tiff.endian) : "";
  };
  const latitude = degrees(map.get(2), tiff.endian, /^S/i.test(text(1)));
  const longitude = degrees(map.get(4), tiff.endian, /^W/i.test(text(3)));
  if (latitude === null || longitude === null) return null;
  const altitudeValue = map.get(6) ? rational(map.get(6)!, 0, tiff.endian) : null;
  const direction = map.get(17) ? rational(map.get(17)!, 0, tiff.endian) : null;
  const stamp = [text(29), [text(7), text(8), text(9)].filter(Boolean).join(":")].filter(Boolean).join(" ");
  return {
    latitude,
    longitude,
    altitude: altitudeValue === null ? null : text(5) === "1" ? -altitudeValue : altitudeValue,
    direction,
    timestamp: stamp || null,
  };
}

const DATES = new Set([0x0132, 0x9003, 0x9004, 0x9010, 0x9011, 0x9012, 0x9290, 0x9291, 0x9292]);
const AUTHORS = new Set([0x010e, 0x013b, 0x8298, 0x9c9d, 0x9c9e, 0x9c9f]);
const DEVICE = new Set([
  0x010f, 0x0110, 0x0131, 0x0132, 0x013b, 0x8298, 0x013c, 0x927c,
  0xa430, 0xa431, 0xa432, 0xa433, 0xa434, 0xa435, 0xa002, 0xa003,
]);
const SAFE = new Set([
  0x0100, 0x0101, 0x0102, 0x0103, 0x0106, 0x0112, 0x0115, 0x0116,
  0x011a, 0x011b, 0x0128, 0x0213, 0x9101, 0x9102, 0xa001, 0xa002, 0xa003,
  0x9000, 0x9003, 0x9101, 0x9102, 0x9214, 0x9c9b,
]);
const POINTERS = new Set([0x0111, 0x0117, 0x014a, 0x0201, 0x0202, 0x8769, 0x8825, 0x8773, 0xa005]);

export function exifKinds(tiff: ParsedTiff) {
  const kinds = new Set<"gps" | "device" | "date" | "author" | "other" | "ai">();
  const entries = [...tiff.ifd0.entries, ...(tiff.exif?.entries ?? [])];
  const allText = entries.map(entry => tiffString(entry, tiff.endian)).join("\n");
  if (tiff.gps?.entries.length) kinds.add("gps");
  if (entries.some(entry => DEVICE.has(entry.tag))) kinds.add("device");
  if (entries.some(entry => DATES.has(entry.tag))) kinds.add("date");
  if (entries.some(entry => AUTHORS.has(entry.tag))) kinds.add("author");
  if (/c2pa|trainedAlgorithmicMedia|AI[-_ ]generated|generative AI/iu.test(allText)) kinds.add("ai");
  if (entries.some(entry => !SAFE.has(entry.tag) && !DATES.has(entry.tag) && !AUTHORS.has(entry.tag) && !DEVICE.has(entry.tag))) {
    kinds.add("other");
  }
  return kinds;
}

export function exifDetails(tiff: ParsedTiff) {
  const details: string[] = [];
  const entries = [...tiff.ifd0.entries, ...(tiff.exif?.entries ?? [])];
  const named: [number, string][] = [[0x010f, "Make"], [0x0110, "Model"], [0x0131, "Software"], [0xa434, "Lens"]];
  for (const [tag, name] of named) {
    const value = entries.find(entry => entry.tag === tag);
    if (value) {
      const text = tiffString(value, tiff.endian).replace(/[\u0000-\u001f]/gu, " ").trim();
      if (text) details.push(`${name}: ${text.slice(0, 100)}`);
    }
  }
  return details;
}

type BuiltEntry = {
  tag: number;
  type: number;
  count: number;
  data: Uint8Array;
  field: Uint8Array;
};

function keepEntry(tag: number, scope: "strip" | "location", preserveDates: boolean, preserveAuthorship: boolean) {
  if (scope === "location") return !POINTERS.has(tag);
  return SAFE.has(tag) || (preserveDates && DATES.has(tag)) || (preserveAuthorship && AUTHORS.has(tag));
}

function makeEntries(entries: TiffEntry[], scope: "strip" | "location", preserveDates: boolean, preserveAuthorship: boolean) {
  return entries
    .filter(entry => keepEntry(entry.tag, scope, preserveDates, preserveAuthorship))
    .filter(entry => entry.data.length > 0)
    .map<BuiltEntry>(entry => ({
      tag: entry.tag,
      type: entry.type,
      count: entry.count,
      data: entry.data,
      field: entry.field,
    }));
}

function ifdSize(entries: BuiltEntry[]) {
  return 2 + entries.length * 12 + 4;
}

function externalSize(entries: BuiltEntry[]) {
  return entries.reduce((sum, entry) => sum + (entry.data.length > 4 ? entry.data.length : 0), 0);
}

function writeIfd(
  output: Uint8Array,
  offset: number,
  entries: BuiltEntry[],
  externalStart: number,
  endian: TiffEndian,
) {
  put16(output, offset, entries.length, endian);
  let external = externalStart;
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    const at = offset + 2 + index * 12;
    put16(output, at, entry.tag, endian);
    put16(output, at + 2, entry.type, endian);
    put32(output, at + 4, entry.count, endian);
    if (entry.data.length <= 4) {
      output.set(entry.field, at + 8);
    } else {
      put32(output, at + 8, external, endian);
      output.set(entry.data, external);
      external += entry.data.length;
    }
  }
  put32(output, offset + 2 + entries.length * 12, 0, endian);
}

/** Rebuilds only standalone, display-safe values. All original offsets are discarded. */
export function rewriteTiff(
  tiff: ParsedTiff,
  scope: "strip" | "location",
  preserveDates: boolean,
  preserveAuthorship: boolean,
): Uint8Array | null {
  const ifd0 = makeEntries(tiff.ifd0.entries, scope, preserveDates, preserveAuthorship);
  const exif = tiff.exif ? makeEntries(tiff.exif.entries, scope, preserveDates, preserveAuthorship) : [];
  if (exif.length) {
    ifd0.push({
      tag: 0x8769,
      type: 4,
      count: 1,
      data: packed32(0, tiff.endian),
      field: packed32(0, tiff.endian),
    });
  }
  if (!ifd0.length) return null;

  const ifd0Start = 8;
  const ifd0Length = ifdSize(ifd0);
  const external0Start = ifd0Start + ifd0Length;
  const external0Length = externalSize(ifd0);
  const exifStart = (external0Start + external0Length + 1) & ~1;
  const exifLength = exif.length ? ifdSize(exif) : 0;
  const externalExifStart = exifStart + exifLength;
  const total = (externalExifStart + externalSize(exif) + 3) & ~3;
  const output = new Uint8Array(total);

  output.set(tiff.endian === "little" ? [0x49, 0x49] : [0x4d, 0x4d], 0);
  put16(output, 2, 42, tiff.endian);
  put32(output, 4, ifd0Start, tiff.endian);
  const exifPointer = ifd0.find(entry => entry.tag === 0x8769);
  if (exifPointer) {
    exifPointer.field = packed32(exifStart, tiff.endian);
    exifPointer.data = packed32(exifStart, tiff.endian);
  }
  writeIfd(output, ifd0Start, ifd0, external0Start, tiff.endian);
  if (exif.length) writeIfd(output, exifStart, exif, externalExifStart, tiff.endian);
  return output;
}
