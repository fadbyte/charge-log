import { describe, expect, it } from "vitest";
import {
  applyPlaceAliasToDraft,
  lookupPlaceAlias,
  mostFrequentPlace,
  renamePlaceSessions,
  sessionPlaceTitle,
  splitPlace,
  withPlaceAlias,
} from "./places";
import type { Session } from "./types";

function session(patch: Partial<Session> & Pick<Session, "id" | "location">): Session {
  return {
    provider: "tesla",
    startedAt: "2026-12-08T10:00:00+08:00",
    kwh: 10,
    cost: 6.8,
    rate: 0.68,
    durationMin: 20,
    odometerKm: null,
    batteryBefore: null,
    batteryAfter: null,
    vehicleId: "y",
    chargeType: "dc",
    costMyr: null,
    createdAt: "2026-12-08T10:00:00+08:00",
    updatedAt: "2026-12-08T10:00:00+08:00",
    ...patch,
  };
}

describe("short place names and aliases", () => {
  it("splits a full address into a short name and keeps the street address", () => {
    expect(splitPlace("City Square Mall, 180 Kitchener Rd, Singapore 208539")).toEqual({
      location: "City Square Mall",
      address: "City Square Mall, 180 Kitchener Rd, Singapore 208539",
    });
    expect(splitPlace("Westgate")).toEqual({ location: "Westgate" });
    expect(splitPlace("Office", "3 Gateway Drive, Westgate, Singapore 608532")).toEqual({
      location: "Office",
      address: "3 Gateway Drive, Westgate, Singapore 608532",
    });
  });

  it("lets a saved alias override the derived short name", () => {
    const aliases = withPlaceAlias({}, ["City Square Mall, 180 Kitchener Rd, Singapore 208539"], "Office");
    expect(lookupPlaceAlias(aliases, "City Square Mall, 180 Kitchener Rd, Singapore 208539")).toBe("Office");
    expect(
      sessionPlaceTitle(
        { location: "City Square Mall", address: "City Square Mall, 180 Kitchener Rd, Singapore 208539" },
        "Tesla",
        aliases,
      ),
    ).toBe("Office");
    expect(applyPlaceAliasToDraft("City Square Mall", "City Square Mall, 180 Kitchener Rd, Singapore 208539", aliases)).toEqual({
      location: "Office",
      address: "City Square Mall, 180 Kitchener Rd, Singapore 208539",
    });
  });

  it("renames matching past logs and groups frequent places by full address", () => {
    const mall = "City Square Mall, 180 Kitchener Rd, Singapore 208539";
    const sessions = [
      session({ id: "a", location: "City Square Mall", address: mall }),
      session({ id: "b", location: "City Square Mall", address: mall, startedAt: "2026-12-09T10:00:00+08:00" }),
      session({ id: "c", location: "Westgate", address: "3 Gateway Drive, Westgate" }),
    ];
    const renamed = renamePlaceSessions(sessions, { address: mall, location: "City Square Mall" }, "Office", true);
    expect(renamed.map((item) => item.location)).toEqual(["Office", "Office", "Westgate"]);
    expect(mostFrequentPlace(renamed)?.shortName).toBe("Office");
    expect(mostFrequentPlace(renamed)?.address).toBe(mall);
  });
});
