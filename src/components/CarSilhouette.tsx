import type { SilhouetteId } from "../carVisuals";

/** Sleek EV crossover side profile used for unlisted cars, My EV, and missing renders. */
export function CarSilhouette({ id: _id, className }: { id?: SilhouetteId; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 320 118" aria-hidden="true">
      <path
        d="M34 80
           C34 72 40 66 50 64
           L70 60
           C82 40 104 26 132 24
           L198 24
           C226 26 250 38 266 54
           L292 60
           C304 63 310 70 310 80
           L310 84
           L292 84
           C290 71 279 62 266 62
           C253 62 242 71 240 84
           L114 84
           C112 71 101 62 88 62
           C75 62 64 71 62 84
           L34 84
           Z"
        fill="currentColor"
      />
      <path
        d="M112 56
           L128 32
           L196 32
           L220 56
           Z"
        fill="var(--garage-glass, rgba(255,255,255,0.28))"
      />
      <path d="M168 32 L168 56" stroke="var(--garage-glass, rgba(255,255,255,0.28))" strokeWidth="2" />
      <circle cx="88" cy="88" r="16" fill="var(--garage-wheel, #1C1C1E)" />
      <circle cx="88" cy="88" r="7" fill="currentColor" opacity="0.35" />
      <circle cx="266" cy="88" r="16" fill="var(--garage-wheel, #1C1C1E)" />
      <circle cx="266" cy="88" r="7" fill="currentColor" opacity="0.35" />
    </svg>
  );
}
