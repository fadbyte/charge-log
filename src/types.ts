export const PROVIDER_IDS = ["tesla", "sp", "volt", "cdg", "other"] as const;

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
  { id: "other", name: "Other", short: "Other", color: "#5C564E", onColor: "#FFFFFF" },
];

export function providerById(id: ProviderId): ProviderInfo {
  return PROVIDERS.find((provider) => provider.id === id) ?? PROVIDERS[4];
}

export interface Session {
  id: string;
  provider: ProviderId;
  location: string;
  /** ISO 8601, Singapore wall time when entered in the app. */
  startedAt: string;
  kwh: number;
  cost: number;
  /** Price per kWh from the receipt, when we know it. */
  rate: number | null;
  durationMin: number | null;
  odometerKm: number | null;
  batteryBefore: number | null;
  batteryAfter: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  /** Usable pack size, for the charging-loss estimate. */
  batteryKwh: number;
  /** Display label. Amounts are not converted when this changes. */
  currency: string;
  /** Typical monthly petrol spend, before the EV. Blank means no comparison. */
  petrolMonthly: number | null;
}

export interface Database {
  sessions: Session[];
  settings: Settings;
}

export const CURRENCIES = ["SGD", "USD", "MYR", "EUR", "GBP", "AUD"] as const;

export const DEFAULT_SETTINGS: Settings = {
  batteryKwh: 60,
  currency: "SGD",
  petrolMonthly: null,
};
