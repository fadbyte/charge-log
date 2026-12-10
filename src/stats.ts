import {
  chartAmount,
  formatKwhCompact,
  formatKwhTenth,
  formatKm,
  formatMoney,
  formatRate,
  isCurrentMonthPartial,
  longMonth,
  monthKey,
  monthKeyOf,
  shiftMonth,
  shortMonth,
  sumMoney,
} from "./format";
import { providerById, PROVIDERS, type ProviderId, type Session, type Settings } from "./types";

export interface ChartMonth {
  key: string;
  label: string;
  total: number;
  segments: Array<{ provider: ProviderId; amount: number }>;
}

export interface HomeModel {
  monthLabel: string;
  eyebrow: string;
  spend: number;
  kwh: number;
  count: number;
  chart: ChartMonth[];
  chartSummary: string;
  recent: Session[];
  hasAny: boolean;
}

export interface InsightRow {
  id: string;
  label: string;
  value: string;
  badge?: string;
  note?: string;
  color?: string;
}

export interface InsightCard {
  id: string;
  kicker: string;
  stat: string;
  body: string;
  rows?: InsightRow[];
}

const COUNT_WORDS = ["zero", "one", "two", "three", "four", "five"];

function sessionsInMonth(sessions: Session[], key: string): Session[] {
  return sessions.filter((session) => monthKey(session.startedAt) === key);
}

function totalCost(sessions: Session[]): number {
  return sumMoney(sessions.map((session) => session.cost));
}

function totalKwh(sessions: Session[]): number {
  return sessions.reduce((sum, session) => sum + session.kwh, 0);
}

export function buildHome(sessions: Session[], now = new Date()): HomeModel {
  const current = monthKeyOf(now);
  const monthSessions = sessionsInMonth(sessions, current);
  const chart = buildChart(sessions, now);
  return {
    monthLabel: longMonth(current),
    eyebrow: `This month · ${longMonth(current)}`,
    spend: totalCost(monthSessions),
    kwh: totalKwh(monthSessions),
    count: monthSessions.length,
    chart,
    chartSummary: chart.map((month) => `${longMonth(month.key)} ${chartAmount(month.total)}`).join(", "),
    recent: [...sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id)),
    hasAny: sessions.length > 0,
  };
}

function buildChart(sessions: Session[], now: Date): ChartMonth[] {
  if (sessions.length === 0) return [];
  const current = monthKeyOf(now);
  const keys = sessions.map((session) => monthKey(session.startedAt));
  const earliest = keys.reduce((left, right) => (left < right ? left : right));
  const latest = keys.reduce((left, right) => (left > right ? left : right));
  const end = current > latest ? current : latest;
  const span: string[] = [];
  let cursor = earliest;
  for (let guard = 0; guard < 36 && cursor <= end; guard += 1) {
    span.push(cursor);
    cursor = shiftMonth(cursor, 1);
  }
  const visible = span.slice(-6);
  const years = new Set(visible.map((key) => key.slice(0, 4)));
  return visible.map((key) => {
    const inMonth = sessionsInMonth(sessions, key);
    const segments = PROVIDERS.map((provider) => ({
      provider: provider.id,
      amount: totalCost(inMonth.filter((session) => session.provider === provider.id)),
    })).filter((segment) => segment.amount > 0);
    const label = years.size > 1 ? `${shortMonth(key)} ${key.slice(2, 4)}` : shortMonth(key);
    return { key, label, total: totalCost(inMonth), segments };
  });
}

export function buildInsights(sessions: Session[], settings: Settings, now = new Date()): InsightCard[] {
  const cards: InsightCard[] = [];
  const price = priceCard(sessions, settings.currency);
  if (price) cards.push(price);
  const change = changeCard(sessions, settings.currency, now);
  if (change) cards.push(change);
  const efficiency = efficiencyCard(sessions, settings.currency);
  if (efficiency) cards.push(efficiency);
  const loss = lossCard(sessions, settings.batteryKwh);
  if (loss) cards.push(loss);
  const petrol = petrolCard(sessions, settings, now);
  if (petrol) cards.push(petrol);
  return cards;
}

