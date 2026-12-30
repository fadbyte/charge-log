import { useEffect, useRef, useState } from "react";
import { buildHomeDashboard } from "../homeModel";
import { buildPatternNudge, readNudgeDismissal, writeNudgeDismissal } from "../nudge";
import type { PlaceRow } from "../expandedInsights";
import type { Session, Settings, Vehicle } from "../types";
import { carDisplayName, carSwitcherMeta, listVehicles, primaryVehicle, sessionsForActiveCar } from "../vehicles";
import { CarVisual } from "./CarVisual";
import {
  IconCar,
  IconCheck,
  IconChevron,
  IconChevronRight,
  IconClock,
  IconDismiss,
  IconHomeBolt,
  IconPin,
  IconSliders,
  IconSpark,
} from "./Icons";
import { PlaceSheet } from "./PlaceSheet";

function useResolvedTheme(): "light" | "dark" {
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    typeof document !== "undefined" && document.documentElement.dataset.theme === "dark" ? "dark" : "light",
  );
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setTheme(root.dataset.theme === "dark" ? "dark" : "light");
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return theme;
}

function placeRow(
  label: string,
  place: { shortName: string; brand: string; address: string; location: string },
): PlaceRow {
  return {
    label,
    primary: place.shortName,
    secondary: place.brand,
    tertiary: null,
    shortName: place.shortName,
    brand: place.brand,
    address: place.address || place.location,
    ariaLabel: `${place.shortName}, ${place.brand}`,
  };
}

