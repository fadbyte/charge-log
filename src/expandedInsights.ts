import { formatPackKwh, usableBatteryKwh } from "./battery";
import {
  currencySymbol,
  daysInMonth,
  formatDay,
  formatHoursMinutes,
  formatKwh,
  formatMoney,
  formatRate,
  joinMeta,
  knownEnergy,
  longMonth,
  monthKey,
  monthKeyOf,
  roundMoney,
  singaporeDate,
  sumMoney,
} from "./format";
import { meanGapDays } from "./pattern";
import {
  brandSpend,
  cheapestCharger,
  mapsAddress,
  mostFrequentPlace,
  OTHER_BRAND_COLOR,
  resolvedPower,
  sessionPlaceTitle,
  spendShares,
  splitByPower,
} from "./places";
import { brandLabel, sessionProviderName } from "./providers";
import { providerById, type Session, type Settings } from "./types";
import { primaryVehicle, resolveVehicle } from "./vehicles";

export interface SpendRow {
  id: string;
  name: string;
  color: string;
  spend: string;
  meta: string;
  /** Share of the largest provider, 0–100. */
  width: number;
  /** Share of this provider's own spend, 0–100. */
  dcShare: number;
  acShare: number;
}

export interface BrandSlice {
  id: string;
  name: string;
  color: string;
  /** Share of that column's spend, 0–100. */
  share: number;
}

export interface PlaceRow {
  label: string;
  primary: string;
  secondary: string;
  tertiary: string | null;
  shortName: string;
  brand: string;
  address: string;
  ariaLabel: string;
}

export interface PowerColumn {
  spend: string;
  time: string;
  sessions: string;
  speed: string;
}

export interface ExpandedInsights {
  spend: {
    total: string;
    symbol: string;
    amount: string;
    subline: string;
    rows: SpendRow[];
  };
  acdc: {
    dc: PowerColumn;
    ac: PowerColumn;
    footer: string;
    split: { dcShare: number; acShare: number; dcText: string; acText: string };
    dcBrands: BrandSlice[];
    acBrands: BrandSlice[];
  };
  places: {
    frequent: PlaceRow | null;
    cheapest: PlaceRow | null;
    expensive: PlaceRow | null;
  };
  habits: {
    between: string;
    charging: string;
    charger: string | null;
    visits: string | null;
  };
  highlights: {
    expensiveAmount: string;
    expensiveSubtitle: string;
    projectedLabel: string;
    projectedAmount: string;
    projectedSubtitle: string;
    efficiencyPercent: string | null;
    efficiencyPrompt: string | null;
    efficiencyNote: string | null;
  };
}

function totalCost(sessions: Session[]): number {
  return sumMoney(sessions.map((session) => (Number.isFinite(session.cost) ? session.cost : 0)));
}

function totalKwh(sessions: Session[]): number {
  return sessions.reduce((sum, session) => sum + (knownEnergy(session.kwh) ?? 0), 0);
}

function sessionCount(count: number): string {
  return `${count} ${count === 1 ? "session" : "sessions"}`;
}

function socValue(primary: number | null | undefined, fallback: number | null | undefined): number | null {
  const value = primary ?? fallback;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100) return null;
  return value;
}

export function buildExpandedInsights(sessions: Session[], settings: Settings, now = new Date()): ExpandedInsights {
  return {
    spend: spendBlock(sessions, settings.currency),
    acdc: acdcBlock(sessions, settings.currency),
    habits: habitsBlock(sessions),
    places: {
      frequent: frequentPlace(sessions, settings),
      cheapest: cheapestPlace(sessions, settings),
      expensive: expensivePlace(sessions, settings, now),
    },
    highlights: highlightsBlock(sessions, settings, now),
  };
}

