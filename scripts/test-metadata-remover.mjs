import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanMetadata } from "../src/features/metadata-remover/lib/engine.ts";

const enc = new TextEncoder();

function concat(...parts) {
  const size = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    output.set(part, at);
    at += part.length;
  }
  return output;
}

function u16(value) {
  return Uint8Array.of(value & 255, value >>> 8);
}

function u32(value) {
  return Uint8Array.of(value & 255, (value >>> 8) & 255, (value >>> 16) & 255, value >>> 24);
}

function ifdEntry(tag, type, count, value) {
  return concat(u16(tag), u16(type), u32(count), value);
}

function testTiff() {
  const make = enc.encode("HiddenCam\0");
  const model = enc.encode("Phone X\0");
  const date = enc.encode("2024:01:02 03:04:05\0");
  const ifd0Size = 2 + 5 * 12 + 4;
  const makeAt = 8 + ifd0Size;
  const modelAt = makeAt + make.length;
  const dateAt = modelAt + model.length;
  const gpsAt = dateAt + date.length;
  const gpsSize = 2 + 4 * 12 + 4;
  const latAt = gpsAt + gpsSize;
  const lonAt = latAt + 24;
  const ifd0 = concat(
    u16(5),
    ifdEntry(0x010f, 2, make.length, u32(makeAt)),
    ifdEntry(0x0110, 2, model.length, u32(modelAt)),
    ifdEntry(0x0112, 3, 1, concat(u16(6), u16(0))),
    ifdEntry(0x0132, 2, date.length, u32(dateAt)),
    ifdEntry(0x8825, 4, 1, u32(gpsAt)),
    u32(0),
  );
  const rational = values => concat(...values.flatMap(([top, bottom]) => [u32(top), u32(bottom)]));
  const gps = concat(
    u16(4),
    ifdEntry(0x0001, 2, 2, concat(enc.encode("N"), Uint8Array.of(0, 0, 0))),
    ifdEntry(0x0002, 5, 3, u32(latAt)),
    ifdEntry(0x0003, 2, 2, concat(enc.encode("E"), Uint8Array.of(0, 0, 0))),
    ifdEntry(0x0004, 5, 3, u32(lonAt)),
    u32(0),
  );
  return concat(
    enc.encode("II"), u16(42), u32(8), ifd0, make, model, date, gps,
    rational([[31, 1], [13, 1], [0, 1]]),
    rational([[121, 1], [28, 1], [0, 1]]),
  );
}

function segment(marker, payload) {
  const length = payload.length + 2;
  return concat(Uint8Array.of(0xff, marker, length >>> 8, length & 255), payload);
}

function makeJpeg() {
  const exif = segment(0xe1, concat(enc.encode("Exif\0\0"), testTiff()));
  const xmp = segment(0xe1, enc.encode("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta><c2pa>trainedAlgorithmicMedia</c2pa><exif:GPSLatitude>31,13N</exif:GPSLatitude></x:xmpmeta>"));
  const c2pa = segment(0xeb, enc.encode("JP\0\0jumbc2pa content credentials"));
  const image = Uint8Array.of(0xff, 0xda, 0, 4, 1, 0, 0, 0x12, 0x34, 0xff, 0xd9);
  return concat(Uint8Array.of(0xff, 0xd8), exif, xmp, c2pa, image);
}

test("JPEG cleanup keeps orientation and scan bytes while removing EXIF, GPS, XMP and C2PA", () => {
  const original = makeJpeg();
  const result = cleanMetadata(original, "all", { preserveDates: false, preserveAuthorship: false });
  assert.equal(result.ok, true);
  assert.equal(result.payloadUnchanged, true);
  assert.ok(result.removedBytes > 0);
  assert.equal(result.findings.filter(item => item.kind === "c2pa").length, 1);
  const output = new TextDecoder("latin1").decode(result.data);
  assert(!output.includes("HiddenCam"));
  assert(!output.includes("Phone X"));
  assert(!output.includes("c2pa content credentials"));
  assert(output.includes("Exif\0\0"));
  assert.deepEqual(result.data.slice(-11), original.slice(-11));
  const again = cleanMetadata(result.data, "all", { preserveDates: false, preserveAuthorship: false });
  assert.equal(again.ok, true);
  assert.equal(again.findings.length, 0);
});

