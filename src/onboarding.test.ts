import { describe, expect, it } from "vitest";
import { shouldShowOnboarding } from "./onboarding";
import { DEFAULT_SETTINGS, type Session, type Vehicle } from "./types";

const car: Vehicle = { id: "y", name: "Tesla Model Y", batteryKwh: 60, brand: "Tesla", model: "Model Y" };

function session(): Session {
  return {
    id: "a",
    provider: "tesla",
    location: "Westgate",
    startedAt: "2026-12-08T10:00:00+08:00",
    kwh: 10,
    cost: 6.8,
    rate: 0.68,
    durationMin: 20,
    odometerKm: null,
    batteryBefore: null,
    batteryAfter: null,
    vehicleId: "y",
    chargeType: "dc",
    costMyr: null,
    createdAt: "2026-12-08T10:00:00+08:00",
    updatedAt: "2026-12-08T10:00:00+08:00",
  };
}

describe("onboarding visibility", () => {
  it("shows on a true first launch with no cars and no logs", () => {
    expect(
      shouldShowOnboarding({ sessions: [], settings: { ...DEFAULT_SETTINGS, vehicles: [], primaryVehicleId: "" } }, false),
    ).toBe(true);
  });

  it("hides after the owner finishes or skips", () => {
    expect(
      shouldShowOnboarding({ sessions: [], settings: { ...DEFAULT_SETTINGS, vehicles: [], primaryVehicleId: "" } }, true),
    ).toBe(false);
  });

  it("hides for an existing install that already has a car or a log", () => {
    expect(
      shouldShowOnboarding(
        { sessions: [], settings: { ...DEFAULT_SETTINGS, vehicles: [car], primaryVehicleId: car.id } },
        false,
      ),
    ).toBe(false);
    expect(
      shouldShowOnboarding({ sessions: [session()], settings: { ...DEFAULT_SETTINGS, vehicles: [], primaryVehicleId: "" } }, false),
    ).toBe(false);
  });
});
