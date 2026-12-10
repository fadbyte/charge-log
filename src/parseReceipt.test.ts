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
    });
  });
});
