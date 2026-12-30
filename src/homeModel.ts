import { currencySymbol, formatMoney, knownEnergy, monthKey, monthKeyOf, shiftMonth, sumMoney } from "./format";
import { formatHomeRate } from "./homeCharge";
import { brandLabel } from "./providers";
import { cheapestCharger, isHomeSession, mapsAddress, mostFrequentPlace, sessionPlaceTitle } from "./places";
import type { Session, Settings } from "./types";
import { carDisplayName, primaryVehicle, sessionsForActiveCar } from "./vehicles";

export type MonthDeltaTone = "down" | "up" | "same" | "muted";

export interface HomeDashboard {
  carName: string;
  monthSpend: number;
  monthSpendLabel: string;
  monthRateLabel: string;
  monthLogs: number;
  monthMeta: string;
  monthMetaTone: MonthDeltaTone;
  lastMonthSpend: number;
  lastMonthSpendLabel: string;
  lastMonthMeta: string;
  monthlyAverage: number;
  monthlyAverageLabel: string;
  monthlyAverageMeta: string;
  monthlyAverageMonths: number;
  statusLine: string;
  lastPlace: string | null;
  cheapestRateLabel: string | null;
  cheapestMeta: string | null;
  cheapest: ReturnType<typeof cheapestCharger>;
  frequent: ReturnType<typeof mostFrequentPlace>;
  frequentVisitsLabel: string | null;
  frequentMeta: string | null;
  recentSubtitle: string;
  recentPrice: string | null;
  homeSubtitle: string;
  homeSessions: number;
  showHomeCharging: boolean;
}

function sessionsInMonth(sessions: Session[], key: string): Session[] {
  return sessions.filter((session) => monthKey(session.startedAt) === key);
}

function spendOf(sessions: Session[]): number {
  return sumMoney(sessions.map((session) => (Number.isFinite(session.cost) ? session.cost : 0)));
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

function logCountLabel(count: number): string {
  return `${count} ${count === 1 ? "log" : "logs"}`;
}

function visitCountLabel(count: number): string {
  return `${count} ${count === 1 ? "visit" : "visits"}`;
}

function rateAndLogs(sessions: Session[], currency: string): string {
  const logs = sessions.length;
  const rate = averageRate(sessions);
  const rateLabel = rate != null ? `${twoDecimalRate(rate, currency)}/kWh` : null;
  return rateLabel ? `${rateLabel} · ${logCountLabel(logs)}` : logCountLabel(logs);
}

/** Last-month subtitle: rate and log count, or a quiet empty line. */
export function lastMonthMeta(sessions: Session[], currency: string): string {
  if (sessions.length === 0) return "No logs last month";
  return rateAndLogs(sessions, currency);
}

/** Distinct calendar months (`YYYY-MM`) that have at least one log. */
export function monthsWithLogs(sessions: Session[]): number {
  return new Set(sessions.map((session) => monthKey(session.startedAt))).size;
}

/**
 * Average monthly spend: total spend divided by the number of distinct
 * calendar months that have at least one log. Zero logs yields 0.
 */
export function monthlyAverageSpend(sessions: Session[]): { average: number; months: number; spend: number } {
  const months = monthsWithLogs(sessions);
  const spend = spendOf(sessions);
  if (months === 0) return { average: 0, months: 0, spend: 0 };
  return { average: spend / months, months, spend };
}

/** Second line under Monthly average: month count, or a quiet empty line. */
export function monthlyAverageMeta(months: number): string {
  if (months <= 0) return "No logs yet";
  return `Across ${months} ${months === 1 ? "month" : "months"}`;
}

/** Compact monthly-average figure, e.g. `S$42.00/mo`. */
export function monthlyAverageLabel(average: number, currency: string): string {
  return `${formatMoney(average, currency)}/mo`;
}

/**
 * This-month subtitle. When both months have spend, show the rounded
 * month-over-month change. Otherwise fall back to rate and logs.
 */
export function thisMonthMeta(
  thisMonth: Session[],
  lastMonthSpend: number,
  thisMonthSpend: number,
  currency: string,
): { text: string; tone: MonthDeltaTone } {
  if (lastMonthSpend > 0 && thisMonthSpend > 0) {
    const change = ((thisMonthSpend - lastMonthSpend) / lastMonthSpend) * 100;
    const pct = Math.round(Math.abs(change));
    if (pct === 0) return { text: "Same as last mo", tone: "same" };
    if (thisMonthSpend < lastMonthSpend) return { text: `↓ ${pct}% vs last mo`, tone: "down" };
    return { text: `↑ ${pct}% vs last mo`, tone: "up" };
  }
  if (thisMonth.length === 0) return { text: "0 logs", tone: "muted" };
  return { text: rateAndLogs(thisMonth, currency), tone: "muted" };
}

/** Compact Home copy for the garage card, monthly spend card, and grouped rows. */
export function buildHomeDashboard(sessions: Session[], settings: Settings, now = new Date()): HomeDashboard {
  const mine = sessionsForActiveCar(sessions, settings);
  const aliases = settings.placeAliases ?? {};
  const thisKey = monthKeyOf(now);
  const lastKey = shiftMonth(thisKey, -1);
  const month = sessionsInMonth(mine, thisKey);
  const lastMonth = sessionsInMonth(mine, lastKey);
  const spend = spendOf(month);
  const lastSpend = spendOf(lastMonth);
  const spendLabel = formatMoney(spend, settings.currency);
  const lastSpendLabel = formatMoney(lastSpend, settings.currency);
  const rate = averageRate(month);
  const logs = month.length;
  const rateLabel = rate != null ? `${twoDecimalRate(rate, settings.currency)}/kWh` : null;
  const thisMeta = thisMonthMeta(month, lastSpend, spend, settings.currency);
  const monthly = monthlyAverageSpend(mine);
  const latest = latestSession(mine);
  const lastPlace = latest ? sessionPlaceTitle(latest, brandLabel(latest), aliases) || null : null;
  const statusLine = lastPlace
    ? `⚡ ${spendLabel} this month · Latest: ${lastPlace}`
    : mine.length === 0
      ? "⚡ No charges yet"
      : `⚡ ${spendLabel} this month`;
  const cheapest = cheapestCharger(mine, aliases);
  const cheapestRateLabel = cheapest ? `${twoDecimalRate(cheapest.rate, settings.currency)}/kWh` : null;
  const cheapestMeta = cheapest ? `${cheapest.shortName} · ${cheapest.brand}` : null;
  const frequent = mostFrequentPlace(mine, aliases, "recent");
  const frequentVisitsLabel = frequent ? visitCountLabel(frequent.visits) : null;
  const frequentMeta = frequent ? `${frequent.shortName} · ${frequent.brand}` : null;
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
    monthMeta: thisMeta.text,
    monthMetaTone: thisMeta.tone,
    lastMonthSpend: lastSpend,
    lastMonthSpendLabel: lastSpendLabel,
    lastMonthMeta: lastMonthMeta(lastMonth, settings.currency),
    monthlyAverage: monthly.average,
    monthlyAverageLabel: monthlyAverageLabel(monthly.average, settings.currency),
    monthlyAverageMeta: monthlyAverageMeta(monthly.months),
    monthlyAverageMonths: monthly.months,
    statusLine,
    lastPlace,
    cheapestRateLabel,
    cheapestMeta,
    cheapest,
    frequent,
    frequentVisitsLabel,
    frequentMeta,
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
