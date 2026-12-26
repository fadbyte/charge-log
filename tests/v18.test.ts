import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { monthKey, monthKeyOf, shiftMonth } from "../src/format";
import { buildHomeDashboard, lastMonthMeta, thisMonthMeta } from "../src/homeModel";
import { cheapestCharger, mostFrequentPlace } from "../src/places";
import { sampleSessions } from "../src/sample";
import { DEFAULT_SETTINGS, type Session, type Settings, type Vehicle } from "../src/types";

const now = new Date("2026-12-10T12:00:00+08:00");
const modelY: Vehicle = { id: "y", name: "Tesla Model Y", batteryKwh: 60, brand: "Tesla", model: "Model Y" };
const seal: Vehicle = { id: "s", name: "BYD Seal", batteryKwh: 60, brand: "BYD", model: "Seal" };

function settings(patch: Partial<Settings> = {}): Settings {
  return {
    ...DEFAULT_SETTINGS,
    vehicles: [modelY, seal],
    primaryVehicleId: modelY.id,
    legacyVehicleId: modelY.id,
    ...patch,
  };
}

function session(patch: Partial<Session> & Pick<Session, "id" | "startedAt" | "cost">): Session {
  return {
    provider: "tesla",
    location: "Westgate",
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

describe("v18 onboarding and Home", () => {
  it("keeps the welcome copy, skip, and swipe-friendly screens", () => {
    const welcome = readFileSync("src/components/OnboardingScreen.tsx", "utf8");
    const app = readFileSync("src/App.tsx", "utf8");
    expect(welcome).toContain("Know what your EV really costs.");
    expect(welcome).toContain("Track every charge across every network — and see what you actually save.");
    expect(welcome).toContain("Snap a receipt. See the patterns.");
    expect(welcome).toContain("Log in seconds. We surface your cheapest chargers, habits, and monthly spend.");
    expect(welcome).toContain("Start with your car.");
    expect(welcome).toContain("Private, offline, no account needed.");
    expect(welcome).toContain("Add your car");
    expect(welcome).toContain("Skip");
    expect(welcome).toContain("ArrowRight");
    expect(welcome).toContain("ArrowLeft");
    expect(app).toContain("shouldShowOnboarding");
    expect(app).toContain("completeOnboarding");
    expect(readFileSync("src/onboarding.ts", "utf8")).toContain("charge-log.onboarded");
  });

  it("bumps the service worker to v18 and still caches car WebPs on demand", () => {
    const config = readFileSync("vite.config.ts", "utf8");
    expect(config).toContain('cacheId: "charge-log-v18"');
    expect(config).toContain('globIgnores: ["cars/*.webp"]');
    expect(config).toContain("charge-log-v18-cars");
    expect(config).not.toContain("charge-log-v17");
  });

  it("formats last month, this month, and the month-over-month line", () => {
    const last = [
      session({ id: "n1", startedAt: "2026-11-12T10:00:00+08:00", cost: 20, kwh: 25 }),
      session({ id: "n2", startedAt: "2026-11-20T10:00:00+08:00", cost: 20, kwh: 25 }),
    ];
    expect(lastMonthMeta([], "SGD")).toBe("No logs last month");
    expect(lastMonthMeta(last, "SGD")).toBe("S$0.80/kWh · 2 logs");
    expect(lastMonthMeta([session({ id: "cash", startedAt: "2026-11-12T10:00:00+08:00", cost: 8, kwh: null })], "SGD")).toBe(
      "1 log",
    );

    const down = thisMonthMeta(
      [session({ id: "d", startedAt: "2026-12-04T10:00:00+08:00", cost: 20, kwh: 25 })],
      40,
      20,
      "SGD",
    );
    expect(down).toEqual({ text: "↓ 50% vs last mo", tone: "down" });

    const up = thisMonthMeta(
      [session({ id: "u", startedAt: "2026-12-04T10:00:00+08:00", cost: 50, kwh: 25 })],
      40,
      50,
      "SGD",
    );
    expect(up).toEqual({ text: "↑ 25% vs last mo", tone: "up" });

    const same = thisMonthMeta(
      [session({ id: "s", startedAt: "2026-12-04T10:00:00+08:00", cost: 40.1, kwh: 25 })],
      40,
      40.1,
      "SGD",
    );
    expect(same).toEqual({ text: "Same as last mo", tone: "same" });

    expect(thisMonthMeta([], 0, 0, "SGD")).toEqual({ text: "0 logs", tone: "muted" });
    expect(
      thisMonthMeta([session({ id: "f", startedAt: "2026-12-04T10:00:00+08:00", cost: 8, kwh: 10 })], 0, 8, "SGD"),
    ).toEqual({ text: "S$0.80/kWh · 1 log", tone: "muted" });
  });

  it("scopes cheapest public charger and most frequent place to the active car", () => {
    const sessions = [
      session({ id: "home", provider: "home", location: "Home", startedAt: "2026-12-02T21:00:00+08:00", cost: 3, kwh: 20 }),
      session({
        id: "cheap",
        provider: "sp",
        location: "Westgate",
        startedAt: "2026-12-04T10:00:00+08:00",
        cost: 8,
        kwh: 20,
      }),
      session({
        id: "cheap-2",
        provider: "sp",
        location: "Westgate",
        startedAt: "2026-12-05T10:00:00+08:00",
        cost: 8,
        kwh: 20,
      }),
      session({ id: "tesla", location: "City Square Mall", startedAt: "2026-12-08T18:00:00+08:00", cost: 11.35, kwh: 16.7 }),
      session({
        id: "other-car",
        vehicleId: "s",
        provider: "cdg",
        location: "Jurong West St 41",
        startedAt: "2026-12-09T10:00:00+08:00",
        cost: 2,
        kwh: 10,
      }),
    ];
    const dash = buildHomeDashboard(sessions, settings(), now);
    expect(dash.cheapest?.shortName).toBe("Westgate");
    expect(dash.cheapestRateLabel).toBe("S$0.40/kWh");
    expect(cheapestCharger(sessions.filter((item) => item.vehicleId === "y"))?.shortName).toBe("Westgate");
    expect(dash.frequent?.shortName).toBe("Westgate");
    expect(dash.frequentVisitsLabel).toBe("2 visits");
    expect(dash.recentSubtitle).toBe("City Square Mall · Tesla");
  });

  it("breaks most-frequent ties with the most recent visit", () => {
    const sessions = [
      session({ id: "a1", location: "Westgate", startedAt: "2026-12-01T10:00:00+08:00", cost: 8 }),
      session({ id: "a2", location: "Westgate", startedAt: "2026-12-02T10:00:00+08:00", cost: 8 }),
      session({ id: "b1", location: "Tampines", startedAt: "2026-12-03T10:00:00+08:00", cost: 8 }),
      session({ id: "b2", location: "Tampines", startedAt: "2026-12-08T10:00:00+08:00", cost: 8 }),
    ];
    expect(mostFrequentPlace(sessions, {}, "recent")?.shortName).toBe("Tampines");
    expect(mostFrequentPlace([])).toBeNull();
    const empty = buildHomeDashboard([], settings({ vehicles: [modelY], primaryVehicleId: "y" }), now);
    expect(empty.frequent).toBeNull();
    expect(empty.frequentMeta).toBeNull();
    expect(empty.cheapestMeta).toBeNull();
    expect(empty.lastMonthSpendLabel).toBe("S$0.00");
    expect(empty.lastMonthMeta).toBe("No logs last month");
    expect(empty.monthMeta).toBe("0 logs");
  });

  it("puts sample logs in both the previous and current calendar month", () => {
    const sessions = sampleSessions(now);
    const current = monthKeyOf(now);
    const previous = shiftMonth(current, -1);
    expect(sessions.filter((item) => monthKey(item.startedAt) === previous).length).toBeGreaterThanOrEqual(2);
    expect(sessions.filter((item) => monthKey(item.startedAt) === current).length).toBeGreaterThan(0);
    const dash = buildHomeDashboard(
      sessions.map((item) => ({ ...item, vehicleId: "y" })),
      settings({ vehicles: [modelY], primaryVehicleId: "y" }),
      now,
    );
    expect(dash.lastMonthSpend).toBeGreaterThan(0);
    expect(dash.monthSpend).toBeGreaterThan(0);
    expect(dash.monthMeta).toMatch(/vs last mo|Same as last mo/);
    expect(dash.cheapest).not.toBeNull();
    expect(dash.frequent).not.toBeNull();
    expect(dash.recentPrice).toBeTruthy();
  });
});
