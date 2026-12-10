import { useEffect, useRef, useState } from "react";
import { currencySymbol, parseNum, roundMoney, trimNumber } from "../format";
import { CURRENCIES, type Settings } from "../types";
import { IconBack } from "./Icons";

export function SettingsScreen({
  settings,
  sessionCount,
  onChange,
  onClose,
  onExport,
  onImport,
  onSample,
  onClear,
}: {
  settings: Settings;
  sessionCount: number;
  onChange: (patch: Partial<Settings>) => void;
  onClose: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onSample: () => void;
  onClear: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [batteryText, setBatteryText] = useState(trimNumber(settings.batteryKwh, 1));
  const [petrolText, setPetrolText] = useState(settings.petrolMonthly != null ? settings.petrolMonthly.toFixed(2) : "");

  useEffect(() => {
    setBatteryText(trimNumber(settings.batteryKwh, 1));
  }, [settings.batteryKwh]);

  useEffect(() => {
    setPetrolText(settings.petrolMonthly != null ? settings.petrolMonthly.toFixed(2) : "");
  }, [settings.petrolMonthly]);

  function commitBattery(raw: string) {
    const value = parseNum(raw);
    if (value == null || value < 20 || value > 150) {
      setBatteryText(trimNumber(settings.batteryKwh, 1));
      return;
    }
    onChange({ batteryKwh: Math.round(value * 10) / 10 });
  }

  function stepBattery(delta: number) {
    const next = Math.min(150, Math.max(20, Math.round((settings.batteryKwh + delta) * 10) / 10));
    onChange({ batteryKwh: next });
  }

  function commitPetrol(raw: string) {
    if (!raw.trim()) {
      onChange({ petrolMonthly: null });
      return;
    }
    const value = parseNum(raw);
    if (value == null || value < 0 || value > 20000) {
      setPetrolText(settings.petrolMonthly != null ? settings.petrolMonthly.toFixed(2) : "");
      return;
    }
    onChange({ petrolMonthly: value === 0 ? null : roundMoney(value) });
  }

  return (
    <div className="page">
      <header className="settings-head">
        <button type="button" className="back" onClick={onClose}>
          <IconBack />
          Back
        </button>
        <h1>Settings</h1>
        <span className="icon-spacer" />
      </header>

      <section className="card settings-card">
        <h2>Battery</h2>
        <p className="help">Used to estimate how much of a charge reached the pack. A Model Y is often around 60 kWh.</p>
        <div className="stepper">
          <button type="button" onClick={() => stepBattery(-1)} aria-label="Decrease battery capacity">
            −
          </button>
          <input
            aria-label="Battery capacity in kilowatt hours"
            inputMode="decimal"
            value={batteryText}
            onChange={(event) => setBatteryText(event.target.value)}
            onBlur={() => commitBattery(batteryText)}
          />
          <span className="stepper-unit">kWh</span>
          <button type="button" onClick={() => stepBattery(1)} aria-label="Increase battery capacity">
            +
          </button>
        </div>
      </section>

      <section className="card settings-card">
        <h2>Currency</h2>
        <p className="help">A label only. Amounts stay as you entered them.</p>
        <div className="chips" role="radiogroup" aria-label="Currency">
          {CURRENCIES.map((currency) => {
            const selected = settings.currency === currency;
            return (
              <button
                key={currency}
                type="button"
                role="radio"
                aria-checked={selected}
                className={selected ? "chip on" : "chip"}
                onClick={() => onChange({ currency })}
              >
                {currencySymbol(currency)} {currency}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card settings-card">
        <h2>Previous petrol car</h2>
        <p className="help">What you spent on petrol in a typical month. Leave blank to skip the comparison.</p>
        <label className="field">
          <span>Monthly petrol spend</span>
          <span className="control">
            <span className="affix">{currencySymbol(settings.currency)}</span>
            <input
              inputMode="decimal"
              placeholder="Leave blank"
              value={petrolText}
              onChange={(event) => setPetrolText(event.target.value)}
              onBlur={() => commitPetrol(petrolText)}
            />
          </span>
        </label>
      </section>

      <section className="card settings-card">
        <h2>On this phone</h2>
        <p className="help">
          {sessionCount === 0 ? "No sessions saved yet." : `${sessionCount} ${sessionCount === 1 ? "session" : "sessions"} saved on this phone.`}
        </p>
        <div className="stack tight">
          <button type="button" className="btn btn-secondary" onClick={onExport} disabled={sessionCount === 0}>
            Export CSV
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
            Import CSV
          </button>
          <button type="button" className="btn btn-secondary" onClick={onSample}>
            Load sample data
          </button>
          <button type="button" className="btn btn-danger-text" onClick={onClear} disabled={sessionCount === 0}>
            Clear sessions
          </button>
        </div>
        <input
          ref={fileRef}
          className="file-input"
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onImport(file);
          }}
        />
        <p className="help foot">Import replaces the sessions on this phone. To keep a backup, export first.</p>
      </section>

      <p className="hint">On iPhone, open Share and tap Add to Home Screen.</p>
    </div>
  );
}
