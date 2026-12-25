import {
  CURRENCIES,
  DEFAULT_SETTINGS,
  LEGACY_VEHICLE_ID,
  PROVIDER_IDS,
  type ChargeType,
  type Database,
  type ProviderId,
  type Session,
  type Settings,
  type Vehicle,
} from "./types";
import { normalizeCustomProviders, sessionProviderName } from "./providers";
import { isHomeSession, splitPlace } from "./places";
import { isUntouchedPlaceholder } from "./vehicles";
import { isNativePlatform, mirrorNativeBackup, readNativeBackup, shouldRestoreNativeBackup } from "./native";

export const STORAGE_KEY = "charge-log.v1";
const KEY = STORAGE_KEY;
const PACK_MIN = 20;
const PACK_MAX = 150;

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

function freshSettings(): Settings {
  return {
    batteryKwh: DEFAULT_SETTINGS.batteryKwh,
    currency: DEFAULT_SETTINGS.currency,
    petrolMonthly: null,
    vehicles: [],
    primaryVehicleId: "",
    legacyVehicleId: "",
    lastVehicleId: null,
    homeElectricityRate: null,
    patternNudge: true,
    customProviders: [],
    placeAliases: {},
  };
}

function empty(): Database {
  return { sessions: [], settings: freshSettings() };
}

function isProvider(value: string): value is ProviderId {
  return (PROVIDER_IDS as readonly string[]).includes(value);
}

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function packSize(value: unknown, fallback: number): number {
  const number = finite(value);
  if (number == null || number < PACK_MIN || number > PACK_MAX) return fallback;
  return Math.round(number * 10) / 10;
}

function optionalLabel(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().slice(0, 40);
  return trimmed || undefined;
}

/** Keep compressed image data URLs. Anything else is dropped so a bad value cannot bloat storage. */
export const PHOTO_DATA_URL_LIMIT = 400_000;

function optionalPhoto(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed.startsWith("data:image/") || trimmed.length > PHOTO_DATA_URL_LIMIT) return undefined;
  return trimmed;
}

function normalizeVehicle(value: unknown, fallbackPack: number): Vehicle | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<Vehicle>;
  if (typeof row.id !== "string" || !row.id.trim()) return null;
  const name = typeof row.name === "string" ? row.name.trim().slice(0, 40) : "";
  const vehicle: Vehicle = {
    id: row.id.trim(),
    name: name || "Car",
    batteryKwh: packSize(row.batteryKwh, fallbackPack),
  };
  const brand = optionalLabel(row.brand);
  const model = optionalLabel(row.model);
  const nickname = optionalLabel(row.nickname);
  const photoDataUrl = optionalPhoto(row.photoDataUrl);
  if (brand) vehicle.brand = brand;
  if (model) vehicle.model = model;
  if (nickname) vehicle.nickname = nickname;
  if (photoDataUrl) vehicle.photoDataUrl = photoDataUrl;
  if (row.homeChargingEnabled === true) vehicle.homeChargingEnabled = true;
  if (row.homeChargingEnabled === false) vehicle.homeChargingEnabled = false;
  const homeRate = finite(row.homeRate);
  if (homeRate != null && homeRate >= 0 && homeRate <= 5) vehicle.homeRate = Math.round(homeRate * 1000) / 1000;
  return vehicle;
}

function normalizePlaceAliases(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const aliases: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw !== "string") continue;
    const normalized = key.trim().toLowerCase().replace(/\s+/g, " ");
    const name = raw.trim().slice(0, 80);
    if (normalized && name) aliases[normalized] = name;
  }
  return aliases;
}

function homeRateValue(value: unknown): number | null {
  const rate = finite(value);
  if (rate == null || rate < 0 || rate > 5) return null;
  return Math.round(rate * 1000) / 1000;
}

