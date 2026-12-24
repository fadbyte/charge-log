import { currencySymbol, formatMoney, knownEnergy, monthKey, monthKeyOf, sumMoney } from "./format";
import { formatHomeRate } from "./homeCharge";
import { brandLabel } from "./providers";
import { cheapestCharger, isHomeSession, placeTitle } from "./places";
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
  homeSubtitle: string;
  homeSessions: number;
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

/** Compact Home copy for the garage card, bento, and grouped rows. */
export function buildHomeDashboard(sessions: Session[], settings: Settings, now = new Date()): HomeDashboard {
  const mine = sessionsForActiveCar(sessions, settings);
  const month = monthSessions(mine, now);
  const spend = sumMoney(month.map((session) => (Number.isFinite(session.cost) ? session.cost : 0)));
  const spendLabel = formatMoney(spend, settings.currency);
  const rate = averageRate(month);
  const logs = month.length;
  const logWord = logs === 1 ? "log" : "logs";
  const rateLabel = rate != null ? `${twoDecimalRate(rate, settings.currency)}/kWh` : null;
  const monthMeta = rateLabel ? `${rateLabel} · ${logs} ${logWord}` : `${logs} ${logWord}`;
  const latest = latestSession(mine);
  const lastPlace = latest ? placeTitle(latest.location, brandLabel(latest)) || null : null;
  const statusLine = lastPlace
    ? `⚡ ${spendLabel} this month · Last: ${lastPlace}`
    : mine.length === 0
      ? "⚡ No charges yet"
      : `⚡ ${spendLabel} this month`;
  const cheapest = cheapestCharger(mine);
  const cheapestRateLabel = cheapest ? `${twoDecimalRate(cheapest.rate, settings.currency)}/kWh` : null;
  const cheapestMeta = cheapest ? `${cheapest.shortName} · ${cheapest.brand}` : null;
  const recent = latestSession(mine);
  const recentSubtitle = recent
    ? `${placeTitle(recent.location, brandLabel(recent))} · ${brandLabel(recent)} · ${formatMoney(recent.cost, settings.currency)}`
    : "No charges yet";
  const homeCount = mine.filter(isHomeSession).length;
  const homeRate = settings.homeElectricityRate;
  const homeSubtitle =
    homeRate != null && homeRate > 0
      ? `S$${formatHomeRate(homeRate)}/kWh rate · ${homeCount} ${homeCount === 1 ? "session" : "sessions"}`
      : homeCount > 0
        ? `${homeCount} ${homeCount === 1 ? "session" : "sessions"}`
        : "Set your home charging rate";

  return {
    carName: carDisplayName(primaryVehicle(settings)),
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
    homeSubtitle,
    homeSessions: homeCount,
  };
}
