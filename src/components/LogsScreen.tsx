import { useState } from "react";
import { buildLogs, LOGS_FILTERS, type LogsFilter } from "../logsModel";
import type { Session, Settings } from "../types";
import { carDisplayName, primaryVehicle } from "../vehicles";
import { IconBack, IconChevronRight, IconPlus } from "./Icons";

export function LogsScreen({
  sessions,
  settings,
  onBack,
  onAdd,
  onEdit,
}: {
  sessions: Session[];
  settings: Settings;
  onBack: () => void;
  onAdd: () => void;
  onEdit: (id: string) => void;
}) {
  const [filter, setFilter] = useState<LogsFilter>("all");
  const carName = carDisplayName(primaryVehicle(settings));
  const months = buildLogs(sessions, settings, filter);

  return (
    <div className="page page-sub">
      <header className="sub-nav">
        <button type="button" className="back" onClick={onBack}>
          <IconBack />
          {carName}
        </button>
        <button type="button" className="sub-add" aria-label="Add a charge" onClick={onAdd}>
          <IconPlus />
        </button>
      </header>
      <h1 className="sub-title">Logs</h1>

      <div className="log-filters" role="group" aria-label="Filter charges">
        {LOGS_FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={filter === item.id ? "log-pill on" : "log-pill"}
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {months.length === 0 ? (
        <p className="hint logs-empty">No charges in this filter yet.</p>
      ) : (
        months.map((month) => (
          <section className="log-month" key={month.key} aria-label={`${month.heading} ${month.summary}`}>
            <h2 className="log-month-head">
              <span>{month.heading}</span>
              <span className="log-month-sum">{month.summary}</span>
            </h2>
            <div className="card list-card">
              {month.rows.map((row) => (
                <button
                  type="button"
                  className="log-row"
                  key={row.id}
                  onClick={() => onEdit(row.id)}
                  aria-label={`Edit ${row.title}, ${row.cost}`}
                >
                  <span className="dot" style={{ background: row.color }} />
                  <span className="log-copy">
                    <span className="log-title">{row.title}</span>
                    <span className="log-meta">{row.meta}</span>
                  </span>
                  <span className="log-amounts">
                    <span className="log-cost">{row.cost}</span>
                    {row.rate && <span className="log-rate">{row.rate}</span>}
                  </span>
                  <span className="session-chevron" aria-hidden="true">
                    <IconChevronRight />
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
