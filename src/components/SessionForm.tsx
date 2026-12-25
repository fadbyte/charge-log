import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { formatPackKwh, usableBatteryKwh } from "../battery";
import {
  chargeChoiceAfterPill,
  chargeChoiceAfterProvider,
  chargeChoiceAfterReceipt,
  initialChargeChoice,
  type ChargeChoice,
} from "../chargeChoice";
import { currencySymbol, parseNum, roundMoney, singaporeDate, singaporeParts, singaporeTime, trimNumber } from "../format";
import { costFromHomeRate, formatHomeRate, kwhFromSoc, locationForHome, parseHomeRate } from "../homeCharge";
import { applyPlaceAliasToDraft, looksLikeFullAddress, shortName } from "../places";
import { extractPdfText } from "../pdfText";
import { fxNote, loadFx, readCachedFx, type FxQuote } from "../fx";
import { readReceipt } from "../ocr";
import { parseReceipt, type ParsedReceipt } from "../parseReceipt";
import { sessionProviderName } from "../providers";
import { type ChargeType, type EntryCurrency, type ProviderId, type Session, type Vehicle } from "../types";
import { IconBack, IconCamera, IconChevron, IconChevronRight } from "./Icons";
import { ProviderField } from "./ProviderField";

interface FormState {
  provider: ProviderId | null;
  providerName: string | null;
  vehicleId: string;
  chargeType: ChargeType | null;
  money: EntryCurrency;
  date: string;
  time: string;
  kwh: string;
  cost: string;
  myr: string;
  rate: string;
  duration: string;
  location: string;
  address: string;
  odometer: string;
  startSoc: string;
  endSoc: string;
}

type Note =
  | { tone: "idle"; text: string }
  | { tone: "reading"; text: string }
  | { tone: "good"; text: string }
  | { tone: "warn"; text: string };

type Touchable = "provider" | "date" | "time" | "kwh" | "cost" | "rate" | "duration" | "location" | "address";

function derivedRate(kwhRaw: string, costRaw: string): string {
  const kwh = parseNum(kwhRaw);
  const cost = parseNum(costRaw);
  if (!kwhRaw.trim() || !costRaw.trim() || kwh == null || kwh <= 0 || cost == null) return "";
  const rate = cost / kwh;
  return Number.isFinite(rate) ? rate.toFixed(3) : "";
}

function blankForm(now: Date, vehicleId: string): FormState {
  return {
    provider: null,
    providerName: null,
    vehicleId,
    chargeType: null,
    money: "SGD",
    date: singaporeDate(now),
    time: singaporeTime(now),
    kwh: "",
    cost: "",
    myr: "",
    rate: "",
    duration: "",
    location: "",
    address: "",
    odometer: "",
    startSoc: "",
    endSoc: "",
  };
}

function formFromSession(session: Session, vehicleId: string): FormState {
  const parts = singaporeParts(session.startedAt);
  const energy = session.kwh != null && session.kwh > 0 ? session.kwh : null;
  return {
    provider: session.provider,
    providerName: sessionProviderName(session),
    vehicleId,
    chargeType: session.chargeType,
    money: session.costMyr != null ? "MYR" : "SGD",
    date: parts.date,
    time: parts.time,
    kwh: session.kwh != null ? trimNumber(session.kwh, 4) : "",
    cost: session.cost.toFixed(2),
    myr: session.costMyr != null ? session.costMyr.toFixed(2) : "",
    rate: session.rate != null ? trimNumber(session.rate, 3) : energy != null ? trimNumber(session.cost / energy, 3) : "",
    duration: session.durationMin != null ? String(session.durationMin) : "",
    location: session.location,
    address: session.address ?? "",
    odometer: session.odometerKm != null ? trimNumber(session.odometerKm, 1) : "",
    startSoc: socText(session.startSoc ?? session.batteryBefore),
    endSoc: socText(session.endSoc ?? session.batteryAfter),
  };
}

