import { describe, expect, it } from "vitest";
import { SW_RELOAD_QUIET_MS, reloadQuietUntil, shouldReloadForNewWorker } from "./swUpdate";

const now = 1_700_000_000_000;

describe("service worker takeover", () => {
  it("does not reload the first install, when nothing was controlling the page", () => {
    expect(shouldReloadForNewWorker(false, null, now)).toBe(false);
    expect(shouldReloadForNewWorker(false, reloadQuietUntil(now), now + 1)).toBe(false);
  });

  it("reloads once when a new worker takes over from an old one", () => {
    expect(shouldReloadForNewWorker(true, null, now)).toBe(true);
    const guard = reloadQuietUntil(now);
    expect(Number(guard)).toBe(now + SW_RELOAD_QUIET_MS);
    expect(shouldReloadForNewWorker(true, guard, now + 1)).toBe(false);
    expect(shouldReloadForNewWorker(true, guard, now + SW_RELOAD_QUIET_MS)).toBe(true);
  });

  it("ignores a stale or unreadable guard and allows the next real takeover", () => {
    expect(shouldReloadForNewWorker(true, "", now)).toBe(true);
    expect(shouldReloadForNewWorker(true, "nope", now)).toBe(true);
    expect(shouldReloadForNewWorker(true, String(now - 1), now)).toBe(true);
  });
});
