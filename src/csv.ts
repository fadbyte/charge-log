import { parseNum, roundMoney } from "./format";
import { splitPlace } from "./places";
import { normalizeSettings } from "./storage";
import { addCustomProvider, sessionProviderName } from "./providers";
import { providerById, PROVIDERS, type ChargeType, type ProviderId, type Session, type Settings, type Vehicle } from "./types";
import { isUntouchedPlaceholder } from "./vehicles";

const HEADER = [
  "id",
  "provider",
  "location",
  "address",
  "started_at",
  "kwh",
  "cost",
  "rate_per_kwh",
  "duration_min",
  "odometer_km",
  "battery_before_pct",
  "battery_after_pct",
  "vehicle",
  "charge_type",
  "cost_myr",
  "start_soc",
  "end_soc",
];

function cell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  if (/[",\n]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

function vehicleName(session: Session, vehicles: Vehicle[]): string {
  if (!session.vehicleId) return "";
  return vehicles.find((vehicle) => vehicle.id === session.vehicleId)?.name ?? "";
}

export function toCsv(sessions: Session[], vehicles: Vehicle[] = []): string {
  const lines = [HEADER.join(",")];
  const sorted = [...sessions].sort((a, b) => a.startedAt.localeCompare(b.startedAt) || a.id.localeCompare(b.id));
  for (const session of sorted) {
    lines.push(
      [
        cell(session.id),
        cell(sessionProviderName(session) ?? providerById(session.provider).name),
        cell(session.location),
        cell(session.address ?? ""),
        cell(session.startedAt),
        session.kwh == null ? "" : String(session.kwh),
        session.cost.toFixed(2),
        session.rate ?? "",
        session.durationMin ?? "",
        session.odometerKm ?? "",
        session.startSoc ?? session.batteryBefore ?? "",
        session.endSoc ?? session.batteryAfter ?? "",
        cell(vehicleName(session, vehicles)),
        session.chargeType ? session.chargeType.toUpperCase() : "",
        session.costMyr != null ? session.costMyr.toFixed(2) : "",
        session.startSoc ?? session.batteryBefore ?? "",
        session.endSoc ?? session.batteryAfter ?? "",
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
  if (value === "home" || /\bhome\b/.test(value)) return "home";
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

function parseChargeType(raw: string): ChargeType | null {
  const value = raw.trim().toLowerCase();
  if (value === "ac" || value === "a/c") return "ac";
  if (value === "dc" || value === "d/c") return "dc";
  return null;
}

function vehicleIdFor(name: string, existing: Vehicle[], created: Vehicle[]): string | null {
  const trimmed = name.trim().slice(0, 40);
  if (!trimmed) return null;
  const found = [...existing, ...created].find((vehicle) => vehicle.name.toLowerCase() === trimmed.toLowerCase());
  if (found) return found.id;
  const vehicle: Vehicle = { id: crypto.randomUUID(), name: trimmed, batteryKwh: 60, homeChargingEnabled: false };
  created.push(vehicle);
  return vehicle.id;
}

export interface CsvImport {
  sessions: Session[];
  vehicles: Vehicle[];
}

/** Read sessions. Cars named in a vehicle column are appended when they are new. */
export function importCsv(text: string, existing: Vehicle[] = []): CsvImport {
  const table = parseCsv(text);
  if (table.length < 2) return { sessions: [], vehicles: existing };
  const header = table[0].map((item) => item.trim().toLowerCase().replace(/\s+/g, "_"));
  const providerCol = column(header, ["provider", "network", "charger"]);
  const locationCol = column(header, ["location", "site", "place"]);
  const addressCol = column(header, ["address", "full_address", "street"]);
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
  const startCol = column(header, ["start_soc", "startsoc", "start_percent"]);
  const endCol = column(header, ["end_soc", "endsoc", "end_percent"]);
  const vehicleCol = column(header, ["vehicle", "car", "vehicle_name"]);
  const typeCol = column(header, ["charge_type", "charger_type", "ac_dc", "type"]);
  const myrCol = column(header, ["cost_myr", "myr", "amount_myr"]);
  const now = new Date().toISOString();
  const created: Vehicle[] = [];
  const sessions: Session[] = [];

  for (const cells of table.slice(1)) {
    const rawProvider = read(cells, providerCol);
    const provider = parseProviderName(rawProvider);
    const kwhRaw = read(cells, kwhCol);
    const kwh = kwhRaw ? parseNum(kwhRaw) : null;
    const cost = parseNum(read(cells, costCol));
    const startedAt = normalizeWhen(read(cells, startedCol), read(cells, dateCol), read(cells, timeCol));
    if (!provider || cost == null || cost < 0 || !startedAt) continue;
    if (kwhRaw && (kwh == null || kwh < 0)) continue;
    const myr = optionalNumber(read(cells, myrCol));
    const startSoc = optionalNumber(read(cells, startCol >= 0 ? startCol : beforeCol));
    const endSoc = optionalNumber(read(cells, endCol >= 0 ? endCol : afterCol));
    const batteryBefore = optionalNumber(read(cells, beforeCol)) ?? startSoc;
    const batteryAfter = optionalNumber(read(cells, afterCol)) ?? endSoc;
    const split = splitPlace(read(cells, locationCol), read(cells, addressCol));
    sessions.push({
      id: crypto.randomUUID(),
      provider,
      location: split.location,
      ...(split.address ? { address: split.address } : {}),
      startedAt,
      kwh,
      cost: roundMoney(cost),
      rate: optionalNumber(read(cells, rateCol)),
      durationMin: optionalNumber(read(cells, durationCol)),
      odometerKm: optionalNumber(read(cells, odoCol)),
      batteryBefore,
      batteryAfter,
      startSoc: startSoc ?? batteryBefore,
      endSoc: endSoc ?? batteryAfter,
      vehicleId: vehicleCol < 0 ? null : vehicleIdFor(read(cells, vehicleCol), existing, created),
      chargeType: parseChargeType(read(cells, typeCol)),
      costMyr: myr != null && myr > 0 ? roundMoney(myr) : null,
      providerName: provider === "other" ? sessionProviderName({ provider, providerName: rawProvider }) : null,
      createdAt: now,
      updatedAt: now,
    });
  }
  return { sessions, vehicles: [...existing, ...created] };
}

/**
 * Import sessions starting from an empty garage or an untouched "Car" placeholder.
 * Cars named in the file are created. The placeholder is not left behind when
 * there are no sessions yet. Installs that already have sessions keep their cars.
 */
export function applyCsvImport(
  settings: Settings,
  text: string,
  sessionCount: number,
): { sessions: Session[]; settings: Settings } {
  const existing = sessionCount === 0 && isUntouchedPlaceholder(settings) ? [] : settings.vehicles;
  const imported = importCsv(text, existing);
  const primaryVehicleId = existing.some((vehicle) => vehicle.id === settings.primaryVehicleId)
    ? settings.primaryVehicleId
    : (imported.vehicles[0]?.id ?? "");
  const legacyVehicleId = existing.some((vehicle) => vehicle.id === settings.legacyVehicleId)
    ? settings.legacyVehicleId
    : (imported.vehicles[0]?.id ?? "");
  const customProviders = imported.sessions.reduce(
    (list, session) => (session.providerName ? addCustomProvider(list, session.providerName).providers : list),
    settings.customProviders ?? [],
  );
  return {
    sessions: imported.sessions,
    settings: normalizeSettings({
      ...settings,
      vehicles: imported.vehicles,
      primaryVehicleId,
      legacyVehicleId,
      customProviders,
    }),
  };
}

export function sessionsFromCsv(text: string): Session[] {
  return importCsv(text).sessions;
}

export function knownProviderNames(): string[] {
  return PROVIDERS.map((provider) => provider.name);
}
