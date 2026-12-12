import { Fragment, useState } from "react";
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
import { buildHome } from "../stats";
import { providerById, type Session, type Settings } from "../types";
import { hasSeveralCars, listVehicles, resolveVehicle, resolveVehicleId } from "../vehicles";
import { IconChevronRight, IconGear } from "./Icons";
import { SpendChart } from "./SpendChart";

export function HomeScreen({
  sessions,
  settings,
  storageWarning,
  onEdit,
  onAdd,
  onSample,
  onSettings,
}: {
  sessions: Session[];
  settings: Settings;
  storageWarning: boolean;
  onEdit: (id: string) => void;
  onAdd: () => void;
  onSample: () => void;
  onSettings: () => void;
}) {
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState(false);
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

      {!model.hasAny ? (
        <div className="empty">
          <h2>No charges yet</h2>
          <p>Add a session from a receipt or by hand.</p>
          <button type="button" className="btn btn-primary" onClick={onAdd}>
            Add a charge
          </button>
          <button type="button" className="btn btn-ghost" onClick={onSample}>
            Load sample data
          </button>
        </div>
      ) : (
        <>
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
                    const title = session.location || provider.name;
                    const energy = knownEnergy(session.kwh);
                    const bits = metaSegments([
                      showCar ? car.name : null,
                      session.location ? provider.short : null,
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