test("location mode removes GPS and location XMP but keeps camera fields", () => {
  const result = cleanMetadata(makeJpeg(), "location", { preserveDates: true, preserveAuthorship: true });
  assert.equal(result.ok, true);
  const output = new TextDecoder("latin1").decode(result.data);
  assert(!output.includes("GPSLatitude"));
  assert(result.findings.some(item => item.detail?.includes("31.216667")));
  assert(output.includes("HiddenCam"));
  assert(output.includes("2024:01:02"));
  assert(output.includes("jumbc2pa"));
  assert.equal(result.payloadUnchanged, true);
});

function pngChunk(type, payload) {
  const size = new Uint8Array(4);
  new DataView(size.buffer).setUint32(0, payload.length);
  return concat(size, enc.encode(type), payload, Uint8Array.of(0, 0, 0, 0));
}

test("PNG cleanup removes text and C2PA chunks without touching IDAT", () => {
  const idat = Uint8Array.of(1, 2, 3, 4, 5, 6, 7);
  const original = concat(
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    pngChunk("IHDR", new Uint8Array(13)),
    pngChunk("iTXt", enc.encode("XML:com.adobe.xmp\0\0\0\0\0GPSLatitude trainedAlgorithmicMedia")),
    pngChunk("caBX", enc.encode("c2pa")),
    pngChunk("IDAT", idat),
    pngChunk("IEND", new Uint8Array()),
  );
  const result = cleanMetadata(original, "ai", { preserveDates: false, preserveAuthorship: false });
  assert.equal(result.ok, true);
  assert.equal(result.payloadUnchanged, true);
  const output = new TextDecoder("latin1").decode(result.data);
  assert(output.includes("IDAT"));
  assert(!output.includes("GPSLatitude"));
  assert(!output.includes("caBX"));
  assert.deepEqual(result.data.slice(result.data.indexOf(1), result.data.indexOf(1) + 7), idat);
});

function riffChunk(type, payload) {
  return concat(enc.encode(type), u32(payload.length), payload, payload.length & 1 ? Uint8Array.of(0) : new Uint8Array());
}

function makeWebp() {
  const vp8x = new Uint8Array(10);
  vp8x[0] = 0x0c;
  const tiff = testTiff();
  return (() => {
    const body = concat(enc.encode("WEBP"), riffChunk("VP8X", vp8x), riffChunk("VP8 ", Uint8Array.of(9, 8, 7, 6)), riffChunk("EXIF", tiff), riffChunk("XMP ", enc.encode("GPSLatitude")));
    return concat(enc.encode("RIFF"), u32(body.length), body);
  })();
}

test("WebP cleanup clears EXIF/XMP flags and keeps VP8 bytes", () => {
  const result = cleanMetadata(makeWebp(), "location", { preserveDates: true, preserveAuthorship: true });
  assert.equal(result.ok, true);
  assert.equal(result.payloadUnchanged, true);
  const output = new TextDecoder("latin1").decode(result.data);
  assert(output.includes("VP8 "));
  assert(!output.includes("GPSLatitude"));
  assert(output.includes("HiddenCam"));
  assert.equal(result.data[20] & 0x0c, 0x08);
});

function be32(value) {
  return Uint8Array.of(value >>> 24, (value >>> 16) & 255, (value >>> 8) & 255, value & 255);
}

function box(type, payload) {
  return concat(be32(payload.length + 8), enc.encode(type), payload);
}

test("MP4 cleanup overwrites metadata boxes in place and leaves mdat identical", () => {
  const ftyp = box("ftyp", enc.encode("isom\0\0\0\0isom"));
  const location = box("©xyz", enc.encode("+31.2167+121.4667/"));
  const udta = box("udta", location);
  const moov = box("moov", box("trak", udta));
  const media = Uint8Array.of(0, 1, 2, 3, 4, 5, 6, 7, 8, 9);
  const mdat = box("mdat", media);
  const original = concat(ftyp, moov, mdat);
  const result = cleanMetadata(original, "location", { preserveDates: true, preserveAuthorship: true });
  assert.equal(result.ok, true);
  assert.equal(result.data.length, original.length);
  assert.equal(result.payloadUnchanged, true);
  const output = new TextDecoder("latin1").decode(result.data);
  assert(!output.includes("©xyz"));
  assert(output.includes("free"));
  assert.deepEqual(result.data.slice(-media.length), media);
});

test("unsupported and truncated data never produce a damaged output", () => {
  assert.deepEqual(cleanMetadata(enc.encode("GIF89a"), "all", { preserveDates: false, preserveAuthorship: false }), { ok: false, reason: "unsupported" });
  assert.deepEqual(cleanMetadata(Uint8Array.of(0xff, 0xd8, 0xff, 0xe1, 0, 20), "all", { preserveDates: false, preserveAuthorship: false }), { ok: false, reason: "invalid" });
});