function spendBlock(sessions: Session[], currency: string): ExpandedInsights["spend"] {
  const total = totalCost(sessions);
  const money = formatMoney(total, currency);
  const symbol = currencySymbol(currency);
  const kwh = totalKwh(sessions);
  const average = kwh > 0 ? `${formatRate(total / kwh, currency)}/kWh avg` : null;
  const subline = ["All time", sessionCount(sessions.length), average].filter(Boolean).join(" · ");
  const grouped = groupProviders(sessions);
  grouped.sort((a, b) => b.spend - a.spend || a.name.localeCompare(b.name));
  const max = grouped.reduce((peak, row) => Math.max(peak, row.spend), 0);
  return {
    total: money,
    symbol,
    amount: money.slice(symbol.length),
    subline,
    rows: grouped.map((row) => {
      const rate = row.energy > 0 ? `${formatRate(row.spend / row.energy, currency)}/kWh` : null;
      const dcCount = row.mine.filter((session) => resolvedPower(session) === "dc").length;
      const acCount = row.mine.length - dcCount;
      const shares = spendShares(row.dcSpend, row.acSpend);
      return {
        id: row.id,
        name: row.name,
        color: row.color,
        spend: formatMoney(row.spend, currency),
        meta: joinMeta([`${dcCount} DC · ${acCount} AC`, rate]),
        width: max > 0 ? (row.spend / max) * 100 : 0,
        dcShare: shares.dc,
        acShare: shares.ac,
      };
    }),
  };
}

function groupProviders(sessions: Session[]): Array<{
  id: string;
  name: string;
  color: string;
  mine: Session[];
  spend: number;
  energy: number;
  dcSpend: number;
  acSpend: number;
}> {
  const grouped = new Map<string, Session[]>();
  for (const session of sessions) {
    const custom = sessionProviderName(session);
    const id = custom ? `custom:${custom.toLowerCase()}` : session.provider;
    const list = grouped.get(id) ?? [];
    list.push(session);
    grouped.set(id, list);
  }
  return [...grouped.entries()].map(([id, mine]) => {
    const custom = sessionProviderName(mine[0]);
    const dc = mine.filter((session) => resolvedPower(session) === "dc");
    const ac = mine.filter((session) => resolvedPower(session) === "ac");
    return {
      id,
      name: custom ?? providerById(mine[0].provider).name,
      color: custom ? OTHER_BRAND_COLOR : providerById(mine[0].provider).color,
      mine,
      spend: totalCost(mine),
      energy: totalKwh(mine),
      dcSpend: totalCost(dc),
      acSpend: totalCost(ac),
    };
  });
}

function acdcBlock(sessions: Session[], currency: string): ExpandedInsights["acdc"] {
  const { dc, ac } = splitByPower(sessions);
  const dcMinutes = sumMinutes(dc);
  const acMinutes = sumMinutes(ac);
  const dcSpend = totalCost(dc);
  const acSpend = totalCost(ac);
  const shares = spendShares(dcSpend, acSpend);
  return {
    dc: column(dc, currency, dcMinutes),
    ac: column(ac, currency, acMinutes),
    footer: acdcFooter(dcSpend, acSpend, dcMinutes, acMinutes),
    split: {
      dcShare: shares.dc,
      acShare: shares.ac,
      dcText: `DC ${formatMoney(dcSpend, currency)} · ${shares.dc}%`,
      acText: `AC ${formatMoney(acSpend, currency)} · ${shares.ac}%`,
    },
    dcBrands: brandSlices(brandSpend(dc)),
    acBrands: brandSlices(brandSpend(ac)),
  };
}

function brandSlices(rows: ReturnType<typeof brandSpend>): BrandSlice[] {
  const total = rows.reduce((sum, row) => sum + row.spend, 0);
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    color: row.color,
    share: total > 0 ? (row.spend / total) * 100 : 0,
  }));
}

function column(sessions: Session[], currency: string, minutes: number): PowerColumn {
  return {
    spend: formatMoney(totalCost(sessions), currency),
    time: formatHoursMinutes(minutes > 0 ? minutes : null),
    sessions: String(sessions.length),
    speed: averageSpeed(sessions),
  };
}

function sumMinutes(sessions: Session[]): number {
  return sessions.reduce((sum, session) => sum + (session.durationMin != null && session.durationMin > 0 ? session.durationMin : 0), 0);
}

