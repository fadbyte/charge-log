import { knownEnergy, sumMoney } from "./format";
import { brandLabel, sessionProviderName } from "./providers";
import type { ProviderId, Session } from "./types";

export type PlaceAliases = Record<string, string>;

/**
 * Card title for an address. The part before the first comma, without a
 * trailing "Singapore 123456" or a bare postal code. A leading street number
 * keeps the next comma-part as well ("3 Gateway Drive Westgate").
 */
export function shortName(address: string): string {
  const trimmed = address.trim();
  if (!trimmed) return "";
  const parts = trimmed
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length === 0) return "";
  const cleaned = parts.map(stripPlacePart);
  if (/^\d/.test(parts[0])) {
    return [cleaned[0], cleaned[1]]
      .filter((part): part is string => Boolean(part))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }
  return (cleaned[0] ?? "").replace(/\s+/g, " ").trim();
}

function stripPlacePart(part: string): string {
  return part
    .replace(/\bsingapore\s+\d{6}\b/gi, " ")
    .replace(/\b\d{6}\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Place shown on a card: the short address, or the brand when there is no address. */
export function placeTitle(location: string, brand: string): string {
  return shortName(location) || brand;
}

export function normalizePlaceKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function looksLikeFullAddress(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return trimmed.includes(",") || /\bsingapore\s+\d{6}\b/i.test(trimmed) || /\b\d{6}\b/.test(trimmed);
}

export function mapsAddress(session: Pick<Session, "location" | "address">): string {
  return session.address?.trim() || session.location.trim();
}

export function placeGroupKey(session: Pick<Session, "location" | "address">): string {
  return mapsAddress(session);
}

export function lookupPlaceAlias(
  aliases: PlaceAliases | undefined,
  address?: string | null,
  location?: string | null,
): string | null {
  if (!aliases) return null;
  for (const raw of [address, location]) {
    const key = raw ? normalizePlaceKey(raw) : "";
    if (!key) continue;
    const hit = aliases[key]?.trim();
    if (hit) return hit;
  }
  return null;
}

/** Split a stored place into the short name and optional full address. */
export function splitPlace(location: string, address?: string | null): { location: string; address?: string } {
  const full = address?.trim() ?? "";
  const raw = location.trim();
  if (full) {
    const short = raw && !looksLikeFullAddress(raw) ? raw : shortName(full) || raw || full;
    return short === full ? { location: short, address: full } : { location: short, address: full };
  }
  if (looksLikeFullAddress(raw)) {
    const short = shortName(raw) || raw;
    return short === raw ? { location: raw, address: raw } : { location: short, address: raw };
  }
  return { location: raw };
}

export function sessionPlaceTitle(
  session: Pick<Session, "location" | "address">,
  brand: string,
  aliases: PlaceAliases = {},
): string {
  const alias = lookupPlaceAlias(aliases, session.address, session.location);
  if (alias) return alias;
  if (session.address?.trim()) {
    const stored = session.location.trim();
    if (stored && !looksLikeFullAddress(stored)) return stored;
    return shortName(session.address) || stored || brand;
  }
  return placeTitle(session.location, brand);
}

export function applyPlaceAliasToDraft(
  location: string,
  address: string,
  aliases: PlaceAliases = {},
): { location: string; address: string } {
  const split = splitPlace(location, address);
  const alias = lookupPlaceAlias(aliases, split.address, split.location || location);
  return { location: alias || split.location, address: split.address ?? "" };
}

export function withPlaceAlias(
  aliases: PlaceAliases,
  keys: Array<string | null | undefined>,
  short: string,
): PlaceAliases {
  const next = { ...aliases };
  const name = short.trim().slice(0, 80);
  if (!name) return next;
  for (const key of keys) {
    const normalized = key ? normalizePlaceKey(key) : "";
    if (normalized) next[normalized] = name;
  }
  return next;
}

export function sessionMatchesPlace(
  session: Pick<Session, "location" | "address">,
  match: { location?: string; address?: string },
): boolean {
  const keys = new Set(
    [match.address, match.location].filter((value): value is string => Boolean(value?.trim())).map(normalizePlaceKey),
  );
  if (keys.size === 0) return false;
  return [session.address, session.location]
    .filter((value): value is string => Boolean(value?.trim()))
    .some((value) => keys.has(normalizePlaceKey(value)));
}

export function renamePlaceSessions(
  sessions: Session[],
  match: { location?: string; address?: string; sessionId?: string },
  shortNameValue: string,
  updateAll: boolean,
): Session[] {
  const name = shortNameValue.trim().slice(0, 80);
  if (!name) return sessions;
  return sessions.map((session) => {
    const hit = updateAll ? sessionMatchesPlace(session, match) : session.id === match.sessionId;
    if (!hit) return session;
    const address = session.address?.trim() || (looksLikeFullAddress(session.location) ? session.location.trim() : session.address);
    return {
      ...session,
      location: name,
      ...(address ? { address } : {}),
      updatedAt: new Date().toISOString(),
    };
  });
}

export function mapsDirectionUrl(address: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}

/** Tagged sessions keep their tag. Tesla with no tag is DC. Home and everyone else are AC. */
export function resolvedPower(session: Pick<Session, "provider" | "chargeType">): "ac" | "dc" {
  if (session.chargeType === "ac" || session.chargeType === "dc") return session.chargeType;
  if (session.provider === "tesla") return "dc";
  return "ac";
}

export function isHomeSession(session: Pick<Session, "provider" | "location">): boolean {
  if (session.provider === "home") return true;
  return session.location.trim().toLowerCase() === "home";
}

const BRAND_COLORS: Partial<Record<ProviderId, string>> = {
  tesla: "#E31937",
  sp: "#0A84FF",
  cdg: "#30B05A",
  home: "#AF52DE",
};

export const OTHER_BRAND_COLOR = "#8E8E93";

export function brandBarColor(provider: ProviderId): string {
  return BRAND_COLORS[provider] ?? OTHER_BRAND_COLOR;
}

export interface BrandSpend {
  id: string;
  name: string;
  color: string;
  spend: number;
}

/** Spend by brand inside one power bucket. Home is included when those sessions are passed in. */
export function brandSpend(sessions: Session[]): BrandSpend[] {
  const grouped = new Map<string, { id: string; name: string; color: string; costs: number[] }>();
  for (const session of sessions) {
    const custom = sessionProviderName(session);
    const id = custom ? `custom:${custom.toLowerCase()}` : session.provider;
    const row = grouped.get(id) ?? {
      id,
      name: brandLabel(session),
      color: custom ? OTHER_BRAND_COLOR : brandBarColor(session.provider),
      costs: [],
    };
    row.costs.push(Number.isFinite(session.cost) ? session.cost : 0);
    grouped.set(id, row);
  }
  return [...grouped.values()]
    .map((row) => ({ id: row.id, name: row.name, color: row.color, spend: sumMoney(row.costs) }))
    .filter((row) => row.spend > 0)
    .sort((a, b) => b.spend - a.spend || a.name.localeCompare(b.name));
}

export function splitByPower(sessions: Session[]): { dc: Session[]; ac: Session[] } {
  const dc: Session[] = [];
  const ac: Session[] = [];
  for (const session of sessions) {
    (resolvedPower(session) === "dc" ? dc : ac).push(session);
  }
  return { dc, ac };
}

/** Whole percents that add up to 100 when there is spend. */
export function spendShares(dc: number, ac: number): { dc: number; ac: number } {
  const total = dc + ac;
  if (!(total > 0)) return { dc: 0, ac: 0 };
  if (!(dc > 0)) return { dc: 0, ac: 100 };
  if (!(ac > 0)) return { dc: 100, ac: 0 };
  const dcPercent = Math.min(100, Math.max(0, Math.round((dc / total) * 100)));
  return { dc: dcPercent, ac: 100 - dcPercent };
}

export interface FrequentPlace {
  location: string;
  shortName: string;
  brand: string;
  visits: number;
  address: string;
}

function latestStartedAt(list: Session[]): string {
  return list.reduce((latest, session) => (session.startedAt > latest ? session.startedAt : latest), "");
}

export function mostFrequentPlace(
  sessions: Session[],
  aliases: PlaceAliases = {},
  tieBreak: "name" | "recent" = "name",
): FrequentPlace | null {
  const groups = groupLocations(sessions, false);
  const ranked = [...groups.entries()].sort((a, b) => {
    const visits = b[1].length - a[1].length;
    if (visits !== 0) return visits;
    if (tieBreak === "recent") {
      const recent = latestStartedAt(b[1]).localeCompare(latestStartedAt(a[1]));
      if (recent !== 0) return recent;
    }
    return a[0].localeCompare(b[0]);
  });
  const top = ranked[0];
  if (!top) return null;
  const [location, list] = top;
  const brand = dominantBrand(list);
  const sample = [...list].sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id))[0] ?? list[0];
  return {
    location,
    shortName: sample ? sessionPlaceTitle(sample, brand, aliases) : placeTitle(location, brand),
    brand,
    visits: list.length,
    address: sample ? mapsAddress(sample) : location,
  };
}

