import { CURRENCIES } from "./types";

const SG = "Asia/Singapore";

export function parseNum(raw: string): number | null {
  const trimmed = raw.trim().replace(/,/g, "");
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function sumMoney(values: number[]): number {
  return values.reduce((sum, value) => sum + Math.round(value * 100), 0) / 100;
}

/** Fixed decimals, then drop trailing zeros. */
export function trimNumber(value: number, digits: number): string {
  return value
    .toFixed(digits)
    .replace(/(\.\d*?)0+$/, "$1")
    .replace(/\.$/, "");
}

function datePart(date: Date, type: Intl.DateTimeFormatPartTypes, options: Intl.DateTimeFormatOptions): string {
  const part = new Intl.DateTimeFormat("en-SG", { timeZone: SG, ...options })
    .formatToParts(date)
    .find((item) => item.type === type);
  return part?.value ?? "";
}

export function singaporeDate(date: Date): string {
  const year = datePart(date, "year", { year: "numeric" });
  const month = datePart(date, "month", { month: "2-digit" }).padStart(2, "0");
  const day = datePart(date, "day", { day: "2-digit" }).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function singaporeTime(date: Date): string {
  const options: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
  let hour = datePart(date, "hour", options);
  const minute = datePart(date, "minute", options).padStart(2, "0");
  if (hour === "24") hour = "00";
  return `${hour.padStart(2, "0")}:${minute}`;
}

export function singaporeParts(iso: string): { date: string; time: string } {
  const date = new Date(iso);
  return { date: singaporeDate(date), time: singaporeTime(date) };
}

export function monthKey(iso: string): string {
  return singaporeDate(new Date(iso)).slice(0, 7);
}

export function monthKeyOf(date: Date): string {
  return singaporeDate(date).slice(0, 7);
}

export function shiftMonth(key: string, delta: number): string {
  const [year, month] = key.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isCurrentMonthPartial(now: Date): boolean {
  const [year, month, day] = singaporeDate(now).split("-").map(Number);
  return day < daysInMonth(year, month);
}

function utcMonthDate(key: string): Date {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 15));
}

export function longMonth(key: string): string {
  return new Intl.DateTimeFormat("en-SG", { month: "long", timeZone: "UTC" }).format(utcMonthDate(key));
}

export function shortMonth(key: string): string {
  return new Intl.DateTimeFormat("en-SG", { month: "short", timeZone: "UTC" }).format(utcMonthDate(key));
}

export function formatDay(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const sameYear = singaporeDate(date).slice(0, 4) === singaporeDate(now).slice(0, 4);
  return new Intl.DateTimeFormat("en-SG", {
    timeZone: SG,
    day: "numeric",
    month: "short",
    year: sameYear ? undefined : "numeric",
  }).format(date);
}

export function currencySymbol(currency: string): string {
  switch (currency) {
    case "SGD":
      return "S$";
    case "USD":
      return "US$";
    case "MYR":
      return "RM";
    case "EUR":
      return "€";
    case "GBP":
      return "£";
    case "AUD":
      return "A$";
    default:
      return `${currency} `;
  }
}

export function isKnownCurrency(currency: string): currency is (typeof CURRENCIES)[number] {
  return (CURRENCIES as readonly string[]).includes(currency);
}

function finiteAmount(amount: number): number {
  return Number.isFinite(amount) ? amount : 0;
}

export function formatMoney(amount: number, currency: string): string {
  const text = roundMoney(finiteAmount(amount)).toLocaleString("en-SG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currencySymbol(currency)}${text}`;
}

export function formatRate(amount: number, currency: string): string {
  const text = finiteAmount(amount).toLocaleString("en-SG", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
  return `${currencySymbol(currency)}${text}`;
}

export function formatKwh(amount: number): string {
  const text = amount.toLocaleString("en-SG", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return `${text} kWh`;
}

export function formatKwhCompact(amount: number): string {
  const digits = Math.abs(amount) >= 10 ? 1 : 2;
  const text = amount.toLocaleString("en-SG", { minimumFractionDigits: 0, maximumFractionDigits: digits });
  return `${text} kWh`;
}

export function formatKwhTenth(amount: number): string {
  const text = amount.toLocaleString("en-SG", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `${text} kWh`;
}

export function formatKm(amount: number): string {
  return `${Math.round(amount).toLocaleString("en-SG")} km`;
}

export function chartAmount(amount: number): string {
  const rounded = roundMoney(finiteAmount(amount));
  if (Number.isInteger(rounded)) return rounded.toLocaleString("en-SG");
  return rounded.toLocaleString("en-SG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** One middle dot between metadata fragments. */
export const META_SEPARATOR = " · ";

/** Drop blank metadata so a join never leaves a doubled separator. */
export function metaSegments(parts: ReadonlyArray<string | null | undefined | false>): string[] {
  return parts.filter((part): part is string => typeof part === "string" && part.trim().length > 0);
}

/** Join visible metadata with one middle dot. */
export function joinMeta(parts: ReadonlyArray<string | null | undefined | false>): string {
  return metaSegments(parts).join(META_SEPARATOR);
}

/** 90 → "1h 30m", 60 → "1h 0m", 45 → "45m". Blank when there is no time. */
export function formatHoursMinutes(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes) || minutes <= 0) return "—";
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours <= 0) return `${mins}m`;
  return `${hours}h ${mins}m`;
}

/** Compact session length so a Recent row can keep duration on its second line. 24 → "24m". */
export function formatDuration(minutes: number): string {
  const rounded = Math.round(minutes);
  if (!Number.isFinite(rounded)) return "";
  return `${rounded}m`;
}

export interface RecentExtraSegment {
  key: "duration" | "myr";
  text: string;
  note: boolean;
}

/** Duration and the original MYR amount, in display order. Empty values are omitted. */
export function recentExtraSegments(session: {
  durationMin: number | null;
  costMyr: number | null;
}): RecentExtraSegment[] {
  const segments: RecentExtraSegment[] = [];
  if (session.durationMin != null) {
    const text = formatDuration(session.durationMin);
    if (text) segments.push({ key: "duration", text, note: false });
  }
  if (session.costMyr != null) segments.push({ key: "myr", text: `RM ${session.costMyr.toFixed(2)}`, note: true });
  return segments.filter((segment) => segment.text.trim().length > 0);
}

/** Recent-row trailing metadata, e.g. "45m · RM 57.30". */
export function formatRecentExtra(session: { durationMin: number | null; costMyr: number | null }): string {
  return joinMeta(recentExtraSegments(session).map((segment) => segment.text));
}

/** Energy that can go into a kWh total or a $/kWh average. Blank and zero do not. */
export function knownEnergy(kwh: number | null): number | null {
  if (typeof kwh !== "number" || !Number.isFinite(kwh) || kwh <= 0) return null;
  return kwh;
}
