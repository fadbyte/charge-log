import { useState } from "react";
import { buildExpandedInsights, type BrandSlice, type PlaceRow, type PowerColumn } from "../expandedInsights";
import { petrolComparison } from "../stats";
import type { Session, Settings } from "../types";
import { carDisplayName, primaryVehicle } from "../vehicles";
import { IconBack, IconChevronRight } from "./Icons";
import { PlaceSheet } from "./PlaceSheet";

export function InsightsScreen({
  sessions,
  settings,
  onAdd,
  onBack,
  onRenamePlace,
}: {
  sessions: Session[];
  settings: Settings;
  onAdd: () => void;
  onBack: () => void;
  onRenamePlace?: (place: PlaceRow, shortName: string, updateAll: boolean) => void;
}) {
  const model = sessions.length > 0 ? buildExpandedInsights(sessions, settings) : null;
  const fuel = model ? petrolComparison(sessions, settings) : null;
  const [place, setPlace] = useState<PlaceRow | null>(null);
  const carName = carDisplayName(primaryVehicle(settings));
  return (
    <div className="page page-sub">
      <header className="sub-nav">
        <button type="button" className="back" onClick={onBack}>
          <IconBack />
          {carName}
        </button>
      </header>
      <h1 className="sub-title">Insights</h1>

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
                      <div className="spend-mix" style={{ width: `${Math.max(0, Math.min(100, row.width))}%` }}>
                        {row.dcShare > 0 && <i className="seg-dc" style={{ flex: row.dcShare }} />}
                        {row.acShare > 0 && <i className="seg-ac-tint" style={{ flex: row.acShare }} />}
                      </div>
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
              <PowerColumnView title="Fast DC" dot="var(--dc)" column={model.acdc.dc} brands={model.acdc.dcBrands} />
              <PowerColumnView title="Slow AC" dot="var(--ac)" column={model.acdc.ac} brands={model.acdc.acBrands} />
            </div>
            {(model.acdc.split.dcShare > 0 || model.acdc.split.acShare > 0) && (
              <div className="acdc-split">
                <div className="mix-bar" aria-hidden="true">
                  {model.acdc.split.dcShare > 0 && <i className="seg-dc" style={{ flex: model.acdc.split.dcShare }} />}
                  {model.acdc.split.acShare > 0 && <i className="seg-ac-grey" style={{ flex: model.acdc.split.acShare }} />}
                </div>
                <p className="mix-caption">
                  <span>{model.acdc.split.dcText}</span>
                  <span>{model.acdc.split.acText}</span>
                </p>
              </div>
            )}
          </article>

          <section>
            <h2 className="section-header">Charging habits</h2>
            <div className="card stat-card">
              <StatRow label="Time between charges" value={model.habits.between} />
              <StatRow label="Total time charging" value={model.habits.charging} />
            </div>
          </section>

          <section>
            <h2 className="section-header">Highlights</h2>
            <div className="card stat-card">
              {model.places.frequent && <PlaceButton place={model.places.frequent} onOpen={setPlace} />}
              {model.places.cheapest && <PlaceButton place={model.places.cheapest} onOpen={setPlace} />}
              {model.places.expensive && <PlaceButton place={model.places.expensive} onOpen={setPlace} />}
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

          {fuel && (
            <article className="card insight fuel-card">
              <p className="eyebrow">{fuel.kicker}</p>
              <p className="insight-stat">{fuel.stat}</p>
              <p className="insight-body">{fuel.body}</p>
            </article>
          )}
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
                  setPlace({ ...place, shortName });
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

function PowerColumnView({
  title,
  dot,
  column,
  brands,
}: {
  title: string;
  dot: string;
  column: PowerColumn;
  brands: BrandSlice[];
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
      {brands.length > 0 && (
        <>
          <div className="brand-bar" aria-hidden="true">
            {brands.map((brand) => (
              <i key={brand.id} style={{ flex: Math.max(brand.share, 0.001), background: brand.color }} />
            ))}
          </div>
          <ul className="brand-legend">
            {brands.map((brand) => (
              <li key={brand.id}>
                <i style={{ background: brand.color }} />
                <span>{brand.name}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function PlaceButton({ place, onOpen }: { place: PlaceRow; onOpen: (place: PlaceRow) => void }) {
  return (
    <button type="button" className="place-row" aria-label={place.ariaLabel} onClick={() => onOpen(place)}>
      <span className="place-top">
        <span className="place-kicker">{place.label}</span>
        <span className="place-chevron" aria-hidden="true">
          <IconChevronRight />
        </span>
      </span>
      <span className="place-primary">{place.primary}</span>
      <span className="place-secondary">{place.secondary}</span>
      {place.tertiary ? <span className="place-tertiary">{place.tertiary}</span> : null}
    </button>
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
