import { providerById, PROVIDERS, type ProviderId, type Settings } from "./types";

/** Visible brand on a card. Tesla Supercharger reads as Tesla; a custom name is kept. */
export function brandLabel(session: { provider: ProviderId; providerName?: string | null }): string {
  const custom = sessionProviderName(session);
  if (custom) return custom;
  if (session.provider === "tesla") return "Tesla";
  if (session.provider === "cdg") return "CDG Energy";
  return providerById(session.provider).name;
}

export function cleanProviderName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, 40);
}

/** Built-in chip this name already is, so + Add does not create a duplicate. */
export function builtinProviderId(raw: string): ProviderId | null {
  const value = cleanProviderName(raw).toLowerCase();
  if (!value) return null;
  if (value === "other") return "other";
  for (const provider of PROVIDERS) {
    if (provider.id === "other") continue;
    if (provider.name.toLowerCase() === value || provider.short.toLowerCase() === value) return provider.id;
  }
  return null;
}

/** Custom name stored on an Other session. Legacy Other stays blank. */
export function sessionProviderName(session: { provider: ProviderId; providerName?: string | null }): string | null {
  if (session.provider !== "other") return null;
  const name = cleanProviderName(session.providerName ?? "");
  if (!name || builtinProviderId(name)) return null;
  return name;
}

export interface CustomProviderResult {
  providers: string[];
  provider: ProviderId;
  providerName: string | null;
  added: boolean;
}

/**
 * Remember a typed provider. Built-in names select that chip and are not stored.
 * Matching is case-insensitive, and the first saved spelling is kept.
 */
export function addCustomProvider(existing: readonly string[] | undefined, raw: string): CustomProviderResult {
  const name = cleanProviderName(raw);
  const providers = normalizeCustomProviders(existing);
  if (!name) return { providers, provider: "other", providerName: null, added: false };
  const builtin = builtinProviderId(name);
  if (builtin) return { providers, provider: builtin, providerName: null, added: false };
  const found = providers.find((item) => item.toLowerCase() === name.toLowerCase());
  if (found) return { providers, provider: "other", providerName: found, added: false };
  return { providers: [...providers, name], provider: "other", providerName: name, added: true };
}

export function normalizeCustomProviders(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const providers: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const name = cleanProviderName(item);
    if (!name || builtinProviderId(name)) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    providers.push(name);
    if (providers.length >= 24) break;
  }
  return providers;
}

export function withCustomProvider(
  settings: Settings,
  raw: string,
): { settings: Settings; provider: ProviderId; providerName: string | null } {
  const next = addCustomProvider(settings.customProviders, raw);
  return {
    settings: next.added ? { ...settings, customProviders: next.providers } : settings,
    provider: next.provider,
    providerName: next.providerName,
  };
}
