import { chartAmount } from "../format";
import type { ChartMonth } from "../stats";
import { providerById, PROVIDERS } from "../types";

export function SpendChart({ months, summary }: { months: ChartMonth[]; summary: string }) {
  const max = Math.max(...months.map((month) => month.total), 0);
  const legend = PROVIDERS.filter((provider) =>
    months.some((month) => month.segments.some((segment) => segment.provider === provider.id)),
  );

  return (
    <>
      <h2 className="section-header">By month</h2>
      <section className="card chart-card" aria-label="Spend by month">
        <p className="sr-only">{summary}</p>
        <div className="chart">
          {months.map((month) => {
            const height = max > 0 && month.total > 0 ? Math.max(8, (month.total / max) * 112) : 0;
            return (
              <div className="chart-col" key={month.key}>
                <div className="chart-val">{month.total > 0 ? chartAmount(month.total) : "\u00a0"}</div>
                <div className="chart-plot">
                  {height > 0 && (
                    <div className="chart-stack" style={{ height }}>
                      {month.segments.map((segment) => (
                        <div
                          key={segment.provider}
                          style={{
                            flexGrow: segment.amount,
                            flexBasis: 0,
                            background: providerById(segment.provider).color,
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
                <div className="chart-label">{month.label}</div>
              </div>
            );
          })}
        </div>
        {legend.length > 0 && (
          <ul className="legend">
            {legend.map((provider) => (
              <li key={provider.id}>
                <i style={{ background: provider.color }} />
                {provider.short}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