export function normalizeSettings(value: unknown): Settings {
  const row = value && typeof value === "object" ? (value as Partial<Settings>) : {};
  const battery = packSize(row.batteryKwh, DEFAULT_SETTINGS.batteryKwh);
  const currency =
    typeof row.currency === "string" && (CURRENCIES as readonly string[]).includes(row.currency)
      ? row.currency
      : DEFAULT_SETTINGS.currency;
  const petrol = typeof row.petrolMonthly === "number" && row.petrolMonthly > 0 ? row.petrolMonthly : null;
  const seen = new Set<string>();
  const vehicles: Vehicle[] = [];
  if (Array.isArray(row.vehicles)) {
    for (const item of row.vehicles) {
      const vehicle = normalizeVehicle(item, battery);
      if (!vehicle || seen.has(vehicle.id)) continue;
      seen.add(vehicle.id);
      vehicles.push(vehicle);
    }
  }
  const primaryVehicleId = vehicles.some((vehicle) => vehicle.id === row.primaryVehicleId)
    ? (row.primaryVehicleId as string)
    : (vehicles[0]?.id ?? "");
  const legacyVehicleId = vehicles.some((vehicle) => vehicle.id === row.legacyVehicleId)
    ? (row.legacyVehicleId as string)
    : (vehicles[0]?.id ?? "");
  const lastVehicleId =
    typeof row.lastVehicleId === "string" && vehicles.some((vehicle) => vehicle.id === row.lastVehicleId)
      ? row.lastVehicleId
      : null;
  const primary = vehicles.find((vehicle) => vehicle.id === primaryVehicleId);
  const rate = finite(row.homeElectricityRate);
  return {
    batteryKwh: primary?.batteryKwh ?? battery,
    currency,
    petrolMonthly: petrol,
    vehicles,
    primaryVehicleId,
    legacyVehicleId,
    lastVehicleId,
    homeElectricityRate: rate != null && rate > 0 && rate <= 5 ? Math.round(rate * 1000) / 1000 : null,
    patternNudge: row.patternNudge === false ? false : true,
    customProviders: normalizeCustomProviders(row.customProviders),
    placeAliases: normalizePlaceAliases(row.placeAliases),
  };
}

function chargeType(value: unknown): ChargeType | null {
  return value === "ac" || value === "dc" ? value : null;
}

function soc(value: unknown): number | null {
  const number = finite(value);
  if (number == null || number < 0 || number > 100) return null;
  return Math.round(number * 10) / 10;
}

function normalizeSession(value: unknown): Session | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<Session>;
  if (typeof row.id !== "string" || !row.id) return null;
  if (typeof row.provider !== "string" || !isProvider(row.provider)) return null;
  if (typeof row.startedAt !== "string" || Number.isNaN(new Date(row.startedAt).getTime())) return null;
  const cost = finite(row.cost);
  if (cost == null || cost < 0) return null;
  let kwh: number | null = null;
  if (row.kwh != null) {
    const parsed = finite(row.kwh);
    if (parsed == null || parsed < 0) return null;
    kwh = parsed;
  }
  const myr = finite(row.costMyr);
  const batteryBefore = soc(row.batteryBefore);
  const batteryAfter = soc(row.batteryAfter);
  const startSoc = soc(row.startSoc) ?? batteryBefore;
  const endSoc = soc(row.endSoc) ?? batteryAfter;
  const split = splitPlace(typeof row.location === "string" ? row.location : "", typeof row.address === "string" ? row.address : "");
  return {
    id: row.id,
    provider: row.provider,
    location: split.location,
    ...(split.address ? { address: split.address } : {}),
    startedAt: row.startedAt,
    kwh,
    cost,
    rate: finite(row.rate),
    durationMin: finite(row.durationMin),
    odometerKm: finite(row.odometerKm),
    batteryBefore: batteryBefore ?? startSoc,
    batteryAfter: batteryAfter ?? endSoc,
    startSoc,
    endSoc,
    vehicleId: typeof row.vehicleId === "string" && row.vehicleId ? row.vehicleId : null,
    chargeType: chargeType(row.chargeType),
    costMyr: myr != null && myr > 0 ? Math.round(myr * 100) / 100 : null,
    providerName: sessionProviderName({
      provider: row.provider,
      providerName: typeof row.providerName === "string" ? row.providerName : null,
    }),
    createdAt: typeof row.createdAt === "string" ? row.createdAt : row.startedAt,
    updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : row.startedAt,
  };
}

