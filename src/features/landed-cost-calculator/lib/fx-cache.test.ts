import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadFx } from "./fx-cache";

const today = "2026-11-29";

describe("loadFx", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: { getItem: () => null, setItem: () => {} } });
  });

  it("fetches rates from the same-origin file", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        meta: { updatedAt: "2026-11-29" },
        rates: { CNY: 1, USD: 7.2, EUR: 7.8, GBP: 9, JPY: 0.05, KRW: 0.005, HKD: 0.92 },
      }),
    });
    const result = await loadFx({ today, fetchMock });
    expect(result.source).toBe("network");
    expect(result.rates!.USD).toBe(7.2);
    expect(fetchMock).toHaveBeenCalledWith("/data/fx-rates.json");
  });

  it("falls back to bundled rates when the network fails", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("offline"));
    const result = await loadFx({ today, fetchMock });
    expect(result.source).toBe("fallback");
    expect(result.rates!.CNY).toBe(1);
    expect(result.rates!.USD).toBeGreaterThan(0);
  });

  it("rejects empty or invalid payloads", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ rates: { CNY: 1 } }),
    });
    const result = await loadFx({ today, fetchMock });
    expect(result.source).toBe("fallback");
  });
});
