import { describe, expect, it } from "vitest";
import { buildLogs, matchesLogsFilter } from "./logsModel";
import { DEFAULT_SETTINGS, type Session, type Settings, type Vehicle } from "./types";

const now = new Date("2026-12-10T12:00:00+08:00");
const modelY: Vehicle = { id: "y", name: "Tesla Model Y", batteryKwh: 60, brand: "Tesla", model: "Model Y" };

function settings(): Settings {
  return { ...DEFAULT_SETTINGS, vehicles: [modelY], primaryVehicleId: "y", legacyVehicleId: "y" };
}

function session(patch: Partial<Session> & Pick<Session, "id" | "startedAt" | "cost" | "provider">): Session {
  return {
    location: "City Square Mall",
    kwh: 10,
    rate: null,
    durationMin: 20,
    odometerKm: null,
    batteryBefore: null,
    batteryAfter: null,
    vehicleId: "y",
    chargeType: null,
    costMyr: null,
    createdAt: patch.startedAt,
    updatedAt: patch.startedAt,
    ...patch,
  };
}

describe("logs filters and months", () => {
  const sessions = [
    session({ id: "dc", provider: "tesla", startedAt: "2026-12-08T18:00:00+08:00", cost: 11.35, chargeType: "dc" }),
    session({
      id: "ac",
      provider: "sp",
      location: "Westgate, Singapore 608532",
      startedAt: "2026-12-04T10:00:00+08:00",
      cost: 8,
      chargeType: "ac",
    }),
    session({
      id: "home",
      provider: "home",
      location: "Home",
      startedAt: "2026-11-20T21:00:00+08:00",
      cost: 6,
      chargeType: "ac",
    }),
  ];

  it("filters All, DC, AC, and Home", () => {
    expect(sessions.filter((item) => matchesLogsFilter(item, "all"))).toHaveLength(3);
    expect(sessions.filter((item) => matchesLogsFilter(item, "dc")).map((item) => item.id)).toEqual(["dc"]);
    expect(sessions.filter((item) => matchesLogsFilter(item, "ac")).map((item) => item.id)).toEqual(["ac"]);
    expect(sessions.filter((item) => matchesLogsFilter(item, "home")).map((item) => item.id)).toEqual(["home"]);
  });

  it("groups charges by month with short place names", () => {
    const months = buildLogs(sessions, settings(), "all", now);
    expect(months.map((month) => month.heading)).toEqual(["DECEMBER 2026", "NOVEMBER 2026"]);
    expect(months[0].summary).toBe("S$19.35 · 2 charges");
    expect(months[0].rows[0].title).toBe("City Square Mall");
    expect(months[0].rows[1].title).toBe("Westgate");
    expect(months[0].rows[0].meta).toContain("DC");
    expect(months[0].rows[0].rate).toMatch(/\/kWh$/);
  });
});
