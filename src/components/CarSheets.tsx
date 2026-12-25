import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  EMPTY_CAR_DRAFT,
  OTHER_CHOICE,
  addCarLabel,
  brandLabel,
  canAddCar,
  canSaveCar,
  catalogModels,
  customBrandOffer,
  draftFromVehicle,
  isCatalogBrand,
  lockCustomBrand,
  modelCountLabel,
  modelLabel,
  searchBrands,
  selectBrand,
  selectModel,
  type CarDraft,
} from "../cars";
import { formatHomeRate, parseHomeRate } from "../homeCharge";
import { carPhotoDataUrl } from "../photo";
import type { Vehicle } from "../types";
import { CarThumb } from "./CarThumb";
import { IconAdd, IconCameraAdd, IconCheck, IconChevronRight, IconDismiss, IconSearch } from "./Icons";

function useSheetChrome(onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") closeRef.current();
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, []);
}

function SheetFrame({
  title,
  variant,
  onClose,
  trailing,
  footer,
  children,
}: {
  title: string;
  variant: "add" | "edit";
  onClose: () => void;
  trailing?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  useSheetChrome(onClose);
  useEffect(() => {
    panelRef.current?.focus();
  }, []);
  useEffect(() => {
    const panel = panelRef.current;
    const viewport = window.visualViewport;
    if (!panel || !viewport) return;
    const sync = () => {
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      panel.style.setProperty("--keyboard-inset", `${Math.round(inset)}px`);
      const active = document.activeElement;
      if (active instanceof HTMLElement && panel.contains(active) && active !== panel) {
        window.setTimeout(() => active.scrollIntoView({ block: "nearest", inline: "nearest" }), 50);
      }
    };
    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    return () => {
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
    };
  }, []);

  return (
    <div className="car-sheet-backdrop" onClick={onClose} role="presentation">
      <div
        ref={panelRef}
        className={`car-sheet ${variant}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="grabber" aria-hidden="true" />
        <header className="sheet-head">
          <button type="button" className="sheet-cancel" onClick={onClose}>
            Cancel
          </button>
          <h2 id={titleId}>{title}</h2>
          {trailing ?? <span className="sheet-spacer" aria-hidden="true" />}
        </header>
        <div className={`car-sheet-body ${variant}`}>{children}</div>
        {footer}
      </div>
    </div>
  );
}

function Chip({ label, pressed, onClick }: { label: string; pressed: boolean; onClick: () => void }) {
  const other = label === OTHER_CHOICE && !pressed;
  return (
    <button type="button" className={pressed ? "chip on" : other ? "chip other" : "chip"} aria-pressed={pressed} onClick={onClick}>
      {label}
    </button>
  );
}

function BrandName({ name, start, end }: { name: string; start: number; end: number }) {
  const safeStart = Math.max(0, Math.min(start, name.length));
  const safeEnd = Math.max(safeStart, Math.min(end, name.length));
  return (
    <span className="brand-name">
      {name.slice(0, safeStart)}
      <b>{name.slice(safeStart, safeEnd)}</b>
      {name.slice(safeEnd)}
    </span>
  );
}

function BrandSearch({ draft, onDraft }: { draft: CarDraft; onDraft: (next: CarDraft) => void }) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [replacing, setReplacing] = useState(false);
  const locked = !replacing && brandLabel(draft).length > 0;
  const matches = locked ? [] : searchBrands(query);
  const offer = locked ? null : customBrandOffer(query);

  useEffect(() => {
    if (locked) return;
    const id = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
      inputRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }, 50);
    return () => window.clearTimeout(id);
  }, [locked]);

  if (locked) {
    return (
      <div className="brand-selected">
        <span className="brand-check" aria-hidden="true">
          <IconCheck />
        </span>
        <span className="brand-selected-name">{brandLabel(draft)}</span>
        <button
          type="button"
          className="brand-change"
          onClick={() => {
            setQuery(brandLabel(draft));
            setReplacing(true);
            onDraft({ ...EMPTY_CAR_DRAFT });
          }}
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="brand-search">
        <span className="brand-search-icon" aria-hidden="true">
          <IconSearch />
        </span>
        <input
          ref={inputRef}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={matches.length > 0 || offer != null}
          aria-controls={listId}
          aria-label="Brand"
          value={query}
          placeholder="Search brand, e.g. Tesla, BYD, Xpeng…"
          maxLength={40}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="search"
          onChange={(event) => setQuery(event.target.value)}
          onFocus={(event) => event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" })}
        />
        {query.length > 0 && (
          <button
            type="button"
            className="brand-clear"
            aria-label="Clear"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
          >
            <span aria-hidden="true">
              <IconDismiss />
            </span>
          </button>
        )}
      </div>
      {(matches.length > 0 || offer) && (
        <div className="brand-suggest" id={listId} role="listbox" aria-label="Brands">
          {matches.length > 0 && (
            <div className="brand-suggest-list">
              {matches.map((match) => (
                <button
                  type="button"
                  role="option"
                  className="brand-option"
                  key={match.name}
                  onClick={() => {
                    setReplacing(false);
                    setQuery("");
                    onDraft(selectBrand(draft, match.name));
                  }}
                >
                  <BrandName name={match.name} start={match.matchStart} end={match.matchEnd} />
                  <span className="brand-count">{modelCountLabel(match.modelCount)}</span>
                </button>
              ))}
            </div>
          )}
          {offer && (
            <button
              type="button"
              role="option"
              className="brand-option brand-custom"
              onClick={() => {
                setReplacing(false);
                setQuery("");
                onDraft(lockCustomBrand(offer));
              }}
            >
              <span className="brand-plus" aria-hidden="true">
                <IconAdd />
              </span>
              <span className="brand-custom-copy">
                <span className="brand-custom-title">Use “{offer}”</span>
                <span className="brand-custom-cap">Not in the EV list — tap to add as custom brand</span>
              </span>
            </button>
          )}
        </div>
      )}
    </>
  );
}

function ModelPicker({ draft, onDraft }: { draft: CarDraft; onDraft: (next: CarDraft) => void }) {
  if (!isCatalogBrand(draft.brandChoice)) {
    return (
      <input
        className="model-input"
        aria-label="Model"
        value={draft.customModel}
        placeholder="e.g. Outlander"
        maxLength={40}
        autoFocus
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint="done"
        onChange={(event) => onDraft({ ...draft, modelChoice: OTHER_CHOICE, customModel: event.target.value })}
        onFocus={(event) => event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" })}
      />
    );
  }
  return (
    <>
      <div className="chips" role="group" aria-label="Model">
        {catalogModels(draft.brandChoice).map((name) => (
          <Chip key={name} label={name} pressed={draft.modelChoice === name} onClick={() => onDraft(selectModel(draft, name))} />
        ))}
        <Chip label={OTHER_CHOICE} pressed={draft.modelChoice === OTHER_CHOICE} onClick={() => onDraft(selectModel(draft, OTHER_CHOICE))} />
      </div>
      {draft.modelChoice === OTHER_CHOICE && (
        <input
          className="model-input below"
          aria-label="Model"
          value={draft.customModel}
          placeholder="e.g. Outlander"
          maxLength={40}
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="done"
          onChange={(event) => onDraft({ ...draft, customModel: event.target.value })}
          onFocus={(event) => event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" })}
        />
      )}
    </>
  );
}

export interface HomeChargingDraft {
  enabled: boolean;
  rateText: string;
}

export function homeChargingFromVehicle(vehicle: Vehicle | null | undefined): HomeChargingDraft {
  return {
    enabled: vehicle?.homeChargingEnabled === true,
    rateText: vehicle?.homeRate != null ? formatHomeRate(vehicle.homeRate) : "",
  };
}

export function parseHomeChargingDraft(draft: HomeChargingDraft): { homeChargingEnabled: boolean; homeRate: number | null } {
  if (!draft.enabled) return { homeChargingEnabled: false, homeRate: parseHomeRate(draft.rateText) };
  return { homeChargingEnabled: true, homeRate: parseHomeRate(draft.rateText) };
}

function HomeChargingFields({
  value,
  onChange,
}: {
  value: HomeChargingDraft;
  onChange: (next: HomeChargingDraft) => void;
}) {
  return (
    <section className="card group edit-group home-charging-fields">
      <div className="inset-row toggle-row">
        <span className="row-label" id="home-charging-label">
          Home charging
        </span>
        <span className="row-control">
          <button
            type="button"
            className={value.enabled ? "toggle on" : "toggle"}
            role="switch"
            aria-checked={value.enabled}
            aria-labelledby="home-charging-label"
            onClick={() => onChange({ ...value, enabled: !value.enabled })}
          >
            <span className="knob" />
          </button>
        </span>
      </div>
      {value.enabled && (
        <label className="inset-row home-rate-row">
          <span className="row-label">Home electricity rate (S$/kWh)</span>
          <span className="row-control">
            <span className="affix">S$</span>
            <input
              aria-label="Home electricity rate (S$/kWh)"
              inputMode="decimal"
              placeholder="0.30"
              value={value.rateText}
              onChange={(event) => onChange({ ...value, rateText: event.target.value })}
            />
            <span className="affix">/kWh</span>
          </span>
        </label>
      )}
    </section>
  );
}

function usePhotoPick(onPhoto: (dataUrl: string) => void) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const data = await carPhotoDataUrl(file);
    if (!data) {
      setError("Couldn't use that photo.");
      return;
    }
    setError(null);
    onPhoto(data);
  }

  return { inputRef, error, onFile, open: () => inputRef.current?.click() };
}

export function AddCarSheet({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (draft: CarDraft, photo: string | null, home: HomeChargingDraft) => void;
}) {
  const [draft, setDraft] = useState<CarDraft>(EMPTY_CAR_DRAFT);
  const [photo, setPhoto] = useState<string | null>(null);
  const [home, setHome] = useState<HomeChargingDraft>({ enabled: false, rateText: "" });
  const picker = usePhotoPick(setPhoto);
  const ready = canAddCar(draft);

  return (
    <SheetFrame
      title="Add a car"
      variant="add"
      onClose={onClose}
      footer={
        <div className="sheet-cta">
          <button type="button" className="btn btn-primary" disabled={!ready} onClick={() => ready && onAdd(draft, photo, home)}>
            {addCarLabel(draft)}
          </button>
        </div>
      }
    >
      <div className="uploader">
        <button type="button" className="upload-hit" onClick={picker.open}>
          {photo ? <CarThumb photo={photo} size="add" /> : <span className="upload-tile"><IconCameraAdd /></span>}
          <span className="upload-label">{photo ? "Change photo" : "Upload car photo"}</span>
          {!photo && <span className="upload-cap">Optional</span>}
        </button>
        <input ref={picker.inputRef} className="sr-only" type="file" accept="image/*" onChange={(event) => void picker.onFile(event)} />
        {picker.error && <p className="note warn">{picker.error}</p>}
      </div>

      <h3 className="sheet-label">Brand</h3>
      <BrandSearch draft={draft} onDraft={setDraft} />
      {!brandLabel(draft) && <p className="helper">Start typing your car brand, then choose from the list.</p>}

      {brandLabel(draft).length > 0 && (
        <>
          <h3 className="sheet-label">Model</h3>
          <ModelPicker draft={draft} onDraft={setDraft} />
          {isCatalogBrand(draft.brandChoice) && <p className="helper">Pick your model, or tap Other to enter a different one.</p>}
        </>
      )}

      <h3 className="sheet-label">Home charging</h3>
      <HomeChargingFields value={home} onChange={setHome} />
      <p className="helper">Leave this off unless this car charges at home.</p>
    </SheetFrame>
  );
}

export function EditCarSheet({
  vehicle,
  primary,
  canRemove,
  onClose,
  onSave,
  onRemove,
}: {
  vehicle: Vehicle;
  primary: boolean;
  canRemove: boolean;
  onClose: () => void;
  onSave: (draft: CarDraft, photo: string | null, makePrimary: boolean, nickname: string, home: HomeChargingDraft) => void;
  onRemove: () => void;
}) {
  const [draft, setDraft] = useState<CarDraft>(() => draftFromVehicle(vehicle));
  const [photo, setPhoto] = useState<string | null>(vehicle.photoDataUrl ?? null);
  const [nickname, setNickname] = useState(vehicle.nickname ?? "");
  const [home, setHome] = useState<HomeChargingDraft>(() => homeChargingFromVehicle(vehicle));
  const [makePrimary, setMakePrimary] = useState(primary);
  const [open, setOpen] = useState<"brand" | "model" | null>(null);
  const picker = usePhotoPick(setPhoto);
  const ready = canSaveCar(draft);
  const brand = brandLabel(draft);
  const model = modelLabel(draft);

  return (
    <SheetFrame
      title="Edit car"
      variant="edit"
      onClose={onClose}
      trailing={
        <button type="button" className="sheet-save" disabled={!ready} onClick={() => ready && onSave(draft, photo, makePrimary, nickname, home)}>
          Save
        </button>
      }
    >
      <div className="edit-photo">
        <CarThumb photo={photo} size="edit" />
        <button type="button" className="change-photo" onClick={picker.open}>
          {photo ? "Change photo" : "Upload car photo"}
        </button>
        {photo && (
          <button type="button" className="remove-photo" onClick={() => setPhoto(null)}>
            Remove photo
          </button>
        )}
        <input ref={picker.inputRef} className="sr-only" type="file" accept="image/*" onChange={(event) => void picker.onFile(event)} />
        {picker.error && <p className="note warn">{picker.error}</p>}
      </div>

      <section className="card group edit-group">
        <label className="inset-row">
          <span className="row-label">Nickname</span>
          <span className="row-control">
            <input
              aria-label="Nickname"
              value={nickname}
              maxLength={40}
              placeholder="Optional"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="words"
              spellCheck={false}
              onChange={(event) => setNickname(event.target.value)}
            />
          </span>
        </label>
        <button type="button" className="disclosure" aria-expanded={open === "brand"} onClick={() => setOpen(open === "brand" ? null : "brand")}>
          <span>Brand</span>
          <span className="trail">
            <span className="trail-val">{brand || "Add"}</span>
            <IconChevronRight />
          </span>
        </button>
        {open === "brand" && (
          <div className="picker">
            <BrandSearch draft={draft} onDraft={setDraft} />
            {!brand && <p className="helper">Start typing your car brand, then choose from the list.</p>}
          </div>
        )}
        <button type="button" className="disclosure" aria-expanded={open === "model"} onClick={() => setOpen(open === "model" ? null : "model")}>
          <span>Model</span>
          <span className="trail">
            <span className="trail-val">{model || "Add"}</span>
            <IconChevronRight />
          </span>
        </button>
        {open === "model" && (
          <div className="picker">
            {brand || model ? (
              <>
                <ModelPicker draft={draft} onDraft={setDraft} />
                {isCatalogBrand(draft.brandChoice) && <p className="helper">Pick your model, or tap Other to enter a different one.</p>}
              </>
            ) : (
              <p className="helper">Choose a brand first.</p>
            )}
          </div>
        )}
      </section>

      <h3 className="sheet-label">Home charging</h3>
      <HomeChargingFields value={home} onChange={setHome} />
      <p className="section-foot">Home charging stays off until you turn it on for this car. A rate of S$0.00/kWh is fine for free condo charging.</p>

      <section className="card group edit-group">
        <div className="inset-row toggle-row">
          <span className="row-label" id="primary-car-label">
            Primary car
          </span>
          <span className="row-control">
            <button
              type="button"
              className={makePrimary ? "toggle on" : "toggle"}
              role="switch"
              aria-checked={makePrimary}
              aria-labelledby="primary-car-label"
              disabled={primary}
              onClick={() => {
                if (!primary) setMakePrimary((value) => !value);
              }}
            >
              <span className="knob" />
            </button>
          </span>
        </div>
      </section>
      <p className="section-foot">New charging sessions default to your primary car.</p>

      {canRemove && (
        <section className="card group edit-group remove-group">
          <button type="button" className="action-row danger center" onClick={onRemove}>
            Remove car
          </button>
        </section>
      )}
    </SheetFrame>
  );
}
