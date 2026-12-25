export const PROVIDER_IDS = ["tesla", "sp", "volt", "cdg", "home", "other"] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export interface ProviderInfo {
  id: ProviderId;
  name: string;
  short: string;
  color: string;
  onColor: string;
}

export const PROVIDERS: ProviderInfo[] = [
  { id: "tesla", name: "Tesla Supercharger", short: "Tesla", color: "#C4473A", onColor: "#FFFFFF" },
  { id: "sp", name: "SP Mobility", short: "SP Mobility", color: "#1F5AA6", onColor: "#FFFFFF" },
  { id: "volt", name: "Volt", short: "Volt", color: "#E2B043", onColor: "#1B1914" },
  { id: "cdg", name: "CDG Energy", short: "CDG", color: "#1F7A5C", onColor: "#FFFFFF" },
  { id: "home", name: "Home", short: "Home", color: "#AF52DE", onColor: "#FFFFFF" },
  { id: "other", name: "Other", short: "Other", color: "#5C564E", onColor: "#FFFFFF" },
];

export function providerById(id: ProviderId): ProviderInfo {
  return PROVIDERS.find((provider) => provider.id === id) ?? PROVIDERS[PROVIDERS.length - 1];
}

/** Stable id for the car created from a pre-multi-car settings blob. */
export const LEGACY_VEHICLE_ID = "car-default";

export type ChargeType = "ac" | "dc";

export type EntryCurrency = "SGD" | "MYR";

export interface Vehicle {
  id: string;
  name: string;
  /** Usable pack size, for the charging-loss estimate. Silent in the UI; defaults to 60. */
  batteryKwh: number;
  brand?: string;
  model?: string;
  /** Optional custom label. Blank falls back to Make + Model, then My EV. */
  nickname?: string;
  /** JPEG or WebP data URL. Optional, and only stored on this phone. */
  photoDataUrl?: string;
  /** Home charging for this car. Off unless the owner turns it on. */
  homeChargingEnabled?: boolean;
  /** Home electricity rate in S$ per kWh. 0 is allowed for free condo charging. */
  homeRate?: number | null;
}

export interface Session {
  id: string;
  provider: ProviderId;
  /** Short place name shown on cards, rows, and the garage status. */
  location: string;
  /** Full street address for Maps, sharing, and matching. Optional. */
  address?: string;
  /** ISO 8601, Singapore wall time when entered in the app. */
  startedAt: string;
  /** Null when the user logged a dollar amount without energy. */
  kwh: number | null;
  /** Stored in SGD. MYR entries are converted before saving. */
  cost: number;
  /** Price per kWh from the receipt, when we know it. */
  rate: number | null;
  durationMin: number | null;
  odometerKm: number | null;
  batteryBefore: number | null;
  batteryAfter: number | null;
  /** Start state of charge, 0–100. Mirrors batteryBefore when only one was saved. */
  startSoc?: number | null;
  /** End state of charge, 0–100. Mirrors batteryAfter when only one was saved. */
  endSoc?: number | null;
  /** Null on sessions saved before multi-car. Those belong to the original car. */
  vehicleId: string | null;
  chargeType: ChargeType | null;
  /** Ringgit paid, when this session was entered in MYR. */
  costMyr: number | null;
  /** Custom provider name when provider is Other. Absent on legacy Other sessions. */
  providerName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  /** Usable pack size of the primary car. Kept so older builds still see a number. */
  batteryKwh: number;
  /** Display currency. Defaults to SGD. Amounts are not converted when this changes. */
  currency: string;
  /** Typical monthly petrol spend, before the EV. Blank means no comparison. */
  petrolMonthly: number | null;
  vehicles: Vehicle[];
  primaryVehicleId: string;
  /** Car that sessions with a null vehicleId belong to. */
  legacyVehicleId: string;
  lastVehicleId: string | null;
  /** Singapore home electricity price in S$ per kWh. Blank until the first Home session. */
  homeElectricityRate: number | null;
  /** Gentle Home reminder when a charge is later than usual. On unless turned off. */
  patternNudge: boolean;
  /** Providers added with + Add. Built-in names are not listed here. */
  customProviders: string[];
  /** Custom short names keyed by a normalized full address or original place name. */
  placeAliases: Record<string, string>;
}

export interface Database {
  sessions: Session[];
  settings: Settings;
}

export const CURRENCIES = ["SGD", "USD", "MYR", "EUR", "GBP", "AUD"] as const;

export const DEFAULT_VEHICLE: Vehicle = {
  id: LEGACY_VEHICLE_ID,
  name: "Car",
  batteryKwh: 60,
};

export const DEFAULT_SETTINGS: Settings = {
  batteryKwh: 60,
  currency: "SGD",
  petrolMonthly: null,
  vehicles: [{ ...DEFAULT_VEHICLE }],
  primaryVehicleId: DEFAULT_VEHICLE.id,
  legacyVehicleId: DEFAULT_VEHICLE.id,
  lastVehicleId: null,
  homeElectricityRate: null,
  patternNudge: true,
  customProviders: [],
  placeAliases: {},
};
