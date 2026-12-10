import { describe, expect, it } from "vitest";
import { sampleSessions } from "./sample";
import { buildHome, buildInsights, missingHint } from "./stats";
import type { Session } from "./types";

const now = new Date("2026-12-10T12:00:00+08:00");

function withExtras(patch: Partial<Session> & Pick<Session, "id" | "startedAt" | "kwh" | "cost">): Session {
  return {
    provider: "tesla",
    location: "Test",
    rate: null,
    durationMin: null,
    odometerKm: null,
    batteryBefore: null,
    batteryAfter: null,
    createdAt: patch.startedAt,
    updatedAt: patch.startedAt,
    ...patch,
  };
}

describe("sample home", () => {
  const home = buildHome(sampleSessions(), now);

  it("totals December", () => {
    expect(home.spend).toBe(64.18);
    expect(home.count).toBe(6);
    expect(home.kwh).toBeCloseTo(93.5552, 4);
    expect(home.eyebrow).toBe("This month · December");
  });

  it("stacks November and December by provider", () => {
    expect(home.chart.map((month) => month.key)).toEqual(["2026-11", "2026-12"]);
    expect(home.chart[0].total).toBe(19.82);
    expect(home.chart[1].total).toBe(64.18);
    expect(home.chart[1].segments.map((segment) => [segment.provider, segment.amount])).toEqual([
      ["tesla", 40.07],
      ["sp", 13.89],
      ["cdg", 10.22],
    ]);
    expect(home.recent[0].id).toBe("tesla-20261207-2003");
  });
});

describe("sample insights", () => {
  const sessions = sampleSessions();
  const cards = buildInsights(sessions, { batteryKwh: 60, currency: "SGD", petrolMonthly: null }, now);

  it("shows price and the month change, and hides cards that need more data", () => {
    expect(cards.map((card) => card.id)).toEqual(["price", "change"]);
    const price = cards[0];
    expect(price.stat).toBe("S$0.686/kWh");
    expect(price.body).toContain("Tesla Supercharger is the cheapest of the three");
    expect(price.rows?.map((row) => [row.label, row.value, row.badge ?? ""])).toEqual([
      ["Tesla Supercharger", "S$0.680", "Cheapest"],
      ["CDG Energy", "S$0.695", ""],
      ["SP Mobility", "S$0.698", ""],
    ]);
    const change = cards[1];
    expect(change.stat).toBe("S$44.36 more");
    expect(change.body).toContain("December is S$64.18 so far");
    expect(change.body).toContain("S$19.82 in November (224% more)");
    expect(change.body).toContain("The month isn't over");
    expect(change.body).toContain("93.6 kWh");
    expect(change.body).toContain("28.9 kWh");
    expect(missingHint(sessions, { batteryKwh: 60, currency: "SGD", petrolMonthly: null }, cards)).toBe(
      "Add odometer readings, battery percent, or a petrol figure in Settings for more.",
    );
  });
});

describe("conditional insights", () => {
  it("computes cost per km from energy bought between odometer readings", () => {
    const sessions = [
      withExtras({ id: "a", startedAt: "2026-12-01T10:00:00+08:00", kwh: 10, cost: 7, odometerKm: 10000 }),
      withExtras({ id: "b", startedAt: "2026-12-05T10:00:00+08:00", kwh: 20, cost: 14 }),
      withExtras({ id: "c", startedAt: "2026-12-08T10:00:00+08:00", kwh: 15, cost: 10, odometerKm: 10300 }),
    ];
    const card = buildInsights(sessions, { batteryKwh: 60, currency: "SGD", petrolMonthly: null }, now).find(
      (item) => item.id === "efficiency",
    );
    expect(card?.stat).toBe("S$0.07");
    expect(card?.body).toContain("300 km");
    expect(card?.body).toContain("10.0 kWh per 100 km");
  });

  it("estimates charging loss from battery percent and pack size", () => {
    const sessions = [
      withExtras({
        id: "a",
        startedAt: "2026-12-02T10:00:00+08:00",
        kwh: 40,
        cost: 28,
        batteryBefore: 20,
        batteryAfter: 80,
      }),
    ];
    const card = buildInsights(sessions, { batteryKwh: 60, currency: "SGD", petrolMonthly: null }, now).find(
      (item) => item.id === "loss",
    );
    expect(card?.stat).toBe("10% loss");
    expect(card?.body).toContain("40.0 kWh");
    expect(card?.body).toContain("36.0 kWh");
    expect(card?.body).toContain("60 kWh pack");
  });

  it("compares this month with a petrol figure", () => {
    const card = buildInsights(sampleSessions(), { batteryKwh: 60, currency: "SGD", petrolMonthly: 280 }, now).find(
      (item) => item.id === "petrol",
    );
    expect(card?.stat).toBe("S$215.82 less");
    expect(card?.body).toContain("S$64.18");
    expect(card?.body).toContain("S$280.00");
  });
});
