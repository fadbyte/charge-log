import { LEGACY_VEHICLE_ID, type Session, type Settings, type Vehicle } from "./types";

export function listVehicles(settings: Settings): Vehicle[] {
  if (settings.vehicles.length > 0) return settings.vehicles;
  return [{ id: LEGACY_VEHICLE_ID, name: "Car", batteryKwh: settings.batteryKwh }];
}

export function hasSeveralCars(settings: Settings): boolean {
  return listVehicles(settings).length >= 2;
}

export function primaryVehicle(settings: Settings): Vehicle {
  const vehicles = listVehicles(settings);
  return vehicles.find((vehicle) => vehicle.id === settings.primaryVehicleId) ?? vehicles[0];
}

export function resolveVehicleId(session: Session, settings: Settings): string {
  const vehicles = listVehicles(settings);
  if (session.vehicleId && vehicles.some((vehicle) => vehicle.id === session.vehicleId)) return session.vehicleId;
  if (settings.legacyVehicleId && vehicles.some((vehicle) => vehicle.id === settings.legacyVehicleId)) {
    return settings.legacyVehicleId;
  }
  return primaryVehicle(settings).id;
}

export function resolveVehicle(session: Session, settings: Settings): Vehicle {
  const vehicles = listVehicles(settings);
  const id = resolveVehicleId(session, settings);
  return vehicles.find((vehicle) => vehicle.id === id) ?? primaryVehicle(settings);
}

export function defaultVehicleId(settings: Settings, session: Session | null): string {
  if (session) return resolveVehicleId(session, settings);
  const vehicles = listVehicles(settings);
  if (settings.lastVehicleId && vehicles.some((vehicle) => vehicle.id === settings.lastVehicleId)) {
    return settings.lastVehicleId;
  }
  return primaryVehicle(settings).id;
}
