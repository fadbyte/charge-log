import { afterEach, describe, expect, it, vi } from "vitest";
import { databaseFromUnknown, loadDatabase, normalizeSettings } from "./storage";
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

  it("keeps a saved currency and defaults an unknown label to SGD", () => {
    for (const currency of ["SGD", "USD", "MYR", "EUR", "GBP", "AUD"]) {
      const database = databaseFromUnknown({
        sessions: [
          {
            id: "jb",
            provider: "other",
            location: "Johor Bahru",
            startedAt: "2026-12-01T10:00:00+08:00",
            kwh: 40,
            cost: 19.9,
            costMyr: 65,
          },
        ],
        settings: { batteryKwh: 75, currency, petrolMonthly: 180 },
      });
      expect(database.settings.currency).toBe(currency);
      expect(database.settings.batteryKwh).toBe(75);
      expect(database.settings.petrolMonthly).toBe(180);
      expect(database.sessions[0].cost).toBe(19.9);
      expect(database.sessions[0].costMyr).toBe(65);
    }
    expect(normalizeSettings({ currency: "XYZ", batteryKwh: 60, petrolMonthly: null }).currency).toBe("SGD");
    expect(normalizeSettings({ batteryKwh: 60, petrolMonthly: null }).currency).toBe("SGD");
  });

  it("keeps brand, model, and a photo, and still defaults a missing pack to 60", () => {
    const photo = "data:image/jpeg;base64,abc";
    const settings = normalizeSettings({
      currency: "SGD",
      vehicles: [
        { id: "y", name: "Tesla Model Y", batteryKwh: 75, brand: "Tesla", model: "Model Y", photoDataUrl: photo },
        { id: "leaf", name: "Leaf", brand: " Nissan ", model: " Leaf " },
        { id: "bad", name: "Nope", batteryKwh: 60, photoDataUrl: "https://example.com/car.jpg", brand: "  " },
      ],
      primaryVehicleId: "y",
    });
    expect(settings.vehicles[0]).toEqual({
      id: "y",
      name: "Tesla Model Y",
      batteryKwh: 75,
      brand: "Tesla",
      model: "Model Y",
      photoDataUrl: photo,
    });
    expect(
      normalizeSettings({
        vehicles: [{ id: "n", name: "Tesla Model Y", batteryKwh: 60, nickname: "  Daily  " }],
      }).vehicles[0].nickname,
    ).toBe("Daily");
    expect(settings.batteryKwh).toBe(75);
    expect(settings.vehicles[1]).toEqual({ id: "leaf", name: "Leaf", batteryKwh: 60, brand: "Nissan", model: "Leaf" });
    expect(settings.vehicles[2]).toEqual({ id: "bad", name: "Nope", batteryKwh: 60 });
    expect(settings.vehicles[2].photoDataUrl).toBeUndefined();
  });

  it("keeps place aliases and splits a stored full address", () => {
    const database = databaseFromUnknown({
      sessions: [
        {
          id: "mall",
          provider: "tesla",
          location: "City Square Mall, 180 Kitchener Rd, Singapore 208539",
          startedAt: "2026-12-08T10:00:00+08:00",
          kwh: 10,
          cost: 6.8,
        },
      ],
      settings: {
        vehicles: [{ id: "y", name: "Tesla Model Y", batteryKwh: 60 }],
        primaryVehicleId: "y",
        placeAliases: { "city square mall, 180 kitchener rd, singapore 208539": "Office" },
      },
    });
    expect(database.sessions[0].location).toBe("City Square Mall");
    expect(database.sessions[0].address).toBe("City Square Mall, 180 Kitchener Rd, Singapore 208539");
    expect(database.settings.placeAliases["city square mall, 180 kitchener rd, singapore 208539"]).toBe("Office");
  });

  it("drops an oversized photo and ignores a non-image data url", () => {
    const huge = `data:image/jpeg;base64,${"a".repeat(400_000)}`;
    const settings = normalizeSettings({
      vehicles: [
        { id: "a", name: "A", batteryKwh: 60, photoDataUrl: huge },
        { id: "b", name: "B", batteryKwh: 60, photoDataUrl: "data:text/plain,hello" },
      ],
    });
    expect(settings.vehicles[0].photoDataUrl).toBeUndefined();
    expect(settings.vehicles[1].photoDataUrl).toBeUndefined();
  });
});

