import { describe, expect, it } from "vitest";
import { parseReceipt } from "./parseReceipt";

describe("parseReceipt", () => {
  it("reads a Tesla Supercharger receipt", () => {
    const parsed = parseReceipt(`
      Tesla
      Supercharger
      City Square Mall
      30 Nov 2026, 18:37
      Energy 16.6946 kWh
      Rate S$0.68/kWh
      Total S$11.35
      Duration 29 min
    `);
    expect(parsed.provider).toBe("tesla");
    expect(parsed.location).toBe("City Square Mall");
    expect(parsed.date).toBe("2026-11-30");
    expect(parsed.time).toBe("18:37");
    expect(parsed.kwh).toBeCloseTo(16.6946, 4);
    expect(parsed.cost).toBeCloseTo(11.35, 2);
    expect(parsed.rate).toBeCloseTo(0.68, 2);
    expect(parsed.durationMin).toBe(29);
  });

  it("reads an afternoon SP Mobility receipt", () => {
    const parsed = parseReceipt(`
      SP Mobility
      330A Tampines St 32
      02 Dec 2026, 2:22 PM
      Charged 19.9 kWh
      Tariff $0.698/kWh
      Total $13.89
      Duration 5 hr 17 min
    `);
    expect(parsed.provider).toBe("sp");
    expect(parsed.location).toBe("330A Tampines St 32");
    expect(parsed.date).toBe("2026-12-02");
    expect(parsed.time).toBe("14:22");
    expect(parsed.kwh).toBeCloseTo(19.9, 2);
    expect(parsed.cost).toBeCloseTo(13.89, 2);
    expect(parsed.rate).toBeCloseTo(0.698, 3);
    expect(parsed.durationMin).toBe(317);
  });

  it("reads a short CDG session without mixing the rate and the total", () => {
    const parsed = parseReceipt(`
      CDG Energy
      Jurong West Street 41
      29/11/2026 18:32
      0.83 kWh
      Rate SGD 0.70/kWh
      Total SGD 0.58
      00:20:00
    `);
    expect(parsed.provider).toBe("cdg");
    expect(parsed.location).toBe("Jurong West Street 41");
    expect(parsed.date).toBe("2026-11-29");
    expect(parsed.time).toBe("18:32");
    expect(parsed.kwh).toBeCloseTo(0.83, 2);
    expect(parsed.cost).toBeCloseTo(0.58, 2);
    expect(parsed.rate).toBeCloseTo(0.7, 2);
    expect(parsed.durationMin).toBe(20);
  });

  it("treats a clock with seconds as duration when it is not the start time", () => {
    const parsed = parseReceipt(`
      CDG Engie
      Jurong West St 41
      29/11/2026 17:15
      Energy delivered 9.15 kWh
      SGD 6.35
      01:13:00
    `);
    expect(parsed.provider).toBe("cdg");
    expect(parsed.date).toBe("2026-11-29");
    expect(parsed.time).toBe("17:15");
    expect(parsed.kwh).toBeCloseTo(9.15, 2);
    expect(parsed.cost).toBeCloseTo(6.35, 2);
    expect(parsed.durationMin).toBe(73);
  });

  it("reads a US-style date and Volt", () => {
    const parsed = parseReceipt(`
      Volt
      Orchard Rd
      Nov 30, 2026, 6:37 PM
      22.0 kWh
      Total $15.40
      40 min
    `);
    expect(parsed.provider).toBe("volt");
    expect(parsed.location).toBe("Orchard Rd");
    expect(parsed.date).toBe("2026-11-30");
    expect(parsed.time).toBe("18:37");
    expect(parsed.cost).toBeCloseTo(15.4, 2);
    expect(parsed.durationMin).toBe(40);
  });

  it("returns blanks for text that is not a receipt", () => {
    expect(parseReceipt("hello there")).toEqual({
      provider: null,
      location: null,
      date: null,
      time: null,
      kwh: null,
      cost: null,
      rate: null,
      durationMin: null,
      currency: null,
      chargeType: null,
    });
  });

  it("tags Tesla Supercharger as DC even without a power label", () => {
    const parsed = parseReceipt(`
      Tesla Supercharger
      Orchard
      1 Dec 2026, 12:00
      Total S$10.00
    `);
    expect(parsed.provider).toBe("tesla");
    expect(parsed.chargeType).toBe("dc");
  });

  it("lets an explicit AC label beat the Tesla rule and a fast average", () => {
    const parsed = parseReceipt(`
      Tesla Supercharger
      AC 11kW
      Energy 40 kWh
      Duration 30 min
      Total S$28.00
    `);
    expect(parsed.provider).toBe("tesla");
    expect(parsed.kwh).toBeCloseTo(40, 2);
    expect(parsed.chargeType).toBe("ac");
  });

  it("reads SP Mobility's AC 3.7kW label", () => {
    const parsed = parseReceipt(`
      SP Mobility
      AC 3.7kW
      330A Tampines St 32
      02 Dec 2026, 2:22 PM
      Charged 19.9 kWh
      Total $13.89
      Duration 5 hr 17 min
    `);
    expect(parsed.chargeType).toBe("ac");
    expect(parsed.kwh).toBeCloseTo(19.9, 2);
  });

  it("treats a stated charger power as AC or DC", () => {
    expect(parseReceipt("Charger 7.4kW\nEnergy 10 kWh\nTotal $7").chargeType).toBe("ac");
    expect(parseReceipt("Charger 22 kW\nEnergy 10 kWh\nTotal $7").chargeType).toBe("ac");
    expect(parseReceipt("Charger 50kW\nEnergy 30 kWh\nTotal $21").chargeType).toBe("dc");
    expect(parseReceipt("Charger 120 kW\nEnergy 40 kWh\nTotal $28").chargeType).toBe("dc");
  });

  it("uses average power only in the gaps the spec allows", () => {
    const slow = parseReceipt("Energy 10 kWh\nDuration 90 min\nTotal $6.80\nTariff $0.68/kWh");
    const fast = parseReceipt("Energy 10 kWh\nDuration 20 min\nTotal $7.00\nTariff $0.70/kWh");
    const middle = parseReceipt("Energy 15 kWh\nDuration 60 min\nTotal $10.50\nTariff $0.70/kWh");
    const edge = parseReceipt("Energy 22 kWh\nDuration 60 min\nTotal $15");
    expect(slow.chargeType).toBe("ac");
    expect(fast.chargeType).toBe("dc");
    expect(middle.chargeType).toBeNull();
    expect(edge.chargeType).toBeNull();
    expect(slow.rate).toBeCloseTo(0.68, 2);
    expect(fast.rate).toBeCloseTo(0.7, 2);
  });

  it("does not guess AC or DC from the tariff alone", () => {
    const parsed = parseReceipt(`
      SP Mobility
      Energy 10 kWh
      Tariff $0.68/kWh
      Total $6.80
    `);
    expect(parsed.provider).toBe("sp");
    expect(parsed.cost).toBeCloseTo(6.8, 2);
    expect(parsed.chargeType).toBeNull();
  });

  it("does not treat kWh as charger power", () => {
    const parsed = parseReceipt(`
      Volt
      Orchard Rd
      Nov 30, 2026, 6:37 PM
      16.6946 kWh
      Total $11.35
    `);
    expect(parsed.kwh).toBeCloseTo(16.6946, 4);
    expect(parsed.chargeType).toBeNull();
  });

  it("reads a Malaysia receipt in ringgit", () => {
    const parsed = parseReceipt(`
      Johor Bahru
      10 Dec 2026 14:05
      40.2 kWh
      Rate RM 1.60/kWh
      Total RM 65.00
      Duration 48 min
    `);
    expect(parsed.currency).toBe("MYR");
    expect(parsed.cost).toBeCloseTo(65, 2);
    expect(parsed.rate).toBeCloseTo(1.6, 2);
    expect(parsed.kwh).toBeCloseTo(40.2, 2);
    expect(parsed.durationMin).toBe(48);
    expect(parsed.chargeType).toBe("dc");
  });
});
