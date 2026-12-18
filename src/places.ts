import { knownEnergy, sumMoney } from "./format";
import { brandLabel, sessionProviderName } from "./providers";
import type { ProviderId, Session } from "./types";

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
}

export function mostFrequentPlace(sessions: Session[]): FrequentPlace | null {
  const groups = groupLocations(sessions, false);
  const ranked = [...groups.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const top = ranked[0];
  if (!top) return null;
  const [location, list] = top;
  const brand = dominantBrand(list);
  return { location, shortName: placeTitle(location, brand), brand, visits: list.length };
}

export interface ChargerAverage {
  location: string;
  shortName: string;
  brand: string;
  rate: number;
  sessions: number;
  cost: number;
  kwh: number;
}

/**
 * Public location with the lowest average S$/kWh.
 * Home is excluded. Only sessions with kWh above zero count toward the average.
 */
export function cheapestCharger(sessions: Session[]): ChargerAverage | null {
  const groups = new Map<string, Session[]>();
  for (const session of sessions) {
    if (isHomeSession(session)) continue;
    const location = session.location.trim();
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
    const candidate: ChargerAverage = {
      location,
      shortName: placeTitle(location, brand),
      brand,
      rate: cost / kwh,
      sessions: list.length,
      cost,
      kwh,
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
    const location = session.location.trim();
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
