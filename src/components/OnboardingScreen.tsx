import { useEffect, useRef, useState, type TouchEvent } from "react";
import { CarSilhouette } from "./CarSilhouette";

const SCREENS = [
  {
    headline: "Know what your EV really costs.",
    subtitle: "Track every charge across every network — and see what you actually save.",
    cta: "Continue",
  },
  {
    headline: "Snap a receipt. See the patterns.",
    subtitle: "Log in seconds. We surface your cheapest chargers, habits, and monthly spend.",
    cta: "Continue",
  },
  {
    headline: "Start with your car.",
    subtitle: "Private, offline, no account needed.",
    cta: "Add your car",
  },
] as const;

export function OnboardingScreen({
  onSkip,
  onAddCar,
}: {
  onSkip: () => void;
  onAddCar: () => void;
}) {
  const [index, setIndex] = useState(0);
  const startX = useRef<number | null>(null);
  const last = SCREENS.length - 1;
  const screen = SCREENS[index] ?? SCREENS[0];

  function go(next: number) {
    setIndex(Math.max(0, Math.min(last, next)));
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setIndex((current) => Math.min(last, current + 1));
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIndex((current) => Math.max(0, current - 1));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last]);

  function onTouchStart(event: TouchEvent<HTMLDivElement>) {
    startX.current = event.changedTouches[0]?.clientX ?? null;
  }

  function onTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = startX.current;
    startX.current = null;
    const end = event.changedTouches[0]?.clientX;
    if (start == null || end == null) return;
    const delta = end - start;
    if (delta <= -48) go(index + 1);
    else if (delta >= 48) go(index - 1);
  }

  return (
    <div
      className="welcome"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="welcome-top">
        <button type="button" className="welcome-skip" onClick={onSkip}>
          Skip
        </button>
      </div>

      <div className="welcome-track" style={{ transform: `translateX(-${index * 100}%)` }}>
        {SCREENS.map((item, slide) => (
          <section key={item.headline} className="welcome-slide" aria-hidden={slide !== index}>
            <div className="welcome-art" aria-hidden="true">
              {slide === 0 && <CostArt />}
              {slide === 1 && <ReceiptArt />}
              {slide === 2 && <CarArt />}
            </div>
            <h1 id={slide === index ? "welcome-title" : undefined} className="welcome-title">
              {item.headline}
            </h1>
            <p className="welcome-sub">{item.subtitle}</p>
          </section>
        ))}
      </div>

      <div className="welcome-foot">
        <div className="welcome-dots" aria-hidden="true">
          {SCREENS.map((item, dot) => (
            <span key={item.headline} className={dot === index ? "welcome-dot on" : "welcome-dot"} />
          ))}
        </div>
        <button
          type="button"
          className="btn btn-primary welcome-cta"
          onClick={() => {
            if (index < last) go(index + 1);
            else onAddCar();
          }}
        >
          {screen.cta}
        </button>
      </div>
    </div>
  );
}

function CostArt() {
  return (
    <svg viewBox="0 0 200 140" className="welcome-svg">
      <path
        d="M38 96c18-28 36-44 62-44 22 0 38 12 62 40"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.28"
      />
      <path
        d="M46 104h108"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.18"
      />
      <path
        d="M108 28 86 70h22l-10 38 36-50h-22l12-30Z"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ReceiptArt() {
  return (
    <svg viewBox="0 0 200 140" className="welcome-svg">
      <path
        d="M62 28h52l16 16v68H62V28Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
        opacity="0.55"
      />
      <path d="M114 28v16h16" fill="none" stroke="currentColor" strokeWidth="2.2" opacity="0.55" />
      <path d="M74 62h40M74 74h32M74 86h36" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
      <path
        d="M128 92c8-18 18-28 34-34"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d="M150 50h16v16" fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="138" cy="86" r="3.2" fill="var(--accent)" />
    </svg>
  );
}

function CarArt() {
  return (
    <div className="welcome-car">
      <span className="welcome-car-glow" />
      <CarSilhouette className="welcome-car-svg" />
    </div>
  );
}
