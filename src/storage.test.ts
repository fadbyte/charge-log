import { describe, expect, it } from "vitest";
import { databaseFromUnknown } from "./storage";
import { LEGACY_VEHICLE_ID } from "./types";

describe("storage migration", () => {
  it("keeps an existing single car and its sessions", () => {
    const database = databaseFromUnknown({
      sessions: [
        {
          id: "old-1",
          provider: "tesla",
          location: "City Square Mall",
          startedAt: "2026-12-08T10:00:00+08:00",
          kwh: 10,
          cost: 6.8,
          rate: 0.68,
          durationMin: 20,
          odometerKm: null,
          batteryBefore: null,
          batteryAfter: null,
          createdAt: "2026-12-08T10:00:00+08:00",
          updatedAt: "2026-12-08T10:00:00+08:00",
        },
      ],
      settings: { batteryKwh: 75, currency: "SGD", petrolMonthly: 180 },
    });
    expect(database.sessions).toHaveLength(1);
    expect(database.sessions[0].kwh).toBe(10);
    expect(database.sessions[0].cost).toBe(6.8);
    expect(database.sessions[0].vehicleId).toBeNull();
    expect(database.sessions[0].chargeType).toBeNull();
    expect(database.sessions[0].costMyr).toBeNull();
    expect(database.settings.batteryKwh).toBe(75);
    expect(database.settings.petrolMonthly).toBe(180);
    expect(database.settings.vehicles).toEqual([{ id: LEGACY_VEHICLE_ID, name: "Car", batteryKwh: 75 }]);
    expect(database.settings.primaryVehicleId).toBe(LEGACY_VEHICLE_ID);
    expect(database.settings.legacyVehicleId).toBe(LEGACY_VEHICLE_ID);
  });

  it("keeps a dollar-only session", () => {
    const database = databaseFromUnknown({
      sessions: [
        {
          id: "cash",
          provider: "other",
          location: "",
          startedAt: "2026-12-11T08:00:00+08:00",
          kwh: null,
          cost: 12.5,
        },
      ],
      settings: { batteryKwh: 60, currency: "SGD", petrolMonthly: null },
    });
    expect(database.sessions[0].kwh).toBeNull();
    expect(database.sessions[0].cost).toBe(12.5);
  });
});
