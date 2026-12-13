import { buildExpandedInsights } from "../expandedInsights";
import type { Session, Settings } from "../types";
import { IconGear } from "./Icons";

export function InsightsScreen({
  sessions,
  settings,
  onAdd,
  onSettings,
}: {
  sessions: Session[];
  settings: Settings;
  onAdd: () => void;
  onSettings: () => void;
}) {
  const model = sessions.length > 0 ? buildExpandedInsights(sessions, settings) : null;
  return (
    <div className="page">
      <header className="topbar">
        <h1 className="large-title">Insights</h1>
        <button type="button" className="icon-btn" aria-label="Settings" onClick={onSettings}>
          <IconGear />
        </button>
      </header>

      {model == null ? (
        <div className="empty">
          <h2>Nothing to sum up yet</h2>
          <p>Add a few sessions.</p>
        </div>
      ) : (
        <div className="stack">
          <article className="card spend-card">
            <p className="eyebrow">Spend by provider</p>
            <p className="spend-hero">
              <span className="hero-currency">{model.spend.symbol}</span>
              <span className="spend-amount">{model.spend.amount}</span>
            </p>
            <p className="spend-sub">{model.spend.subline}</p>
            {model.spend.rows.length > 0 && (
              <div className="spend-rows">
                {model.spend.rows.map((row) => (
                  <div className="spend-row" key={row.id}>
                    <div className="spend-top">
                      <span className="dot" style={{ background: row.color }} />
                      <span className="spend-name">{row.name}</span>
                      <span className="spend-cost">{row.spend}</span>
                    </div>
                    <div className="spend-track" aria-hidden="true">
                      <div className="spend-fill" style={{ width: `${Math.max(0, Math.min(100, row.width))}%` }} />
                    </div>
                    <p className="spend-meta">{row.meta}</p>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="card acdc-card">
            <p className="eyebrow">AC vs DC</p>
            <div className="acdc-cols">
              <PowerColumn title="Fast DC" dot="var(--dc)" column={model.acdc.dc} />
              <PowerColumn title="Slow AC" dot="var(--ac)" column={model.acdc.ac} />
            </div>
            <p className="acdc-foot">{model.acdc.footer}</p>
          </article>

          <section>
            <h2 className="section-header">Charging habits</h2>
            <div className="card stat-card">
              <StatRow label="Time between charges" value={model.habits.between} />
              <StatRow label="Total time charging" value={model.habits.charging} />
              <StatRow
                label="Most frequent charger"
                value={model.habits.charger ?? "—"}
                sub={model.habits.visits}
              />
            </div>
          </section>

          <section>
            <h2 className="section-header">Highlights</h2>
            <div className="card stat-card">
              <StatRow label="Most expensive charge" value={model.highlights.expensiveAmount} sub={model.highlights.expensiveSubtitle || undefined} />
              <StatRow
                label={model.highlights.projectedLabel}
                value={model.highlights.projectedAmount}
                sub={model.highlights.projectedSubtitle}
              />
              <div className="stat-row">
                <span className="stat-label">Charge efficiency</span>
                <span className="stat-value">
                  {model.highlights.efficiencyPercent ? (
                    model.highlights.efficiencyPercent
                  ) : (
                    <button type="button" className="soc-pill" onClick={onAdd}>
                      {model.highlights.efficiencyPrompt}
                    </button>
                  )}
                  {model.highlights.efficiencyNote && <span className="stat-sub">{model.highlights.efficiencyNote}</span>}
                </span>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function PowerColumn({
  title,
  dot,
  column,
}: {
  title: string;
  dot: string;
  column: { spend: string; time: string; sessions: string; speed: string };
}) {
  return (
    <div className="acdc-col">
      <p className="acdc-name">
        <i className="sq" style={{ background: dot }} />
        {title}
      </p>
      <p className="acdc-figure">{column.spend}</p>
      <div className="acdc-lines">
        <p className="acdc-line">
          <span>Time spent</span>
          <b>{column.time}</b>
        </p>
        <p className="acdc-line">
          <span>Sessions</span>
          <b>{column.sessions}</b>
        </p>
        <p className="acdc-line">
          <span>Avg speed</span>
          <b>{column.speed}</b>
        </p>
      </div>
    </div>
  );
}

function StatRow({ label, value, sub }: { label: string; value: string; sub?: string | null }) {
  return (
    <div className="stat-row">
      <span className="stat-label">{label}</span>
      <span className="stat-value">
        {value}
        {sub ? <span className="stat-sub">{sub}</span> : null}
      </span>
    </div>
  );
}
