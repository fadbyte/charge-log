import type { InsightCard } from "../stats";
import { IconGear } from "./Icons";

export function InsightsScreen({
  cards,
  hint,
  onSettings,
}: {
  cards: InsightCard[];
  hint: string | null;
  onSettings: () => void;
}) {
  return (
    <div className="page">
      <header className="topbar">
        <h1>Insights</h1>
        <button type="button" className="icon-btn" aria-label="Settings" onClick={onSettings}>
          <IconGear />
        </button>
      </header>

      {cards.length === 0 ? (
        <div className="empty">
          <h2>Nothing to sum up yet</h2>
          <p>Add a few charging sessions and this page will start talking.</p>
        </div>
      ) : (
        <div className="stack">
          {cards.map((card) => (
            <article className="card insight" key={card.id}>
              <p className="eyebrow">{card.kicker}</p>
              <p className="insight-stat">{card.stat}</p>
              <p className="insight-body">{card.body}</p>
              {card.rows && card.rows.length > 0 && (
                <ul className="rate-list">
                  {card.rows.map((row) => (
                    <li key={row.id}>
                      <span className="dot" style={{ background: row.color ?? "var(--faint)" }} />
                      <span className="rate-copy">
                        <span className="rate-label">{row.label}</span>
                        {row.note && <span className="rate-note">{row.note}</span>}
                      </span>
                      <span className="rate-value">
                        {row.badge && <span className="badge">{row.badge}</span>}
                        <span>{row.value}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
          {hint && <p className="hint">{hint}</p>}
        </div>
      )}
    </div>
  );
}
