import { CURRENCIES, DEFAULT_SETTINGS, PROVIDER_IDS, type Database, type ProviderId, type Session, type Settings } from "./types";

const KEY = "charge-log.v1";

let memory: Database | null = null;
let persistent = true;

function probe(): void {
  try {
    const probeKey = `${KEY}.probe`;
    localStorage.setItem(probeKey, "1");
    localStorage.removeItem(probeKey);
    persistent = true;
  } catch {
    persistent = false;
  }
}

if (typeof localStorage !== "undefined") probe();

export function isPersistent(): boolean {
  return persistent;
}

function empty(): Database {
  return { sessions: [], settings: { ...DEFAULT_SETTINGS } };
}

function isProvider(value: string): value is ProviderId {
  return (PROVIDER_IDS as readonly string[]).includes(value);
}

function normalizeSession(value: unknown): Session | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<Session>;
  if (typeof row.id !== "string" || !row.id) return null;
  if (typeof row.provider !== "string" || !isProvider(row.provider)) return null;
  if (typeof row.startedAt !== "string" || Number.isNaN(new Date(row.startedAt).getTime())) return null;
  if (typeof row.kwh !== "number" || !Number.isFinite(row.kwh)) return null;
  if (typeof row.cost !== "number" || !Number.isFinite(row.cost)) return null;
  return {
    id: row.id,
    provider: row.provider,
    location: typeof row.location === "string" ? row.location : "",
    startedAt: row.startedAt,
    kwh: row.kwh,
    cost: row.cost,
    rate: typeof row.rate === "number" && Number.isFinite(row.rate) ? row.rate : null,
    durationMin: typeof row.durationMin === "number" && Number.isFinite(row.durationMin) ? row.durationMin : null,
    odometerKm: typeof row.odometerKm === "number" && Number.isFinite(row.odometerKm) ? row.odometerKm : null,
    batteryBefore: typeof row.batteryBefore === "number" && Number.isFinite(row.batteryBefore) ? row.batteryBefore : null,
    batteryAfter: typeof row.batteryAfter === "number" && Number.isFinite(row.batteryAfter) ? row.batteryAfter : null,
    createdAt: typeof row.createdAt === "string" ? row.createdAt : row.startedAt,
    updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : row.startedAt,
  };
}

function normalizeSettings(value: unknown): Settings {
  const row = value && typeof value === "object" ? (value as Partial<Settings>) : {};
  const battery =
    typeof row.batteryKwh === "number" && row.batteryKwh >= 20 && row.batteryKwh <= 150 ? row.batteryKwh : DEFAULT_SETTINGS.batteryKwh;
  const currency =
    typeof row.currency === "string" && (CURRENCIES as readonly string[]).includes(row.currency)
      ? row.currency
      : DEFAULT_SETTINGS.currency;
  const petrol = typeof row.petrolMonthly === "number" && row.petrolMonthly > 0 ? row.petrolMonthly : null;
  return { batteryKwh: battery, currency, petrolMonthly: petrol };
}

export function loadDatabase(): Database {
  if (memory && !persistent) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as Partial<Database>;
    const sessions = Array.isArray(parsed.sessions)
      ? parsed.sessions.map(normalizeSession).filter((session): session is Session => session !== null)
      : [];
    return { sessions, settings: normalizeSettings(parsed.settings) };
  } catch {
    persistent = false;
    return memory ?? empty();
  }
}

export function saveDatabase(database: Database): void {
  memory = database;
  try {
    localStorage.setItem(KEY, JSON.stringify(database));
    persistent = true;
  } catch {
    persistent = false;
  }
}
