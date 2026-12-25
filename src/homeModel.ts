import { currencySymbol, formatMoney, knownEnergy, monthKey, monthKeyOf, sumMoney } from "./format";
import { formatHomeRate } from "./homeCharge";
import { brandLabel } from "./providers";
import { cheapestCharger, isHomeSession, mapsAddress, sessionPlaceTitle } from "./places";
import type { Session, Settings } from "./types";
import { carDisplayName, primaryVehicle, sessionsForActiveCar } from "./vehicles";

export interface HomeDashboard {
  carName: string;
  monthSpend: number;
  monthSpendLabel: string;
  monthRateLabel: string;
  monthLogs: number;
  monthMeta: string;
  statusLine: string;
  lastPlace: string | null;
  cheapestRateLabel: string | null;
  cheapestMeta: string | null;
  cheapest: ReturnType<typeof cheapestCharger>;
  recentSubtitle: string;
  recentPrice: string | null;
  homeSubtitle: string;
  homeSessions: number;
  showHomeCharging: boolean;
}

function monthSessions(sessions: Session[], now: Date): Session[] {
  const key = monthKeyOf(now);
  return sessions.filter((session) => monthKey(session.startedAt) === key);
}

function averageRate(sessions: Session[]): number | null {
  const priced = sessions.filter((session) => knownEnergy(session.kwh) != null);
  const kwh = priced.reduce((sum, session) => sum + (knownEnergy(session.kwh) ?? 0), 0);
  if (!(kwh > 0)) return null;
  const cost = sumMoney(priced.map((session) => (Number.isFinite(session.cost) ? session.cost : 0)));
  return cost / kwh;
}

function latestSession(sessions: Session[]): Session | null {
  if (sessions.length === 0) return null;
  return [...sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id))[0] ?? null;
}

function twoDecimalRate(rate: number, currency: string): string {
  const text = rate.toLocaleString("en-SG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${currencySymbol(currency)}${text}`;
}

function homeRateLabel(rate: number | null | undefined): string | null {
  if (rate == null || !Number.isFinite(rate) || rate < 0) return null;
  return `S$${formatHomeRate(rate)}/kWh`;
}

/** Compact Home copy for the garage card, bento, and grouped rows. */
export function buildHomeDashboard(sessions: Session[], settings: Settings, now = new Date()): HomeDashboard {
  const mine = sessionsForActiveCar(sessions, settings);
  const aliases = settings.placeAliases ?? {};
  const month = monthSessions(mine, now);
  const spend = sumMoney(month.map((session) => (Number.isFinite(session.cost) ? session.cost : 0)));
  const spendLabel = formatMoney(spend, settings.currency);
  const rate = averageRate(month);
  const logs = month.length;
  const logWord = logs === 1 ? "log" : "logs";
  const rateLabel = rate != null ? `${twoDecimalRate(rate, settings.currency)}/kWh` : null;
  const monthMeta = rateLabel ? `${rateLabel} · ${logs} ${logWord}` : `${logs} ${logWord}`;
  const latest = latestSession(mine);
  const lastPlace = latest ? sessionPlaceTitle(latest, brandLabel(latest), aliases) || null : null;
  const statusLine = lastPlace
    ? `⚡ ${spendLabel} this month · Last: ${lastPlace}`
    : mine.length === 0
      ? "⚡ No charges yet"
      : `⚡ ${spendLabel} this month`;
  const cheapest = cheapestCharger(mine, aliases);
  const cheapestRateLabel = cheapest ? `${twoDecimalRate(cheapest.rate, settings.currency)}/kWh` : null;
  const cheapestMeta = cheapest ? `${cheapest.shortName} · ${cheapest.brand}` : null;
  const recent = latestSession(mine);
  const recentSubtitle = recent
    ? `${sessionPlaceTitle(recent, brandLabel(recent), aliases)} · ${brandLabel(recent)}`
    : "No charges yet";
  const recentPrice = recent ? formatMoney(recent.cost, settings.currency) : null;
  const homeCount = mine.filter(isHomeSession).length;
  const active = primaryVehicle(settings);
  const showHomeCharging = active?.homeChargingEnabled === true;
  const homeRate = homeRateLabel(active?.homeRate ?? null);
  const sessionWord = homeCount === 1 ? "session" : "sessions";
  const homeSubtitle = homeRate ? `${homeRate} · ${homeCount} ${sessionWord}` : `${homeCount} ${sessionWord}`;

  return {
    carName: carDisplayName(active),
    monthSpend: spend,
    monthSpendLabel: spendLabel,
    monthRateLabel: rateLabel ?? "",
    monthLogs: logs,
    monthMeta,
    statusLine,
    lastPlace,
    cheapestRateLabel,
    cheapestMeta,
    cheapest,
    recentSubtitle,
    recentPrice,
    homeSubtitle,
    homeSessions: homeCount,
    showHomeCharging,
  };
}

export function cheapestMapsAddress(cheapest: NonNullable<ReturnType<typeof cheapestCharger>>): string {
  return cheapest.address || cheapest.location;
}

export function sessionMapsAddress(session: Session): string {
  return mapsAddress(session);
}
