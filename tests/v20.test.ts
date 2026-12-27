import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("v20 Insights spend card padding", () => {
  const home = readFileSync("src/components/HomeScreen.tsx", "utf8");
  const insights = readFileSync("src/components/InsightsScreen.tsx", "utf8");
  const css = readFileSync("src/styles.css", "utf8");
  const config = readFileSync("vite.config.ts", "utf8");

  it("keeps Insights on .spend-card and gives Home its own monthly card class", () => {
    expect(insights).toContain('className="card spend-card"');
    expect(insights).not.toContain("home-spend-card");
    expect(home).toContain('className="card home-spend-card"');
    expect(home).not.toContain('className="card spend-card"');
    expect(home).toContain("LAST MONTH");
    expect(home).toContain("THIS MONTH");
    expect(home).toContain("Monthly average");
  });

  it("leaves the Insights .spend-card padding intact and scopes the later Home chrome", () => {
    expect(css).toContain(".spend-card { padding: 16px 16px 8px; }");
    expect(css).toContain(".spend-rows { margin: 12px -16px 0; }");
    expect(css).toMatch(/\.home-spend-card \{[\s\S]*?margin: 20px 16px 0;[\s\S]*?padding: 0;[\s\S]*?overflow: hidden;/);
    const spendCardBlocks = [...css.matchAll(/(?:^|\n)\.spend-card \{([^}]*)\}/g)].map((match) => match[1]);
    expect(spendCardBlocks).toEqual([" padding: 16px 16px 8px; "]);
    expect(spendCardBlocks[0]).not.toContain("padding: 0");
    expect(spendCardBlocks[0]).not.toContain("overflow: hidden");
  });

  it("bumps the service worker to v20 and still caches car WebPs on demand", () => {
    expect(config).toContain('cacheId: "charge-log-v20"');
    expect(config).toContain('globIgnores: ["cars/*.webp"]');
    expect(config).toContain("charge-log-v20-cars");
    expect(config).not.toContain("charge-log-v19");
    expect(config).toContain('handler: "CacheFirst"');
  });

  it("never uses the word tariff in the Home or Insights screens", () => {
    expect(home).not.toMatch(/tariff/i);
    expect(insights).not.toMatch(/tariff/i);
  });
});
