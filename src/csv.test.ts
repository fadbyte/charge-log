import { describe, expect, it } from "vitest";
import { importCsv, sessionsFromCsv, toCsv } from "./csv";
import { singaporeParts } from "./format";
import { sampleSessions } from "./sample";
import { DEFAULT_SETTINGS, type Session, type Vehicle } from "./types";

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

  it("quotes locations that contain commas", () => {
    const session: Session = {
      ...sampleSessions()[0],
      location: "Blk 1, Tampines",
    };
    const csv = toCsv([session]);
    expect(csv).toContain('"Blk 1, Tampines"');
    expect(sessionsFromCsv(csv)[0].location).toBe("Blk 1, Tampines");
  });
});
