import {
  chartAmount,
  formatKwhCompact,
  formatKwhTenth,
  formatKm,
  formatMoney,
  formatRate,
  isCurrentMonthPartial,
  knownEnergy,
  longMonth,
  monthKey,
  monthKeyOf,
  shiftMonth,
  shortMonth,
  sumMoney,
} from "./format";
import { normalizeSettings } from "./storage";
import { providerById, PROVIDERS, type ProviderId, type Session, type Settings } from "./types";
import { listVehicles, resolveVehicle, resolveVehicleId } from "./vehicles";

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
  /** False when this month's energy was never logged, so the UI can skip "0 kWh". */
  showEnergy: boolean;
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
  return sumMoney(sessions.map((session) => (Number.isFinite(session.cost) ? session.cost : 0)));
}

function totalKwh(sessions: Session[]): number {
  return sessions.reduce((sum, session) => sum + (knownEnergy(session.kwh) ?? 0), 0);
}

function hasEnergy(sessions: Session[]): boolean {
  return sessions.some((session) => knownEnergy(session.kwh) != null);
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
    showEnergy: hasEnergy(monthSessions),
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
  const ready = normalizeSettings(settings);
  const cards: InsightCard[] = [];
  const price = priceCard(sessions, ready.currency);
  if (price) cards.push(price);
  const change = changeCard(sessions, ready.currency, now);
  if (change) cards.push(change);
  const acdc = acdcCard(sessions, ready.currency, now);
  if (acdc) cards.push(acdc);
  const cars = carsCard(sessions, ready, now);
  if (cars) cards.push(cars);
  const efficiency = efficiencyCard(sessions, ready);
  if (efficiency) cards.push(efficiency);
  const loss = lossCard(sessions, ready);
  if (loss) cards.push(loss);
  const petrol = petrolCard(sessions, ready, now);
  if (petrol) cards.push(petrol);
  return cards;
}

export function missingHint(sessions: Session[], settings: Settings, cards: InsightCard[]): string | null {
  if (sessions.length === 0) return null;
  const present = new Set(cards.map((card) => card.id));
  const missing: string[] = [];
  const carsKnowDistance = cards.some((card) => card.id === "cars" && card.rows?.some((row) => row.note?.includes("/km")));
  if (!present.has("efficiency") && !carsKnowDistance) missing.push("odometer readings");
  if (!present.has("petrol") && !(settings.petrolMonthly != null && settings.petrolMonthly > 0)) {
    missing.push("a petrol or diesel figure in Settings");
  }
  if (missing.length === 0) return null;
  return `Add ${joinAnd(missing)} for more.`;
}

