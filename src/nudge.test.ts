import { describe, expect, it } from "vitest";
import { buildPatternNudge, nudgeSettingsCopy, nudgeThresholdDays } from "./nudge";

const now = new Date("2026-12-13T12:00:00+08:00");

function at(day: number, hour = 12): string {
  return `2026-12-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00:00+08:00`;
}

describe("pattern nudge", () => {
  const sessions = [{ startedAt: at(1) }, { startedAt: at(5) }, { startedAt: at(9) }];

  it("uses 1.25× the average gap, and never less than 1.5 days", () => {
    expect(nudgeThresholdDays(4)).toBe(5);
    expect(nudgeThresholdDays(1)).toBe(1.5);
    expect(nudgeSettingsCopy(sessions)).toContain("about every 4.0 days");
    expect(nudgeSettingsCopy(sessions.slice(0, 2))).toBe(
      "Shows a gentle reminder on Home when it's been longer than usual since your last charge.",
    );
  });

  it("shows after the threshold and stays quiet once dismissed for that charge", () => {
    expect(buildPatternNudge(sessions, new Date("2026-12-13T12:00:00+08:00"), true, null)).toBeNull();
    expect(buildPatternNudge(sessions, new Date("2026-12-14T13:00:00+08:00"), true, null)?.body).toBe(
      "It's been 5 days since your last charge. You usually charge every 4.0 days.",
    );
    expect(buildPatternNudge(sessions, new Date("2026-12-14T12:00:00+08:00"), true, null)).toBeNull();
    expect(buildPatternNudge(sessions, new Date("2026-12-20T12:00:00+08:00"), false, null)).toBeNull();
    expect(buildPatternNudge(sessions, new Date("2026-12-20T12:00:00+08:00"), true, at(9))).toBeNull();
    expect(buildPatternNudge([{ startedAt: at(1) }, { startedAt: at(2) }], now, true, null)).toBeNull();
  });
});