export function databaseFromUnknown(value: unknown): Database {
  if (!value || typeof value !== "object") return empty();
  const parsed = value as Partial<Database>;
  const sessions = Array.isArray(parsed.sessions)
    ? parsed.sessions.map(normalizeSession).filter((session): session is Session => session !== null)
    : [];
  const settingsInput =
    parsed.settings && typeof parsed.settings === "object" ? (parsed.settings as Partial<Settings>) : {};
  let settings = normalizeSettings(settingsInput);
  // Pre-multi-car installs stored a pack size and sessions, but no vehicles list.
  // Keep that implicit car when sessions already exist. A fresh install does not get one.
  if (sessions.length > 0 && !Array.isArray(settingsInput.vehicles)) {
    settings = normalizeSettings({
      ...settingsInput,
      vehicles: [{ id: LEGACY_VEHICLE_ID, name: "Car", batteryKwh: settings.batteryKwh }],
      primaryVehicleId: LEGACY_VEHICLE_ID,
      legacyVehicleId: LEGACY_VEHICLE_ID,
    });
  }
  // An untouched default "Car" with no sessions is the old first-visit placeholder.
  if (sessions.length === 0 && isUntouchedPlaceholder(settings)) {
    settings = normalizeSettings({
      ...settings,
      vehicles: [],
      primaryVehicleId: "",
      legacyVehicleId: "",
      lastVehicleId: null,
    });
  }
  settings = migrateHomeCharging(settings, sessions, settingsInput);
  return { sessions, settings };
}

/** Existing home-rate or Home sessions turn home charging on for cars that have not chosen yet. */
function migrateHomeCharging(settings: Settings, sessions: Session[], raw: Partial<Settings>): Settings {
  const savedRate = homeRateValue(raw.homeElectricityRate) ?? (settings.homeElectricityRate != null ? settings.homeElectricityRate : null);
  const hasHomeSessions = sessions.some(isHomeSession);
  if (savedRate == null && !hasHomeSessions) return settings;
  let changed = false;
  const vehicles = settings.vehicles.map((vehicle) => {
    if (vehicle.homeChargingEnabled === true || vehicle.homeChargingEnabled === false) return vehicle;
    changed = true;
    const next = { ...vehicle, homeChargingEnabled: true };
    if (vehicle.homeRate == null && savedRate != null) next.homeRate = savedRate;
    return next;
  });
  return changed ? { ...settings, vehicles } : settings;
}

export function loadDatabase(): Database {
  if (memory && !persistent) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    return databaseFromUnknown(JSON.parse(raw) as unknown);
  } catch {
    persistent = false;
    return memory ?? empty();
  }
}

export function saveDatabase(database: Database): void {
  memory = database;
  const raw = JSON.stringify(database);
  try {
    localStorage.setItem(KEY, raw);
    persistent = true;
  } catch {
    persistent = false;
  }
  void mirrorNativeBackup(raw);
}

/** On native, refill localStorage from the Documents backup after iOS eviction. */
export async function hydrateNativeDatabase(): Promise<Database | null> {
  if (!isNativePlatform()) return null;
  const backupRaw = await readNativeBackup();
  let localRaw: string | null = null;
  try {
    localRaw = localStorage.getItem(KEY);
  } catch {
    localRaw = null;
  }
  if (!shouldRestoreNativeBackup(localRaw, backupRaw) || backupRaw == null) return null;
  try {
    const database = databaseFromUnknown(JSON.parse(backupRaw) as unknown);
    memory = database;
    try {
      localStorage.setItem(KEY, JSON.stringify(database));
      persistent = true;
    } catch {
      persistent = false;
    }
    return database;
  } catch {
    return null;
  }
}
