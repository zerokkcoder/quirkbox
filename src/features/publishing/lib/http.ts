import "server-only";

export class PublishHttpError extends Error {
  code: string;
  status?: number;
  retryable: boolean;

  constructor(message: string, options: { code?: string; status?: number; retryable?: boolean } = {}) {
    super(message);
    this.name = "PublishHttpError";
    this.code = options.code ?? "publish_failed";
    this.status = options.status;
    this.retryable = options.retryable ?? false;
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function requestJson<T>(
  url: string,
  init: RequestInit = {},
  options: { retries?: number; timeoutMs?: number } = {}
): Promise<T> {
  const retries = options.retries ?? 2;
  const timeoutMs = options.timeoutMs ?? 15_000;
  let lastError: PublishHttpError | null = null;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
      const text = await response.text();
      let data: unknown = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = null;
      }
      if (!response.ok) {
        const detail = text.slice(0, 300) || response.statusText;
        throw new PublishHttpError(detail, {
          code: "http_error",
          status: response.status,
          retryable: response.status === 429 || response.status >= 500,
        });
      }
      return (data ?? {}) as T;
    } catch (error) {
      lastError =
        error instanceof PublishHttpError
          ? error
          : new PublishHttpError(error instanceof Error ? error.message : "Network error", {
              code: "network_error",
              retryable: true,
            });
      if (!lastError.retryable || attempt === retries) break;
      await sleep(300 * 2 ** attempt);
    }
  }

  throw lastError ?? new PublishHttpError("Publish request failed");
}

export function publishErrorMessage(error: unknown) {
  if (error instanceof PublishHttpError) return error.message;
  return error instanceof Error ? error.message : "未知错误";
}
