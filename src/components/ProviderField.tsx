import { useEffect, useId, useRef, useState } from "react";
import { customBrandOffer, searchBrands } from "../cars";
import { addCustomProvider } from "../providers";
import { PROVIDERS, type ProviderId } from "../types";

export function ProviderField({
  provider,
  providerName,
  customProviders,
  error,
  onSelect,
  onRemember,
}: {
  provider: ProviderId | null;
  providerName: string | null;
  customProviders: readonly string[];
  error?: string;
  onSelect: (provider: ProviderId, providerName: string | null) => void;
  onRemember: (name: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const names = chipNames(customProviders, provider === "other" ? providerName : null);
  const builtins = PROVIDERS.filter((item) => item.id !== "other");

  function commit(raw: string) {
    const next = addCustomProvider(customProviders, raw);
    if (!raw.trim()) return;
    if (next.added && next.providerName) onRemember(next.providerName);
    onSelect(next.provider, next.providerName);
    setAdding(false);
  }

  return (
    <div id="provider-group">
      <h2 className="section-header">Provider</h2>
      <div className="card provider-card" role="group" aria-label="Provider">
        {builtins.map((item) => {
          const selected = provider === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={selected ? "pill on" : "pill"}
              aria-pressed={selected}
              style={selected ? { background: item.color, color: item.onColor } : undefined}
              onClick={() => onSelect(item.id, null)}
            >
              {item.name}
            </button>
          );
        })}
        {names.map((name) => {
          const selected = provider === "other" && providerName === name;
          return (
            <button
              key={name.toLowerCase()}
              type="button"
              className={selected ? "pill on" : "pill"}
              aria-pressed={selected}
              style={selected ? { background: "var(--accent)", color: "var(--accent-ink)" } : undefined}
              onClick={() => onSelect("other", name)}
            >
              {name}
            </button>
          );
        })}
        <button
          type="button"
          className={adding ? "pill add-pill on" : "pill add-pill"}
          aria-expanded={adding}
          aria-controls="provider-add"
          onClick={() => setAdding((open) => !open)}
        >
          + Add
        </button>
        {adding && <ProviderAdd onCommit={commit} />}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function chipNames(saved: readonly string[], current: string | null): string[] {
  const names = [...saved];
  if (current && !names.some((name) => name.toLowerCase() === current.toLowerCase())) names.push(current);
  return names;
}

function ProviderAdd({ onCommit }: { onCommit: (name: string) => void }) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const matches = searchBrands(query);
  const offer = customBrandOffer(query);

  useEffect(() => {
    const id = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 30);
    return () => window.clearTimeout(id);
  }, []);

  function choose(name: string) {
    setQuery("");
    onCommit(name);
  }

  return (
    <div className="provider-add" id="provider-add">
      <input
        ref={inputRef}
        className="provider-add-input"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={matches.length > 0 || offer != null}
        aria-controls={listId}
        aria-label="Provider name"
        placeholder="Provider name"
        value={query}
        maxLength={40}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint="done"
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            const name = matches[0]?.name ?? offer ?? "";
            if (name) choose(name);
          }
        }}
      />
      {(matches.length > 0 || offer) && (
        <div className="brand-suggest" id={listId} role="listbox" aria-label="Providers">
          {matches.length > 0 && (
            <div className="brand-suggest-list">
              {matches.map((match) => (
                <button
                  type="button"
                  role="option"
                  className="brand-option"
                  key={match.name}
                  onClick={() => choose(match.name)}
                >
                  <span className="brand-name">
                    {match.name.slice(0, match.matchStart)}
                    <b>{match.name.slice(match.matchStart, match.matchEnd)}</b>
                    {match.name.slice(match.matchEnd)}
                  </span>
                </button>
              ))}
            </div>
          )}
          {offer && (
            <button type="button" role="option" className="brand-option brand-custom" onClick={() => choose(offer)}>
              <span className="brand-custom-title">Add “{offer}”</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
