import { latestByTime, meanGapDays } from "./pattern";

export const NUDGE_DISMISS_KEY = "charge-log.nudge-dismissed";

const BASE = "Shows a gentle reminder on Home when it's been longer than usual since your last charge.";

export interface PatternNudge {
  latestStartedAt: string;
  days: number;
  every: string;
  body: string;
}

export function nudgeThresholdDays(averageDays: number): number {
  return Math.max(1.5, averageDays * 1.25);
}

export function nudgeSettingsCopy(sessions: ReadonlyArray<{ startedAt: string }>): string {
  if (sessions.length < 3) return BASE;
  const gap = meanGapDays(sessions);
  if (gap == null) return BASE;
  return `${BASE} Based on your pattern, about every ${gap.toFixed(1)} days.`;
}

export function buildPatternNudge(
  sessions: ReadonlyArray<{ startedAt: string }>,
  now: Date,
  enabled: boolean,
  dismissedStartedAt: string | null,
): PatternNudge | null {
  if (!enabled || sessions.length < 3) return null;
  const gap = meanGapDays(sessions);
  const latest = latestByTime(sessions);
  if (gap == null || !latest) return null;
  if (dismissedStartedAt === latest.startedAt) return null;
  const elapsed = (now.getTime() - new Date(latest.startedAt).getTime()) / 86_400_000;
  if (!(elapsed > nudgeThresholdDays(gap))) return null;
  const days = Math.max(1, Math.round(elapsed));
  const every = gap.toFixed(1);
  const dayWord = days === 1 ? "day" : "days";
  return {
    latestStartedAt: latest.startedAt,
    days,
    every,
    body: `It's been ${days} ${dayWord} since your last charge. You usually charge every ${every} days.`,
  };
}

export function readNudgeDismissal(storage: Pick<Storage, "getItem"> | null = defaultStorage()): string | null {
  try {
    const value = storage?.getItem(NUDGE_DISMISS_KEY) ?? null;
    return value && value.trim() ? value : null;
  } catch {
    return null;
  }
}

export function writeNudgeDismissal(startedAt: string, storage: Pick<Storage, "setItem"> | null = defaultStorage()): void {
  try {
    storage?.setItem(NUDGE_DISMISS_KEY, startedAt);
  } catch {
    // The banner can still hide for this visit if the caller keeps the key in memory.
  }
}

function defaultStorage(): Storage | null {
  return typeof localStorage === "undefined" ? null : localStorage;
}
