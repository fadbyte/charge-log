import { useEffect, useRef, useState } from "react";
import { currencySymbol, parseNum, roundMoney } from "../format";
import { CURRENCIES, type Settings, type Vehicle } from "../types";
import { IconBack, IconChevronRight } from "./Icons";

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
    <div className="page page-settings">
      <header className="settings-head">
        <button type="button" className="back" onClick={onClose}>
          <IconBack />
          Back
        </button>
        <h1>Settings</h1>
      </header>

      <h2 className="section-header">Cars</h2>
      <section className="card group">
        {settings.vehicles.map((vehicle) => (
          <VehicleEditor
            key={vehicle.id}
            vehicle={vehicle}
            several={several}
            primary={vehicle.id === settings.primaryVehicleId}
            onName={(name) => updateVehicle(vehicle.id, { name })}
            onPrimary={() => onChange({ primaryVehicleId: vehicle.id })}
            onRemove={() => onRemoveVehicle(vehicle.id)}
          />
        ))}
        <button type="button" className="add-car" onClick={addCar}>
          + Add a car
        </button>
      </section>
      {!several && <p className="section-foot">Add a second car to compare them.</p>}

      <h2 className="section-header">Preferences</h2>
      <section className="card group">
        <label className="inset-row">
          <span className="row-label">Default currency</span>
          <span className="select-wrap">
            <select
              aria-label="Default currency"
              value={settings.currency}
              onChange={(event) => onChange({ currency: event.target.value })}
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
            <span className="select-chevron" aria-hidden="true">
              <IconChevronRight />
            </span>
          </span>
        </label>
      </section>

      <h2 className="section-header">Petrol comparison</h2>
      <section className="card group">
        <label className="inset-row">
          <span className="row-label">Monthly petrol</span>
          <span className="row-control">
            <span className="affix">{currencySymbol(settings.currency)}</span>
            <input
              aria-label="Monthly petrol spend"
              inputMode="decimal"
              value={petrolText}
              onChange={(event) => setPetrolText(event.target.value)}
              onBlur={() => commitPetrol(petrolText)}
            />
          </span>
        </label>
      </section>

      <h2 className="section-header">Data</h2>
      <section className="card group">
        <button type="button" className="action-row" onClick={onExport} disabled={sessionCount === 0}>
          Export CSV
        </button>
        <button type="button" className="action-row" onClick={() => fileRef.current?.click()}>
          Import CSV
        </button>
        <button type="button" className="action-row" onClick={onSample}>
          Load sample data
        </button>
        <button type="button" className="action-row danger" onClick={onClear} disabled={sessionCount === 0}>
          Clear sessions
        </button>
        <input
          ref={fileRef}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onImport(file);
          }}
        />
      </section>
      <p className="section-foot">
        {sessionCount === 0
          ? "Nothing saved on this phone yet."
          : `${sessionCount} ${sessionCount === 1 ? "session" : "sessions"} on this phone. Import replaces them.`}
      </p>
    </div>
  );
}

function VehicleEditor({
  vehicle,
  several,
  primary,
  onName,
  onPrimary,
  onRemove,
}: {
  vehicle: Vehicle;
  several: boolean;
  primary: boolean;
  onName: (name: string) => void;
  onPrimary: () => void;
  onRemove: () => void;
}) {
  const [name, setName] = useState(vehicle.name);

  useEffect(() => {
    setName(vehicle.name);
  }, [vehicle.name]);

  function commitName() {
    const trimmed = name.trim().slice(0, 40);
    if (!trimmed) {
      setName(vehicle.name);
      return;
    }
    if (trimmed !== vehicle.name) onName(trimmed);
  }

  return (
    <div className="car-block">
      <input
        id={`car-name-${vehicle.id}`}
        className="car-name"
        aria-label={several ? `Name for ${vehicle.name}` : "Car name"}
        value={name}
        maxLength={40}
        placeholder="Model Y"
        onChange={(event) => setName(event.target.value)}
        onBlur={commitName}
      />
      {several && (
        <div className="car-actions">
          <button type="button" className={primary ? "is-primary" : undefined} aria-pressed={primary} onClick={onPrimary}>
            {primary ? "✓ Primary" : "Set as primary"}
          </button>
          <button type="button" className="danger" onClick={onRemove}>
            Remove
          </button>
        </div>
      )}
    </div>
  );
}
