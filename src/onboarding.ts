import type { Database } from "./types";

export const ONBOARDED_KEY = "charge-log.onboarded";

export function readOnboarded(): boolean {
  try {
    return localStorage.getItem(ONBOARDED_KEY) === "1";
  } catch {
    return false;
  }
}

export function markOnboarded(): void {
  try {
    localStorage.setItem(ONBOARDED_KEY, "1");
  } catch {
    // Private mode can block storage. The in-memory flag still hides onboarding this visit.
  }
}

/**
 * First-launch only: no saved cars, no saved logs, and the owner has not
 * finished or skipped the welcome screens. Existing installs with a car or a
 * log never see it, even if the onboarded flag is missing.
 */
export function shouldShowOnboarding(
  database: Pick<Database, "sessions" | "settings">,
  onboarded: boolean,
): boolean {
  if (onboarded) return false;
  if (database.settings.vehicles.length > 0) return false;
  if (database.sessions.length > 0) return false;
  return true;
}
