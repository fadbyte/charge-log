import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Car-Hero Home redesign", () => {
  const home = readFileSync("src/components/HomeScreen.tsx", "utf8");
  const logs = readFileSync("src/components/LogsScreen.tsx", "utf8");
  const insights = readFileSync("src/components/InsightsScreen.tsx", "utf8");
  const settings = readFileSync("src/components/SettingsScreen.tsx", "utf8");
  const tabs = readFileSync("src/components/TabBar.tsx", "utf8");
  const app = readFileSync("src/App.tsx", "utf8");
  const visuals = readFileSync("src/carVisuals.ts", "utf8");
  const sheets = readFileSync("src/components/CarSheets.tsx", "utf8");

  it("renders the Home spend card, grouped rows, and Add charge bottom bar", () => {
    expect(home).toContain("LAST MONTH");
    expect(home).toContain("THIS MONTH");
    expect(home).toContain("Monthly average");
    expect(home).toContain("Cheapest Charger");
    expect(home).toContain("Most Frequent");
    expect(home).toContain("Last Charge");
    expect(home).toContain("Home Charging");
    expect(home).toContain("home-row-price");
    expect(home).toContain("+ Add another car");
    expect(tabs).toContain("Add charge");
    expect(tabs).not.toContain(">Add<");
    expect(tabs).toContain("Logs");
    expect(tabs).toContain("Insights");
    expect(app).toContain('showTabs = screen.name === "home"');
  });

  it("keeps Logs filters and back nav, and Insights back nav with fuel copy", () => {
    expect(logs).toContain("LOGS_FILTERS");
    expect(logs).toContain("{carName}");
    expect(logs).toContain("Logs");
    expect(insights).toContain("{carName}");
    expect(insights).toContain("petrolComparison(sessions, settings)");
    expect(insights).toContain("fuel.kicker");
    expect(insights).not.toContain("By car");
    expect(settings).toContain("{carName}");
    expect(sheets).toContain("Upload car photo");
    expect(sheets).toContain("Remove photo");
    expect(sheets).toContain("Nickname");
  });

  it("loads Model Y renders from BASE_URL for Pages and Capacitor", () => {
    expect(visuals).toContain("cars/${slug}-${theme}.webp");
    expect(visuals).toContain("import.meta.env.BASE_URL");
    expect(visuals).toContain("model-y");
    expect(home).not.toMatch(/tariff/i);
    expect(logs).not.toMatch(/tariff/i);
  });

  it("places the Time to charge reminder below the grouped Home card", () => {
    const garage = home.indexOf('aria-label="Garage"');
    const spend = home.indexOf('className="card home-spend-card"');
    const group = home.indexOf('className="card group home-group"');
    const nudge = home.indexOf("Time to charge?");
    expect(garage).toBeGreaterThan(-1);
    expect(spend).toBeGreaterThan(garage);
    expect(group).toBeGreaterThan(spend);
    expect(nudge).toBeGreaterThan(group);
  });

  it("keeps the dark garage floor glow behind the car and spaces the back chevron", () => {
    const css = readFileSync("src/styles.css", "utf8");
    expect(css).toMatch(/\[data-theme="dark"\] \.garage-floor \{[\s\S]*?z-index: 0;/);
    expect(css).toMatch(/\.garage-visual \{[\s\S]*?z-index: 1;/);
    expect(css).toMatch(/\.garage-render, \.garage-photo, \.garage-silhouette \{[\s\S]*?z-index: 1;/);
    expect(css).toMatch(/\.back \{[\s\S]*?gap: 4px;/);
  });
});