function averageSpeed(sessions: Session[]): string {
  const usable = sessions.filter((session) => (knownEnergy(session.kwh) ?? 0) > 0 && (session.durationMin ?? 0) > 0);
  if (usable.length === 0) return "—";
  const kwh = totalKwh(usable);
  const hours = sumMinutes(usable) / 60;
  if (!(hours > 0)) return "—";
  return `${(kwh / hours).toLocaleString("en-SG", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kW`;
}

export function acdcFooter(dcSpend: number, acSpend: number, dcMinutes: number, acMinutes: number): string {
  const spend = dcSpend + acSpend;
  const minutes = dcMinutes + acMinutes;
  const onlyDc = acSpend <= 0.004 && acMinutes <= 0 && (dcSpend > 0 || dcMinutes > 0);
  const onlyAc = dcSpend <= 0.004 && dcMinutes <= 0 && (acSpend > 0 || acMinutes > 0);
  if (onlyDc) return "All time · Every tagged session was fast DC.";
  if (onlyAc) return "All time · Every tagged session was slow AC.";
  if (!(spend > 0) && !(minutes > 0)) return "All time · No AC or DC sessions yet.";
  if (!(minutes > 0)) {
    const percent = spend > 0 ? Math.round((dcSpend / spend) * 100) : 0;
    return `All time · DC is ${percent}% of spend.`;
  }
  if (!(spend > 0)) {
    const percent = Math.round((dcMinutes / minutes) * 100);
    return `All time · DC is ${percent}% of charging time.`;
  }
  const spendPercent = Math.round((dcSpend / spend) * 100);
  const timePercent = Math.round((dcMinutes / minutes) * 100);
  return `All time · DC is ${spendPercent}% of spend in ${timePercent}% of charging time.`;
}

function habitsBlock(sessions: Session[]): ExpandedInsights["habits"] {
  const gap = sessions.length >= 2 ? meanGapDays(sessions) : null;
  const minutes = sumMinutes(sessions);
  const top = mostFrequentPlace(sessions);
  return {
    between: gap == null ? "—" : `Every ${gap.toFixed(1)} days`,
    charging: formatHoursMinutes(minutes > 0 ? minutes : null),
    charger: top ? top.location : null,
    visits: top ? visitLabel(top.visits) : null,
  };
}

function visitLabel(count: number): string {
  return `${count} ${count === 1 ? "visit" : "visits"}`;
}

function frequentPlace(sessions: Session[], settings: Settings): PlaceRow | null {
  const place = mostFrequentPlace(sessions, settings.placeAliases ?? {});
  if (!place) return null;
  const visits = visitLabel(place.visits);
  return {
    label: "Most frequent",
    primary: place.shortName,
    secondary: `${place.brand} · ${visits}`,
    tertiary: null,
    shortName: place.shortName,
    brand: place.brand,
    address: place.address || place.location,
    ariaLabel: `Most frequent, ${place.shortName}, ${place.brand}, ${visits}`,
  };
}

function cheapestPlace(sessions: Session[], settings: Settings): PlaceRow | null {
  const place = cheapestCharger(sessions, settings.placeAliases ?? {});
  if (!place) return null;
  const count = sessionCount(place.sessions);
  const primary = `${formatRate(place.rate, settings.currency)}/kWh`;
  const secondary = joinMeta([place.shortName.toLowerCase() === place.brand.toLowerCase() ? null : place.shortName, place.brand, count]);
  return {
    label: "Cheapest charger",
    primary,
    secondary,
    tertiary: null,
    shortName: place.shortName,
    brand: place.brand,
    address: place.address || place.location,
    ariaLabel: `Cheapest charger, ${primary}, ${secondary}`,
  };
}

function expensivePlace(sessions: Session[], settings: Settings, now: Date): PlaceRow | null {
  const session = mostExpensive(sessions);
  if (!session) return null;
  const brand = brandLabel(session);
  const address = mapsAddress(session);
  const name = sessionPlaceTitle(session, brand, settings.placeAliases ?? {});
  const energy = knownEnergy(session.kwh);
  const primary = formatMoney(session.cost, settings.currency);
  const secondary = name.toLowerCase() === brand.toLowerCase() ? brand : `${name} · ${brand}`;
  const tertiary = joinMeta([energy != null ? formatKwh(energy) : null, formatDay(session.startedAt, now)]) || null;
  return {
    label: "Most expensive",
    primary,
    secondary,
    tertiary,
    shortName: name,
    brand,
    address: address || name,
    ariaLabel: joinMeta(["Most expensive", primary, secondary, tertiary]),
  };
}

