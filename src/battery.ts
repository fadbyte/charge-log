import type { Vehicle } from "./types";

/**
 * Usable pack size (kWh) for the models we know. The number is what a full
 * 0–100% swing can store, used only for the efficiency estimate.
 */
const PACKS: Readonly<Record<string, number>> = {
  "tesla|model y": 60,
  "tesla|model 3": 60,
  "tesla|model s": 95,
  "tesla|model x": 95,
  "byd|atto 3": 60.5,
  "byd|seal": 82.5,
  "byd|dolphin": 44.9,
  "byd|m6": 71.8,
  "byd|sealion 7": 82.5,
  "hyundai|ioniq 5": 77.4,
  "hyundai|ioniq 6": 77.4,
  "hyundai|kona electric": 64.8,
  "kia|ev6": 77.4,
  "kia|ev9": 99.8,
  "kia|niro ev": 64.8,
  "mg|mg4": 64,
  "mg|zs ev": 51.1,
  "polestar|polestar 2": 78,
  "polestar|2": 78,
  "volvo|ex30": 69,
  "volvo|ex40": 78,
  "volvo|xc40": 78,
  "volvo|xc40 recharge": 78,
  "bmw|ix1": 64.7,
  "bmw|i4": 81.3,
  "mercedes-benz|eqa": 66.5,
  "mercedes|eqa": 66.5,
  "mercedes-benz|eqb": 66.5,
  "mercedes|eqb": 66.5,
  "ora|good cat": 63.1,
};

const BY_MODEL: Readonly<Record<string, number>> = Object.fromEntries(
  Object.entries(PACKS)
    .filter(([key]) => !key.endsWith("|2"))
    .map(([key, kwh]) => [key.slice(key.indexOf("|") + 1), kwh]),
);

function part(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

/** Catalog usable kWh, then the car's saved pack, then 60. */
export function usableBatteryKwh(vehicle: Pick<Vehicle, "brand" | "model" | "batteryKwh"> | null | undefined): number {
  const brand = part(vehicle?.brand);
  const model = part(vehicle?.model);
  const brands = brand === "mercedes" ? ["mercedes", "mercedes-benz"] : brand ? [brand] : [];
  for (const name of brands) {
    const preset = PACKS[`${name}|${model}`];
    if (preset != null) return preset;
  }
  if (model && BY_MODEL[model] != null) return BY_MODEL[model];
  const stored = vehicle?.batteryKwh;
  if (typeof stored === "number" && Number.isFinite(stored) && stored > 0) return stored;
  return 60;
}

/** 60 → "60", 60.5 → "60.5", 77.4 → "77.4". */
export function formatPackKwh(kwh: number): string {
  return kwh.toFixed(1).replace(/\.0$/, "");
}
