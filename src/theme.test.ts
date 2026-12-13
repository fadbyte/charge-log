import { afterEach, describe, expect, it, vi } from "vitest";
import {
  APPEARANCE_KEY,
  applyTheme,
  parseAppearance,
  readAppearance,
  resolveTheme,
  themeColor,
  writeAppearance,
} from "./theme";

describe("appearance", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defaults to System and remembers Light or Dark", () => {
    expect(parseAppearance(null)).toBe("system");
    expect(parseAppearance("nope")).toBe("system");
    expect(parseAppearance("light")).toBe("light");
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    };
    expect(readAppearance(storage)).toBe("system");
    writeAppearance("dark", storage);
    expect(store.get(APPEARANCE_KEY)).toBe("dark");
    expect(readAppearance(storage)).toBe("dark");
  });

  it("resolves System from the phone and sets theme-color", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(themeColor("light")).toBe("#FFFFFF");
    expect(themeColor("dark")).toBe("#000000");

    const root = { dataset: {} as { theme?: string }, style: { colorScheme: "" } };
    const meta = { content: "", setAttribute: (_name: string, value: string) => { meta.content = value; } };
    applyTheme("dark", root as unknown as HTMLElement, [meta as unknown as Element]);
    expect(root.dataset.theme).toBe("dark");
    expect(root.style.colorScheme).toBe("dark");
    expect(meta.content).toBe("#000000");
    applyTheme("light", root as unknown as HTMLElement, [meta as unknown as Element]);
    expect(meta.content).toBe("#FFFFFF");
  });
});
