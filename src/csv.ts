import { parseNum, roundMoney } from "./format";
import { providerById, PROVIDERS, type ProviderId, type Session } from "./types";

const HEADER = [
  "id",
  "provider",
  "location",
  "started_at",
  "kwh",
  "cost",
  "rate_per_kwh",
  "duration_min",
  "odometer_km",
  "battery_before_pct",
  "battery_after_pct",
];

function cell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  if (/[",\n]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

export function toCsv(sessions: Session[]): string {
  const lines = [HEADER.join(",")];
  const sorted = [...sessions].sort((a, b) => a.startedAt.localeCompare(b.startedAt) || a.id.localeCompare(b.id));
  for (const session of sorted) {
    lines.push(
      [
        cell(session.id),
        cell(providerById(session.provider).name),
        cell(session.location),
        cell(session.startedAt),
        String(session.kwh),
        session.cost.toFixed(2),
        session.rate ?? "",
        session.durationMin ?? "",
        session.odometerKm ?? "",
        session.batteryBefore ?? "",
        session.batteryAfter ?? "",
      ].join(","),
    );
  }
  return `\uFEFF${lines.join("\n")}\n`;
}

export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          value += '"';
          index += 1;
        } else quoted = false;
      } else value += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(value);
      value = "";
    } else if (char === "\n") {
      row.push(value);
      rows.push(row);
      row = [];
      value = "";
    } else value += char;
  }
  if (value.length > 0 || row.length > 0) {
    row.push(value);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((item) => item.trim() !== ""));
}

function column(header: string[], names: string[]): number {
  return header.findIndex((name) => names.includes(name));
}

function read(cells: string[], index: number): string {
  if (index < 0) return "";
  return (cells[index] ?? "").trim();
}

export function parseProviderName(raw: string): ProviderId | null {
  const value = raw.trim().toLowerCase();
  if (!value) return null;
  if (value === "tesla" || value.includes("tesla") || value.includes("supercharg")) return "tesla";
  if (value === "sp" || value.includes("sp mobility") || value.includes("spmobility") || value.includes("sp group")) return "sp";
  if (value === "cdg" || value.includes("cdg") || value.includes("engie")) return "cdg";
  if (value === "volt" || value.includes("volt")) return "volt";
  return "other";
}

function normalizeWhen(startedAt: string, date: string, time: string): string | null {
  const direct = startedAt.trim();
  if (direct) {
    if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(direct)) {
      const parsed = new Date(direct);
      return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
    }
    const match = direct.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
    if (match) return `${match[1]}T${match[2]}:00+08:00`;
    const parsed = new Date(direct);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const clock = /^\d{2}:\d{2}/.test(time) ? time.slice(0, 5) : "12:00";
  return `${date}T${clock}:00+08:00`;
}

function optionalNumber(raw: string): number | null {
  if (!raw.trim()) return null;
  return parseNum(raw);
}

export function sessionsFromCsv(text: string): Session[] {
  const table = parseCsv(text);
  if (table.length < 2) return [];
  const header = table[0].map((item) => item.trim().toLowerCase().replace(/\s+/g, "_"));
  const providerCol = column(header, ["provider", "network", "charger"]);
  const locationCol = column(header, ["location", "site", "place"]);
  const startedCol = column(header, ["started_at", "start", "datetime", "date_time", "timestamp"]);
  const dateCol = column(header, ["date"]);
  const timeCol = column(header, ["time"]);
  const kwhCol = column(header, ["kwh", "energy", "energy_kwh"]);
  const costCol = column(header, ["cost", "amount", "total", "price"]);
  const rateCol = column(header, ["rate_per_kwh", "rate", "tariff"]);
  const durationCol = column(header, ["duration_min", "duration", "minutes", "mins"]);
  const odoCol = column(header, ["odometer_km", "odometer", "odo", "odo_km"]);
  const beforeCol = column(header, ["battery_before_pct", "battery_before", "soc_before"]);
  const afterCol = column(header, ["battery_after_pct", "battery_after", "soc_after"]);
  const now = new Date().toISOString();
  const sessions: Session[] = [];

  for (const cells of table.slice(1)) {
    const provider = parseProviderName(read(cells, providerCol));
    const kwh = parseNum(read(cells, kwhCol));
    const cost = parseNum(read(cells, costCol));
    const startedAt = normalizeWhen(read(cells, startedCol), read(cells, dateCol), read(cells, timeCol));
    if (!provider || kwh == null || kwh < 0 || cost == null || cost < 0 || !startedAt) continue;
    sessions.push({
      id: crypto.randomUUID(),
      provider,
      location: read(cells, locationCol),
      startedAt,
      kwh,
      cost: roundMoney(cost),
      rate: optionalNumber(read(cells, rateCol)),
      durationMin: optionalNumber(read(cells, durationCol)),
      odometerKm: optionalNumber(read(cells, odoCol)),
      batteryBefore: optionalNumber(read(cells, beforeCol)),
      batteryAfter: optionalNumber(read(cells, afterCol)),
      createdAt: now,
      updatedAt: now,
    });
  }
  return sessions;
}

export function knownProviderNames(): string[] {
  return PROVIDERS.map((provider) => provider.name);
}
