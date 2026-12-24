import { useEffect, useRef, useState } from "react";
import { applyCarDraft, type CarDraft } from "../cars";
import { currencySymbol, parseNum, roundMoney } from "../format";
import { formatHomeRate, parseHomeRate } from "../homeCharge";
import type { Appearance } from "../theme";
import { CURRENCIES, type Settings } from "../types";
import { carDisplayName, primaryVehicle, withAddedCar } from "../vehicles";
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
  appearance,
  onAppearance,
  nudgeCopy,
  focusHomeRate = false,
  startAdding = false,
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
  appearance: Appearance;
  onAppearance: (appearance: Appearance) => void;
  nudgeCopy: string;
  focusHomeRate?: boolean;
  startAdding?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const rateRef = useRef<HTMLInputElement>(null);
  const [petrolText, setPetrolText] = useState(settings.petrolMonthly != null ? settings.petrolMonthly.toFixed(2) : "");
  const [rateText, setRateText] = useState(settings.homeElectricityRate != null ? formatHomeRate(settings.homeElectricityRate) : "");
  const [adding, setAdding] = useState(startAdding);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = settings.vehicles.find((vehicle) => vehicle.id === editingId) ?? null;
  const carName = carDisplayName(primaryVehicle(settings));

  useEffect(() => {
    setPetrolText(settings.petrolMonthly != null ? settings.petrolMonthly.toFixed(2) : "");
  }, [settings.petrolMonthly]);

  useEffect(() => {
    setRateText(settings.homeElectricityRate != null ? formatHomeRate(settings.homeElectricityRate) : "");
  }, [settings.homeElectricityRate]);

  useEffect(() => {
    if (editingId && !settings.vehicles.some((vehicle) => vehicle.id === editingId)) setEditingId(null);
  }, [settings.vehicles, editingId]);

  useEffect(() => {
    if (!focusHomeRate) return;
    const node = rateRef.current;
    if (!node) return;
    node.scrollIntoView({ block: "center", behavior: "smooth" });
    node.focus();
  }, [focusHomeRate]);

  function commitRate(raw: string) {
    if (!raw.trim()) {
      onChange({ homeElectricityRate: null });
      return;
    }
    const value = parseHomeRate(raw);
    if (value == null) {
      setRateText(settings.homeElectricityRate != null ? formatHomeRate(settings.homeElectricityRate) : "");
      return;
    }
    onChange({ homeElectricityRate: value });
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

  function saveCar(draft: CarDraft, photo: string | null, makePrimary: boolean, nickname = "") {
    if (!editing) return;
    const vehicle = applyCarDraft({ ...editing, nickname: nickname.trim() || undefined }, draft, photo);
    if (!vehicle) return;
    const trimmed = nickname.trim().slice(0, 40);
    if (trimmed) vehicle.nickname = trimmed;
    else delete vehicle.nickname;
    onChange({
      vehicles: settings.vehicles.map((item) => (item.id === editing.id ? vehicle : item)),
      ...(makePrimary ? { primaryVehicleId: editing.id } : {}),
    });
    setEditingId(null);
  }

  return (
    <div className="page page-settings page-sub">
      <header className="settings-head">
        <button type="button" className="back" onClick={onClose}>
          <IconBack />
          {carName}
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
              aria-label={primary ? `${carDisplayName(vehicle)}, primary car` : `Edit ${carDisplayName(vehicle)}`}
            >
              <CarThumb photo={vehicle.photoDataUrl} />
              <span className="car-copy">
                <span className="car-title">{carDisplayName(vehicle)}</span>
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

      <h2 className="section-header">Appearance</h2>
      <div className="ios-segment" role="group" aria-label="Appearance">
        {(
          [
            ["system", "System"],
            ["light", "Light"],
            ["dark", "Dark"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={appearance === value ? "on" : undefined}
            aria-pressed={appearance === value}
            onClick={() => onAppearance(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="section-foot">System follows your phone's Light or Dark setting.</p>

      <h2 className="section-header">Reminders</h2>
      <section className="card group">
        <div className="inset-row toggle-row">
          <span className="row-label" id="pattern-nudge-label">
            Pattern nudge
          </span>
          <span className="row-control">
            <button
              type="button"
              className={settings.patternNudge ? "toggle on" : "toggle"}
              role="switch"
              aria-checked={settings.patternNudge}
              aria-labelledby="pattern-nudge-label"
              onClick={() => onChange({ patternNudge: !settings.patternNudge })}
            >
              <span className="knob" />
            </button>
          </span>
        </div>
      </section>
      <p className="section-foot">{nudgeCopy}</p>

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
        <label className="inset-row">
          <span className="row-label">Home electricity rate</span>
          <span className="row-control">
            <span className="affix">S$</span>
            <input
              ref={rateRef}
              id="home-electricity-rate"
              aria-label="Home electricity rate"
              inputMode="decimal"
              placeholder="0.30"
              value={rateText}
              onChange={(event) => setRateText(event.target.value)}
              onBlur={() => commitRate(rateText)}
            />
            <span className="affix">/kWh</span>
          </span>
        </label>
      </section>

      <h2 className="section-header">Previous petrol or diesel car</h2>
      <section className="card group">
        <label className="inset-row">
          <span className="row-label">Monthly fuel spend</span>
          <span className="row-control">
            <span className="affix">{currencySymbol(settings.currency)}</span>
            <input
              aria-label="Monthly fuel spend"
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
          canRemove={settings.vehicles.length >= 1}
          onClose={() => setEditingId(null)}
          onSave={saveCar}
          onRemove={() => onRemoveVehicle(editing.id)}
        />
      )}
    </div>
  );
}