export function missingHint(sessions: Session[], settings: Settings, cards: InsightCard[]): string | null {
  if (sessions.length === 0) return null;
  const present = new Set(cards.map((card) => card.id));
  const missing: string[] = [];
  if (!present.has("efficiency")) missing.push("odometer readings");
  if (!present.has("loss")) missing.push("battery percent");
  if (!present.has("petrol") && !(settings.petrolMonthly != null && settings.petrolMonthly > 0)) {
    missing.push("a petrol figure in Settings");
  }
  if (missing.length === 0) return null;
  return `Add ${joinAnd(missing)} for more.`;
}

function priceCard(sessions: Session[], currency: string): InsightCard | null {
  const usable = sessions.filter((session) => session.kwh > 0);
  if (usable.length === 0) return null;
  const kwh = totalKwh(usable);
  const cost = totalCost(usable);
  const grouped = new Map<ProviderId, Session[]>();
  for (const session of usable) {
    const list = grouped.get(session.provider) ?? [];
    list.push(session);
    grouped.set(session.provider, list);
  }
  const rows = [...grouped.entries()]
    .map(([provider, list]) => {
      const providerKwh = totalKwh(list);
      const providerCost = totalCost(list);
      return {
        id: provider,
        label: providerById(provider).name,
        value: formatRate(providerCost / providerKwh, currency),
        note: `${list.length} ${list.length === 1 ? "session" : "sessions"}`,
        color: providerById(provider).color,
        rate: providerCost / providerKwh,
      };
    })
    .sort((a, b) => a.rate - b.rate);
  const cheapest = rows.length >= 2 ? rows[0] : null;
  const countWord = rows.length < COUNT_WORDS.length ? COUNT_WORDS[rows.length] : String(rows.length);
  const body = cheapest
    ? `Across ${usable.length} ${usable.length === 1 ? "session" : "sessions"}. ${cheapest.label} is the cheapest of the ${countWord}.`
    : `Across ${usable.length} ${usable.length === 1 ? "session" : "sessions"}.`;
  return {
    id: "price",
    kicker: "Average price",
    stat: `${formatRate(cost / kwh, currency)}/kWh`,
    body,
    rows: rows.map((row) => ({
      id: row.id,
      label: row.label,
      value: row.value,
      note: row.note,
      color: row.color,
      badge: cheapest && row.id === cheapest.id ? "Cheapest" : undefined,
    })),
  };
}

function changeCard(sessions: Session[], currency: string, now: Date): InsightCard | null {
  const currentKey = monthKeyOf(now);
  const previousKey = shiftMonth(currentKey, -1);
  const current = sessionsInMonth(sessions, currentKey);
  const previous = sessionsInMonth(sessions, previousKey);
  if (current.length === 0 || previous.length === 0) return null;
  const thisCost = totalCost(current);
  const lastCost = totalCost(previous);
  const diff = Math.round((thisCost - lastCost) * 100) / 100;
  const thisLabel = longMonth(currentKey);
  const lastLabel = longMonth(previousKey);
  const partial = isCurrentMonthPartial(now);
  const energy = `Energy is ${formatKwhCompact(totalKwh(current))}, versus ${formatKwhCompact(totalKwh(previous))} in ${lastLabel}.`;
  if (Math.abs(diff) < 0.005) {
    return {
      id: "change",
      kicker: "This month vs last",
      stat: "About the same",
      body: `${thisLabel} and ${lastLabel} are both ${formatMoney(thisCost, currency)}.${partial ? " The month isn't over." : ""} ${energy}`,
    };
  }
  const direction = diff > 0 ? "more" : "less";
  const pct = lastCost > 0 ? Math.round((Math.abs(diff) / lastCost) * 100) : null;
  const spend = partial
    ? `${thisLabel} is ${formatMoney(thisCost, currency)} so far`
    : `${thisLabel} was ${formatMoney(thisCost, currency)}`;
  const percent = pct == null ? "" : ` (${pct}% ${direction})`;
  const tail = partial ? " The month isn't over." : "";
  return {
    id: "change",
    kicker: "This month vs last",
    stat: `${formatMoney(Math.abs(diff), currency)} ${direction}`,
    body: `${spend}, against ${formatMoney(lastCost, currency)} in ${lastLabel}${percent}.${tail} ${energy}`,
  };
}

/**
 * Energy bought between odometer readings is the kWh on the session where the
 * earlier reading was taken, plus any sessions after it and before the next
 * reading. The fill at the later reading belongs to the following stretch.
 */
