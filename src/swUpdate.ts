import { isNativePlatform } from "./native";

/** How long a takeover reload suppresses another one, so the new worker cannot loop. */
export const SW_RELOAD_QUIET_MS = 10_000;

const RELOAD_GUARD = "charge-log.sw-reload";

/**
 * Reload only when a worker replaces one that was already in control, and not
 * again until the quiet window from the last reload has passed.
 */
export function shouldReloadForNewWorker(hadController: boolean, guard: string | null, now: number): boolean {
  if (!hadController) return false;
  const quietUntil = guard == null || guard === "" ? 0 : Number(guard);
  if (Number.isFinite(quietUntil) && quietUntil > now) return false;
  return true;
}

export function reloadQuietUntil(now: number): string {
  return String(now + SW_RELOAD_QUIET_MS);
}

function readGuard(): string | null {
  try {
    return sessionStorage.getItem(RELOAD_GUARD);
  } catch {
    return null;
  }
}

function writeGuard(value: string): void {
  try {
    sessionStorage.setItem(RELOAD_GUARD, value);
  } catch {
    // Private mode can reject sessionStorage. The in-memory flag still blocks this page.
  }
}

let started = false;

/** Register the worker, check for a new one on launch and when the app is shown, and reload once. */
export function startServiceWorkerUpdates(now = Date.now): void {
  if (started || typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  if (isNativePlatform()) return;
  started = true;

  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) return;
    if (!shouldReloadForNewWorker(hadController, readGuard(), now())) return;
    reloading = true;
    writeGuard(reloadQuietUntil(now()));
    window.location.reload();
  });

  const base = import.meta.env.BASE_URL || "/";
  navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).then(
    (registration) => {
      const check = () => {
        registration.update().catch(() => {});
      };
      check();
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") check();
      });
    },
    () => {},
  );
}
