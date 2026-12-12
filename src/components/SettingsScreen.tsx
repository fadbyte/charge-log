import { useEffect, useRef, useState } from "react";
import { applyCarDraft, type CarDraft } from "../cars";
import { currencySymbol, parseNum, roundMoney } from "../format";
import { CURRENCIES, type Settings } from "../types";
import { withAddedCar } from "../vehicles";
import { AddCarSheet, EditCarSheet } from "./CarSheets";
import { CarThumb } from "./CarThumb";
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
  const [petrolText, setPetrolText] = useState(settings.petrolMonthly != null ? settings.petrolMonthly.toFixed(2) : "");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = settings.vehicles.find((vehicle) => vehicle.id === editingId) ?? null;

  useEffect(() => {
    setPetrolText(settings.petrolMonthly != null ? settings.petrolMonthly.toFixed(2) : "");
  }, [settings.petrolMonthly]);

  useEffect(() => {
    if (editingId && !settings.vehicles.some((vehicle) => vehicle.id === editingId)) setEditingId(null);
  }, [settings.vehicles, editingId]);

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

  function addCar(draft: CarDraft, photo: string | null) {
    const vehicle = applyCarDraft(
      { id: crypto.randomUUID(), name: "", batteryKwh: settings.batteryKwh || 60 },
      draft,
      photo,
    );
    if (!vehicle) return;
    const next = withAddedCar(settings, vehicle, sessionCount);
    onChange({
      vehicles: next.vehicles,
      primaryVehicleId: next.primaryVehicleId,
      legacyVehicleId: next.legacyVehicleId,
      lastVehicleId: next.lastVehicleId,
      batteryKwh: next.batteryKwh,
    });
    setAdding(false);
  }

  function saveCar(draft: CarDraft, photo: string | null, makePrimary: boolean) {
    if (!editing) return;
    const vehicle = applyCarDraft(editing, draft, photo);
    if (!vehicle) return;
    onChange({
      vehicles: settings.vehicles.map((item) => (item.id === editing.id ? vehicle : item)),
      ...(makePrimary ? { primaryVehicleId: editing.id } : {}),
    });
    setEditingId(null);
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
        {settings.vehicles.map((vehicle) => {
          const primary = vehicle.id === settings.primaryVehicleId;
          return (
            <button
              type="button"
              className="car-row"
              key={vehicle.id}
              onClick={() => setEditingId(vehicle.id)}
              aria-label={primary ? `${vehicle.name}, primary car` : `Edit ${vehicle.name}`}
            >
              <CarThumb photo={vehicle.photoDataUrl} />
              <span className="car-copy">
                <span className="car-title">{vehicle.name}</span>
                {primary && <span className="car-sub">Primary</span>}
              </span>
              <span className="car-chev" aria-hidden="true">
                <IconChevronRight />
              </span>
            </button>
          );
        })}
        <button type="button" className="add-car" onClick={() => setAdding(true)}>
          + Add a car
        </button>
      </section>
      <p className="section-foot">Tap a car to edit its photo, model, or primary status.</p>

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

      {adding && <AddCarSheet onClose={() => setAdding(false)} onAdd={addCar} />}
      {editing && (
        <EditCarSheet
          key={editing.id}
          vehicle={editing}
          primary={editing.id === settings.primaryVehicleId}
          canRemove={settings.vehicles.length >= 2}
          onClose={() => setEditingId(null)}
          onSave={saveCar}
          onRemove={() => onRemoveVehicle(editing.id)}
        />
      )}
    </div>
  );
}
