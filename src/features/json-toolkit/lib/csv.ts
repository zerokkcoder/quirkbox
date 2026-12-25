import { isRawNumber, parseJson } from "./parse.ts";
import { delimiterChar, type DelimiterId } from "./types.ts";

export type ConversionResult = { ok: true; text: string } | { ok: false; message: string };

function cellValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function encodeCell(input: unknown, spreadsheetSafe: boolean): string {
  let value = cellValue(input);
  if (spreadsheetSafe && (
    (typeof input === "string" && /^\s*(?:[=+@＝＋－＠\t\r\n]|-)/u.test(value)) ||
    /^\s*[+-]?\d{16,}/.test(value)
  )) value = "'" + value;
  const needsQuotes =
    value === "" ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r") ||
    value.includes(",") ||
    value.includes("\t");
  return needsQuotes ? `"${value.replace(/"/g, '""')}"` : value;
}

export function jsonToDelimited(jsonText: string, delimiterId: DelimiterId, spreadsheetSafe = true): ConversionResult {
  let value: unknown;
  try {
    value = parseJson(jsonText.replace(/^\uFEFF/, ""));
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }

  const rows = Array.isArray(value) ? value : [value];
  if (rows.some((row) => row === null || typeof row !== "object" || Array.isArray(row) || isRawNumber(row))) {
    return { ok: false, message: "invalidRows" };
  }

  const delimiter = delimiterChar(delimiterId);
  const headers: string[] = [];
  for (const row of rows) {
    for (const key of Object.keys(row as Record<string, unknown>)) {
      if (!headers.includes(key)) headers.push(key);
    }
  }

  if (!headers.length) return { ok: false, message: "invalidRows" };
  const encoded = headers.map((header) => encodeCell(header, spreadsheetSafe));
  if (new Set(encoded).size !== headers.length) return { ok: false, message: "duplicateHeaders" };
  const lines = [encoded.join(delimiter)];
  for (const row of rows) {
    const record = row as Record<string, unknown>;
    lines.push(headers.map((header) =>
      encodeCell(Object.hasOwn(record, header) ? record[header] : "", spreadsheetSafe)
    ).join(delimiter));
  }

  return { ok: true, text: lines.join("\n") };
}

/** RFC 4180-style scanner: quoted cells, doubled quotes and embedded newlines. */
function parseRows(text: string, delimiter: string): string[][] | null {
  const normalized = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  let closed = false;

  for (let index = 0; index < normalized.length; index += 1) {
    const char = normalized[index];

    if (inQuotes) {
      if (char === '"' && normalized[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        inQuotes = false;
        closed = true;
      } else {
        cell += char;
      }
      continue;
    }

    if (char === '"') {
      if (cell || closed) return null;
      inQuotes = true;
    } else if (char === delimiter || char === "\r" || char === "\n") {
      row.push(cell);
      cell = "";
      closed = false;
      if (char === delimiter) continue;
      if (char === "\r" && normalized[index + 1] === "\n") index += 1;
      rows.push(row);
      row = [];
    } else {
      if (closed) return null;
      cell += char;
    }
  }

  if (inQuotes) return null;
  if (closed || cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

export function delimitedToJson(text: string, delimiterId: DelimiterId): ConversionResult {
  const rows = parseRows(text, delimiterChar(delimiterId));
  if (!rows) return { ok: false, message: "invalidQuotes" };
  if (rows.length === 0) return { ok: true, text: "[]" };

  const [headers, ...dataRows] = rows;
  if (new Set(headers).size !== headers.length) return { ok: false, message: "duplicateHeaders" };
  if (dataRows.some((row) => row.length > headers.length)) return { ok: false, message: "extraCells" };
  const objects = dataRows.map((row) => {
    const record: Record<string, string> = Object.create(null);
    headers.forEach((header, index) => {
      record[header] = row[index] ?? "";
    });
    return record;
  });

  return { ok: true, text: JSON.stringify(objects, null, 2) };
}