function socText(value: number | null | undefined): string {
  return value != null ? trimNumber(value, 1) : "";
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
  vehicles,
  customProviders,
  placeAliases = {},
  initialVehicleId,
  onClose,
  onSave,
  onDelete,
  onRememberProvider,
}: {
  session: Session | null;
  currency: string;
  vehicles: Vehicle[];
  customProviders: readonly string[];
  placeAliases?: Record<string, string>;
  initialVehicleId: string;
  onClose: (dirty: boolean) => void;
  onSave: (session: Session, homeRate?: number | null, renameAll?: boolean) => void;
  onDelete: () => void;
  onRememberProvider: (name: string) => void;
}) {
  const [form, setForm] = useState<FormState>(() =>
    session ? formFromSession(session, initialVehicleId) : blankForm(new Date(), initialVehicleId),
  );
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [more, setMore] = useState(() => Boolean(session && session.odometerKm != null));
  const initialCar = vehicles.find((vehicle) => vehicle.id === initialVehicleId) ?? vehicles[0] ?? null;
  const initialHomeRate = initialCar?.homeChargingEnabled ? (initialCar.homeRate ?? null) : null;
  const [rateOpen, setRateOpen] = useState(initialHomeRate == null);
  const [homeRateText, setHomeRateText] = useState(initialHomeRate != null ? formatHomeRate(initialHomeRate) : "");
  const [renameAll, setRenameAll] = useState(true);
  const [pdfName, setPdfName] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [hot, setHot] = useState(false);
  const [fx, setFx] = useState<FxQuote>(() => readCachedFx());
  const [sgdCustom, setSgdCustom] = useState(session?.costMyr != null);
  const [note, setNote] = useState<Note>({
    tone: "idle",
    text: "",
  });
  const rateTouched = useRef(session?.rate != null);
  const kwhEdited = useRef(session?.kwh != null);
  const costEdited = useRef(false);
  const chargeChoice = useRef<ChargeChoice>(initialChargeChoice());
  const sgdTouched = useRef(session?.costMyr != null);
  const sgdSnapshot = useRef<string | null>(null);
  const fxRef = useRef(fx);
  const touched = useRef(new Set<Touchable>());
  const runId = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const takeFileRef = useRef<(file: File) => void>(() => {});
  fxRef.current = fx;

  useEffect(() => {
    let cancelled = false;
    void loadFx().then((quote) => {
      if (cancelled) return;
      setFx(quote);
      setForm((current) => {
        if (current.money !== "MYR" || sgdTouched.current) return current;
        const amount = parseNum(current.myr);
        if (amount == null) return current;
        const cost = roundMoney(amount * quote.myrToSgd).toFixed(2);
        const next = { ...current, cost };
        if (!rateTouched.current) next.rate = derivedRate(current.kwh, cost);
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      const file = [...(event.clipboardData?.items ?? [])]
        .find((item) => item.type.startsWith("image/") || item.type === "application/pdf")
        ?.getAsFile();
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

  function lockSgd(locked: boolean) {
    sgdTouched.current = locked;
    setSgdCustom(locked);
  }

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

  function vehicleFor(vehicleId: string): Vehicle | null {
    return vehicles.find((vehicle) => vehicle.id === vehicleId) ?? vehicles[0] ?? null;
  }

  function carHomeRate(vehicleId: string): number | null {
    const car = vehicleFor(vehicleId);
    if (!car?.homeChargingEnabled) return null;
    return car.homeRate ?? null;
  }

  function activeHomeRate(): number | null {
    if (rateOpen) return parseHomeRate(homeRateText);
    return carHomeRate(form.vehicleId);
  }

  function withHomeMath(next: FormState, source: "kwh" | "soc" | "rate" | "provider", rateOverride?: number | null): FormState {
    if (next.provider !== "home" || next.money !== "SGD") return next;
    const rate = rateOverride === undefined ? activeHomeRate() : rateOverride;
    if (rate == null) return next;
    if ((source === "soc" || source === "provider") && !kwhEdited.current) {
      const start = parseNum(next.startSoc);
      const end = parseNum(next.endSoc);
      if (start != null && end != null) {
        const estimated = kwhFromSoc(start, end, usableBatteryKwh(vehicleFor(next.vehicleId)));
        if (estimated != null) next.kwh = trimNumber(estimated, 3);
      }
    }
    const kwh = parseNum(next.kwh);
    if (kwh == null || !(kwh > 0)) return next;
    if (source !== "kwh" && costEdited.current) return next;
    next.cost = costFromHomeRate(kwh, rate).toFixed(2);
    if (!rateTouched.current) next.rate = trimNumber(rate, 3);
    if (source === "kwh") costEdited.current = false;
    return next;
  }

  function updateAmounts(field: "kwh" | "cost", value: string) {
    mark(field);
    if (field === "kwh") {
      kwhEdited.current = value.trim() !== "";
      costEdited.current = false;
    } else {
      costEdited.current = true;
    }
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === "kwh" && current.provider === "home") return withHomeMath(next, "kwh");
      if (!rateTouched.current) {
        const kwhRaw = field === "kwh" ? value : current.kwh;
        const costRaw = field === "cost" ? value : current.cost;
        next.rate = derivedRate(kwhRaw, costRaw);
      }
      return next;
    });
  }

  function chooseMoney(nextMoney: EntryCurrency) {
    setDirty(true);
    setErrors((current) => {
      if (!current.cost && !current.myr) return current;
      const next = { ...current };
      delete next.cost;
      delete next.myr;
      return next;
    });
    if (nextMoney === form.money) return;
    if (nextMoney === "MYR") {
      sgdSnapshot.current = form.cost;
      lockSgd(false);
      const amount = parseNum(form.cost);
      const cost = amount == null ? "" : roundMoney(amount * fxRef.current.myrToSgd).toFixed(2);
      setForm((current) => {
        const next = { ...current, money: "MYR" as const, myr: current.cost, cost };
        if (!rateTouched.current) next.rate = derivedRate(current.kwh, cost);
        return next;
      });
      return;
    }
    const restore = sgdSnapshot.current;
    sgdSnapshot.current = null;
    lockSgd(false);
    const cost = restore ?? form.cost;
    setForm((current) => {
      const next = { ...current, money: "SGD" as const, myr: "", cost };
      if (!rateTouched.current) next.rate = derivedRate(current.kwh, cost);
      return next;
    });
  }

  function editMyr(value: string) {
    mark("cost");
    sgdSnapshot.current = null;
    setForm((current) => {
      const next = { ...current, myr: value };
      if (!sgdTouched.current) {
        const amount = parseNum(value);
        next.cost = amount == null ? "" : roundMoney(amount * fxRef.current.myrToSgd).toFixed(2);
      }
      if (!rateTouched.current) next.rate = derivedRate(current.kwh, next.cost);
      return next;
    });
  }

  function editSgd(value: string) {
    mark("cost");
    lockSgd(true);
    sgdSnapshot.current = null;
    setForm((current) => {
      const next = { ...current, cost: value };
      if (!rateTouched.current) next.rate = derivedRate(current.kwh, value);
      return next;
    });
  }

  function applyLiveRate() {
    lockSgd(false);
    setForm((current) => {
      const amount = parseNum(current.myr);
      if (amount == null) return current;
      const cost = roundMoney(amount * fxRef.current.myrToSgd).toFixed(2);
      const next = { ...current, cost };
      if (!rateTouched.current) next.rate = derivedRate(current.kwh, cost);
      return next;
    });
  }

  function applyParsed(parsed: ParsedReceipt) {
    if (parsed.cost != null && !touched.current.has("cost") && parsed.currency === "MYR") {
      sgdTouched.current = false;
      setSgdCustom(false);
      sgdSnapshot.current = null;
    }
    setForm((current) => {
      const next = { ...current };
      const skip = touched.current;
      if (parsed.provider && !skip.has("provider")) next.provider = parsed.provider;
      if (parsed.date && !skip.has("date")) next.date = parsed.date;
      if (parsed.time && !skip.has("time")) next.time = parsed.time;
      if (parsed.kwh != null && !skip.has("kwh")) {
        next.kwh = trimNumber(parsed.kwh, 4);
        kwhEdited.current = true;
      }
      if (parsed.cost != null && !skip.has("cost")) {
        if (parsed.currency === "MYR") {
          next.money = "MYR";
          next.myr = parsed.cost.toFixed(2);
          next.cost = roundMoney(parsed.cost * fxRef.current.myrToSgd).toFixed(2);
        } else {
          next.money = "SGD";
          next.myr = "";
          next.cost = parsed.cost.toFixed(2);
        }
      }
      if (parsed.durationMin != null && !skip.has("duration")) next.duration = String(parsed.durationMin);
      if (parsed.location && !skip.has("location") && !skip.has("address")) {
        const filled = applyPlaceAliasToDraft(shortName(parsed.location) || parsed.location, parsed.location, placeAliases);
        next.location = filled.location;
        next.address = filled.address;
      }
      const detected = chargeChoiceAfterReceipt(
        { ...chargeChoice.current, chargeType: current.chargeType },
        parsed.chargeType,
      );
      chargeChoice.current = detected;
      next.chargeType = detected.chargeType;
      if (!skip.has("rate")) {
        if (parsed.currency !== "MYR" && parsed.rate != null) {
          next.rate = trimNumber(parsed.rate, 3);
          rateTouched.current = true;
        } else if (!rateTouched.current) next.rate = derivedRate(next.kwh, next.cost);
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

  function isPdf(file: File): boolean {
    return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  }

  async function takePdf(file: File) {
    const run = ++runId.current;
    setNote({ tone: "reading", text: "Reading the PDF…" });
    try {
      const text = await extractPdfText(new Uint8Array(await file.arrayBuffer()));
      if (runId.current !== run) return;
      if (!text.trim()) {
        setNote({ tone: "warn", text: "This PDF doesn't include text I can read. Type the charge in below." });
        return;
      }
      const parsed = parseReceipt(text);
      if (runId.current !== run) return;
      if (!hasSignal(parsed)) {
        setNote({ tone: "warn", text: "I read the PDF, but couldn't find the amounts. Type them in below." });
        return;
      }
      applyParsed(parsed);
      setNote({ tone: "good", text: "Filled in what I could. Give it a quick check." });
    } catch {
      if (runId.current !== run) return;
      setNote({ tone: "warn", text: "Couldn't read that PDF. Type the charge in below." });
    }
  }

  function takeFile(file: File) {
    if (isPdf(file)) {
      setPreview((current) => {
        if (current) URL.revokeObjectURL(current);
        return null;
      });
      setPdfName(file.name || "PDF");
      setDirty(true);
      void takePdf(file);
      return;
    }
    if (!file.type.startsWith("image/")) {
      setNote({ tone: "warn", text: "Use a photo or a PDF invoice, or type the charge in below." });
      return;
    }
    setPdfName(null);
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
    if (current.kwh.trim()) {
      const kwh = parseNum(current.kwh);
      if (kwh == null || kwh < 0) next.kwh = "Use kilowatt hours, or leave it blank.";
      else if (kwh > 300) next.kwh = "That looks too high for one charge.";
    }
    if (current.money === "MYR") {
      const myr = parseNum(current.myr);
      if (myr == null || myr < 0) next.myr = "Add the amount in ringgit.";
      else if (myr > 8000) next.myr = "That looks too high for one charge.";
    }
    const cost = parseNum(current.cost);
    if (cost == null || cost < 0) next.cost = current.money === "MYR" ? "Add the amount in SGD." : "Add the cost.";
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
    for (const key of ["startSoc", "endSoc"] as const) {
      if (!current[key].trim()) continue;
      const value = parseNum(current[key]);
      if (value == null || value < 0 || value > 100) next[key] = "Use a percent from 0 to 100.";
    }
    return next;
  }

  function chooseProvider(provider: ProviderId, providerName: string | null) {
    mark("provider");
    if (provider === "home") {
      chargeChoice.current = { chargeType: "ac", chosen: false, suggestedByTesla: false };
      setForm((current) =>
        withHomeMath(
          {
            ...current,
            provider: "home",
            providerName: null,
            chargeType: "ac",
            location: locationForHome(current.location),
          },
          "provider",
        ),
      );
      return;
    }
    setForm((current) => {
      const choice = chargeChoiceAfterProvider({ ...chargeChoice.current, chargeType: current.chargeType }, provider);
      chargeChoice.current = choice;
      return { ...current, provider, providerName: provider === "other" ? providerName : null, chargeType: choice.chargeType };
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);
    const first = ["provider", "date", "time", "kwh", "myr", "cost", "rate", "duration", "odometer", "startSoc", "endSoc"].find(
      (key) => nextErrors[key],
    );
    if (first) {
      document.getElementById(first === "provider" ? "provider-group" : `field-${first}`)?.scrollIntoView({ block: "center" });
      if (first !== "provider") document.getElementById(`field-${first}`)?.focus();
      return;
    }
    const kwh = form.kwh.trim() ? parseNum(form.kwh) : null;
    const cost = roundMoney(parseNum(form.cost) ?? 0);
    const myr = form.money === "MYR" ? parseNum(form.myr) : null;
    const rate = parseNum(form.rate);
    const duration = parseNum(form.duration);
    const odometer = parseNum(form.odometer);
    const startSoc = form.startSoc.trim() ? parseNum(form.startSoc) : null;
    const endSoc = form.endSoc.trim() ? parseNum(form.endSoc) : null;
    const now = new Date().toISOString();
    const homeRate = form.provider === "home" ? (rateOpen ? parseHomeRate(homeRateText) : carHomeRate(form.vehicleId)) : null;
    const vehicleId = vehicles.some((vehicle) => vehicle.id === form.vehicleId) ? form.vehicleId : (vehicles[0]?.id ?? null);
    const typedAddress = form.address.trim();
    const typedLocation = form.location.trim();
    const filled = applyPlaceAliasToDraft(
      typedLocation || (typedAddress ? shortName(typedAddress) : ""),
      typedAddress || (looksLikeFullAddress(typedLocation) ? typedLocation : ""),
      placeAliases,
    );
    onSave({
      id: session?.id ?? crypto.randomUUID(),
      provider: form.provider as ProviderId,
      providerName: form.provider === "other" ? form.providerName : null,
      location: filled.location,
      ...(filled.address ? { address: filled.address } : {}),
      startedAt: `${form.date}T${form.time.slice(0, 5)}:00+08:00`,
      kwh,
      cost,
      rate,
      durationMin: duration == null ? null : Math.round(duration),
      odometerKm: odometer,
      batteryBefore: startSoc,
      batteryAfter: endSoc,
      startSoc,
      endSoc,
      vehicleId,
      chargeType: form.chargeType,
      costMyr: myr == null ? null : roundMoney(myr),
      createdAt: session?.createdAt ?? now,
      updatedAt: now,
    }, homeRate, Boolean(session && renameAll && filled.location && filled.location !== session.location));
  }

  const before = parseNum(form.startSoc);
  const after = parseNum(form.endSoc);
  const soft = before != null && after != null && after < before ? "Battery after is lower than before. You can still save." : null;
  const symbol = currencySymbol(currency);

  return (
    <form className="page page-form" onSubmit={submit} noValidate>
      <header className="form-nav">
        <button type="button" className="back" onClick={() => onClose(dirty)}>
          <IconBack />
          Back
        </button>
        <button type="submit" className="nav-save">
          Save
        </button>
      </header>
      <h1 className="large-title">{session ? "Edit session" : "Add a charge"}</h1>

      <label
        className={hot ? "scan-row hot" : "scan-row"}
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
          accept="image/*,application/pdf"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) takeFile(file);
          }}
        />
        <span className="scan-icon" aria-hidden="true">
          <IconCamera />
        </span>
        <span className="scan-copy">
          <span className="scan-title">Upload receipt or PDF invoice</span>
          {note.tone !== "idle" && (
            <span className={note.tone === "warn" ? "note warn" : note.tone === "good" ? "note good" : "note"} aria-live="polite">
              {note.text}
            </span>
          )}
        </span>
        {pdfName && <span className="scan-pdf">PDF</span>}
        {preview && <img className="scan-thumb" src={preview} alt="" />}
        {note.tone === "reading" && <span className="spinner" aria-hidden="true" />}
        <span className="scan-chevron" aria-hidden="true">
          <IconChevronRight />
        </span>
      </label>

      {vehicles.length >= 2 && (
        <div>
          <h2 className="section-header">Car</h2>
          <div className="ios-segment" role="group" aria-label="Car">
            {vehicles.map((vehicle) => {
              const selected = form.vehicleId === vehicle.id;
              return (
                <button
                  key={vehicle.id}
                  type="button"
                  className={selected ? "on" : undefined}
                  aria-pressed={selected}
                  onClick={() => {
                    setDirty(true);
                    setForm((current) => ({ ...current, vehicleId: vehicle.id }));
                  }}
                >
                  {vehicle.nickname?.trim() || vehicle.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <ProviderField
        provider={form.provider}
        providerName={form.providerName}
        customProviders={customProviders}
        error={errors.provider}
        onSelect={chooseProvider}
        onRemember={onRememberProvider}
      />
      {form.provider === "home" && vehicleFor(form.vehicleId)?.homeChargingEnabled &&
        (rateOpen || carHomeRate(form.vehicleId) == null ? (
          <label className="home-rate">
            <span>Home electricity rate (S$/kWh)</span>
            <input
              id="field-home-rate"
              inputMode="decimal"
              placeholder="e.g. 0.30"
              value={homeRateText}
              onChange={(event) => {
                const value = event.target.value;
                setHomeRateText(value);
                setDirty(true);
                costEdited.current = false;
                setForm((current) => withHomeMath(current, "rate", parseHomeRate(value)));
              }}
              onBlur={() => {
                if (parseHomeRate(homeRateText) != null && carHomeRate(form.vehicleId) != null) setRateOpen(false);
              }}
            />
          </label>
        ) : (
          <p className="home-rate-line">
            <span>
              Using your saved rate · S$
              {formatHomeRate(parseHomeRate(homeRateText) ?? carHomeRate(form.vehicleId) ?? 0)}/kWh ·
            </span>
            <button type="button" className="linkish" onClick={() => setRateOpen(true)}>
              Edit
            </button>
          </p>
        ))}

      <h2 className="section-header">Cost & energy</h2>
      <div className="card group">
        <div className="inset-row segment-row">
          <span className="row-label" id="currency-label">
            Currency
          </span>
          <div className="ios-segment" role="group" aria-label="Cost currency">
            {(["SGD", "MYR"] as const).map((code) => (
              <button
                key={code}
                type="button"
                className={form.money === code ? "on" : undefined}
                aria-pressed={form.money === code}
                onClick={() => chooseMoney(code)}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
        {form.money === "SGD" ? (
          <Row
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
        ) : (
          <Row
            id="field-myr"
            label="Cost"
            value={form.myr}
            prefix="RM"
            error={errors.myr}
            onChange={editMyr}
            onBlur={() => {
              const amount = parseNum(form.myr);
              if (amount == null) return;
              setForm((current) => {
                const myr = amount.toFixed(2);
                const next = { ...current, myr };
                if (!sgdTouched.current) {
                  next.cost = roundMoney(amount * fxRef.current.myrToSgd).toFixed(2);
                  if (!rateTouched.current) next.rate = derivedRate(current.kwh, next.cost);
                }
                return next;
              });
            }}
          />
        )}
        {form.money === "MYR" && (
          <Row
            id="field-cost"
            label="In SGD"
            value={form.cost}
            prefix="S$"
            error={errors.cost}
            onChange={editSgd}
            onBlur={() => {
              const cost = parseNum(form.cost);
              if (cost != null) setForm((current) => ({ ...current, cost: cost.toFixed(2) }));
            }}
            footer={
              <span className="fx-inline">
                <span>{fxNote(fx)}</span>
                {sgdCustom && (
                  <button type="button" className="linkish" onClick={applyLiveRate}>
                    Use rate
                  </button>
                )}
              </span>
            }
          />
        )}
        <Row
          id="field-kwh"
          label="Energy"
          value={form.kwh}
          suffix="kWh"
          placeholder="Optional"
          error={errors.kwh}
          onChange={(value) => updateAmounts("kwh", value)}
        />
        <div className="inset-row segment-row">
          <span className="row-label">Charger</span>
          <div className="ios-segment" role="group" aria-label="Charger type">
            {(["ac", "dc"] as const).map((type) => {
              const selected = form.chargeType === type;
              return (
                <button
                  key={type}
                  type="button"
                  className={selected ? "on" : undefined}
                  aria-pressed={selected}
                  onClick={() => {
                    setDirty(true);
                    setForm((current) => {
                      const choice = chargeChoiceAfterPill(
                        { ...chargeChoice.current, chargeType: current.chargeType },
                        type,
                      );
                      chargeChoice.current = choice;
                      return { ...current, chargeType: choice.chargeType };
                    });
                  }}
                >
                  {type.toUpperCase()}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <h2 className="section-header">When & where</h2>
      <div className="card group">
        <Row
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
        <Row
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
        <Row
          id="field-location"
          label="Short name"
          value={form.location}
          placeholder="Mall, street, or site"
          inputMode="text"
          error={errors.location}
          onChange={(value) => {
            mark("location");
            setForm((current) => ({ ...current, location: value }));
          }}
        />
        <Row
          id="field-address"
          label="Full address"
          value={form.address}
          placeholder="Optional, for Maps"
          inputMode="text"
          error={errors.address}
          onChange={(value) => {
            mark("address");
            setForm((current) => ({ ...current, address: value }));
          }}
        />
        {session && (
          <label className="inset-row place-rename-all">
            <input type="checkbox" checked={renameAll} onChange={(event) => setRenameAll(event.target.checked)} />
            Update all past logs at this place
          </label>
        )}
        <Row
          id="field-duration"
          label="Duration"
          value={form.duration}
          suffix="min"
          placeholder="30"
          error={errors.duration}
          onChange={(value) => {
            mark("duration");
            setForm((current) => ({ ...current, duration: value }));
          }}
        />
      </div>

      <h2 className="section-header">
        Battery % <span className="quiet-case">(optional)</span>
      </h2>
      <div className="card soc-card">
        <div className="soc-pair">
          <label>
            Start
            <span className="soc-field">
              <input
                id="field-startSoc"
                inputMode="decimal"
                autoComplete="off"
                value={form.startSoc}
                onChange={(event) => {
                  const value = event.target.value;
                  setDirty(true);
                  setForm((current) => withHomeMath({ ...current, startSoc: value }, "soc"));
                }}
              />
              <span>%</span>
            </span>
          </label>
          <span className="soc-arrow" aria-hidden="true">
            →
          </span>
          <label>
            End
            <span className="soc-field">
              <input
                id="field-endSoc"
                inputMode="decimal"
                autoComplete="off"
                value={form.endSoc}
                onChange={(event) => {
                  const value = event.target.value;
                  setDirty(true);
                  setForm((current) => withHomeMath({ ...current, endSoc: value }, "soc"));
                }}
              />
              <span>%</span>
            </span>
          </label>
        </div>
        {(errors.startSoc || errors.endSoc) && (
          <p className="form-error" role="alert">
            {errors.startSoc || errors.endSoc}
          </p>
        )}
        {soft && <p className="soft">{soft}</p>}
        <p className="soc-cap">
          Auto-calculates charge efficiency ({vehicleFor(form.vehicleId)?.name?.trim() || "Car"} ·{" "}
          {formatPackKwh(usableBatteryKwh(vehicleFor(form.vehicleId)))} kWh)
        </p>
      </div>

      <h2 className="section-header">Rate</h2>
      <div className="card group">
        <Row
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
        <button type="button" className="disclosure" aria-expanded={more} onClick={() => setMore((value) => !value)}>
          Odometer
          <IconChevron direction={more ? "up" : "down"} />
        </button>
        {more && (
          <Row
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

function Row({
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
  footer,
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
  footer?: ReactNode;
}) {
  return (
    <div className={error ? "inset-row bad" : "inset-row"}>
      <label className="row-label" htmlFor={id}>
        {label}
      </label>
      <span className="row-control">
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
      {error ? (
        <span className="field-error" role="alert">
          {error}
        </span>
      ) : null}
      {footer}
    </div>
  );
}
