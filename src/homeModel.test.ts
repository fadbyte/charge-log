import { describe, expect, it } from "vitest";
import { buildHomeDashboard } from "./homeModel";
import { sampleSessions } from "./sample";
import { DEFAULT_SETTINGS, type Session, type Settings, type Vehicle } from "./types";

const now = new Date("2026-12-10T12:00:00+08:00");
const modelY: Vehicle = {
  id: "y",
  name: "Tesla Model Y",
  batteryKwh: 60,
  brand: "Tesla",
  model: "Model Y",
  homeChargingEnabled: true,
  homeRate: 0.3,
};

function settings(patch: Partial<Settings> = {}): Settings {
  return {
    ...DEFAULT_SETTINGS,
    vehicles: [modelY],
    primaryVehicleId: modelY.id,
    legacyVehicleId: modelY.id,
    ...patch,
  };
}

function session(patch: Partial<Session> & Pick<Session, "id" | "startedAt" | "cost">): Session {
  return {
    provider: "tesla",
    location: "City Square Mall, 180 Kitchener Rd, Singapore 208539",
    kwh: 10,
    rate: 0.68,
    durationMin: 20,
    odometerKm: null,
    batteryBefore: null,
    batteryAfter: null,
    vehicleId: "y",
    chargeType: "dc",
    costMyr: null,
    createdAt: patch.startedAt,
    updatedAt: patch.startedAt,
    ...patch,
  };
}

describe("home dashboard copy", () => {
  it("builds the garage status, month bento, and cheapest public charger", () => {
    const sessions = [
      session({ id: "a", startedAt: "2026-12-08T18:00:00+08:00", cost: 11.35, kwh: 16.7 }),
      session({
        id: "b",
        provider: "sp",
        location: "Westgate",
        startedAt: "2026-12-04T10:00:00+08:00",
        cost: 8,
        kwh: 20,
        chargeType: "ac",
      }),
      session({
        id: "home",
        provider: "home",
        location: "Home",
        startedAt: "2026-12-02T21:00:00+08:00",
        cost: 6,
        kwh: 20,
        chargeType: "ac",
      }),
    ];
    const dash = buildHomeDashboard(sessions, settings({ homeElectricityRate: 0.3 }), now);
    expect(dash.carName).toBe("Tesla Model Y");
    expect(dash.statusLine).toBe("⚡ S$25.35 this month · Latest: City Square Mall");
    expect(dash.monthSpendLabel).toBe("S$25.35");
    expect(dash.lastMonthSpendLabel).toBe("S$0.00");
    expect(dash.lastMonthMeta).toBe("No logs last month");
    expect(dash.monthlyAverageLabel).toBe("S$25.35/mo");
    expect(dash.monthlyAverageMeta).toBe("Across 1 month");
    expect(dash.monthlyAverageMonths).toBe(1);
    expect(dash.monthMeta).toContain("/kWh");
    expect(dash.monthMeta).toContain("3 logs");
    expect(dash.cheapestRateLabel).toBe("S$0.40/kWh");
    expect(dash.cheapestMeta).toBe("Westgate · SP Mobility");
    expect(dash.recentSubtitle).toBe("City Square Mall · Tesla");
    expect(dash.recentPrice).toBe("S$11.35");
    expect(dash.showHomeCharging).toBe(true);
    expect(dash.homeSubtitle).toBe("S$0.30/kWh · 1 session");
  });

  it("falls back cleanly when there are no charges yet", () => {
    const dash = buildHomeDashboard([], settings(), now);
    expect(dash.statusLine).toBe("⚡ No charges yet");
    expect(dash.monthSpendLabel).toBe("S$0.00");
    expect(dash.monthMeta).toBe("0 logs");
    expect(dash.monthlyAverageLabel).toBe("S$0.00/mo");
    expect(dash.monthlyAverageMeta).toBe("No logs yet");
    expect(dash.monthlyAverageMonths).toBe(0);
    expect(dash.cheapestRateLabel).toBeNull();
    expect(dash.recentSubtitle).toBe("No charges yet");
    expect(dash.frequentVisitsLabel).toBeNull();
  });

  it("uses sample sessions without a full street address on the status line", () => {
    const dash = buildHomeDashboard(
      sampleSessions(now).map((item) => ({ ...item, vehicleId: "y" })),
      settings(),
      now,
    );
    expect(dash.statusLine).toContain("Latest:");
    expect(dash.statusLine).not.toMatch(/Singapore \d{6}/);
  });
});
