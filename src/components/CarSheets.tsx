import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  EMPTY_CAR_DRAFT,
  OTHER_CHOICE,
  addCarLabel,
  brandLabel,
  canSaveCar,
  catalogBrandNames,
  catalogModels,
  draftFromVehicle,
  isCatalogBrand,
  modelLabel,
  selectBrand,
  selectModel,
  type CarDraft,
} from "../cars";
import { squarePhotoDataUrl } from "../photo";
import type { Vehicle } from "../types";
import { CarThumb } from "./CarThumb";
import { IconCameraAdd, IconChevronRight } from "./Icons";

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

function BrandFields({ draft, onDraft }: { draft: CarDraft; onDraft: (next: CarDraft) => void }) {
  return (
    <div className="car-fields">
      <label className="car-field">
        <span>Brand</span>
        <input
          value={draft.customBrand}
          placeholder="Mitsubishi"
          maxLength={40}
          autoComplete="off"
          enterKeyHint="done"
          onChange={(event) => onDraft({ ...draft, customBrand: event.target.value })}
          onFocus={(event) => event.currentTarget.scrollIntoView({ block: "nearest" })}
        />
      </label>
      <label className="car-field">
        <span>Model</span>
        <input
          value={draft.customModel}
          placeholder="Outlander"
          maxLength={40}
          autoComplete="off"
          enterKeyHint="done"
          onChange={(event) => onDraft({ ...draft, customModel: event.target.value })}
          onFocus={(event) => event.currentTarget.scrollIntoView({ block: "nearest" })}
        />
      </label>
    </div>
  );
}

function BrandPicker({ draft, onDraft }: { draft: CarDraft; onDraft: (next: CarDraft) => void }) {
  return (
    <>
      <div className="chips" role="group" aria-label="Brand">
        {catalogBrandNames().map((name) => (
          <Chip key={name} label={name} pressed={draft.brandChoice === name} onClick={() => onDraft(selectBrand(draft, name))} />
        ))}
        <Chip label={OTHER_CHOICE} pressed={draft.brandChoice === OTHER_CHOICE} onClick={() => onDraft(selectBrand(draft, OTHER_CHOICE))} />
      </div>
      {draft.brandChoice === OTHER_CHOICE && <BrandFields draft={draft} onDraft={onDraft} />}
    </>
  );
}

function ModelPicker({ draft, onDraft }: { draft: CarDraft; onDraft: (next: CarDraft) => void }) {
  if (!isCatalogBrand(draft.brandChoice)) {
    return (
      <label className="car-field">
        <span>Model</span>
        <input
          value={draft.customModel}
          placeholder="Outlander"
          maxLength={40}
          autoComplete="off"
          enterKeyHint="done"
          onChange={(event) => onDraft({ ...draft, modelChoice: OTHER_CHOICE, customModel: event.target.value })}
          onFocus={(event) => event.currentTarget.scrollIntoView({ block: "nearest" })}
        />
      </label>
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
        <label className="car-field lone">
          <span>Model</span>
          <input
            value={draft.customModel}
            placeholder="Model"
            maxLength={40}
            autoComplete="off"
            enterKeyHint="done"
            onChange={(event) => onDraft({ ...draft, customModel: event.target.value })}
            onFocus={(event) => event.currentTarget.scrollIntoView({ block: "nearest" })}
          />
        </label>
      )}
    </>
  );
}

function usePhotoPick(onPhoto: (dataUrl: string) => void) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const data = await squarePhotoDataUrl(file);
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
  onAdd: (draft: CarDraft, photo: string | null) => void;
}) {
  const [draft, setDraft] = useState<CarDraft>(EMPTY_CAR_DRAFT);
  const [photo, setPhoto] = useState<string | null>(null);
  const picker = usePhotoPick(setPhoto);
  const ready = canSaveCar(draft);

  return (
    <SheetFrame
      title="Add a car"
      variant="add"
      onClose={onClose}
      footer={
        <div className="sheet-cta">
          <button type="button" className="btn btn-primary" disabled={!ready} onClick={() => ready && onAdd(draft, photo)}>
            {addCarLabel(draft)}
          </button>
        </div>
      }
    >
      <div className="uploader">
        <button type="button" className="upload-hit" onClick={picker.open}>
          {photo ? <CarThumb photo={photo} size="add" /> : <span className="upload-tile"><IconCameraAdd /></span>}
          <span className="upload-label">{photo ? "Change photo" : "Add car photo"}</span>
          {!photo && <span className="upload-cap">Optional</span>}
        </button>
        <input ref={picker.inputRef} className="sr-only" type="file" accept="image/*" onChange={(event) => void picker.onFile(event)} />
        {picker.error && <p className="note warn">{picker.error}</p>}
      </div>

      <h3 className="sheet-label">Brand</h3>
      <BrandPicker draft={draft} onDraft={setDraft} />

      {isCatalogBrand(draft.brandChoice) && (
        <>
          <h3 className="sheet-label">Model</h3>
          <ModelPicker draft={draft} onDraft={setDraft} />
        </>
      )}
      <p className="helper">Don't see your car? Pick Other to type any brand or model.</p>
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
  onSave: (draft: CarDraft, photo: string | null, makePrimary: boolean) => void;
  onRemove: () => void;
}) {
  const [draft, setDraft] = useState<CarDraft>(() => draftFromVehicle(vehicle));
  const [photo, setPhoto] = useState<string | null>(vehicle.photoDataUrl ?? null);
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
        <button type="button" className="sheet-save" disabled={!ready} onClick={() => ready && onSave(draft, photo, makePrimary)}>
          Save
        </button>
      }
    >
      <div className="edit-photo">
        <CarThumb photo={photo} size="edit" />
        <button type="button" className="change-photo" onClick={picker.open}>
          {photo ? "Change photo" : "Add photo"}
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
        <button type="button" className="disclosure" aria-expanded={open === "brand"} onClick={() => setOpen(open === "brand" ? null : "brand")}>
          <span>Brand</span>
          <span className="trail">
            <span className="trail-val">{brand || "Add"}</span>
            <IconChevronRight />
          </span>
        </button>
        {open === "brand" && (
          <div className="picker">
            <BrandPicker draft={draft} onDraft={setDraft} />
            <p className="helper">Don't see your car? Pick Other to type any brand or model.</p>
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
            <ModelPicker draft={draft} onDraft={setDraft} />
            <p className="helper">Don't see your car? Pick Other to type any brand or model.</p>
          </div>
        )}
      </section>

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
