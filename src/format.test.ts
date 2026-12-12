import { describe, expect, it } from "vitest";
import { formatDuration, formatRecentExtra, joinMeta, metaSegments, recentExtraSegments } from "./format";

describe("recent row metadata", () => {
  it("joins compact duration and an MYR note with a single dot", () => {
    const session = { durationMin: 45, costMyr: 57.3 };
    expect(recentExtraSegments(session)).toEqual([
      { key: "duration", text: "45m", note: false },
      { key: "myr", text: "RM 57.30", note: true },
    ]);
    expect(formatRecentExtra(session)).toBe("45m · RM 57.30");
    expect(formatRecentExtra(session).includes("· ·")).toBe(false);
  });

  it("keeps a long recent row on one secondary line", () => {
    expect(formatDuration(24)).toBe("24m");
    expect(formatDuration(24.4)).toBe("24m");
    const line = joinMeta(["SP Mobility", "11 Dec", "DC", "10.1 kWh", formatRecentExtra({ durationMin: 24, costMyr: null })]);
    expect(line).toBe("SP Mobility · 11 Dec · DC · 10.1 kWh · 24m");
    expect(line.includes("\n")).toBe(false);
    const withMyr = joinMeta([
      "SP Mobility",
      "11 Dec",
      "DC",
      "10.1 kWh",
      formatRecentExtra({ durationMin: 24, costMyr: 57.3 }),
    ]);
    expect(withMyr).toBe("SP Mobility · 11 Dec · DC · 10.1 kWh · 24m · RM 57.30");
    expect(withMyr.includes("· ·")).toBe(false);
  });

  it("keeps whichever segment is present", () => {
    expect(formatRecentExtra({ durationMin: 45, costMyr: null })).toBe("45m");
    expect(formatRecentExtra({ durationMin: null, costMyr: 12 })).toBe("RM 12.00");
    expect(formatRecentExtra({ durationMin: null, costMyr: null })).toBe("");
    expect(recentExtraSegments({ durationMin: null, costMyr: 12 })).toEqual([
      { key: "myr", text: "RM 12.00", note: true },
    ]);
  });

  it("drops blank parts before joining so separators cannot double", () => {
    expect(metaSegments(["45 min", "", "   ", null, false, "RM 57.30"])).toEqual(["45 min", "RM 57.30"]);
    expect(joinMeta(["45 min", "", null, "RM 57.30"])).toBe("45 min · RM 57.30");
    expect(joinMeta([null, "", "  "])).toBe("");
    expect(joinMeta(["45 min"])).toBe("45 min");
  });
});