describe("fresh install and placeholder cars", () => {
  const session = {
    id: "old-1",
    provider: "tesla",
    location: "City Square Mall",
    startedAt: "2026-12-08T10:00:00+08:00",
    kwh: 10,
    cost: 6.8,
  };

  it("starts a fresh install with no cars", () => {
    const database = databaseFromUnknown({ sessions: [], settings: { batteryKwh: 60, currency: "SGD", petrolMonthly: null } });
    expect(database.sessions).toEqual([]);
    expect(database.settings.vehicles).toEqual([]);
    expect(database.settings.primaryVehicleId).toBe("");
    expect(database.settings.legacyVehicleId).toBe("");
    expect(normalizeSettings({}).vehicles).toEqual([]);
    expect(normalizeSettings({}).primaryVehicleId).toBe("");
  });

  it("drops an untouched Car placeholder when there are no sessions", () => {
    const database = databaseFromUnknown({
      sessions: [],
      settings: {
        batteryKwh: 75,
        currency: "MYR",
        petrolMonthly: 180,
        vehicles: [{ id: "car-default", name: "Car", batteryKwh: 75 }],
        primaryVehicleId: "car-default",
        legacyVehicleId: "car-default",
      },
    });
    expect(database.settings.vehicles).toEqual([]);
    expect(database.settings.primaryVehicleId).toBe("");
    expect(database.settings.legacyVehicleId).toBe("");
    expect(database.settings.batteryKwh).toBe(75);
    expect(database.settings.currency).toBe("MYR");
    expect(database.settings.petrolMonthly).toBe(180);
  });

  it("keeps the default Car when sessions already exist", () => {
    const database = databaseFromUnknown({
      sessions: [session],
      settings: {
        batteryKwh: 75,
        currency: "SGD",
        vehicles: [{ id: LEGACY_VEHICLE_ID, name: "Car", batteryKwh: 75 }],
        primaryVehicleId: LEGACY_VEHICLE_ID,
        legacyVehicleId: LEGACY_VEHICLE_ID,
      },
    });
    expect(database.sessions).toHaveLength(1);
    expect(database.settings.vehicles).toEqual([{ id: LEGACY_VEHICLE_ID, name: "Car", batteryKwh: 75 }]);
    expect(database.settings.primaryVehicleId).toBe(LEGACY_VEHICLE_ID);
    expect(database.settings.legacyVehicleId).toBe(LEGACY_VEHICLE_ID);
  });

  it("keeps a real car with no sessions", () => {
    const y = { id: "y", name: "Tesla Model Y", batteryKwh: 75, brand: "Tesla", model: "Model Y" };
    const database = databaseFromUnknown({
      sessions: [],
      settings: { batteryKwh: 75, currency: "SGD", vehicles: [y], primaryVehicleId: "y", legacyVehicleId: "y" },
    });
    expect(database.settings.vehicles).toEqual([y]);
    expect(database.settings.primaryVehicleId).toBe("y");
  });

  it("keeps a named Car that has a brand, model, or photo", () => {
    const named = { id: "c", name: "Car", batteryKwh: 60, brand: "Tesla" };
    const database = databaseFromUnknown({
      sessions: [],
      settings: { vehicles: [named], primaryVehicleId: "c" },
    });
    expect(database.settings.vehicles).toEqual([named]);
  });

  it("does not invent a Car when an empty garage is saved with sessions", () => {
    const database = databaseFromUnknown({
      sessions: [session],
      settings: { batteryKwh: 60, currency: "SGD", vehicles: [], primaryVehicleId: "", legacyVehicleId: "" },
    });
    expect(database.settings.vehicles).toEqual([]);
    expect(database.sessions).toHaveLength(1);
  });
});

describe("localStorage currency", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("leaves a saved currency and its sessions untouched on load", () => {
    const raw = JSON.stringify({
      sessions: [
        {
          id: "old-1",
          provider: "tesla",
          location: "City Square Mall",
          startedAt: "2026-12-08T10:00:00+08:00",
          kwh: 10,
          cost: 6.8,
        },
      ],
      settings: { batteryKwh: 75, currency: "USD", petrolMonthly: 180 },
    });
    const store = new Map<string, string>([["charge-log.v1", raw]]);
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
    const database = loadDatabase();
    expect(database.settings.currency).toBe("USD");
    expect(database.settings.batteryKwh).toBe(75);
    expect(database.sessions[0].cost).toBe(6.8);
    expect(store.get("charge-log.v1")).toBe(raw);
  });

  it("loads a fresh install with an empty garage", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
    const database = loadDatabase();
    expect(database.sessions).toEqual([]);
    expect(database.settings.vehicles).toEqual([]);
    expect(database.settings.primaryVehicleId).toBe("");
    expect(store.size).toBe(0);
  });
});