function priceCard(sessions: Session[], currency: string): InsightCard | null {
  const usable = sessions.filter((session) => knownEnergy(session.kwh) != null);
  const kwh = totalKwh(usable);
  if (!(kwh > 0)) return null;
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
    .filter((row) => Number.isFinite(row.rate))
    .sort((a, b) => a.rate - b.rate);
  if (rows.length === 0) return null;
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
  const thisKwh = totalKwh(current);
  const lastKwh = totalKwh(previous);
  const energy =
    thisKwh > 0 || lastKwh > 0
      ? ` Energy is ${formatKwhCompact(thisKwh)}, versus ${formatKwhCompact(lastKwh)} in ${lastLabel}.`
      : "";
  if (Math.abs(diff) < 0.005) {
    return {
      id: "change",
      kicker: "This month vs last",
      stat: "About the same",
      body: `${thisLabel} and ${lastLabel} are both ${formatMoney(thisCost, currency)}.${partial ? " The month isn't over." : ""}${energy}`,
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
    body: `${spend}, against ${formatMoney(lastCost, currency)} in ${lastLabel}${percent}.${tail}${energy}`,
  };
}

function acdcCard(sessions: Session[], currency: string, now: Date): InsightCard | null {
  const key = monthKeyOf(now);
  const month = sessionsInMonth(sessions, key);
  const tagged = month.filter((session) => session.chargeType === "ac" || session.chargeType === "dc");
  if (tagged.length === 0) return null;
  const ac = totalCost(month.filter((session) => session.chargeType === "ac"));
  const dc = totalCost(month.filter((session) => session.chargeType === "dc"));
  const spend = totalCost(month);
  const label = longMonth(key);
  const untagged = month.length - tagged.length;
  const blank =
    untagged > 0 ? ` ${untagged} ${untagged === 1 ? "session isn't" : "sessions aren't"} tagged.` : "";
  if (dc <= 0 && ac > 0) {
    return {
      id: "acdc",
      kicker: "AC & DC",
      stat: "All AC",
      body: `All tagged ${label} charging was AC (${formatMoney(ac, currency)} of ${formatMoney(spend, currency)}).${blank}`,
    };
  }
  const share = spend > 0 ? Math.round((dc / spend) * 100) : 0;
  if (ac <= 0) {
    const allDc = !(spend > 0 && dc < spend - 0.005);
    return {
      id: "acdc",
      kicker: "AC & DC",
      stat: allDc ? "All fast DC" : `${share}% fast DC`,
      body: allDc
        ? `All tagged ${label} charging was DC (${formatMoney(dc, currency)} of ${formatMoney(spend, currency)}).${blank}`
        : `Fast DC was ${formatMoney(dc, currency)} of ${label}'s ${formatMoney(spend, currency)}.${blank}`,
    };
  }
  return {
    id: "acdc",
    kicker: "AC & DC",
    stat: `${share}% fast DC`,
    body: `Fast DC was ${formatMoney(dc, currency)} of ${label}'s ${formatMoney(spend, currency)}. AC was ${formatMoney(ac, currency)}.${blank}`,
  };
}

function carsCard(sessions: Session[], settings: Settings, now: Date): InsightCard | null {
  const vehicles = listVehicles(settings);
  if (vehicles.length < 2 || sessions.length === 0) return null;
  const key = monthKeyOf(now);
  const rows: InsightRow[] = vehicles.map((vehicle) => {
    const mine = sessions.filter((session) => resolveVehicleId(session, settings) === vehicle.id);
    const month = mine.filter((session) => monthKey(session.startedAt) === key);
    const monthPriced = month.filter((session) => knownEnergy(session.kwh) != null);
    const allPriced = mine.filter((session) => knownEnergy(session.kwh) != null);
    const priced = totalKwh(monthPriced) > 0 ? monthPriced : allPriced;
    const energy = totalKwh(priced);
    const rate = energy > 0 ? totalCost(priced) / energy : null;
    const stretch = stretchTotals(mine);
    const perKm = stretch && stretch.cost > 0 ? stretch.cost / stretch.distance : null;
    const note = [
      rate != null && Number.isFinite(rate) ? `${formatRate(rate, settings.currency)}/kWh` : null,
      perKm != null && Number.isFinite(perKm) ? `${formatMoney(perKm, settings.currency)}/km` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    return {
      id: vehicle.id,
      label: vehicle.name,
      value: formatMoney(totalCost(month), settings.currency),
      note: note || undefined,
    };
  });
  return {
    id: "cars",
    kicker: "By car",
    stat: `${vehicles.length} cars`,
    body: `${longMonth(key)} spend for each car.`,
    rows,
  };
}

interface Stretch {
  distance: number;
  kwh: number;
  cost: number;
}

/**
 * Energy bought between odometer readings is the kWh on the session where the
 * earlier reading was taken, plus any sessions after it and before the next
 * reading. The fill at the later reading belongs to the following stretch.
 * Dollar-only sessions still count toward the cost of the stretch.
 */
function stretchTotals(sessions: Session[]): Stretch | null {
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
        kwh += knownEnergy(session.kwh) ?? 0;
        cost += Number.isFinite(session.cost) ? session.cost : 0;
      }
    }
  }
  if (distance < 1 || (kwh <= 0 && cost <= 0)) return null;
  return { distance, kwh, cost };
}

function efficiencyCard(sessions: Session[], settings: Settings): InsightCard | null {
  const vehicles = listVehicles(settings);
  const spans = vehicles
    .map((vehicle) => ({
      vehicle,
      totals: stretchTotals(sessions.filter((session) => resolveVehicleId(session, settings) === vehicle.id)),
    }))
    .filter((item): item is { vehicle: (typeof vehicles)[number]; totals: Stretch } => item.totals != null);
  if (spans.length !== 1) return null;
  const card = efficiencyFromTotals(spans[0].totals, settings.currency);
  if (!card || vehicles.length < 2) return card;
  return { ...card, body: `${spans[0].vehicle.name}. ${card.body}` };
}

