import { describe, expect, it } from "vitest";
import { formatRecentExtra, joinMeta, metaSegments, recentExtraSegments } from "./format";

describe("recent row metadata", () => {
  it("joins duration and an MYR note with a single dot", () => {
    const session = { durationMin: 45, costMyr: 57.3 };
    expect(recentExtraSegments(session)).toEqual([
      { key: "duration", text: "45 min", note: false },
      { key: "myr", text: "RM 57.30", note: true },
    ]);
    expect(formatRecentExtra(session)).toBe("45 min · RM 57.30");
    expect(formatRecentExtra(session).includes("· ·")).toBe(false);
  });

  it("keeps whichever segment is present", () => {
    expect(formatRecentExtra({ durationMin: 45, costMyr: null })).toBe("45 min");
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
