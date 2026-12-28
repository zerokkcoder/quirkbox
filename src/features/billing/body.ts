export function billingOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const allowed = process.env.NODE_ENV === "production"
    ? ["https://starrudder.cc"] : ["http://localhost:4000", "http://127.0.0.1:4000"];
  return origin && allowed.includes(origin) && new URL(origin).host === request.headers.get("host") ? origin : null;
}

export async function readBody(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(Buffer.concat(chunks));
}
