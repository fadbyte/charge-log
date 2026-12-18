import { describe, expect, it } from "vitest";
import { buildExpandedInsights } from "./expandedInsights";
import { brandSpend, cheapestCharger, resolvedPower, shortName, splitByPower } from "./places";
import { addCustomProvider, withCustomProvider } from "./providers";
import { databaseFromUnknown } from "./storage";
import { DEFAULT_SETTINGS, type Session, type Settings } from "./types";

function session(patch: Partial<Session> & Pick<Session, "id" | "startedAt" | "cost">): Session {
  return {
    provider: "tesla",
    location: "",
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

describe("short place names", () => {
  it("keeps the text before the first comma and drops a Singapore postal code", () => {
    expect(shortName("City Square Mall, 180 Kitchener Rd, Singapore 208539")).toBe("City Square Mall");
    expect(shortName("Westgate, 3 Gateway Dr")).toBe("Westgate");
    expect(shortName("Mall Singapore 208539")).toBe("Mall");
    expect(shortName("")).toBe("");
  });

  it("joins the first two parts when the address starts with a street number", () => {
    expect(shortName("3 Gateway Drive, Westgate, Singapore 608532")).toBe("3 Gateway Drive Westgate");
    expect(shortName("12 Street, Singapore 123456")).toBe("12 Street");
  });
});

describe("cheapest charger", () => {
  const sessions = [
    session({
      id: "home",
      provider: "home",
      location: "Home",
      startedAt: "2026-12-01T08:00:00+08:00",
      kwh: 20,
      cost: 2,
    }),
    session({
      id: "mall",
      provider: "cdg",
      location: "City Square Mall, 180 Kitchener Rd, Singapore 208539",
      startedAt: "2026-12-02T08:00:00+08:00",
      kwh: 20,
      cost: 14,
    }),
    session({
      id: "west-1",
      provider: "tesla",
      location: "3 Gateway Drive, Westgate, Singapore 608532",
      startedAt: "2026-12-03T08:00:00+08:00",
      kwh: 40,
      cost: 20,
    }),
    session({
      id: "west-2",
      provider: "tesla",
      location: "3 Gateway Drive, Westgate, Singapore 608532",
      startedAt: "2026-12-04T08:00:00+08:00",
      kwh: 10,
      cost: 8,
    }),
    session({
      id: "west-blank",
      provider: "tesla",
      location: "3 Gateway Drive, Westgate, Singapore 608532",
      startedAt: "2026-12-05T08:00:00+08:00",
      kwh: null,
      cost: 4,
    }),
  ];

  it("excludes Home and sessions without energy", () => {
    const cheapest = cheapestCharger(sessions);
    expect(cheapest?.shortName).toBe("3 Gateway Drive Westgate");
    expect(cheapest?.brand).toBe("Tesla");
    expect(cheapest?.sessions).toBe(2);
    expect(cheapest?.rate).toBeCloseTo(28 / 50, 5);
    expect(cheapest?.location).toContain("Singapore 608532");
  });

  it("hides the highlight when only Home has a price", () => {
    expect(cheapestCharger(sessions.filter((item) => item.provider === "home"))).toBeNull();
    const model = buildExpandedInsights(sessions.filter((item) => item.provider === "home"), DEFAULT_SETTINGS);
    expect(model.places.cheapest).toBeNull();
    expect(model.places.frequent?.primary).toBe("Home");
    expect(model.places.frequent?.secondary).toBe("Home · 1 visit");
  });
});

describe("AC and DC spend", () => {
  const sessions = [
    session({
      id: "home",
      provider: "home",
      location: "Home",
      startedAt: "2026-12-01T08:00:00+08:00",
      kwh: 10,
      cost: 3,
      durationMin: 120,
    }),
    session({
      id: "tesla",
      provider: "tesla",
      location: "Westgate",
      startedAt: "2026-12-02T08:00:00+08:00",
      kwh: 30,
      cost: 21,
      durationMin: 20,
    }),
    session({
      id: "cdg",
      provider: "cdg",
      location: "Mall",
      startedAt: "2026-12-03T08:00:00+08:00",
      kwh: 8,
      cost: 6,
      chargeType: "ac",
    }),
    session({
      id: "volt",
      provider: "volt",
      location: "Depot",
      startedAt: "2026-12-04T08:00:00+08:00",
      kwh: 4,
      cost: 2,
    }),
  ];

  it("counts untagged Home as AC and untagged Tesla as DC", () => {
    expect(resolvedPower(sessions[0])).toBe("ac");
    expect(resolvedPower(sessions[1])).toBe("dc");
    expect(resolvedPower(sessions[3])).toBe("ac");
    const { dc, ac } = splitByPower(sessions);
    expect(ac.map((item) => item.id).sort()).toEqual(["cdg", "home", "volt"]);
    expect(dc.map((item) => item.id)).toEqual(["tesla"]);
    const acBrands = brandSpend(ac);
    expect(acBrands.find((brand) => brand.id === "home")).toMatchObject({ name: "Home", color: "#AF52DE", spend: 3 });
    expect(acBrands.find((brand) => brand.id === "cdg")?.color).toBe("#30B05A");
    expect(acBrands.find((brand) => brand.id === "volt")?.color).toBe("#8E8E93");
    expect(brandSpend(dc)).toEqual([{ id: "tesla", name: "Tesla", color: "#E31937", spend: 21 }]);

    const model = buildExpandedInsights(sessions, DEFAULT_SETTINGS);
    expect(model.spend.amount).toBe("32.00");
    expect(model.spend.subline).toBe("All time · 4 sessions · S$0.615/kWh avg");
    expect(model.habits.charging).toBe("2h 20m");
    expect(model.acdc.ac.spend).toBe("S$11.00");
    expect(model.acdc.dc.spend).toBe("S$21.00");
    expect(model.acdc.ac.time).toBe("2h 0m");
    expect(model.acdc.dcBrands.map((brand) => brand.name)).toEqual(["Tesla"]);
    expect(model.acdc.acBrands.map((brand) => brand.name)).toEqual(["CDG Energy", "Home", "Volt"]);
    expect(model.spend.rows.find((row) => row.id === "tesla")?.dcShare).toBe(100);
    expect(model.spend.rows.find((row) => row.id === "tesla")?.meta).toBe("1 DC · 0 AC · S$0.700/kWh");
    expect(model.spend.rows.find((row) => row.id === "home")?.meta).toBe("0 DC · 1 AC · S$0.300/kWh");
  });
});

describe("custom providers", () => {
  const settings: Settings = { ...DEFAULT_SETTINGS, customProviders: [] };

  it("persists a new provider, dedupes case, and does not copy a built-in chip", () => {
    const first = withCustomProvider(settings, "  Shell Recharge ");
    expect(first.provider).toBe("other");
    expect(first.providerName).toBe("Shell Recharge");
    expect(first.settings.customProviders).toEqual(["Shell Recharge"]);

    const again = addCustomProvider(first.settings.customProviders, "shell recharge");
    expect(again.added).toBe(false);
    expect(again.providerName).toBe("Shell Recharge");
    expect(again.providers).toEqual(["Shell Recharge"]);

    const tesla = withCustomProvider(first.settings, "Tesla");
    expect(tesla.provider).toBe("tesla");
    expect(tesla.providerName).toBeNull();
    expect(tesla.settings.customProviders).toEqual(["Shell Recharge"]);

    const cdg = addCustomProvider(first.settings.customProviders, "CDG Energy");
    expect(cdg.provider).toBe("cdg");
    expect(cdg.added).toBe(false);
  });

  it("keeps a legacy Other session and a saved custom name", () => {
    const database = databaseFromUnknown({
      sessions: [
        {
          id: "old",
          provider: "other",
          location: "Depot",
          startedAt: "2026-12-01T08:00:00+08:00",
          kwh: 5,
          cost: 4,
        },
        {
          id: "shell",
          provider: "other",
          providerName: "Shell Recharge",
          location: "HarbourFront",
          startedAt: "2026-12-02T08:00:00+08:00",
          kwh: 6,
          cost: 5,
        },
      ],
      settings: { ...DEFAULT_SETTINGS, customProviders: ["Shell Recharge", "shell recharge", "Tesla", "Home"] },
    });
    expect(database.sessions[0].provider).toBe("other");
    expect(database.sessions[0].providerName).toBeNull();
    expect(database.sessions[1].providerName).toBe("Shell Recharge");
    expect(database.settings.customProviders).toEqual(["Shell Recharge"]);
    const model = buildExpandedInsights(database.sessions, database.settings);
    expect(model.spend.rows.map((row) => row.name)).toEqual(["Shell Recharge", "Other"]);
  });
});
