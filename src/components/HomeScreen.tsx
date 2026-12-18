import { Fragment, useState } from "react";
import { buildPatternNudge, readNudgeDismissal, writeNudgeDismissal } from "../nudge";
import {
  currencySymbol,
  formatDay,
  formatKwh,
  formatKwhCompact,
  formatMoney,
  knownEnergy,
  META_SEPARATOR,
  metaSegments,
  recentExtraSegments,
} from "../format";
import { placeTitle } from "../places";
import { brandLabel } from "../providers";
import { buildHome } from "../stats";
import { providerById, type Session, type Settings, type Vehicle } from "../types";
import { hasRealCar, hasSeveralCars, listVehicles, primaryVehicle, resolveVehicle, resolveVehicleId } from "../vehicles";
import { CarThumb } from "./CarThumb";
import { IconCarPlus, IconChevronRight, IconClock, IconDismiss, IconGear } from "./Icons";
import { SpendChart } from "./SpendChart";

export function HomeScreen({
  sessions,
  settings,
  storageWarning,
  onEdit,
  onAdd,
  onSample,
  onSettings,
  onSetupCar,
  onEditCar,
}: {
  sessions: Session[];
  settings: Settings;
  storageWarning: boolean;
  onEdit: (id: string) => void;
  onAdd: () => void;
  onSample: () => void;
  onSettings: () => void;
  onSetupCar: () => void;
  onEditCar: (id: string) => void;
}) {
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState(false);
  const [dismissedNudge, setDismissedNudge] = useState<string | null>(() => readNudgeDismissal());
  const many = hasSeveralCars(settings);
  const vehicles = listVehicles(settings);
  const active = many && vehicles.some((vehicle) => vehicle.id === filter) ? filter : "all";
  const filtered =
    active === "all" ? sessions : sessions.filter((session) => resolveVehicleId(session, settings) === active);
  const built = buildHome(filtered);
  const model = { ...built, hasAny: sessions.length > 0 };
  const shown = expanded ? model.recent : model.recent.slice(0, 5);
  const currency = settings.currency;
  const money = formatMoney(model.spend, currency);
  const symbol = currencySymbol(currency);
  const amount = money.slice(symbol.length);
  const showCar = many && active === "all";
  const noSessions = sessions.length === 0;
  const primary = primaryVehicle(settings);
  const stepOne = noSessions && !hasRealCar(settings);
  const nudge = buildPatternNudge(sessions, new Date(), settings.patternNudge !== false, dismissedNudge);

  return (
    <div className="page">
      <header className="topbar">
        <h1 className="large-title">Charge Log</h1>
        <button type="button" className="icon-btn" aria-label="Settings" onClick={onSettings}>
          <IconGear />
        </button>
      </header>

      {storageWarning && (
        <p className="banner">This browser isn't saving data. Sessions will disappear when you close the tab.</p>
      )}

      {many && model.hasAny && (
        <div className="ios-segment" role="group" aria-label="Filter by car">
          <button type="button" className={active === "all" ? "on" : undefined} aria-pressed={active === "all"} onClick={() => setFilter("all")}>
            All
          </button>
          {vehicles.map((vehicle) => (
            <button
              key={vehicle.id}
              type="button"
              className={active === vehicle.id ? "on" : undefined}
              aria-pressed={active === vehicle.id}
              onClick={() => setFilter(vehicle.id)}
            >
              {vehicle.name}
            </button>
          ))}
        </div>
      )}

      {noSessions ? (
        stepOne || !primary ? (
          <StepOne onSetupCar={onSetupCar} onSample={onSample} />
        ) : (
          <StepTwo vehicle={primary} onEdit={() => onEditCar(primary.id)} onAdd={onAdd} onSample={onSample} />
        )
      ) : (
        <>
          {nudge && (
            <section className="nudge" aria-label="Pattern nudge">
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
          <section className="hero-block" aria-label={model.eyebrow}>
            <p className="eyebrow">{model.eyebrow}</p>
            <p className="hero">
              <span className="hero-currency">{symbol}</span>
              <span className="hero-amount">{amount}</span>
            </p>
            <p className="sub">
              {model.count === 0
                ? "No sessions yet this month"
                : model.showEnergy
                  ? `${formatKwhCompact(model.kwh)} · ${model.count} ${model.count === 1 ? "session" : "sessions"}`
                  : `${model.count} ${model.count === 1 ? "session" : "sessions"}`}
            </p>
          </section>

          {model.chart.length > 0 && <SpendChart months={model.chart} summary={model.chartSummary} />}

          {model.recent.length === 0 ? (
            <p className="hint">No sessions for this car yet.</p>
          ) : (
            <>
              <h2 className="section-header">Recent</h2>
              <section className="card list-card" aria-label="Recent sessions">
                <div className="sessions">
                  {shown.map((session) => {
                    const provider = providerById(session.provider);
                    const car = resolveVehicle(session, settings);
                    const brand = brandLabel(session);
                    const place = placeTitle(session.location, "");
                    const title = place || brand;
                    const energy = knownEnergy(session.kwh);
                    const bits = metaSegments([
                      showCar ? car.name : null,
                      place ? brand : null,
                      formatDay(session.startedAt),
                      session.chargeType ? session.chargeType.toUpperCase() : null,
                      energy != null ? formatKwh(energy) : null,
                    ]);
                    const extra = recentExtraSegments(session);
                    const label = [title, many ? car.name : null, formatDay(session.startedAt), formatMoney(session.cost, currency)]
                      .filter(Boolean)
                      .join(", ");
                    return (
                      <button
                        type="button"
                        className="session"
                        key={session.id}
                        onClick={() => onEdit(session.id)}
                        aria-label={`Edit ${label}`}
                      >
                        <span className="session-top">
                          <span className="dot" style={{ background: provider.color }} />
                          <span className="session-title">{title}</span>
                          <span className="session-cost">{formatMoney(session.cost, currency)}</span>
                          <span className="session-chevron" aria-hidden="true">
                            <IconChevronRight />
                          </span>
                        </span>
                        {(bits.length > 0 || extra.length > 0) && (
                          <span className="session-meta">
                            {bits.length > 0 && (
                              <span className="meta-main">
                                {bits.map((bit, index) => (
                                  <span className="meta-bit" key={`${bit}-${index}`}>
                                    {bit}
                                  </span>
                                ))}
                              </span>
                            )}
                            {extra.length > 0 && (
                              <span className="meta-tail">
                                {extra.map((part, index) => (
                                  <Fragment key={part.key}>
                                    {(index > 0 || bits.length > 0) && <span className="meta-dot">{META_SEPARATOR}</span>}
                                    <span className={part.note ? "myr-note" : undefined}>{part.text}</span>
                                  </Fragment>
                                ))}
                              </span>
                            )}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {model.recent.length > 5 && (
                  <button type="button" className="show-all" onClick={() => setExpanded((value) => !value)}>
                    {expanded ? "Show fewer" : `Show all ${model.recent.length}`}
                  </button>
                )}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}

function StepOne({ onSetupCar, onSample }: { onSetupCar: () => void; onSample: () => void }) {
  return (
    <>
      <section className="onboard">
        <span className="step-pill">STEP 1 OF 2</span>
        <span className="onboard-icon">
          <IconCarPlus />
        </span>
        <h2>Add your car</h2>
        <p className="onboard-sub">Pick your EV brand, model, and photo so your charges are tracked for the right car.</p>
        <button type="button" className="btn btn-primary" onClick={onSetupCar}>
          Add your car
        </button>
      </section>
      <div className="sample-wrap">
        <button type="button" className="sample-link" onClick={onSample}>
          Load sample data
        </button>
      </div>
    </>
  );
}

function StepTwo({
  vehicle,
  onEdit,
  onAdd,
  onSample,
}: {
  vehicle: Vehicle;
  onEdit: () => void;
  onAdd: () => void;
  onSample: () => void;
}) {
  return (
    <>
      <button type="button" className="ready-car" onClick={onEdit}>
        <CarThumb photo={vehicle.photoDataUrl} />
        <span className="car-copy">
          <span className="car-title">{vehicle.name}</span>
          <span className="car-sub">Primary car · Ready to log</span>
        </span>
        <span className="car-chev" aria-hidden="true">
          <IconChevronRight />
        </span>
      </button>
      <section className="charges-empty">
        <span className="step-pill">STEP 2 OF 2</span>
        <h2>No charges yet</h2>
        <p className="onboard-sub">Add your first charging session from a receipt or by hand.</p>
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          Add a charge
        </button>
      </section>
      <div className="sample-wrap">
        <button type="button" className="sample-link" onClick={onSample}>
          Load sample data
        </button>
      </div>
    </>
  );
}