function mostExpensive(sessions: Session[]): Session | null {
  if (sessions.length === 0) return null;
  return [...sessions].sort((a, b) => b.cost - a.cost || b.startedAt.localeCompare(a.startedAt))[0];
}

function highlightsBlock(sessions: Session[], settings: Settings, now: Date): ExpandedInsights["highlights"] {
  const expensive = mostExpensive(sessions);
  const energy = expensive ? knownEnergy(expensive.kwh) : null;
  const place = expensive ? sessionPlaceTitle(expensive, brandLabel(expensive), settings.placeAliases ?? {}) : "";
  const subtitle = expensive
    ? [place || null, energy != null ? formatKwh(energy) : null, formatDay(expensive.startedAt, now)]
        .filter((part): part is string => Boolean(part))
        .join(" · ")
    : "";
  const projected = projectMonth(sessions, settings.currency, now);
  const efficiency = efficiencyBlock(sessions, settings);
  return {
    expensiveAmount: expensive ? formatMoney(expensive.cost, settings.currency) : "—",
    expensiveSubtitle: subtitle,
    ...projected,
    ...efficiency,
  };
}

function projectMonth(sessions: Session[], currency: string, now: Date): Pick<
  ExpandedInsights["highlights"],
  "projectedLabel" | "projectedAmount" | "projectedSubtitle"
> {
  const key = monthKeyOf(now);
  const label = `Projected ${longMonth(key)} spend`;
  const month = sessions.filter((session) => monthKey(session.startedAt) === key);
  if (month.length === 0) {
    return { projectedLabel: label, projectedAmount: "—", projectedSubtitle: "No charges this month" };
  }
  const latest = [...month].sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  const day = Number(singaporeDate(new Date(latest.startedAt)).slice(8, 10));
  const [year, monthNumber] = key.split("-").map(Number);
  const length = daysInMonth(year, monthNumber);
  const pace = projectedSpend(totalCost(month), day, length);
  const symbol = currencySymbol(currency);
  return {
    projectedLabel: label,
    projectedAmount: `~${symbol}${pace.toLocaleString("en-SG")}`,
    projectedSubtitle: `At your pace through ${formatDay(latest.startedAt, now)}`,
  };
}

function efficiencyBlock(
  sessions: Session[],
  settings: Settings,
): Pick<ExpandedInsights["highlights"], "efficiencyPercent" | "efficiencyPrompt" | "efficiencyNote"> {
  let stored = 0;
  let paid = 0;
  for (const session of sessions) {
    const start = socValue(session.startSoc, session.batteryBefore);
    const end = socValue(session.endSoc, session.batteryAfter);
    const energy = knownEnergy(session.kwh);
    if (start == null || end == null || !(end > start) || energy == null) continue;
    const pack = usableBatteryKwh(resolveVehicle(session, settings));
    stored += ((end - start) / 100) * pack;
    paid += energy;
  }
  const car = primaryVehicle(settings);
  const name = car?.name?.trim() || "Car";
  const pack = formatPackKwh(usableBatteryKwh(car));
  if (!(paid > 0)) {
    return {
      efficiencyPercent: null,
      efficiencyPrompt: "Log Start → End %",
      efficiencyNote: `Uses your ${name}'s ${pack} kWh battery`,
    };
  }
  const percent = Math.round((stored / paid) * 100);
  return {
    efficiencyPercent: `${percent}%`,
    efficiencyPrompt: null,
    efficiencyNote: null,
  };
}

/** Whole-dollar pace for the rest of a month. */
export function projectedSpend(monthSpend: number, day: number, days: number): number {
  return Math.round((roundMoney(monthSpend) / Math.max(day, 1)) * days);
}
