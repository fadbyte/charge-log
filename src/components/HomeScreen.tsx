import { useState } from "react";
import { currencySymbol, formatDay, formatKwh, formatKwhCompact, formatMoney } from "../format";
import type { HomeModel } from "../stats";
import { providerById } from "../types";
import { IconGear } from "./Icons";
import { SpendChart } from "./SpendChart";

export function HomeScreen({
  model,
  currency,
  storageWarning,
  onEdit,
  onAdd,
  onSample,
  onSettings,
}: {
  model: HomeModel;
  currency: string;
  storageWarning: boolean;
  onEdit: (id: string) => void;
  onAdd: () => void;
  onSample: () => void;
  onSettings: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? model.recent : model.recent.slice(0, 5);
  const money = formatMoney(model.spend, currency);
  const symbol = currencySymbol(currency);
  const amount = money.slice(symbol.length);

  return (
    <div className="page">
      <header className="topbar">
        <h1 className="wordmark">Charge Log</h1>
        <button type="button" className="icon-btn" aria-label="Settings" onClick={onSettings}>
          <IconGear />
        </button>
      </header>

      {storageWarning && (
        <p className="banner">This browser isn't saving data. Sessions will disappear when you close the tab.</p>
      )}

      {!model.hasAny ? (
        <div className="empty">
          <h2>No charges yet</h2>
          <p>When you plug in, add the session. A photo of the receipt fills in most of it.</p>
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
                : `${formatKwhCompact(model.kwh)} · ${model.count} ${model.count === 1 ? "session" : "sessions"}`}
            </p>
          </section>

          {model.chart.length > 0 && <SpendChart months={model.chart} summary={model.chartSummary} />}

          <section className="card list-card">
            <h2>Recent</h2>
            <div className="sessions">
              {shown.map((session) => {
                const provider = providerById(session.provider);
                const title = session.location || provider.name;
                const meta = [
                  session.location ? provider.short : null,
                  formatDay(session.startedAt),
                  formatKwh(session.kwh),
                  session.durationMin != null ? `${session.durationMin} min` : null,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <button
                    type="button"
                    className="session"
                    key={session.id}
                    onClick={() => onEdit(session.id)}
                    aria-label={`Edit ${title}, ${formatDay(session.startedAt)}, ${formatMoney(session.cost, currency)}`}
                  >
                    <span className="dot" style={{ background: provider.color }} />
                    <span className="session-text">
                      <span className="session-title">{title}</span>
                      <span className="session-meta">{meta}</span>
                    </span>
                    <span className="session-cost">{formatMoney(session.cost, currency)}</span>
                  </button>
                );
              })}
            </div>
            {model.recent.length > 5 && (
              <button type="button" className="text-btn" onClick={() => setExpanded((value) => !value)}>
                {expanded ? "Show fewer" : `Show all ${model.recent.length}`}
              </button>
            )}
          </section>
        </>
      )}
    </div>
  );
}
