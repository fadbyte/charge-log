export const APPEARANCE_KEY = "charge-log.appearance";

export type Appearance = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export function parseAppearance(value: string | null | undefined): Appearance {
  return value === "light" || value === "dark" || value === "system" ? value : "system";
}

export function resolveTheme(appearance: Appearance, prefersDark: boolean): ResolvedTheme {
  if (appearance === "light" || appearance === "dark") return appearance;
  return prefersDark ? "dark" : "light";
}

export function themeColor(theme: ResolvedTheme): "#FFFFFF" | "#000000" {
  return theme === "dark" ? "#000000" : "#FFFFFF";
}

export function readAppearance(storage: Pick<Storage, "getItem"> | null = defaultStorage()): Appearance {
  try {
    return parseAppearance(storage?.getItem(APPEARANCE_KEY));
  } catch {
    return "system";
  }
}

export function writeAppearance(appearance: Appearance, storage: Pick<Storage, "setItem"> | null = defaultStorage()): void {
  try {
    storage?.setItem(APPEARANCE_KEY, appearance);
  } catch {
    // Private mode can reject localStorage. The in-memory choice still applies.
  }
}

export function applyTheme(theme: ResolvedTheme, root: HTMLElement | null = defaultRoot(), metas: Iterable<Element> = defaultMetas()): void {
  if (root) {
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
  }
  const color = themeColor(theme);
  for (const meta of metas) meta.setAttribute("content", color);
}

function defaultStorage(): Storage | null {
  return typeof localStorage === "undefined" ? null : localStorage;
}

function defaultRoot(): HTMLElement | null {
  return typeof document === "undefined" ? null : document.documentElement;
}

function defaultMetas(): Element[] {
  if (typeof document === "undefined") return [];
  return [...document.querySelectorAll('meta[name="theme-color"]')];
}

export function applyStoredAppearance(prefersDark = defaultPrefersDark()): ResolvedTheme {
  const theme = resolveTheme(readAppearance(), prefersDark);
  applyTheme(theme);
  return theme;
}

function defaultPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}
