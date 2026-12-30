import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildHomeDashboard,
  monthlyAverageLabel,
  monthlyAverageMeta,
  monthlyAverageSpend,
  monthsWithLogs,
} from "../src/homeModel";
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

describe("v19 unified monthly spend card", () => {
  it("replaces the two month tiles with one grouped spend card", () => {
    const home = readFileSync("src/components/HomeScreen.tsx", "utf8");
    const css = readFileSync("src/styles.css", "utf8");
    expect(home).toContain('className="card home-spend-card"');
    expect(home).toContain("LAST MONTH");
    expect(home).toContain("THIS MONTH");
    expect(home).toContain("Monthly average");
    expect(home).toContain("dash.monthlyAverageLabel");
    expect(home).toContain("dash.monthlyAverageMeta");
    expect(home).not.toContain("home-bento");
    expect(css).toContain(".home-spend-card");
    expect(css).toContain("border-radius: 18px");
    expect(css).toContain(".spend-month + .spend-month");
    expect(css).toContain(".spend-average-value");
    expect(css).toMatch(/\.spend-average-value \{[\s\S]*?flex-shrink: 0;/);
    expect(css).toMatch(/\.spend-average-value \{[\s\S]*?font-variant-numeric: tabular-nums;/);
    expect(css).toMatch(/\.bento-stat \{[\s\S]*?font-variant-numeric: tabular-nums;/);
    expect(home).not.toMatch(/tariff/i);
  });

  it("bumps the service worker to v21 and still caches car WebPs on demand", () => {
    const config = readFileSync("vite.config.ts", "utf8");
    expect(config).toContain('cacheId: "charge-log-v21"');
    expect(config).toContain('globIgnores: ["cars/*.webp"]');
    expect(config).toContain("charge-log-v21-cars");
    expect(config).not.toContain("charge-log-v20");
  });

  it("returns S$0.00/mo and 0 months when there are no logs", () => {
    expect(monthsWithLogs([])).toBe(0);
    expect(monthlyAverageSpend([])).toEqual({ average: 0, months: 0, spend: 0 });
    expect(monthlyAverageLabel(0, "SGD")).toBe("S$0.00/mo");
    expect(monthlyAverageMeta(0)).toBe("No logs yet");
    const dash = buildHomeDashboard([], settings({ vehicles: [modelY], primaryVehicleId: "y" }), now);
    expect(dash.monthlyAverage).toBe(0);
    expect(dash.monthlyAverageMonths).toBe(0);
    expect(dash.monthlyAverageLabel).toBe("S$0.00/mo");
    expect(dash.monthlyAverageMeta).toBe("No logs yet");
  });

  it("averages a single calendar month as that month's total", () => {
    const sessions = [
      session({ id: "a", startedAt: "2026-12-02T10:00:00+08:00", cost: 10 }),
      session({ id: "b", startedAt: "2026-12-08T10:00:00+08:00", cost: 15.5 }),
    ];
    expect(monthsWithLogs(sessions)).toBe(1);
    expect(monthlyAverageSpend(sessions)).toEqual({ average: 25.5, months: 1, spend: 25.5 });
    expect(monthlyAverageMeta(1)).toBe("Across 1 month");
    const dash = buildHomeDashboard(sessions, settings({ vehicles: [modelY], primaryVehicleId: "y" }), now);
    expect(dash.monthlyAverageLabel).toBe("S$25.50/mo");
    expect(dash.monthlyAverageMeta).toBe("Across 1 month");
    expect(dash.monthlyAverageMonths).toBe(1);
  });

  it("divides total spend by distinct non-contiguous months that have logs", () => {
    const sessions = [
      session({ id: "jan", startedAt: "2026-01-12T10:00:00+08:00", cost: 20 }),
      session({ id: "mar-a", startedAt: "2026-03-04T10:00:00+08:00", cost: 10 }),
      session({ id: "mar-b", startedAt: "2026-03-18T10:00:00+08:00", cost: 14 }),
      session({ id: "dec", startedAt: "2026-12-06T10:00:00+08:00", cost: 16 }),
    ];
    expect(monthsWithLogs(sessions)).toBe(3);
    expect(monthlyAverageSpend(sessions)).toEqual({ average: 20, months: 3, spend: 60 });
    expect(monthlyAverageMeta(3)).toBe("Across 3 months");
    const dash = buildHomeDashboard(sessions, settings({ vehicles: [modelY], primaryVehicleId: "y" }), now);
    expect(dash.monthlyAverage).toBe(20);
    expect(dash.monthlyAverageLabel).toBe("S$20.00/mo");
    expect(dash.monthlyAverageMeta).toBe("Across 3 months");
  });

  it("scopes the monthly average strictly to the active car", () => {
    const sessions = [
      session({ id: "y-nov", startedAt: "2026-11-10T10:00:00+08:00", cost: 20, vehicleId: "y" }),
      session({ id: "y-dec", startedAt: "2026-12-04T10:00:00+08:00", cost: 40, vehicleId: "y" }),
      session({ id: "s-oct", startedAt: "2026-10-08T10:00:00+08:00", cost: 90, vehicleId: "s" }),
      session({ id: "s-nov", startedAt: "2026-11-11T10:00:00+08:00", cost: 90, vehicleId: "s" }),
      session({ id: "s-dec", startedAt: "2026-12-09T10:00:00+08:00", cost: 90, vehicleId: "s" }),
    ];
    const modelDash = buildHomeDashboard(sessions, settings({ primaryVehicleId: "y" }), now);
    expect(modelDash.monthlyAverageMonths).toBe(2);
    expect(modelDash.monthlyAverage).toBe(30);
    expect(modelDash.monthlyAverageLabel).toBe("S$30.00/mo");
    expect(modelDash.monthlyAverageMeta).toBe("Across 2 months");

    const sealDash = buildHomeDashboard(sessions, settings({ primaryVehicleId: "s" }), now);
    expect(sealDash.monthlyAverageMonths).toBe(3);
    expect(sealDash.monthlyAverage).toBe(90);
    expect(sealDash.monthlyAverageLabel).toBe("S$90.00/mo");
    expect(sealDash.monthlyAverageMeta).toBe("Across 3 months");
  });
});
