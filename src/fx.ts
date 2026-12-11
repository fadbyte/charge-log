/** 1 Malaysian ringgit in Singapore dollars, when the live rate can't be reached. */
export const FALLBACK_MYR_TO_SGD = 0.31;

export const FX_KEY = "charge-log.fx.myr-sgd";

const DAY_MS = 24 * 60 * 60 * 1000;
const FX_URL = "https://open.er-api.com/v6/latest/MYR";

export interface FxQuote {
  myrToSgd: number;
  source: "live" | "saved" | "offline";
  fetchedAt: number | null;
}

function plausible(rate: number): boolean {
  return Number.isFinite(rate) && rate >= 0.05 && rate <= 1.5;
}

export function quoteFromCache(raw: string | null): FxQuote | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { myrToSgd?: unknown; fetchedAt?: unknown };
    if (typeof parsed.myrToSgd !== "number" || !plausible(parsed.myrToSgd)) return null;
    if (typeof parsed.fetchedAt !== "number" || !Number.isFinite(parsed.fetchedAt)) return null;
    return { myrToSgd: parsed.myrToSgd, source: "saved", fetchedAt: parsed.fetchedAt };
  } catch {
    return null;
  }
}

export function fallbackQuote(): FxQuote {
  return { myrToSgd: FALLBACK_MYR_TO_SGD, source: "offline", fetchedAt: null };
}

export function isFresh(quote: FxQuote, now = Date.now()): boolean {
  return quote.fetchedAt != null && now - quote.fetchedAt < DAY_MS;
}

export function rateFromApi(body: unknown): number | null {
  if (!body || typeof body !== "object") return null;
  const rate = (body as { rates?: { SGD?: unknown } }).rates?.SGD;
  if (typeof rate !== "number" || !plausible(rate)) return null;
  return rate;
}

function readStorage(): FxQuote {
  try {
    if (typeof localStorage === "undefined") return fallbackQuote();
    return quoteFromCache(localStorage.getItem(FX_KEY)) ?? fallbackQuote();
  } catch {
    return fallbackQuote();
  }
}

function writeStorage(quote: FxQuote): void {
  if (quote.fetchedAt == null) return;
  try {
    localStorage.setItem(FX_KEY, JSON.stringify({ myrToSgd: quote.myrToSgd, fetchedAt: quote.fetchedAt }));
  } catch {
    /* Private mode can reject the write. The in-memory quote still works. */
  }
}

export function readCachedFx(): FxQuote {
  return readStorage();
}

/** Live MYR→SGD rate, a saved rate under 24 hours old, or the offline fallback. */
export async function loadFx(now = Date.now()): Promise<FxQuote> {
  const cached = readStorage();
  if (isFresh(cached, now)) return cached;
  try {
    const response = await fetch(FX_URL);
    if (!response.ok) return cached;
    const rate = rateFromApi(await response.json());
    if (rate == null) return cached;
    const next: FxQuote = { myrToSgd: rate, source: "live", fetchedAt: now };
    writeStorage(next);
    return next;
  } catch {
    return cached;
  }
}

export function fxNote(quote: FxQuote): string {
  const price = quote.myrToSgd.toLocaleString("en-SG", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  if (quote.source === "offline") return `1 MYR = S$${price} · offline estimate`;
  if (quote.source === "saved") return `1 MYR = S$${price} · saved rate`;
  return `1 MYR = S$${price}`;
}
