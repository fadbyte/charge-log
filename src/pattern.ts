/** Mean gap in days between consecutive session times. Zero gaps are skipped. */
export function meanGapDays(sessions: ReadonlyArray<{ startedAt: string }>): number | null {
  const times = sessions
    .map((session) => new Date(session.startedAt).getTime())
    .filter((time) => Number.isFinite(time))
    .sort((a, b) => a - b);
  if (times.length < 2) return null;
  let sum = 0;
  let count = 0;
  for (let index = 1; index < times.length; index += 1) {
    const gap = times[index] - times[index - 1];
    if (gap <= 0) continue;
    sum += gap;
    count += 1;
  }
  if (count === 0) return null;
  return sum / count / 86_400_000;
}

export function latestByTime<T extends { startedAt: string }>(sessions: ReadonlyArray<T>): T | null {
  if (sessions.length === 0) return null;
  return [...sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] ?? null;
}
