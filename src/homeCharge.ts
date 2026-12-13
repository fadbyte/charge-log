import { roundMoney } from "./format";

/** Location becomes Home when it is blank or already Home. A typed place stays. */
export function locationForHome(location: string): string {
  const trimmed = location.trim();
  if (!trimmed || trimmed.toLowerCase() === "home") return "Home";
  return location;
}

export function costFromHomeRate(kwh: number, rate: number): number {
  return roundMoney(kwh * rate);
}

/** kWh implied by a Start → End swing on a known pack. Null unless end is above start. */
export function kwhFromSoc(start: number, end: number, batteryKwh: number): number | null {
  if (!(end > start) || start < 0 || end > 100 || !(batteryKwh > 0)) return null;
  const kwh = ((end - start) / 100) * batteryKwh;
  if (!(kwh > 0) || kwh > 300) return null;
  return Math.round(kwh * 1000) / 1000;
}

/** 0.3 → "0.30", 0.325 → "0.325". */
export function formatHomeRate(rate: number): string {
  const rounded = Math.round(rate * 1000) / 1000;
  const cents = Math.round(rounded * 100);
  if (Math.abs(rounded * 100 - cents) < 1e-6) return rounded.toFixed(2);
  return rounded.toFixed(3).replace(/0+$/, "");
}

export function parseHomeRate(raw: string): number | null {
  const trimmed = raw.trim().replace(/,/g, "");
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0 || value > 5) return null;
  return Math.round(value * 1000) / 1000;
}
