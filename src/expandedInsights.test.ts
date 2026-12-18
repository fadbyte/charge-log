import { describe, expect, it } from "vitest";
import { acdcFooter, buildExpandedInsights } from "./expandedInsights";
import { DEFAULT_SETTINGS, type Session, type Settings, type Vehicle } from "./types";

const now = new Date("2026-12-13T12:00:00+08:00");

const modelY: Vehicle = { id: "y", name: "Tesla Model Y", batteryKwh: 75, brand: "Tesla", model: "Model Y" };
const seal: Vehicle = { id: "seal", name: "BYD Seal", batteryKwh: 60, brand: "BYD", model: "Seal" };

function settings(vehicles: Vehicle[] = [modelY]): Settings {
  return {
    ...DEFAULT_SETTINGS,
    vehicles,
    primaryVehicleId: vehicles[0]?.id ?? "",
    legacyVehicleId: vehicles[0]?.id ?? "",
    batteryKwh: vehicles[0]?.batteryKwh ?? 60,
  };
}

function session(patch: Partial<Session> & Pick<Session, "id" | "startedAt" | "cost">): Session {
  return {
    provider: "tesla",
    location: "Mall",
    kwh: 10,
    rate: null,
    durationMin: null,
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

describe("expanded insights", () => {
  const sessions = [
    session({
      id: "dc",
      provider: "tesla",
      location: "Mall",
      startedAt: "2026-12-01T12:00:00+08:00",
      kwh: 40,
      cost: 28,
      durationMin: 30,
      chargeType: "dc",
      startSoc: 20,
      endSoc: 80,
    }),
    session({
      id: "home",
      provider: "home",
      location: "Home",
      startedAt: "2026-12-05T12:00:00+08:00",
      kwh: 10,
      cost: 3,
      durationMin: 180,
      chargeType: "ac",
      vehicleId: "y",
    }),
    session({
      id: "cash",
      provider: "sp",
      location: "Tampines",
      startedAt: "2026-12-09T12:00:00+08:00",
      kwh: null,
      cost: 5,
      chargeType: null,
    }),
  ];

  const cards = buildExpandedInsights(sessions, settings(), now);

  it("ranks spend, including Home, and skips a per-kWh rate when energy is missing", () => {
    expect(cards.spend.symbol).toBe("S$");
    expect(cards.spend.amount).toBe("36.00");
    expect(cards.spend.subline).toBe("All time · 3 sessions · S$0.720/kWh avg");
    expect(cards.spend.rows.map((row) => [row.name, row.spend, row.meta])).toEqual([
      ["Tesla Supercharger", "S$28.00", "1 DC · 0 AC · S$0.700/kWh"],
      ["SP Mobility", "S$5.00", "0 DC · 1 AC"],
      ["Home", "S$3.00", "0 DC · 1 AC · S$0.300/kWh"],
    ]);
    expect(cards.spend.rows[0].width).toBe(100);
    expect(cards.spend.rows[2].color).toBe("#AF52DE");
  });

  it("compares fast DC and slow AC across every provider", () => {
    expect(cards.acdc.dc).toEqual({ spend: "S$28.00", time: "30m", sessions: "1", speed: "80.0 kW" });
    expect(cards.acdc.ac).toEqual({ spend: "S$8.00", time: "3h 0m", sessions: "2", speed: "3.3 kW" });
    expect(cards.acdc.footer).toBe("All time · DC is 78% of spend in 14% of charging time.");
    expect(acdcFooter(20, 0, 10, 0)).toBe("All time · Every tagged session was fast DC.");
    expect(acdcFooter(0, 12, 0, 40)).toBe("All time · Every tagged session was slow AC.");
    expect(acdcFooter(20, 10, 0, 0)).toBe("All time · DC is 67% of spend.");
    expect(acdcFooter(0, 0, 0, 0)).toBe("All time · No AC or DC sessions yet.");
  });

  it("summarises habits and highlights, including SoC efficiency from the model pack", () => {
    expect(cards.habits.between).toBe("Every 4.0 days");
    expect(cards.habits.charging).toBe("3h 30m");
    expect(cards.habits.charger).toBe("Home");
    expect(cards.habits.visits).toBe("1 visit");
    expect(cards.highlights.expensiveAmount).toBe("S$28.00");
    expect(cards.highlights.expensiveSubtitle).toContain("Mall");
    expect(cards.highlights.expensiveSubtitle).toContain("40 kWh");
    expect(cards.highlights.projectedLabel).toBe("Projected December spend");
    expect(cards.highlights.projectedAmount).toBe("~S$124");
    expect(cards.highlights.projectedSubtitle).toContain("At your pace through");
    expect(cards.highlights.efficiencyPercent).toBe("90%");
    expect(cards.highlights.efficiencyPrompt).toBeNull();
  });

  it("asks for battery percent until a swing is logged, and uses each model's pack", () => {
    const empty = buildExpandedInsights(
      [session({ id: "a", startedAt: "2026-12-02T12:00:00+08:00", cost: 4, kwh: null })],
      settings(),
      now,
    );
    expect(empty.highlights.efficiencyPercent).toBeNull();
    expect(empty.highlights.efficiencyPrompt).toBe("Log Start → End %");
    expect(empty.highlights.efficiencyNote).toBe("Uses your Tesla Model Y's 60 kWh battery");
    expect(empty.spend.subline).not.toContain("/kWh");

    const sealSession = session({
      id: "seal",
      startedAt: "2026-12-02T12:00:00+08:00",
      cost: 20,
      kwh: 50,
      vehicleId: "seal",
      startSoc: 20,
      endSoc: 80,
    });
    const rated = buildExpandedInsights([sealSession], settings([seal, modelY]), now);
    expect(rated.highlights.efficiencyPercent).toBe("99%");

    const none = buildExpandedInsights([], settings(), now);
    expect(none.habits.between).toBe("—");
    expect(none.highlights.projectedAmount).toBe("—");
    expect(none.highlights.projectedSubtitle).toBe("No charges this month");
  });
});
