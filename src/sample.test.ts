import { describe, expect, it } from "vitest";
import { monthKey, monthKeyOf, shiftMonth } from "./format";
import { applySample, SAMPLE_CAR_NAME, sampleSessions } from "./sample";
import { databaseFromUnknown } from "./storage";
import type { Settings, Vehicle } from "./types";

function freshSettings(vehicles: Vehicle[] = []): Settings {
  const primary = vehicles[0]?.id ?? "";
  return {
    batteryKwh: vehicles[0]?.batteryKwh ?? 60,
    currency: "SGD",
    petrolMonthly: null,
    vehicles,
    primaryVehicleId: primary,
    legacyVehicleId: primary,
    lastVehicleId: null,
    homeElectricityRate: null,
    patternNudge: true,
    customProviders: [],
    placeAliases: {},
  };
}

describe("load sample data", () => {
  it("creates a real demo car from an empty garage and leaves no Car behind", () => {
    const loaded = applySample(freshSettings(), 0);
    expect(loaded.sessions).toHaveLength(sampleSessions().length);
    expect(loaded.settings.vehicles).toHaveLength(1);
    const car = loaded.settings.vehicles[0];
    expect(car.name).toBe(SAMPLE_CAR_NAME);
    expect(car.brand).toBe("Tesla");
    expect(car.model).toBe("Model Y");
    expect(loaded.settings.primaryVehicleId).toBe(car.id);
    expect(loaded.settings.legacyVehicleId).toBe(car.id);
    expect(loaded.sessions.every((session) => session.vehicleId === car.id)).toBe(true);
    expect(loaded.settings.vehicles.some((vehicle) => vehicle.name === "Car")).toBe(false);
    const reloaded = databaseFromUnknown(loaded);
    expect(reloaded.settings.vehicles.map((vehicle) => vehicle.name)).toEqual([SAMPLE_CAR_NAME]);
    expect(reloaded.sessions.every((session) => session.vehicleId === car.id)).toBe(true);
  });

  it("replaces an untouched Car placeholder when there are no sessions", () => {
    const placeholder: Vehicle = { id: "car-default", name: "Car", batteryKwh: 75 };
    const loaded = applySample(freshSettings([placeholder]), 0);
    expect(loaded.settings.vehicles.map((vehicle) => vehicle.name)).toEqual([SAMPLE_CAR_NAME]);
    expect(loaded.settings.vehicles[0].batteryKwh).toBe(75);
    expect(loaded.settings.primaryVehicleId).toBe(loaded.settings.vehicles[0].id);
    expect(loaded.sessions.every((session) => session.vehicleId === loaded.settings.vehicles[0].id)).toBe(true);
  });

  it("keeps a real car and does not retag sample sessions", () => {
    const leaf: Vehicle = { id: "leaf", name: "Nissan Leaf", batteryKwh: 40, brand: "Nissan", model: "Leaf" };
    const before = freshSettings([leaf]);
    const loaded = applySample(before, 0);
    expect(loaded.settings).toEqual(before);
    expect(loaded.sessions.every((session) => session.vehicleId == null)).toBe(true);
  });

  it("leaves cars untouched when the install already has sessions", () => {
    const placeholder: Vehicle = { id: "car-default", name: "Car", batteryKwh: 60 };
    const before = freshSettings([placeholder]);
    const loaded = applySample(before, 2);
    expect(loaded.settings).toEqual(before);
    expect(loaded.sessions.every((session) => session.vehicleId == null)).toBe(true);
  });

  it("places sample logs in last month and this month", () => {
    const now = new Date("2026-12-10T12:00:00+08:00");
    const sessions = sampleSessions(now);
    const current = monthKeyOf(now);
    const previous = shiftMonth(current, -1);
    expect(sessions.filter((session) => monthKey(session.startedAt) === previous).length).toBeGreaterThanOrEqual(2);
    expect(sessions.filter((session) => monthKey(session.startedAt) === current).length).toBeGreaterThan(0);
  });
});
