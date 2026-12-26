import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sampleSessions } from "../src/sample";
import { petrolComparison } from "../src/stats";
import { DEFAULT_SETTINGS, type Session, type Settings } from "../src/types";

const now = new Date("2026-12-10T12:00:00+08:00");

function settings(patch: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, ...patch, vehicles: patch.vehicles ?? DEFAULT_SETTINGS.vehicles.map((vehicle) => ({ ...vehicle })) };
}

function session(patch: Partial<Session> & Pick<Session, "id" | "startedAt" | "cost">): Session {
  return {
    provider: "tesla",
    location: "Test",
    kwh: 10,
    rate: null,
    durationMin: null,
    odometerKm: null,
    batteryBefore: null,
    batteryAfter: null,
    vehicleId: null,
    chargeType: null,
    costMyr: null,
    createdAt: patch.startedAt,
    updatedAt: patch.startedAt,
    ...patch,
  };
}

describe("Vs petrol / diesel comparison", () => {
  it("returns savings copy when petrolMonthly is set and charging spend is lower", () => {
    const card = petrolComparison(sampleSessions(now), settings({ petrolMonthly: 280 }), now);
    expect(card).not.toBeNull();
    expect(card?.kicker).toBe("Vs petrol / diesel");
    expect(card?.stat).toBe("S$215.82 saved");
    expect(card?.body).toContain("Charging so far this month is S$64.18.");
    expect(card?.body).toContain("That's less than the S$280.00 a month you used to spend on petrol or diesel.");
  });

  it("returns higher-spend copy when charging costs at least as much as fuel", () => {
    const card = petrolComparison(
      [session({ id: "heavy", startedAt: "2026-12-04T10:00:00+08:00", cost: 320 })],
      settings({ petrolMonthly: 280 }),
      now,
    );
    expect(card?.kicker).toBe("Vs petrol / diesel");
    expect(card?.stat).toBe("S$40.00 more");
    expect(card?.body).toContain("Charging so far this month is S$320.00.");
    expect(card?.body).toContain("That's more than the S$280.00 a month you used to spend on petrol or diesel.");

    const same = petrolComparison(
      [session({ id: "match", startedAt: "2026-12-04T10:00:00+08:00", cost: 280 })],
      settings({ petrolMonthly: 280 }),
      now,
    );
    expect(same?.stat).toBe("About the same");
    expect(same?.body).toContain("That matches the S$280.00 a month you used to spend on petrol or diesel.");
  });

  it("stays hidden when petrolMonthly is unset or 0, or when there is no charging spend", () => {
    expect(petrolComparison(sampleSessions(now), settings({ petrolMonthly: null }), now)).toBeNull();
    expect(petrolComparison(sampleSessions(now), settings({ petrolMonthly: 0 }), now)).toBeNull();
    expect(petrolComparison([], settings({ petrolMonthly: 280 }), now)).toBeNull();
    expect(
      petrolComparison(
        [session({ id: "old", startedAt: "2026-11-04T10:00:00+08:00", cost: 40 })],
        settings({ petrolMonthly: 280 }),
        now,
      ),
    ).toBeNull();
    expect(
      petrolComparison(
        [session({ id: "free", startedAt: "2026-12-04T10:00:00+08:00", cost: 0 })],
        settings({ petrolMonthly: 280 }),
        now,
      ),
    ).toBeNull();
  });
});

describe("Insights and Settings fuel copy", () => {
  const insights = readFileSync("src/components/InsightsScreen.tsx", "utf8");
  const settingsScreen = readFileSync("src/components/SettingsScreen.tsx", "utf8");

  it("renders the Vs petrol / diesel card after Highlights and keeps By car hidden", () => {
    expect(insights).toContain("petrolComparison(sessions, settings)");
    expect(insights).toContain('className="card insight fuel-card"');
    expect(insights).toContain("{fuel.kicker}");
    expect(insights.indexOf("Highlights")).toBeGreaterThan(-1);
    expect(insights.indexOf("fuel-card")).toBeGreaterThan(insights.indexOf("Highlights"));
    expect(insights).not.toContain("By car");
    expect(insights).not.toMatch(/tariff/i);
  });

  it("shows petrol or diesel Settings copy while still saving petrolMonthly", () => {
    expect(settingsScreen).toContain("Previous petrol or diesel car");
    expect(settingsScreen).toContain("Monthly fuel spend");
    expect(settingsScreen).toContain('aria-label="Monthly fuel spend"');
    expect(settingsScreen).toContain("petrolMonthly");
    expect(settingsScreen).toContain("onChange({ petrolMonthly:");
    expect(settingsScreen).not.toContain("Monthly petrol spend");
    expect(settingsScreen).not.toMatch(/tariff/i);
  });
});