function efficiencyFromTotals(totals: Stretch, currency: string): InsightCard | null {
  const { distance, kwh, cost } = totals;
  if (kwh <= 0 && cost <= 0) return null;
  const perKm = cost / distance;
  if (kwh <= 0) {
    return {
      id: "efficiency",
      kicker: "Cost per km",
      stat: formatMoney(perKm, currency),
      body: `Per kilometre, over ${formatKm(distance)} between odometer readings.`,
    };
  }
  const per100 = (kwh / distance) * 100;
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

function lossCard(sessions: Session[], settings: Settings): InsightCard | null {
  let added = 0;
  let paid = 0;
  let count = 0;
  const packs = new Set<number>();
  for (const session of sessions) {
    const energy = knownEnergy(session.kwh);
    if (session.batteryBefore == null || session.batteryAfter == null) continue;
    if (session.batteryAfter <= session.batteryBefore) continue;
    if (session.batteryBefore < 0 || session.batteryAfter > 100) continue;
    if (energy == null) continue;
    const capacity = resolveVehicle(session, settings).batteryKwh;
    added += ((session.batteryAfter - session.batteryBefore) / 100) * capacity;
    paid += energy;
    packs.add(capacity);
    count += 1;
  }
  if (count === 0 || paid <= 0) return null;
  const sessionWord = count === 1 ? "session" : "sessions";
  const packNote =
    packs.size <= 1
      ? `This assumes a ${trimCapacity([...packs][0] ?? settings.batteryKwh)} kWh pack.`
      : "This uses each car's pack size.";
  if (added > paid + 0.05) {
    const hint =
      packs.size <= 1
        ? `The ${trimCapacity([...packs][0] ?? settings.batteryKwh)} kWh pack size in Settings may be high.`
        : "One of the pack sizes in Settings may be high.";
    return {
      id: "loss",
      kicker: "Charging loss",
      stat: "Check pack size",
      body: `Battery readings imply ${formatKwhTenth(added)} added, which is more than the ${formatKwhTenth(paid)} you paid for across ${count} ${sessionWord}. ${hint}`,
    };
  }
  const lossPct = Math.round(((paid - added) / paid) * 100);
  const stat = lossPct <= 0 ? "Almost none" : `${lossPct}% loss`;
  return {
    id: "loss",
    kicker: "Charging loss",
    stat,
    body: `Of the ${formatKwhTenth(paid)} you paid for, about ${formatKwhTenth(added)} reached the battery, across ${count} ${sessionWord}. ${packNote}`,
  };
}

/** Monthly charging spend versus the petrol or diesel figure saved in Settings. */
export function petrolComparison(sessions: Session[], settings: Settings, now = new Date()): InsightCard | null {
  return petrolCard(sessions, normalizeSettings(settings), now);
}

function petrolCard(sessions: Session[], settings: Settings, now: Date): InsightCard | null {
  if (settings.petrolMonthly == null || settings.petrolMonthly <= 0) return null;
  const current = sessionsInMonth(sessions, monthKeyOf(now));
  if (current.length === 0) return null;
  const spend = totalCost(current);
  if (!(spend > 0)) return null;
  const petrol = settings.petrolMonthly;
  const diff = Math.round((spend - petrol) * 100) / 100;
  const partial = isCurrentMonthPartial(now);
  const charging = partial
    ? `Charging so far this month is ${formatMoney(spend, settings.currency)}.`
    : `Charging this month is ${formatMoney(spend, settings.currency)}.`;
  const fuel = formatMoney(petrol, settings.currency);
  if (Math.abs(diff) < 0.005) {
    return {
      id: "petrol",
      kicker: "Vs petrol / diesel",
      stat: "About the same",
      body: `${charging} That matches the ${fuel} a month you used to spend on petrol or diesel.`,
    };
  }
  if (diff < 0) {
    return {
      id: "petrol",
      kicker: "Vs petrol / diesel",
      stat: `${formatMoney(Math.abs(diff), settings.currency)} saved`,
      body: `${charging} That's less than the ${fuel} a month you used to spend on petrol or diesel.`,
    };
  }
  return {
    id: "petrol",
    kicker: "Vs petrol / diesel",
    stat: `${formatMoney(diff, settings.currency)} more`,
    body: `${charging} That's more than the ${fuel} a month you used to spend on petrol or diesel.`,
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
