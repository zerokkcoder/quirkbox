const json = JSON as JSON & {
  rawJSON?: (source: string) => object;
  isRawJSON?: (value: unknown) => boolean;
};

export function isRawNumber(value: unknown) {
  return json.isRawJSON?.(value) ?? false;
}

export const precisionError = "Cannot preserve this number in this browser. Use a newer browser or quote the number.";

export function parseJson(input: string): unknown {
  return JSON.parse(input, (_key, value: unknown, context?: { source?: string }) => {
    if (typeof value !== "number") return value;
    const source = context?.source;
    if (source && source === String(value)) return value;
    if (source && json.rawJSON && json.isRawJSON) return json.rawJSON(source);
    if (Math.abs(value) > Number.MAX_SAFE_INTEGER) throw new Error(precisionError);
    return value;
  });
}
