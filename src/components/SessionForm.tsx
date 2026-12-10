import { useEffect, useRef, useState, type FormEvent } from "react";
import { currencySymbol, parseNum, roundMoney, singaporeDate, singaporeParts, singaporeTime, trimNumber } from "../format";
import { readReceipt } from "../ocr";
import type { ParsedReceipt } from "../parseReceipt";
import { PROVIDERS, type ProviderId, type Session } from "../types";
import { IconBack, IconChevron } from "./Icons";

interface FormState {
  provider: ProviderId | null;
  date: string;
  time: string;
  kwh: string;
  cost: string;
  rate: string;
  duration: string;
  location: string;
  odometer: string;
  batteryBefore: string;
  batteryAfter: string;
}

type Note =
  | { tone: "idle"; text: string }
  | { tone: "reading"; text: string }
  | { tone: "good"; text: string }
  | { tone: "warn"; text: string };

type Touchable = "provider" | "date" | "time" | "kwh" | "cost" | "rate" | "duration" | "location";

function blankForm(now: Date): FormState {
  return {
    provider: null,
    date: singaporeDate(now),
    time: singaporeTime(now),
    kwh: "",
    cost: "",
    rate: "",
    duration: "",
    location: "",
    odometer: "",
    batteryBefore: "",
    batteryAfter: "",
  };
}

function formFromSession(session: Session): FormState {
  const parts = singaporeParts(session.startedAt);
  return {
    provider: session.provider,
    date: parts.date,
    time: parts.time,
    kwh: trimNumber(session.kwh, 4),
    cost: session.cost.toFixed(2),
    rate:
      session.rate != null
        ? trimNumber(session.rate, 3)
        : session.kwh > 0
          ? trimNumber(session.cost / session.kwh, 3)
          : "",
    duration: session.durationMin != null ? String(session.durationMin) : "",
    location: session.location,
    odometer: session.odometerKm != null ? trimNumber(session.odometerKm, 1) : "",
    batteryBefore: session.batteryBefore != null ? trimNumber(session.batteryBefore, 0) : "",
    batteryAfter: session.batteryAfter != null ? trimNumber(session.batteryAfter, 0) : "",
  };
}

function hasSignal(parsed: ParsedReceipt): boolean {
  return (
    parsed.provider != null ||
    parsed.kwh != null ||
    parsed.cost != null ||
    parsed.date != null ||
    parsed.location != null ||
    parsed.durationMin != null
  );
}

