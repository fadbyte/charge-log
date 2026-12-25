import { describe, expect, it } from "vitest";
import { costFromHomeRate, formatHomeRate, kwhFromSoc, locationForHome, parseHomeRate } from "./homeCharge";

describe("home charging", () => {
  it("sets the location to Home only when it is empty or already Home", () => {
    expect(locationForHome("")).toBe("Home");
    expect(locationForHome("  home ")).toBe("Home");
    expect(locationForHome("City Square Mall")).toBe("City Square Mall");
  });

  it("prices kWh from the saved rate and estimates kWh from a battery swing", () => {
    expect(costFromHomeRate(12.5, 0.3)).toBe(3.75);
    expect(kwhFromSoc(20, 80, 60)).toBe(36);
    expect(kwhFromSoc(20, 80, 82.5)).toBe(49.5);
    expect(kwhFromSoc(80, 20, 60)).toBeNull();
    expect(kwhFromSoc(10, 10, 60)).toBeNull();
    expect(formatHomeRate(0.3)).toBe("0.30");
    expect(formatHomeRate(0.325)).toBe("0.325");
    expect(parseHomeRate("0.30")).toBe(0.3);
    expect(parseHomeRate("0")).toBe(0);
    expect(parseHomeRate("0.00")).toBe(0);
    expect(parseHomeRate("")).toBeNull();
    expect(parseHomeRate("9")).toBeNull();
  });
});
