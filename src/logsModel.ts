import { formatDay, formatKwhTenth, formatMoney, formatRate, knownEnergy, longMonth, monthKey, sumMoney } from "./format";
import { isHomeSession, resolvedPower, sessionPlaceTitle } from "./places";
import { brandLabel } from "./providers";
import { providerById, type Session, type Settings } from "./types";
import { sessionsForActiveCar } from "./vehicles";

export type LogsFilter = "all" | "dc" | "ac" | "home";

export const LOGS_FILTERS: ReadonlyArray<{ id: LogsFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "dc", label: "DC" },
  { id: "ac", label: "AC" },
  { id: "home", label: "Home" },
];

export interface LogRow {
  id: string;
  title: string;
  meta: string;
  cost: string;
  rate: string | null;
  color: string;
  session: Session;
}

export interface LogMonth {
  key: string;
  heading: string;
  summary: string;
  rows: LogRow[];
}

export function matchesLogsFilter(session: Session, filter: LogsFilter): boolean {
  if (filter === "all") return true;
  if (filter === "home") return isHomeSession(session);
  if (isHomeSession(session)) return false;
  return resolvedPower(session) === filter;
}

function sessionRate(session: Session, currency: string): string | null {
  const energy = knownEnergy(session.kwh);
  if (energy == null) return session.rate != null && session.rate > 0 ? `${formatRate(session.rate, currency)}/kWh` : null;
  const rate = session.cost / energy;
  if (!Number.isFinite(rate) || rate <= 0) return null;
  const text = rate.toLocaleString("en-SG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const symbol = formatMoney(0, currency).replace(/[\d.,]+$/, "");
  return `${symbol}${text}/kWh`;
}

function powerLabel(session: Session): string {
  return resolvedPower(session).toUpperCase();
}

function rowMeta(session: Session, now: Date): string {
  const energy = knownEnergy(session.kwh);
  const bits = [brandLabel(session), powerLabel(session), energy != null ? formatKwhTenth(energy) : null, formatDay(session.startedAt, now)];
  return bits.filter((bit): bit is string => Boolean(bit)).join(" · ");
}

/** Month-grouped Logs rows for the active car. */
export function buildLogs(
  sessions: Session[],
  settings: Settings,
  filter: LogsFilter = "all",
  now = new Date(),
): LogMonth[] {
  const mine = sessionsForActiveCar(sessions, settings).filter((session) => matchesLogsFilter(session, filter));
  const sorted = [...mine].sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id));
  const groups = new Map<string, Session[]>();
  for (const session of sorted) {
    const key = monthKey(session.startedAt);
    const list = groups.get(key) ?? [];
    list.push(session);
    groups.set(key, list);
  }
  return [...groups.entries()].map(([key, list]) => {
    const spend = sumMoney(list.map((session) => (Number.isFinite(session.cost) ? session.cost : 0)));
    const count = list.length;
    const year = key.slice(0, 4);
    return {
      key,
      heading: `${longMonth(key).toUpperCase()} ${year}`,
      summary: `${formatMoney(spend, settings.currency)} · ${count} ${count === 1 ? "charge" : "charges"}`,
      rows: list.map((session) => ({
        id: session.id,
        title: sessionPlaceTitle(session, brandLabel(session), settings.placeAliases ?? {}),
        meta: rowMeta(session, now),
        cost: formatMoney(session.cost, settings.currency),
        rate: sessionRate(session, settings.currency),
        color: providerById(session.provider).color,
        session,
      })),
    };
  });
}
