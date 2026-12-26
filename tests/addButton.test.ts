import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const retiredCache = ["charge-log", "v9"].join("-");

function textFiles(dir: string): string[] {
  const skip = new Set([
    "node_modules",
    "dist",
    "dist-native",
    "dev-dist",
    ".git",
    ".cache",
    "ios",
    "android",
    "screenshots",
    "playwright-report",
    "test-results",
  ]);
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...textFiles(path));
      continue;
    }
    if (!entry.isFile() || statSync(path).size > 1_000_000) continue;
    out.push(path);
  }
  return out;
}

describe("v10 raised Add button", () => {
  it("caches the service worker as charge-log-v19", () => {
    const config = readFileSync("vite.config.ts", "utf8");
    expect(config).toContain('cacheId: "charge-log-v19"');
    expect(config.includes(retiredCache)).toBe(false);
  });

  it("does not mention the retired cache id anywhere in the project", () => {
    const hits = textFiles(process.cwd()).flatMap((path) => {
      const bytes = readFileSync(path);
      if (bytes.includes(0)) return [];
      return bytes.toString("utf8").includes(retiredCache) ? [path] : [];
    });
    expect(hits).toEqual([]);
  });

  it("keeps the raised Add control on the approved sizes and theme colors", () => {
    const css = readFileSync("src/styles.css", "utf8");
    const icon = readFileSync("src/components/Icons.tsx", "utf8");
    const plus = icon.slice(icon.indexOf("export function IconPlus"), icon.indexOf("export function IconBack"));
    expect(css).toContain("--tabbar-bg: rgba(255, 255, 255, 0.94);");
    expect(css).toContain("--tabbar-bg: rgba(20, 20, 22, 0.94);");
    expect(css).toContain("--add-fill: #0C6B4D;");
    expect(css).toContain("--add-ink: #FFFFFF;");
    expect(css).toContain("--add-fill: #22C58B;");
    expect(css).toContain("--add-ink: #062016;");
    expect(css).toContain("0 8px 22px rgba(12, 107, 77, 0.32)");
    expect(css).toContain("0 8px 24px rgba(34, 197, 139, 0.34)");
    expect(css).toContain("calc(141px + env(safe-area-inset-bottom))");
    expect(css).toContain("top: -37px;");
    expect(css).toContain("top: -41px;");
    expect(css).toContain("left: 50%;");
    expect(css).toContain("transform: translateX(-50%);");
    expect(css).toContain("width: 60px;");
    expect(css).toContain("height: 60px;");
    expect(css).toContain("width: 68px;");
    expect(css).toContain("height: 68px;");
    expect(css).toContain("border-radius: 50%;");
    expect(css).toContain("overflow: visible;");
    expect(css).toContain("backdrop-filter: saturate(180%) blur(20px);");
    expect(plus).toContain('width="26"');
    expect(plus).toContain('height="26"');
    expect(plus).toContain('viewBox="0 0 24 24"');
    expect(plus).toContain('stroke="currentColor"');
    expect(plus).toContain('strokeWidth="2.5"');
    expect(plus).toContain('strokeLinecap="round"');
    expect(plus).toContain('d="M12 5v14M5 12h14"');
  });
});
