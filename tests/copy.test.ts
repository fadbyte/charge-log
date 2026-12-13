import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path);
    return entry.name.endsWith(".tsx") ? [path] : [];
  });
}

describe("interface copy", () => {
  it("never uses the word tariff", () => {
    const hits = files(join(process.cwd(), "src/components")).flatMap((path) => {
      const text = readFileSync(path, "utf8");
      return /tariff/i.test(text) ? [path] : [];
    });
    expect(hits).toEqual([]);
  });
});
