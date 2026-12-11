import { useEffect, useRef, useState } from "react";
import { currencySymbol, parseNum, roundMoney, trimNumber } from "../format";
import { CURRENCIES, type Settings, type Vehicle } from "../types";
import { IconBack } from "./Icons";

export function SettingsScreen({
  settings,
  sessionCount,
  onChange,
  onRemoveVehicle,
  onClose,
  onExport,
  onImport,
  onSample,
  onClear,
}: {
  settings: Settings;
  sessionCount: number;
  onChange: (patch: Partial<Settings>) => void;
  onRemoveVehicle: (id: string) => void;
  onClose: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onSample: () => void;
  onClear: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const focusId = useRef<string | null>(null);
  const [petrolText, setPetrolText] = useState(settings.petrolMonthly != null ? settings.petrolMonthly.toFixed(2) : "");
  const several = settings.vehicles.length >= 2;

  useEffect(() => {
    setPetrolText(settings.petrolMonthly != null ? settings.petrolMonthly.toFixed(2) : "");
  }, [settings.petrolMonthly]);

  useEffect(() => {
    if (!focusId.current) return;
    const node = document.getElementById(`car-name-${focusId.current}`);
    focusId.current = null;
    node?.focus();
  }, [settings.vehicles]);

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

  function updateVehicle(id: string, patch: Partial<Vehicle>) {
    onChange({
      vehicles: settings.vehicles.map((vehicle) => (vehicle.id === id ? { ...vehicle, ...patch } : vehicle)),
    });
  }

  function addCar() {
    const id = crypto.randomUUID();
    focusId.current = id;
    const vehicle: Vehicle = {
      id,
      name: `Car ${settings.vehicles.length + 1}`,
      batteryKwh: settings.batteryKwh,
    };
    onChange({ vehicles: [...settings.vehicles, vehicle] });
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
        <h2>{several ? "Cars" : "Car"}</h2>
        <p className="help">
          {several
            ? "Each car keeps its own pack size. Home and Insights split them once you have two."
            : "Used to estimate how much of a charge reached the pack. A Model Y is often around 60 kWh."}
        </p>
        {settings.vehicles.map((vehicle) => (
          <VehicleEditor
            key={vehicle.id}
            vehicle={vehicle}
            several={several}
            primary={vehicle.id === settings.primaryVehicleId}
            onName={(name) => updateVehicle(vehicle.id, { name })}
            onPack={(batteryKwh) => updateVehicle(vehicle.id, { batteryKwh })}
            onPrimary={() => onChange({ primaryVehicleId: vehicle.id })}
            onRemove={() => onRemoveVehicle(vehicle.id)}
          />
        ))}
        <button type="button" className="btn btn-secondary add-car" onClick={addCar}>
          Add a car
        </button>
      </section>

      <section className="card settings-card">
        <h2>Currency</h2>
        <p className="help">A label only. Amounts stay as you entered them. Ringgit is converted to SGD when you log it.</p>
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
          <span className="field-label">Monthly petrol spend</span>
          <span className="control">
            <span className="affix">{currencySymbol(settings.currency)}</span>
            <input
              aria-label="Monthly petrol spend"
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

function VehicleEditor({
  vehicle,
  several,
  primary,
  onName,
  onPack,
  onPrimary,
  onRemove,
}: {
  vehicle: Vehicle;
  several: boolean;
  primary: boolean;
  onName: (name: string) => void;
  onPack: (batteryKwh: number) => void;
  onPrimary: () => void;
  onRemove: () => void;
}) {
  const [name, setName] = useState(vehicle.name);
  const [pack, setPack] = useState(trimNumber(vehicle.batteryKwh, 1));

  useEffect(() => {
    setName(vehicle.name);
  }, [vehicle.name]);

  useEffect(() => {
    setPack(trimNumber(vehicle.batteryKwh, 1));
  }, [vehicle.batteryKwh]);

  function commitName() {
    const trimmed = name.trim().slice(0, 40);
    if (!trimmed) {
      setName(vehicle.name);
      return;
    }
    if (trimmed !== vehicle.name) onName(trimmed);
  }

  function commitPack(raw: string) {
    const value = parseNum(raw);
    if (value == null || value < 20 || value > 150) {
      setPack(trimNumber(vehicle.batteryKwh, 1));
      return;
    }
    onPack(Math.round(value * 10) / 10);
  }

  function step(delta: number) {
    const next = Math.min(150, Math.max(20, Math.round((vehicle.batteryKwh + delta) * 10) / 10));
    onPack(next);
  }

  const packLabel = several ? `Battery capacity for ${vehicle.name}` : "Battery capacity in kilowatt hours";
  const downLabel = several ? `Decrease battery capacity for ${vehicle.name}` : "Decrease battery capacity";
  const upLabel = several ? `Increase battery capacity for ${vehicle.name}` : "Increase battery capacity";

  return (
    <div className="car-block">
      <label className="field" htmlFor={`car-name-${vehicle.id}`}>
        <span className="field-label">Name</span>
        <span className="control">
          <input
            id={`car-name-${vehicle.id}`}
            aria-label={several ? `Name for ${vehicle.name}` : "Car name"}
            value={name}
            maxLength={40}
            placeholder="Model Y"
            onChange={(event) => setName(event.target.value)}
            onBlur={commitName}
          />
        </span>
      </label>
      <div className="stepper">
        <button type="button" onClick={() => step(-1)} aria-label={downLabel}>
          −
        </button>
        <input
          aria-label={packLabel}
          inputMode="decimal"
          value={pack}
          onChange={(event) => setPack(event.target.value)}
          onBlur={() => commitPack(pack)}
        />
        <span className="stepper-unit">kWh</span>
        <button type="button" onClick={() => step(1)} aria-label={upLabel}>
          +
        </button>
      </div>
      {several && (
        <div className="car-actions">
          <button type="button" className={primary ? "on" : undefined} aria-pressed={primary} onClick={onPrimary}>
            Primary
          </button>
          <button type="button" className="danger" onClick={onRemove}>
            Remove
          </button>
        </div>
      )}
    </div>
  );
}