export interface ChargerAverage {
  location: string;
  shortName: string;
  brand: string;
  rate: number;
  sessions: number;
  cost: number;
  kwh: number;
  address: string;
}

/**
 * Public location with the lowest average S$/kWh.
 * Home is excluded. Only sessions with kWh above zero count toward the average.
 */
export function cheapestCharger(sessions: Session[], aliases: PlaceAliases = {}): ChargerAverage | null {
  const groups = new Map<string, Session[]>();
  for (const session of sessions) {
    if (isHomeSession(session)) continue;
    const location = placeGroupKey(session);
    if (!location || knownEnergy(session.kwh) == null) continue;
    const list = groups.get(location) ?? [];
    list.push(session);
    groups.set(location, list);
  }
  let best: ChargerAverage | null = null;
  for (const [location, list] of groups) {
    const kwh = list.reduce((sum, session) => sum + (knownEnergy(session.kwh) ?? 0), 0);
    const cost = sumMoney(list.map((session) => (Number.isFinite(session.cost) ? session.cost : 0)));
    if (!(kwh > 0)) continue;
    const brand = dominantBrand(list);
    const sample = list[0];
    const candidate: ChargerAverage = {
      location,
      shortName: sample ? sessionPlaceTitle(sample, brand, aliases) : placeTitle(location, brand),
      brand,
      rate: cost / kwh,
      sessions: list.length,
      cost,
      kwh,
      address: sample ? mapsAddress(sample) : location,
    };
    if (cheaper(candidate, best)) best = candidate;
  }
  return best;
}

function cheaper(candidate: ChargerAverage, best: ChargerAverage | null): boolean {
  if (!best) return true;
  if (candidate.rate < best.rate - 1e-9) return true;
  if (Math.abs(candidate.rate - best.rate) > 1e-9) return false;
  if (candidate.sessions !== best.sessions) return candidate.sessions > best.sessions;
  return candidate.location.localeCompare(best.location) < 0;
}

function groupLocations(sessions: Session[], pricedOnly: boolean): Map<string, Session[]> {
  const groups = new Map<string, Session[]>();
  for (const session of sessions) {
    const location = placeGroupKey(session);
    if (!location) continue;
    if (pricedOnly && knownEnergy(session.kwh) == null) continue;
    const list = groups.get(location) ?? [];
    list.push(session);
    groups.set(location, list);
  }
  return groups;
}

function dominantBrand(list: Session[]): string {
  const counts = new Map<string, { name: string; count: number }>();
  for (const session of list) {
    const name = brandLabel(session);
    const row = counts.get(name.toLowerCase()) ?? { name, count: 0 };
    row.count += 1;
    counts.set(name.toLowerCase(), row);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))[0]?.name ?? "Other";
}
