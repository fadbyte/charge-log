import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("v21 type and Home labels", () => {
  const home = readFileSync("src/components/HomeScreen.tsx", "utf8");
  const insights = readFileSync("src/components/InsightsScreen.tsx", "utf8");
  const css = readFileSync("src/styles.css", "utf8");
  const main = readFileSync("src/main.tsx", "utf8");
  const config = readFileSync("vite.config.ts", "utf8");
  const html = readFileSync("index.html", "utf8");

  it("self-hosts Plus Jakarta Sans latin weights 400-800 with the system stack as fallback", () => {
    for (const weight of [400, 500, 600, 700, 800]) {
      expect(main).toContain(`@fontsource/plus-jakarta-sans/latin-${weight}.css`);
    }
    expect(main).not.toMatch(/fonts\.googleapis|fonts\.gstatic|JetBrains|monospace/i);
    expect(css).toContain(
      '--font: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", system-ui, sans-serif;',
    );
    expect(css).toContain("font-family: var(--font);");
    expect(css).toContain("button, input, select, textarea { font: inherit; color: inherit; }");
    expect(css).not.toMatch(/fonts\.googleapis|fonts\.gstatic|JetBrains Mono/i);
    expect(html).not.toMatch(/fonts\.googleapis|fonts\.gstatic/i);
    expect(css).toMatch(/\.bento-stat \{[\s\S]*?font-variant-numeric: tabular-nums;/);
    expect(css).toMatch(/\.spend-average-value \{[\s\S]*?font-variant-numeric: tabular-nums;/);
    expect(css).toMatch(/\.home-row-price, \.home-row-rate, \.home-row-visits, \.home-row-empty \{[\s\S]*?font-variant-numeric: tabular-nums;/);
    expect(css).toMatch(/\.home-row-sub \{[\s\S]*?font-variant-numeric: tabular-nums;/);
  });

  it("adds Spending and Your charges labels outside the Home cards", () => {
    expect(home).toContain('<h2 className="home-section-label">Spending</h2>');
    expect(home).toContain('<h2 className="home-section-label">Your charges</h2>');
    const spending = home.indexOf('home-section-label">Spending');
    const spendCard = home.indexOf('className="card home-spend-card"');
    const charges = home.indexOf('home-section-label">Your charges');
    const group = home.indexOf('className="card group home-group"');
    expect(spending).toBeGreaterThan(-1);
    expect(spendCard).toBeGreaterThan(spending);
    expect(charges).toBeGreaterThan(spendCard);
    expect(group).toBeGreaterThan(charges);
    expect(css).toMatch(
      /\.home-section-label \{[\s\S]*?margin: 20px 0 6px;[\s\S]*?padding: 0 32px;[\s\S]*?font-size: 12px;[\s\S]*?font-weight: 600;[\s\S]*?line-height: 16px;[\s\S]*?letter-spacing: 0\.06em;[\s\S]*?text-transform: uppercase;[\s\S]*?color: var\(--muted\);/,
    );
    expect(css).toMatch(/\.home-spend-card \{[\s\S]*?margin: 0 16px;/);
    expect(css).toContain(".home-group { margin: 0 16px; border-radius: 18px; overflow: hidden; }");
  });

  it("shortens Home row titles and keeps Most Frequent", () => {
    expect(home).toContain('className="home-row-title">Latest</span>');
    expect(home).toContain('className="home-row-title">Cheapest</span>');
    expect(home).toContain('className="home-row-title">Most Frequent</span>');
    expect(home).not.toContain("Last Charge");
    expect(home).not.toContain("Cheapest Charger");
    expect(css).toContain(".home-row-title { font-size: 17px; font-weight: 600; white-space: nowrap; }");
  });

  it("leaves the Insights spend card padding and alignment styles intact", () => {
    expect(insights).toContain('className="card spend-card"');
    expect(css).toContain(".spend-card { padding: 16px 16px 8px; }");
    const spendCardBlocks = [...css.matchAll(/(?:^|\n)\.spend-card \{([^}]*)\}/g)].map((match) => match[1]);
    expect(spendCardBlocks).toEqual([" padding: 16px 16px 8px; "]);
  });

  it("bumps the service worker to v22, precaches fonts, and leaves car WebPs on demand", () => {
    expect(config).toContain('cacheId: "charge-log-v22"');
    expect(config).toContain("charge-log-v22-cars");
    expect(config).not.toContain("charge-log-v20");
    expect(config).toContain("woff2");
    expect(config).toContain('globIgnores: ["cars/*.webp"]');
    expect(config).toContain('handler: "CacheFirst"');
  });

  it("never uses the word tariff in Home or Insights copy", () => {
    expect(home).not.toMatch(/tariff/i);
    expect(insights).not.toMatch(/tariff/i);
  });
});
