import { describe, expect, it } from "vitest";
import { sessionsFromCsv, toCsv } from "./csv";
import { singaporeParts } from "./format";
import { sampleSessions } from "./sample";
import type { Session } from "./types";

describe("csv", () => {
  it("round-trips the sample sessions", () => {
    const imported = sessionsFromCsv(toCsv(sampleSessions()));
    expect(imported).toHaveLength(10);
    const original = [...sampleSessions()].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
    imported.forEach((session, index) => {
      expect(session.provider).toBe(original[index].provider);
      expect(session.location).toBe(original[index].location);
      expect(session.kwh).toBeCloseTo(original[index].kwh, 4);
      expect(session.cost).toBeCloseTo(original[index].cost, 2);
      expect(singaporeParts(session.startedAt)).toEqual(singaporeParts(original[index].startedAt));
      expect(session.durationMin).toBe(original[index].durationMin);
    });
  });

  it("quotes locations that contain commas", () => {
    const session: Session = {
      ...sampleSessions()[0],
      location: "Blk 1, Tampines",
    };
    const csv = toCsv([session]);
    expect(csv).toContain('"Blk 1, Tampines"');
    expect(sessionsFromCsv(csv)[0].location).toBe("Blk 1, Tampines");
  });
});