export function SessionForm({
  session,
  currency,
  onClose,
  onSave,
  onDelete,
}: {
  session: Session | null;
  currency: string;
  onClose: (dirty: boolean) => void;
  onSave: (session: Session) => void;
  onDelete: () => void;
}) {
  const [form, setForm] = useState<FormState>(() => (session ? formFromSession(session) : blankForm(new Date())));
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [more, setMore] = useState(() => Boolean(session && (session.odometerKm != null || session.batteryBefore != null || session.batteryAfter != null)));
  const [preview, setPreview] = useState<string | null>(null);
  const [hot, setHot] = useState(false);
  const [note, setNote] = useState<Note>({
    tone: "idle",
    text: "Drop it here, or choose from your photos.",
  });
  const rateTouched = useRef(session?.rate != null);
  const touched = useRef(new Set<Touchable>());
  const runId = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const takeFileRef = useRef<(file: File) => void>(() => {});

  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      const file = [...(event.clipboardData?.items ?? [])].find((item) => item.type.startsWith("image/"))?.getAsFile();
      if (!file) return;
      event.preventDefault();
      takeFileRef.current(file);
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function mark(field: Touchable) {
    touched.current.add(field);
    setDirty(true);
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function updateAmounts(field: "kwh" | "cost", value: string) {
    mark(field);
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (!rateTouched.current) {
        const kwh = parseNum(field === "kwh" ? value : current.kwh);
        const cost = parseNum(field === "cost" ? value : current.cost);
        const kwhRaw = field === "kwh" ? value : current.kwh;
        const costRaw = field === "cost" ? value : current.cost;
        next.rate = kwhRaw.trim() && costRaw.trim() && kwh != null && kwh > 0 && cost != null ? (cost / kwh).toFixed(3) : "";
      }
      return next;
    });
  }

  function applyParsed(parsed: ParsedReceipt) {
    setForm((current) => {
      const next = { ...current };
      const skip = touched.current;
      if (parsed.provider && !skip.has("provider")) next.provider = parsed.provider;
      if (parsed.date && !skip.has("date")) next.date = parsed.date;
      if (parsed.time && !skip.has("time")) next.time = parsed.time;
      if (parsed.kwh != null && !skip.has("kwh")) next.kwh = trimNumber(parsed.kwh, 4);
      if (parsed.cost != null && !skip.has("cost")) next.cost = parsed.cost.toFixed(2);
      if (parsed.durationMin != null && !skip.has("duration")) next.duration = String(parsed.durationMin);
      if (parsed.location && !skip.has("location")) next.location = parsed.location;
      if (!skip.has("rate")) {
        if (parsed.rate != null) {
          next.rate = trimNumber(parsed.rate, 3);
          rateTouched.current = true;
        } else if (!rateTouched.current) {
          const kwh = parseNum(next.kwh);
          const cost = parseNum(next.cost);
          if (kwh != null && kwh > 0 && cost != null) next.rate = (cost / kwh).toFixed(3);
        }
      }
      return next;
    });
    setDirty(true);
    setErrors({});
  }

  async function startOcr(file: File) {
    const run = ++runId.current;
    setNote({ tone: "reading", text: "Getting the reader ready…" });
    try {
      const parsed = await readReceipt(file, (message) => {
        if (runId.current === run) setNote({ tone: "reading", text: message });
      });
      if (runId.current !== run) return;
      if (!hasSignal(parsed)) {
        setNote({ tone: "warn", text: "Couldn't find the amounts in that photo. Type them in below." });
        return;
      }
      applyParsed(parsed);
      setNote({ tone: "good", text: "Filled in what I could. Give it a quick check." });
    } catch {
      if (runId.current !== run) return;
      setNote({ tone: "warn", text: "Couldn't read that photo. Type the session in below." });
    }
  }

  function takeFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setNote({ tone: "warn", text: "That file isn't a photo. Type the session in below." });
      return;
    }
    setPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
    setDirty(true);
    void startOcr(file);
  }
  takeFileRef.current = takeFile;

  function validate(current: FormState): Record<string, string> {
    const next: Record<string, string> = {};
    if (!current.provider) next.provider = "Choose a provider.";
    if (!current.date) next.date = "Add the date.";
    if (!current.time) next.time = "Add the time.";
    const kwh = parseNum(current.kwh);
    if (kwh == null || kwh <= 0) next.kwh = "Add the kWh.";
    else if (kwh > 300) next.kwh = "That looks too high for one charge.";
    const cost = parseNum(current.cost);
    if (cost == null || cost < 0) next.cost = "Add the cost.";
    else if (cost > 2000) next.cost = "That looks too high for one charge.";
    if (current.rate.trim()) {
      const rate = parseNum(current.rate);
      if (rate == null || rate < 0 || rate > 5) next.rate = "Use a price per kWh.";
    }
    if (current.duration.trim()) {
      const duration = parseNum(current.duration);
      if (duration == null || duration < 0 || duration > 2880) next.duration = "Use minutes, like 30.";
    }
    if (current.odometer.trim()) {
      const odometer = parseNum(current.odometer);
      if (odometer == null || odometer < 0 || odometer > 2_000_000) next.odometer = "Kilometres, like 18420.";
    }
    for (const key of ["batteryBefore", "batteryAfter"] as const) {
      if (!current[key].trim()) continue;
      const value = parseNum(current[key]);
      if (value == null || value < 0 || value > 100) next[key] = "Use a percent from 0 to 100.";
    }
    return next;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);
    const first = ["provider", "date", "time", "kwh", "cost", "rate", "duration", "odometer", "batteryBefore", "batteryAfter"].find(
      (key) => nextErrors[key],
    );
    if (first) {
      document.getElementById(first === "provider" ? "provider-group" : `field-${first}`)?.scrollIntoView({ block: "center" });
      if (first !== "provider") document.getElementById(`field-${first}`)?.focus();
      return;
    }
    const kwh = parseNum(form.kwh) ?? 0;
    const cost = roundMoney(parseNum(form.cost) ?? 0);
    const rate = parseNum(form.rate);
    const duration = parseNum(form.duration);
    const odometer = parseNum(form.odometer);
    const batteryBefore = parseNum(form.batteryBefore);
    const batteryAfter = parseNum(form.batteryAfter);
    const now = new Date().toISOString();
    onSave({
      id: session?.id ?? crypto.randomUUID(),
      provider: form.provider as ProviderId,
      location: form.location.trim(),
      startedAt: `${form.date}T${form.time.slice(0, 5)}:00+08:00`,
      kwh,
      cost,
      rate,
      durationMin: duration == null ? null : Math.round(duration),
      odometerKm: odometer,
      batteryBefore,
      batteryAfter,
      createdAt: session?.createdAt ?? now,
      updatedAt: now,
    });
  }

  const before = parseNum(form.batteryBefore);
  const after = parseNum(form.batteryAfter);
  const soft =
    before != null && after != null && after < before ? "Battery after is lower than before. You can still save." : null;
  const symbol = currencySymbol(currency);

  return (
    <form className="page page-form" onSubmit={submit} noValidate>
      <header className="form-head">
        <button type="button" className="back" onClick={() => onClose(dirty)}>
          <IconBack />
          Back
        </button>
        <h1>{session ? "Edit session" : "Add a charge"}</h1>
      </header>

      <label
        className={hot ? "drop hot" : "drop"}
        onDragOver={(event) => {
          event.preventDefault();
          setHot(true);
        }}
        onDragLeave={() => setHot(false)}
        onDrop={(event) => {
          event.preventDefault();
          setHot(false);
          const file = event.dataTransfer.files?.[0];
          if (file) takeFile(file);
        }}
      >
        <input
          ref={fileRef}
          className="file-input"
          type="file"
          accept="image/*"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) takeFile(file);
          }}
        />
        <span className="drop-row">
          {preview && <img src={preview} alt="" />}
          {note.tone === "reading" && <span className="spinner" aria-hidden="true" />}
          <span className="drop-copy">
            <strong>{preview ? "Choose another photo" : "Add a receipt photo"}</strong>
            <span className={note.tone === "warn" ? "note warn" : note.tone === "good" ? "note good" : "note"} aria-live="polite">
              {note.text}
            </span>
          </span>
        </span>
      </label>

      <div id="provider-group">
        <p className="group-label">Provider</p>
        <div className="chips">
          {PROVIDERS.map((provider) => {
            const selected = form.provider === provider.id;
            return (
              <button
                key={provider.id}
                type="button"
                className={selected ? "chip on" : "chip"}
                aria-pressed={selected}
                style={selected ? { background: provider.color, color: provider.onColor, borderColor: provider.color } : undefined}
                onClick={() => {
                  mark("provider");
                  setForm((current) => ({ ...current, provider: provider.id }));
                }}
              >
                {provider.name}
              </button>
            );
          })}
        </div>
        {errors.provider && (
          <p className="field-error" role="alert">
            {errors.provider}
          </p>
        )}
      </div>

      <div className="grid-2">
        <Field
          id="field-date"
          label="Date"
          type="date"
          value={form.date}
          error={errors.date}
          onChange={(value) => {
            mark("date");
            setForm((current) => ({ ...current, date: value }));
          }}
        />
        <Field
          id="field-time"
          label="Time"
          type="time"
          value={form.time}
          error={errors.time}
          onChange={(value) => {
            mark("time");
            setForm((current) => ({ ...current, time: value.slice(0, 5) }));
          }}
        />
      </div>

      <div className="grid-2">
        <Field
          id="field-kwh"
          label="Energy"
          value={form.kwh}
          suffix="kWh"
          error={errors.kwh}
          onChange={(value) => updateAmounts("kwh", value)}
        />
        <Field
          id="field-cost"
          label="Cost"
          value={form.cost}
          prefix={symbol}
          error={errors.cost}
          onChange={(value) => updateAmounts("cost", value)}
          onBlur={() => {
            const cost = parseNum(form.cost);
            if (cost != null) setForm((current) => ({ ...current, cost: cost.toFixed(2) }));
          }}
        />
      </div>

      <div className="grid-2">
        <Field
          id="field-rate"
          label="Rate"
          value={form.rate}
          suffix="/kWh"
          error={errors.rate}
          onChange={(value) => {
            mark("rate");
            rateTouched.current = true;
            setForm((current) => ({ ...current, rate: value }));
          }}
        />
        <Field
          id="field-duration"
          label="Minutes"
          value={form.duration}
          placeholder="30"
          error={errors.duration}
          onChange={(value) => {
            mark("duration");
            setForm((current) => ({ ...current, duration: value }));
          }}
        />
      </div>

      <Field
        id="field-location"
        label="Location"
        value={form.location}
        placeholder="Mall, street, or site"
        inputMode="text"
        error={errors.location}
        onChange={(value) => {
          mark("location");
          setForm((current) => ({ ...current, location: value }));
        }}
      />

      <div className="more">
        <button type="button" className="more-toggle" aria-expanded={more} onClick={() => setMore((value) => !value)}>
          Odometer and battery
          <IconChevron direction={more ? "up" : "down"} />
        </button>
        {more && (
          <div className="more-body">
            <Field
              id="field-odometer"
              label="Odometer"
              value={form.odometer}
              suffix="km"
              placeholder="Optional"
              error={errors.odometer}
              onChange={(value) => {
                setDirty(true);
                setForm((current) => ({ ...current, odometer: value }));
              }}
            />
            <div className="grid-2">
              <Field
                id="field-batteryBefore"
                label="Battery before"
                value={form.batteryBefore}
                suffix="%"
                placeholder="Optional"
                error={errors.batteryBefore}
                onChange={(value) => {
                  setDirty(true);
                  setForm((current) => ({ ...current, batteryBefore: value }));
                }}
              />
              <Field
                id="field-batteryAfter"
                label="Battery after"
                value={form.batteryAfter}
                suffix="%"
                placeholder="Optional"
                error={errors.batteryAfter}
                onChange={(value) => {
                  setDirty(true);
                  setForm((current) => ({ ...current, batteryAfter: value }));
                }}
              />
            </div>
            {soft && <p className="soft">{soft}</p>}
          </div>
        )}
      </div>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary">
          {session ? "Save changes" : "Save session"}
        </button>
        {session && (
          <button type="button" className="btn btn-danger-text" onClick={onDelete}>
            Delete session
          </button>
        )}
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  onBlur,
  prefix,
  suffix,
  placeholder,
  error,
  type = "text",
  inputMode = "decimal",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  prefix?: string;
  suffix?: string;
  placeholder?: string;
  error?: string;
  type?: string;
  inputMode?: "decimal" | "text";
}) {
  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <span className={error ? "control bad" : "control"}>
        {prefix && <span className="affix">{prefix}</span>}
        <input
          id={id}
          type={type}
          inputMode={type === "text" ? inputMode : undefined}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder={placeholder}
          value={value}
          step={type === "time" ? 60 : undefined}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
        />
        {suffix && <span className="affix">{suffix}</span>}
      </span>
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}