export function HomeScreen({
  sessions,
  settings,
  storageWarning,
  onAdd,
  onSample,
  onSettings,
  onSetupCar,
  onSelectCar,
  onLogs,
  onHomeCharging,
  onRenamePlace,
}: {
  sessions: Session[];
  settings: Settings;
  storageWarning: boolean;
  onAdd: () => void;
  onSample: () => void;
  onSettings: () => void;
  onSetupCar: () => void;
  onSelectCar: (id: string) => void;
  onLogs: () => void;
  onHomeCharging: () => void;
  onRenamePlace?: (place: PlaceRow, shortName: string, updateAll: boolean) => void;
}) {
  const theme = useResolvedTheme();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [place, setPlace] = useState<PlaceRow | null>(null);
  const [dismissedNudge, setDismissedNudge] = useState<string | null>(() => readNudgeDismissal());
  const pickerRef = useRef<HTMLDivElement>(null);
  const vehicles = listVehicles(settings);
  const active = primaryVehicle(settings);
  const dash = buildHomeDashboard(sessions, settings);
  const nudge = buildPatternNudge(
    sessionsForActiveCar(sessions, settings),
    new Date(),
    settings.patternNudge !== false,
    dismissedNudge,
  );
  const noSessions = sessions.length === 0;

  useEffect(() => {
    if (!pickerOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setPickerOpen(false);
    }
    function onPointer(event: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) setPickerOpen(false);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [pickerOpen]);

  return (
    <div className="page page-home">
      <header className="home-top">
        <div className="car-switch-wrap" ref={pickerRef}>
          <button
            type="button"
            className="car-switch"
            aria-haspopup="listbox"
            aria-expanded={pickerOpen}
            aria-label={`Car, ${dash.carName}`}
            onClick={() => setPickerOpen((open) => !open)}
          >
            <span className="car-switch-badge" aria-hidden="true">
              <IconCar size={16} />
            </span>
            <span className="car-switch-name">{dash.carName}</span>
            <span className="car-switch-chev" aria-hidden="true">
              <IconChevron direction="down" />
            </span>
          </button>
          {pickerOpen && (
            <div className="car-picker" role="listbox" aria-label="Saved cars">
              {vehicles.map((vehicle) => (
                <CarPickerRow
                  key={vehicle.id}
                  vehicle={vehicle}
                  active={vehicle.id === active?.id}
                  onSelect={() => {
                    onSelectCar(vehicle.id);
                    setPickerOpen(false);
                  }}
                />
              ))}
              <button
                type="button"
                className="car-picker-add"
                onClick={() => {
                  setPickerOpen(false);
                  onSetupCar();
                }}
              >
                + Add another car
              </button>
            </div>
          )}
        </div>
        <button type="button" className="home-settings" aria-label="Settings" onClick={onSettings}>
          <IconSliders />
        </button>
      </header>

      {storageWarning && (
        <p className="banner home-banner">This browser isn't saving data. Sessions will disappear when you close the tab.</p>
      )}

      <section className="garage-card" aria-label="Garage">
        <p className="garage-status">{dash.statusLine}</p>
        <div className="garage-glow" aria-hidden="true" />
        <div className="garage-floor" aria-hidden="true" />
        <div className="garage-visual">
          <CarVisual vehicle={active} theme={theme} />
        </div>
      </section>

      <h2 className="home-section-label">Spending</h2>
      <section className="card home-spend-card" aria-label="Monthly spend">
        <div className="spend-months">
          <div className="spend-month">
            <span className="bento-kicker">LAST MONTH</span>
            <span className="bento-stat">{dash.lastMonthSpendLabel}</span>
            <span className="bento-meta">{dash.lastMonthMeta}</span>
          </div>
          <div className="spend-month">
            <span className="bento-kicker">THIS MONTH</span>
            <span className="bento-stat">{dash.monthSpendLabel}</span>
            <span className={`bento-meta ${dash.monthMetaTone}`}>{dash.monthMeta}</span>
          </div>
        </div>
        <div className="spend-average">
          <div className="spend-average-copy">
            <span className="spend-average-title">Monthly average</span>
            <span className="spend-average-meta">{dash.monthlyAverageMeta}</span>
          </div>
          <span className="spend-average-value">{dash.monthlyAverageLabel}</span>
        </div>
      </section>

      <h2 className="home-section-label">Your charges</h2>
      <section className="card group home-group">
        <button type="button" className="home-row" onClick={onLogs}>
          <span className="home-row-icon" aria-hidden="true">
            <IconClock />
          </span>
          <span className="home-row-copy">
            <span className="home-row-title">Latest</span>
            <span className="home-row-sub">{dash.recentSubtitle}</span>
          </span>
          {dash.recentPrice && <span className="home-row-price">{dash.recentPrice}</span>}
          <span className="car-chev" aria-hidden="true">
            <IconChevronRight />
          </span>
        </button>
        <button
          type="button"
          className="home-row"
          onClick={() => {
            if (!dash.cheapest) {
              onLogs();
              return;
            }
            setPlace(placeRow("Cheapest charger", dash.cheapest));
          }}
        >
          <span className="home-row-icon" aria-hidden="true">
            <IconSpark />
          </span>
          <span className="home-row-copy">
            <span className="home-row-title">Cheapest</span>
            <span className="home-row-sub">{dash.cheapestMeta ?? "No public charges yet"}</span>
          </span>
          <span className={dash.cheapestRateLabel ? "home-row-rate" : "home-row-empty"}>
            {dash.cheapestRateLabel ?? "—"}
          </span>
          <span className="car-chev" aria-hidden="true">
            <IconChevronRight />
          </span>
        </button>
        <button
          type="button"
          className="home-row"
          onClick={() => {
            if (!dash.frequent) {
              onLogs();
              return;
            }
            setPlace(placeRow("Most frequent", dash.frequent));
          }}
        >
          <span className="home-row-icon" aria-hidden="true">
            <IconPin />
          </span>
          <span className="home-row-copy">
            <span className="home-row-title">Most Frequent</span>
            <span className="home-row-sub">{dash.frequentMeta ?? "No charges yet"}</span>
          </span>
          <span className={dash.frequentVisitsLabel ? "home-row-visits" : "home-row-empty"}>
            {dash.frequentVisitsLabel ?? "—"}
          </span>
          <span className="car-chev" aria-hidden="true">
            <IconChevronRight />
          </span>
        </button>
        {dash.showHomeCharging && (
          <button type="button" className="home-row" onClick={onHomeCharging}>
            <span className="home-row-icon" aria-hidden="true">
              <IconHomeBolt />
            </span>
            <span className="home-row-copy">
              <span className="home-row-title">Home Charging</span>
              <span className="home-row-sub">{dash.homeSubtitle}</span>
            </span>
            <span className="car-chev" aria-hidden="true">
              <IconChevronRight />
            </span>
          </button>
        )}
      </section>

      {nudge && (
        <section className="nudge home-nudge" aria-label="Pattern nudge">
          <span className="nudge-icon" aria-hidden="true">
            <IconClock />
          </span>
          <span className="nudge-copy">
            <span className="nudge-title">Time to charge?</span>
            <span className="nudge-body">{nudge.body}</span>
            <button type="button" className="nudge-link" onClick={onAdd}>
              Log charge
            </button>
          </span>
          <button
            type="button"
            className="nudge-x"
            aria-label="Dismiss"
            onClick={() => {
              writeNudgeDismissal(nudge.latestStartedAt);
              setDismissedNudge(nudge.latestStartedAt);
            }}
          >
            <IconDismiss />
          </button>
        </section>
      )}

      {noSessions && (
        <div className="sample-wrap home-sample">
          <button type="button" className="sample-link" onClick={onSample}>
            Load sample data
          </button>
        </div>
      )}

      {place && (
        <PlaceSheet
          place={place}
          onClose={() => setPlace(null)}
          onRename={
            onRenamePlace
              ? (shortName, updateAll) => {
                  onRenamePlace(place, shortName, updateAll);
                  setPlace({ ...place, shortName, primary: shortName });
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

function CarPickerRow({
  vehicle,
  active,
  onSelect,
}: {
  vehicle: Vehicle;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button type="button" className="car-picker-row" role="option" aria-selected={active} onClick={onSelect}>
      <span className="car-switch-badge" aria-hidden="true">
        <IconCar size={16} />
      </span>
      <span className="car-picker-copy">
        <span className="car-picker-name">{carDisplayName(vehicle)}</span>
        <span className="car-picker-meta">{carSwitcherMeta(vehicle)}</span>
      </span>
      {active && (
        <span className="car-picker-check" aria-hidden="true">
          <IconCheck />
        </span>
      )}
    </button>
  );
}
