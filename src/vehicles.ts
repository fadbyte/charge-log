import { composeCarName } from "./cars";
import { LEGACY_VEHICLE_ID, type Session, type Settings, type Vehicle } from "./types";

export const FALLBACK_CAR_NAME = "My EV";

/** The generic car older builds created before the owner picked a real one. */
export function isPlaceholderCar(vehicle: Vehicle): boolean {
  return (
    vehicle.name === "Car" &&
    !vehicle.brand?.trim() &&
    !vehicle.model?.trim() &&
    !vehicle.nickname?.trim() &&
    !vehicle.photoDataUrl?.trim()
  );
}

/** Make + Model when we know it. Blank for a placeholder or unnamed car. */
export function carMakeModel(vehicle: Vehicle | null | undefined): string {
  if (!vehicle) return "";
  const brand = vehicle.brand?.trim() ?? "";
  const model = vehicle.model?.trim() ?? "";
  if (brand || model) return composeCarName(brand, model);
  const name = vehicle.name?.trim() ?? "";
  if (!name || name === "Car") return "";
  return name;
}

/**
 * Home and back-nav label. Nickname wins, then Make + Model, then My EV.
 * A missing car also reads as My EV.
 */
export function carDisplayName(vehicle: Vehicle | null | undefined): string {
  const nickname = vehicle?.nickname?.trim() ?? "";
  if (nickname) return nickname;
  return carMakeModel(vehicle) || FALLBACK_CAR_NAME;
}

/** Dropdown subtitle, e.g. "Tesla Model Y · 60 kWh". */
export function carSwitcherMeta(vehicle: Vehicle): string {
  const makeModel = carMakeModel(vehicle) || FALLBACK_CAR_NAME;
  const pack = Number.isFinite(vehicle.batteryKwh) ? vehicle.batteryKwh : 60;
  const kwh = pack.toLocaleString("en-SG", { maximumFractionDigits: 1 });
  return `${makeModel} · ${kwh} kWh`;
}

/** One untouched default car, and nothing else. */
export function isUntouchedPlaceholder(settings: Settings): boolean {
  return settings.vehicles.length === 1 && isPlaceholderCar(settings.vehicles[0]);
}

/** True when the garage has a car other than the untouched default placeholder. */
export function hasRealCar(settings: Settings): boolean {
  return settings.vehicles.some((vehicle) => !isPlaceholderCar(vehicle));
}

/** Home step 1: no sessions yet, and no real car. */
export function needsCarSetup(settings: Settings, sessionCount: number): boolean {
  return sessionCount === 0 && !hasRealCar(settings);
}

export function listVehicles(settings: Settings): Vehicle[] {
  return settings.vehicles;
}

export function hasSeveralCars(settings: Settings): boolean {
  return listVehicles(settings).length >= 2;
}

export function primaryVehicle(settings: Settings): Vehicle | null {
  const vehicles = listVehicles(settings);
  if (vehicles.length === 0) return null;
  return vehicles.find((vehicle) => vehicle.id === settings.primaryVehicleId) ?? vehicles[0];
}

/**
 * Add a car. The first real car becomes primary. An untouched "Car" placeholder
 * with no sessions is replaced so it is not left behind.
 */
export function withAddedCar(settings: Settings, vehicle: Vehicle, sessionCount: number): Settings {
  const replacingPlaceholder = sessionCount === 0 && isUntouchedPlaceholder(settings);
  const first = settings.vehicles.length === 0 || replacingPlaceholder;
  const vehicles = first ? [vehicle] : [...settings.vehicles, vehicle];
  const primaryVehicleId = first ? vehicle.id : settings.primaryVehicleId;
  const legacyVehicleId = first ? vehicle.id : settings.legacyVehicleId;
  const primary = vehicles.find((item) => item.id === primaryVehicleId) ?? vehicle;
  return {
    ...settings,
    vehicles,
    primaryVehicleId,
    legacyVehicleId,
    lastVehicleId: first ? vehicle.id : settings.lastVehicleId,
    batteryKwh: primary.batteryKwh,
  };
}

export function resolveVehicleId(session: Session, settings: Settings): string {
  const vehicles = listVehicles(settings);
  if (session.vehicleId && vehicles.some((vehicle) => vehicle.id === session.vehicleId)) return session.vehicleId;
  if (settings.legacyVehicleId && vehicles.some((vehicle) => vehicle.id === settings.legacyVehicleId)) {
    return settings.legacyVehicleId;
  }
  return primaryVehicle(settings)?.id ?? "";
}

export function resolveVehicle(session: Session, settings: Settings): Vehicle {
  const vehicles = listVehicles(settings);
  const id = resolveVehicleId(session, settings);
  return (
    vehicles.find((vehicle) => vehicle.id === id) ??
    primaryVehicle(settings) ?? {
      id: LEGACY_VEHICLE_ID,
      name: "",
      batteryKwh: settings.batteryKwh,
    }
  );
}

/** The car that becomes primary after a removal. The following car takes over, wrapping to the first. */
export function primaryAfterRemoval(vehicles: Vehicle[], removedId: string, primaryId: string): string {
  const remaining = vehicles.filter((vehicle) => vehicle.id !== removedId);
  if (remaining.length === 0) return "";
  if (primaryId !== removedId && remaining.some((vehicle) => vehicle.id === primaryId)) return primaryId;
  const index = vehicles.findIndex((vehicle) => vehicle.id === removedId);
  const following = vehicles.slice(index + 1).find((vehicle) => vehicle.id !== removedId);
  return (following ?? remaining[0]).id;
}

/** Settings after a car is removed. The last car leaves an empty garage, shown as My EV. */
export function settingsAfterCarRemoval(settings: Settings, removedId: string): Settings {
  const remaining = settings.vehicles.filter((vehicle) => vehicle.id !== removedId);
  if (remaining.length === 0) {
    return {
      ...settings,
      vehicles: [],
      primaryVehicleId: "",
      legacyVehicleId: "",
      lastVehicleId: null,
    };
  }
  const primaryVehicleId = primaryAfterRemoval(settings.vehicles, removedId, settings.primaryVehicleId);
  const legacyVehicleId = settings.legacyVehicleId === removedId ? primaryVehicleId : settings.legacyVehicleId;
  const lastVehicleId =
    settings.lastVehicleId && remaining.some((vehicle) => vehicle.id === settings.lastVehicleId)
      ? settings.lastVehicleId
      : primaryVehicleId;
  const primary = remaining.find((vehicle) => vehicle.id === primaryVehicleId) ?? remaining[0];
  return {
    ...settings,
    vehicles: remaining,
    primaryVehicleId,
    legacyVehicleId,
    lastVehicleId,
    batteryKwh: primary.batteryKwh,
  };
}

/** Sessions that belong to the active car. With no cars, every session is shown. */
export function sessionsForActiveCar(sessions: Session[], settings: Settings): Session[] {
  const active = primaryVehicle(settings);
  if (!active) return sessions;
  return sessions.filter((session) => resolveVehicleId(session, settings) === active.id);
}

export function defaultVehicleId(settings: Settings, session: Session | null): string {
  if (session) return resolveVehicleId(session, settings);
  const vehicles = listVehicles(settings);
  if (settings.lastVehicleId && vehicles.some((vehicle) => vehicle.id === settings.lastVehicleId)) {
    return settings.lastVehicleId;
  }
  return primaryVehicle(settings)?.id ?? "";
}
