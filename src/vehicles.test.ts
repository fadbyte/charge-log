import { describe, expect, it } from "vitest";
import type { Settings, Vehicle } from "./types";
import {
  carDisplayName,
  isPlaceholderCar,
  primaryAfterRemoval,
  settingsAfterCarRemoval,
  withAddedCar,
} from "./vehicles";

const cars: Vehicle[] = [
  { id: "a", name: "A", batteryKwh: 60 },
  { id: "b", name: "B", batteryKwh: 60 },
  { id: "c", name: "C", batteryKwh: 60 },
];

describe("primary after removal", () => {
  it("promotes the next car when the primary is removed", () => {
    expect(primaryAfterRemoval(cars, "a", "a")).toBe("b");
    expect(primaryAfterRemoval(cars, "b", "b")).toBe("c");
    expect(primaryAfterRemoval(cars, "c", "c")).toBe("a");
  });

  it("leaves a different primary in place", () => {
    expect(primaryAfterRemoval(cars, "a", "b")).toBe("b");
  });

  it("returns a blank primary when the last car is removed", () => {
    expect(primaryAfterRemoval([{ id: "only", name: "Only", batteryKwh: 60 }], "only", "only")).toBe("");
  });
});

describe("car display name", () => {
  it("prefers a nickname, then Make Model, then My EV", () => {
    expect(carDisplayName({ id: "y", name: "Tesla Model Y", batteryKwh: 60, brand: "Tesla", model: "Model Y", nickname: "Daily" })).toBe(
      "Daily",
    );
    expect(carDisplayName({ id: "y", name: "Tesla Model Y", batteryKwh: 60, brand: "Tesla", model: "Model Y", nickname: "  " })).toBe(
      "Tesla Model Y",
    );
    expect(carDisplayName({ id: "y", name: "Tesla Model Y", batteryKwh: 60, brand: "Tesla", model: "Model Y" })).toBe("Tesla Model Y");
    expect(carDisplayName({ id: "car-default", name: "Car", batteryKwh: 60 })).toBe("My EV");
    expect(carDisplayName(null)).toBe("My EV");
  });
});

describe("deleting the active car", () => {
  it("switches to the next saved car, or My EV when none remain", () => {
    const two = settings(
      [
        { id: "y", name: "Tesla Model Y", batteryKwh: 60, brand: "Tesla", model: "Model Y" },
        { id: "seal", name: "BYD Seal", batteryKwh: 82.5, brand: "BYD", model: "Seal" },
      ],
      "y",
    );
    const afterFirst = settingsAfterCarRemoval(two, "y");
    expect(afterFirst.vehicles.map((vehicle) => vehicle.id)).toEqual(["seal"]);
    expect(afterFirst.primaryVehicleId).toBe("seal");
    expect(carDisplayName(afterFirst.vehicles[0])).toBe("BYD Seal");

    const last = settingsAfterCarRemoval(afterFirst, "seal");
    expect(last.vehicles).toEqual([]);
    expect(last.primaryVehicleId).toBe("");
    expect(carDisplayName(null)).toBe("My EV");
  });
});

function settings(vehicles: Vehicle[], primary = vehicles[0]?.id ?? ""): Settings {
  return {
    batteryKwh: 60,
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

const placeholder: Vehicle = { id: "car-default", name: "Car", batteryKwh: 75 };
const tesla: Vehicle = { id: "y", name: "Tesla Model Y", batteryKwh: 60, brand: "Tesla", model: "Model Y" };

describe("first car", () => {
  it("promotes the first car added to an empty garage", () => {
    const next = withAddedCar(settings([]), tesla, 0);
    expect(next.vehicles).toEqual([tesla]);
    expect(next.primaryVehicleId).toBe("y");
    expect(next.legacyVehicleId).toBe("y");
    expect(next.lastVehicleId).toBe("y");
    expect(isPlaceholderCar(tesla)).toBe(false);
  });

  it("replaces an untouched Car placeholder when there are no sessions", () => {
    const next = withAddedCar(settings([placeholder], placeholder.id), tesla, 0);
    expect(next.vehicles.map((vehicle) => vehicle.name)).toEqual(["Tesla Model Y"]);
    expect(next.primaryVehicleId).toBe("y");
    expect(next.legacyVehicleId).toBe("y");
    expect(next.vehicles.some((vehicle) => vehicle.name === "Car")).toBe(false);
  });

  it("keeps the placeholder car when sessions already exist", () => {
    const next = withAddedCar(settings([placeholder], placeholder.id), tesla, 3);
    expect(next.vehicles.map((vehicle) => vehicle.name)).toEqual(["Car", "Tesla Model Y"]);
    expect(next.primaryVehicleId).toBe(placeholder.id);
    expect(next.legacyVehicleId).toBe(placeholder.id);
  });

  it("appends a second real car without changing the primary", () => {
    const leaf: Vehicle = { id: "leaf", name: "Nissan Leaf", batteryKwh: 40, brand: "Nissan", model: "Leaf" };
    const next = withAddedCar(settings([tesla], tesla.id), leaf, 0);
    expect(next.vehicles.map((vehicle) => vehicle.id)).toEqual(["y", "leaf"]);
    expect(next.primaryVehicleId).toBe("y");
  });
});
