import { describe, expect, it, vi } from "vitest";
import { FALLBACK_MYR_TO_SGD, FX_KEY, fallbackQuote, isFresh, loadFx, quoteFromCache, rateFromApi } from "./fx";

describe("fx", () => {
  it("reads a saved rate and ignores junk", () => {
    const now = Date.parse("2026-12-11T00:00:00Z");
    const quote = quoteFromCache(JSON.stringify({ myrToSgd: 0.305, fetchedAt: now - 60_000 }));
    expect(quote?.myrToSgd).toBe(0.305);
    expect(quote?.source).toBe("saved");
    expect(isFresh(quote ?? fallbackQuote(), now)).toBe(true);
    expect(quoteFromCache("{")).toBeNull();
    expect(quoteFromCache(JSON.stringify({ myrToSgd: 4, fetchedAt: now }))).toBeNull();
  });

  it("pulls SGD out of the exchange payload", () => {
    expect(rateFromApi({ rates: { SGD: 0.302 } })).toBe(0.302);
    expect(rateFromApi({ rates: { USD: 0.23 } })).toBeNull();
    expect(rateFromApi(null)).toBeNull();
  });

  it("uses the offline rate when the network fails and nothing is saved", async () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    const quote = await loadFx(Date.parse("2026-12-11T00:00:00Z"));
    expect(quote).toEqual({ myrToSgd: FALLBACK_MYR_TO_SGD, source: "offline", fetchedAt: null });
    vi.unstubAllGlobals();
  });

  it("saves a live rate and then reuses it for a day", async () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ rates: { SGD: 0.304 } }) }));
    vi.stubGlobal("fetch", fetchMock);
    const now = Date.parse("2026-12-11T00:00:00Z");
    const live = await loadFx(now);
    expect(live.source).toBe("live");
    expect(live.myrToSgd).toBe(0.304);
    expect(store.has(FX_KEY)).toBe(true);
    const saved = await loadFx(now + 60_000);
    expect(saved.source).toBe("saved");
    expect(saved.myrToSgd).toBe(0.304);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