function efficiencyCard(sessions: Session[], currency: string): InsightCard | null {
  const marked = sessions
    .filter((session) => session.odometerKm != null && session.odometerKm >= 0)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt) || (a.odometerKm ?? 0) - (b.odometerKm ?? 0));
  if (marked.length < 2) return null;
  let distance = 0;
  let kwh = 0;
  let cost = 0;
  for (let index = 0; index < marked.length - 1; index += 1) {
    const start = marked[index];
    const end = marked[index + 1];
    const leg = (end.odometerKm ?? 0) - (start.odometerKm ?? 0);
    if (leg <= 0 || start.startedAt >= end.startedAt) continue;
    distance += leg;
    for (const session of sessions) {
      if (session.startedAt >= start.startedAt && session.startedAt < end.startedAt) {
        kwh += session.kwh;
        cost += session.cost;
      }
    }
  }
  if (distance < 1 || kwh <= 0) return null;
  const per100 = (kwh / distance) * 100;
  const perKm = cost / distance;
  if (cost <= 0) {
    return {
      id: "efficiency",
      kicker: "On the road",
      stat: `${per100.toLocaleString("en-SG", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kWh`,
      body: `Per 100 km, from energy bought between odometer readings, over ${formatKm(distance)}.`,
    };
  }
  return {
    id: "efficiency",
    kicker: "Cost per km",
    stat: formatMoney(perKm, currency),
    body: `Per kilometre, over ${formatKm(distance)} between odometer readings. That's ${formatKwhTenth(per100)} per 100 km.`,
  };
}

function lossCard(sessions: Session[], capacity: number): InsightCard | null {
  let added = 0;
  let paid = 0;
  let count = 0;
  for (const session of sessions) {
    if (session.batteryBefore == null || session.batteryAfter == null) continue;
    if (session.batteryAfter <= session.batteryBefore) continue;
    if (session.batteryBefore < 0 || session.batteryAfter > 100) continue;
    if (session.kwh <= 0) continue;
    added += ((session.batteryAfter - session.batteryBefore) / 100) * capacity;
    paid += session.kwh;
    count += 1;
  }
  if (count === 0 || paid <= 0) return null;
  const sessionWord = count === 1 ? "session" : "sessions";
  if (added > paid + 0.05) {
    return {
      id: "loss",
      kicker: "Charging loss",
      stat: "Check pack size",
      body: `Battery readings imply ${formatKwhTenth(added)} added, which is more than the ${formatKwhTenth(paid)} you paid for across ${count} ${sessionWord}. The ${trimCapacity(capacity)} kWh pack size in Settings may be high.`,
    };
  }
  const lossPct = Math.round(((paid - added) / paid) * 100);
  const stat = lossPct <= 0 ? "Almost none" : `${lossPct}% loss`;
  return {
    id: "loss",
    kicker: "Charging loss",
    stat,
    body: `Of the ${formatKwhTenth(paid)} you paid for, about ${formatKwhTenth(added)} reached the battery, across ${count} ${sessionWord}. This assumes a ${trimCapacity(capacity)} kWh pack.`,
  };
}

function petrolCard(sessions: Session[], settings: Settings, now: Date): InsightCard | null {
  if (settings.petrolMonthly == null || settings.petrolMonthly <= 0) return null;
  const current = sessionsInMonth(sessions, monthKeyOf(now));
  if (current.length === 0) return null;
  const spend = totalCost(current);
  const petrol = settings.petrolMonthly;
  const diff = Math.round((spend - petrol) * 100) / 100;
  const partial = isCurrentMonthPartial(now);
  const charging = partial
    ? `Charging so far this month is ${formatMoney(spend, settings.currency)}.`
    : `Charging this month is ${formatMoney(spend, settings.currency)}.`;
  const usedTo = `You used to spend ${formatMoney(petrol, settings.currency)} a month on petrol.`;
  if (Math.abs(diff) < 0.005) {
    return {
      id: "petrol",
      kicker: "Compared with petrol",
      stat: "About the same",
      body: `${charging} That matches the ${formatMoney(petrol, settings.currency)} you used to spend on petrol.`,
    };
  }
  return {
    id: "petrol",
    kicker: "Compared with petrol",
    stat: `${formatMoney(Math.abs(diff), settings.currency)} ${diff < 0 ? "less" : "more"}`,
    body: `${charging} ${usedTo}`,
  };
}

function trimCapacity(capacity: number): string {
  return capacity.toLocaleString("en-SG", { maximumFractionDigits: 1 });
}

function joinAnd(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} or ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, or ${items[items.length - 1]}`;
}
