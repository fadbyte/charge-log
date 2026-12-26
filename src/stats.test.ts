import { describe, expect, it } from "vitest";
import { sampleSessions } from "./sample";
import { buildHome, buildInsights, missingHint } from "./stats";
import { DEFAULT_SETTINGS, type Session, type Settings } from "./types";

function settings(patch: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, ...patch, vehicles: patch.vehicles ?? DEFAULT_SETTINGS.vehicles.map((vehicle) => ({ ...vehicle })) };
}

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
    vehicleId: null,
    chargeType: null,
    costMyr: null,
    createdAt: patch.startedAt,
    updatedAt: patch.startedAt,
    ...patch,
  };
}

describe("sample home", () => {
  const home = buildHome(sampleSessions(now), now);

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
  const sessions = sampleSessions(now);
  const cards = buildInsights(sessions, settings(), now);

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
    expect(missingHint(sessions, settings(), cards)).toBe(
      "Add odometer readings or a petrol or diesel figure in Settings for more.",
    );
    expect(missingHint(sessions, settings(), cards)).not.toContain("battery");
  });
});

describe("conditional insights", () => {
  it("computes cost per km from energy bought between odometer readings", () => {
    const sessions = [
      withExtras({ id: "a", startedAt: "2026-12-01T10:00:00+08:00", kwh: 10, cost: 7, odometerKm: 10000 }),
      withExtras({ id: "b", startedAt: "2026-12-05T10:00:00+08:00", kwh: 20, cost: 14 }),
      withExtras({ id: "c", startedAt: "2026-12-08T10:00:00+08:00", kwh: 15, cost: 10, odometerKm: 10300 }),
    ];
    const card = buildInsights(sessions, settings(), now).find((item) => item.id === "efficiency");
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
    const card = buildInsights(sessions, settings(), now).find((item) => item.id === "loss");
    expect(card?.stat).toBe("10% loss");
    expect(card?.body).toContain("40.0 kWh");
    expect(card?.body).toContain("36.0 kWh");
    expect(card?.body).toContain("60 kWh pack");
  });

  it("compares this month with a petrol figure", () => {
    const card = buildInsights(sampleSessions(now), settings({ petrolMonthly: 280 }), now).find((item) => item.id === "petrol");
    expect(card?.kicker).toBe("Vs petrol / diesel");
    expect(card?.stat).toBe("S$215.82 saved");
    expect(card?.body).toContain("S$64.18");
    expect(card?.body).toContain("S$280.00");
    expect(card?.body).toContain("petrol or diesel");
  });

  it("counts dollar-only sessions in spend and leaves rates alone", () => {
    const sessions = [
      withExtras({ id: "energy", startedAt: "2026-12-02T10:00:00+08:00", kwh: 10, cost: 6.8, provider: "tesla" }),
      withExtras({ id: "cash", startedAt: "2026-12-03T10:00:00+08:00", kwh: null, cost: 12.5, provider: "sp" }),
      withExtras({ id: "last", startedAt: "2026-11-03T10:00:00+08:00", kwh: 5, cost: 3.5, provider: "tesla" }),
    ];
    const home = buildHome(sessions, now);
    expect(home.spend).toBe(19.3);
    expect(home.kwh).toBeCloseTo(10, 4);
    expect(home.showEnergy).toBe(true);
    const priced = buildHome(
      [withExtras({ id: "cash", startedAt: "2026-12-03T10:00:00+08:00", kwh: null, cost: 12.5 })],
      now,
    );
    expect(priced.showEnergy).toBe(false);
    expect(priced.kwh).toBe(0);
    const cards = buildInsights(sessions, settings(), now);
    const price = cards.find((card) => card.id === "price");
    expect(price?.stat).toBe("S$0.687/kWh");
    expect(price?.rows?.map((row) => row.label)).toEqual(["Tesla Supercharger"]);
    const blob = JSON.stringify(cards);
    expect(blob).not.toContain("NaN");
    expect(blob).not.toContain("Infinity");
  });

  it("compares cars and describes the AC/DC split", () => {
    const modelY = { id: "y", name: "Model Y", batteryKwh: 60 };
    const atto = { id: "atto", name: "Atto 3", batteryKwh: 60.5 };
    const ready = settings({
      vehicles: [modelY, atto],
      primaryVehicleId: "y",
      legacyVehicleId: "y",
      batteryKwh: 60,
    });
    const sessions = [
      withExtras({
        id: "before",
        startedAt: "2026-11-30T10:00:00+08:00",
        kwh: 10,
        cost: 7,
        vehicleId: "y",
        chargeType: "ac",
        odometerKm: 1000,
      }),
      withExtras({
        id: "dc",
        startedAt: "2026-12-02T10:00:00+08:00",
        kwh: 40,
        cost: 20,
        vehicleId: "atto",
        chargeType: "dc",
        costMyr: 65,
        odometerKm: 5000,
      }),
      withExtras({
        id: "blank",
        startedAt: "2026-12-05T10:00:00+08:00",
        kwh: null,
        cost: 4,
        vehicleId: "y",
      }),
      withExtras({
        id: "ac",
        startedAt: "2026-12-08T10:00:00+08:00",
        kwh: 10,
        cost: 7,
        vehicleId: "y",
        chargeType: "ac",
        odometerKm: 1300,
      }),
    ];
    const cards = buildInsights(sessions, ready, now);
    const acdc = cards.find((card) => card.id === "acdc");
    expect(acdc?.stat).toBe("65% fast DC");
    expect(acdc?.body).toContain("Fast DC was S$20.00 of December's S$31.00");
    expect(acdc?.body).toContain("AC was S$7.00");
    expect(acdc?.body).toContain("1 session isn't tagged");
    expect(acdc?.body).not.toMatch(/tagged is AC|tagged is DC/);
    const cars = cards.find((card) => card.id === "cars");
    expect(cars?.stat).toBe("2 cars");
    expect(cars?.rows?.map((row) => [row.label, row.value, row.note])).toEqual([
      ["Model Y", "S$11.00", "S$0.700/kWh · S$0.04/km"],
      ["Atto 3", "S$20.00", "S$0.500/kWh"],
    ]);
    expect(JSON.stringify(cards)).not.toMatch(/NaN|Infinity/);
  });

  it("says all tagged charging was AC without repeating AC", () => {
    const sessions = [
      withExtras({ id: "ac", startedAt: "2026-12-02T10:00:00+08:00", kwh: 20, cost: 12.5, chargeType: "ac" }),
      ...[13, 13, 13, 13, 13, 13, 13, 13.86].map((cost, index) =>
        withExtras({
          id: `blank-${index}`,
          startedAt: `2026-12-${String(index + 3).padStart(2, "0")}T10:00:00+08:00`,
          kwh: 10,
          cost,
        }),
      ),
    ];
    const acdc = buildInsights(sessions, settings(), now).find((card) => card.id === "acdc");
    expect(acdc?.stat).toBe("All AC");
    expect(acdc?.body).toBe("All tagged December charging was AC (S$12.50 of S$117.36). 8 sessions aren't tagged.");
  });

  it("says all tagged charging was DC the same way", () => {
    const onlyDc = buildInsights(
      [withExtras({ id: "dc", startedAt: "2026-12-02T10:00:00+08:00", kwh: 40, cost: 20, chargeType: "dc" })],
      settings(),
      now,
    ).find((card) => card.id === "acdc");
    expect(onlyDc?.stat).toBe("All fast DC");
    expect(onlyDc?.body).toBe("All tagged December charging was DC (S$20.00 of S$20.00).");

    const withBlank = buildInsights(
      [
        withExtras({ id: "dc", startedAt: "2026-12-02T10:00:00+08:00", kwh: 40, cost: 20, chargeType: "dc" }),
        withExtras({ id: "blank", startedAt: "2026-12-04T10:00:00+08:00", kwh: null, cost: 0 }),
      ],
      settings(),
      now,
    ).find((card) => card.id === "acdc");
    expect(withBlank?.stat).toBe("All fast DC");
    expect(withBlank?.body).toBe(
      "All tagged December charging was DC (S$20.00 of S$20.00). 1 session isn't tagged.",
    );
  });

  it("keeps a partial DC month specific when other spend is untagged", () => {
    const acdc = buildInsights(
      [
        withExtras({ id: "dc", startedAt: "2026-12-02T10:00:00+08:00", kwh: 40, cost: 19.9, chargeType: "dc" }),
        withExtras({ id: "cash", startedAt: "2026-12-05T10:00:00+08:00", kwh: null, cost: 19.3 }),
      ],
      settings(),
      now,
    ).find((card) => card.id === "acdc");
    expect(acdc?.stat).toBe("51% fast DC");
    expect(acdc?.body).toBe("Fast DC was S$19.90 of December's S$39.20. 1 session isn't tagged.");
  });
});
