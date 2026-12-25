import { describe, expect, it } from "vitest";
import { applyCsvImport, importCsv, sessionsFromCsv, toCsv } from "./csv";
import { singaporeParts } from "./format";
import { sampleSessions } from "./sample";
import { databaseFromUnknown } from "./storage";
import { DEFAULT_SETTINGS, type Session, type Settings, type Vehicle } from "./types";

function freshSettings(vehicles: Vehicle[] = []): Settings {
  const primary = vehicles[0]?.id ?? "";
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

describe("csv", () => {
  it("round-trips the sample sessions", () => {
    const imported = sessionsFromCsv(toCsv(sampleSessions()));
    expect(imported).toHaveLength(10);
    const original = [...sampleSessions()].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
    imported.forEach((session, index) => {
      expect(session.provider).toBe(original[index].provider);
      expect(session.location).toBe(original[index].location);
      expect(session.kwh).not.toBeNull();
      expect(session.kwh).toBeCloseTo(original[index].kwh ?? 0, 4);
      expect(session.cost).toBeCloseTo(original[index].cost, 2);
      expect(singaporeParts(session.startedAt)).toEqual(singaporeParts(original[index].startedAt));
      expect(session.durationMin).toBe(original[index].durationMin);
      expect(session.vehicleId).toBeNull();
      expect(session.chargeType).toBeNull();
      expect(session.costMyr).toBeNull();
    });
  });

  it("keeps vehicle, charger type, ringgit, and blank kWh", () => {
    const vehicles: Vehicle[] = [
      { id: "y", name: "Model Y", batteryKwh: 60 },
      { id: "atto", name: "Atto 3", batteryKwh: 60.5 },
    ];
    const session: Session = {
      ...sampleSessions()[0],
      id: "jb",
      kwh: null,
      cost: 20,
      vehicleId: "atto",
      chargeType: "dc",
      costMyr: 65,
    };
    const imported = importCsv(toCsv([session], vehicles), vehicles);
    expect(imported.vehicles.map((vehicle) => vehicle.name)).toEqual(["Model Y", "Atto 3"]);
    expect(imported.sessions[0].vehicleId).toBe("atto");
    expect(imported.sessions[0].chargeType).toBe("dc");
    expect(imported.sessions[0].costMyr).toBe(65);
    expect(imported.sessions[0].kwh).toBeNull();
    expect(imported.sessions[0].cost).toBe(20);
  });

  it("imports an older CSV that has no vehicle column", () => {
    const text = [
      "provider,location,date,kwh,cost",
      "Tesla,City Square Mall,2026-11-15,12,8.16",
      "SP Mobility,Tampines,2026-11-16,,4.50",
    ].join("\n");
    const imported = importCsv(text, DEFAULT_SETTINGS.vehicles);
    expect(imported.vehicles).toEqual(DEFAULT_SETTINGS.vehicles);
    expect(imported.sessions).toHaveLength(2);
    expect(imported.sessions[0].vehicleId).toBeNull();
    expect(imported.sessions[0].kwh).toBe(12);
    expect(imported.sessions[0].provider).toBe("tesla");
    expect(imported.sessions[1].kwh).toBeNull();
    expect(imported.sessions[1].cost).toBe(4.5);
    expect(imported.sessions[1].provider).toBe("sp");
    expect(imported.sessions[1].chargeType).toBeNull();
  });

  it("adds a car named in the file when it is new", () => {
    const text = "provider,started_at,kwh,cost,vehicle,charge_type\nCDG,2026-12-02T15:04:00+08:00,14.7,10.22,BYD Atto 3,AC\n";
    const imported = importCsv(text, DEFAULT_SETTINGS.vehicles);
    expect(imported.vehicles.map((vehicle) => vehicle.name)).toEqual(["Car", "BYD Atto 3"]);
    expect(imported.sessions[0].vehicleId).toBe(imported.vehicles[1].id);
    expect(imported.sessions[0].chargeType).toBe("ac");
  });

  it("creates cars from an empty garage and does not leave a Car behind", () => {
    const text = [
      "provider,started_at,kwh,cost,vehicle",
      "CDG,2026-12-02T15:04:00+08:00,14.7,10.22,BYD Atto 3",
      "Tesla,2026-12-03T18:08:00+08:00,9.7,6.64,Tesla Model Y",
    ].join("\n");
    const imported = applyCsvImport(freshSettings(), text, 0);
    expect(imported.sessions).toHaveLength(2);
    expect(imported.settings.vehicles.map((vehicle) => vehicle.name)).toEqual(["BYD Atto 3", "Tesla Model Y"]);
    expect(imported.settings.primaryVehicleId).toBe(imported.settings.vehicles[0].id);
    expect(imported.settings.legacyVehicleId).toBe(imported.settings.vehicles[0].id);
    expect(imported.sessions[0].vehicleId).toBe(imported.settings.vehicles[0].id);
    expect(imported.sessions[1].vehicleId).toBe(imported.settings.vehicles[1].id);
    expect(imported.settings.vehicles.some((vehicle) => vehicle.name === "Car")).toBe(false);
    const reloaded = databaseFromUnknown(imported);
    expect(reloaded.settings.vehicles.map((vehicle) => vehicle.name)).toEqual(["BYD Atto 3", "Tesla Model Y"]);
  });

  it("replaces an untouched Car placeholder when importing before any sessions", () => {
    const text = "provider,started_at,kwh,cost,vehicle\nCDG,2026-12-02T15:04:00+08:00,14.7,10.22,BYD Atto 3\n";
    const placeholder = freshSettings([{ id: "car-default", name: "Car", batteryKwh: 60 }]);
    const imported = applyCsvImport(placeholder, text, 0);
    expect(imported.settings.vehicles.map((vehicle) => vehicle.name)).toEqual(["BYD Atto 3"]);
    expect(imported.settings.primaryVehicleId).toBe(imported.settings.vehicles[0].id);
  });

  it("keeps an existing Car when the install already has sessions", () => {
    const text = "provider,started_at,kwh,cost,vehicle\nCDG,2026-12-02T15:04:00+08:00,14.7,10.22,BYD Atto 3\n";
    const placeholder = freshSettings([{ id: "car-default", name: "Car", batteryKwh: 60 }]);
    const imported = applyCsvImport(placeholder, text, 4);
    expect(imported.settings.vehicles.map((vehicle) => vehicle.name)).toEqual(["Car", "BYD Atto 3"]);
    expect(imported.settings.primaryVehicleId).toBe("car-default");
  });

  it("imports a file with no vehicle column into an empty garage", () => {
    const text = ["provider,location,date,kwh,cost", "Tesla,City Square Mall,2026-11-15,12,8.16"].join("\n");
    const imported = applyCsvImport(freshSettings(), text, 0);
    expect(imported.sessions).toHaveLength(1);
    expect(imported.settings.vehicles).toEqual([]);
    expect(imported.settings.primaryVehicleId).toBe("");
    expect(databaseFromUnknown(imported).settings.vehicles).toEqual([]);
  });

  it("round-trips Home, start and end percent, and an older battery column", () => {
    const session: Session = {
      ...sampleSessions()[0],
      id: "home-1",
      provider: "home",
      location: "Home",
      kwh: 12.5,
      cost: 3.75,
      startSoc: 20,
      endSoc: 80,
      batteryBefore: 20,
      batteryAfter: 80,
    };
    const imported = sessionsFromCsv(toCsv([session]));
    expect(imported[0].provider).toBe("home");
    expect(imported[0].startSoc).toBe(20);
    expect(imported[0].endSoc).toBe(80);
    expect(imported[0].batteryBefore).toBe(20);
    expect(imported[0].batteryAfter).toBe(80);

    const legacy = [
      "provider,started_at,kwh,cost,battery_before_pct,battery_after_pct",
      "Home,2026-12-04T08:00:00+08:00,8,2.40,30,70",
    ].join("\n");
    const older = sessionsFromCsv(legacy);
    expect(older[0].provider).toBe("home");
    expect(older[0].startSoc).toBe(30);
    expect(older[0].endSoc).toBe(70);
    expect(older[0].kwh).toBe(8);
  });

  it("round-trips a stored full address and still reads older files", () => {
    const session: Session = {
      ...sampleSessions()[0],
      location: "Office",
      address: "City Square Mall, 180 Kitchener Rd, Singapore 208539",
    };
    const imported = sessionsFromCsv(toCsv([session]));
    expect(imported[0].location).toBe("Office");
    expect(imported[0].address).toBe("City Square Mall, 180 Kitchener Rd, Singapore 208539");
  });

  it("quotes locations that contain commas", () => {
    const session: Session = {
      ...sampleSessions()[0],
      location: "Blk 1, Tampines",
    };
    const csv = toCsv([session]);
    expect(csv).toContain('"Blk 1, Tampines"');
    expect(sessionsFromCsv(csv)[0].location).toBe("Blk 1");
    expect(sessionsFromCsv(csv)[0].address).toBe("Blk 1, Tampines");
  });
});
