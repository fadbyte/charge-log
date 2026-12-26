import { useEffect, useRef, useState } from "react";
import { nudgeSettingsCopy } from "./nudge";
import { applyTheme, readAppearance, resolveTheme, writeAppearance, type Appearance } from "./theme";
import { applyCarDraft, type CarDraft } from "./cars";
import { AddCarSheet, EditCarSheet, parseHomeChargingDraft, type HomeChargingDraft } from "./components/CarSheets";
import type { PlaceRow } from "./expandedInsights";
import { ConfirmSheet } from "./components/ConfirmSheet";
import { HomeScreen } from "./components/HomeScreen";
import { OnboardingScreen } from "./components/OnboardingScreen";
import { InsightsScreen } from "./components/InsightsScreen";
import { LogsScreen } from "./components/LogsScreen";
import { SessionForm } from "./components/SessionForm";
import { SettingsScreen } from "./components/SettingsScreen";
import { TabBar } from "./components/TabBar";
import { applyCsvImport, toCsv } from "./csv";
import { formatMoney } from "./format";
import { exportCsvFile, hapticLight, syncStatusBar } from "./native";
import { renamePlaceSessions, withPlaceAlias } from "./places";
import { applySample } from "./sample";
import { markOnboarded, readOnboarded, shouldShowOnboarding } from "./onboarding";
import { hydrateNativeDatabase, isPersistent, loadDatabase, normalizeSettings, saveDatabase } from "./storage";
import { withCustomProvider } from "./providers";
import { providerById, type Database, type Session, type Settings } from "./types";
import { carDisplayName, defaultVehicleId, needsCarSetup, primaryVehicle, resolveVehicleId, sessionsForActiveCar, settingsAfterCarRemoval, withAddedCar } from "./vehicles";

type CarSheetState = { mode: "add"; then: "home" | "charge" } | { mode: "edit"; id: string };

type Screen =
  | { name: "home" }
  | { name: "logs" }
  | { name: "insights" }
  | { name: "settings"; back: "home" | "insights" | "logs"; focus?: "home-rate"; addCar?: boolean }
  | { name: "form"; id: string | null; back: "home" | "logs" };

interface ConfirmState {
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
}

export default function App() {
  const [database, setDatabase] = useState<Database>(() => loadDatabase());
  const databaseRef = useRef(database);
  databaseRef.current = database;
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const [toast, setToast] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [carSheet, setCarSheet] = useState<CarSheetState | null>(null);
  const [appearance, setAppearance] = useState<Appearance>(() => readAppearance());
  const [onboarded, setOnboarded] = useState(() => readOnboarded());
  const storageWarning = !isPersistent();
  const showOnboarding = shouldShowOnboarding(database, onboarded);

  function completeOnboarding() {
    markOnboarded();
    setOnboarded(true);
  }

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const theme = resolveTheme(appearance, media.matches);
      applyTheme(theme);
      void syncStatusBar(theme);
    };
    apply();
    if (appearance !== "system") return;
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [appearance]);

  useEffect(() => {
    let cancelled = false;
    void hydrateNativeDatabase().then((restored) => {
      if (!cancelled && restored) {
        databaseRef.current = restored;
        setDatabase(restored);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const titles: Record<Screen["name"], string> = {
      home: "Charge Log",
      logs: "Logs · Charge Log",
      insights: "Insights · Charge Log",
      settings: "Settings · Charge Log",
      form: screen.name === "form" && screen.id ? "Edit session · Charge Log" : "Add a charge · Charge Log",
    };
    document.title = titles[screen.name];
    window.scrollTo(0, 0);
  }, [screen]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function persist(next: Database) {
    databaseRef.current = next;
    setDatabase(next);
    saveDatabase(next);
  }

  function rememberProvider(name: string) {
    const current = databaseRef.current;
    const next = withCustomProvider(current.settings, name);
    if (next.settings === current.settings) return;
    persist({ ...current, settings: next.settings });
  }

  function ask(request: ConfirmState) {
    setConfirm({
      ...request,
      onConfirm: () => {
        setConfirm(null);
        request.onConfirm();
      },
    });
  }

  function show(message: string) {
    setToast(message);
  }

  function openSettings(back: "home" | "insights" | "logs", extra?: { focus?: "home-rate"; addCar?: boolean }) {
    setScreen({ name: "settings", back, ...extra });
  }

  function selectCar(id: string) {
    const current = databaseRef.current;
    if (!current.settings.vehicles.some((vehicle) => vehicle.id === id)) return;
    updateSettings({ primaryVehicleId: id, lastVehicleId: id });
  }

  function saveSession(session: Session, homeRate?: number | null, renameAll = false) {
    const current = databaseRef.current;
    const previous = current.sessions.find((item) => item.id === session.id) ?? null;
    const exists = previous != null;
    let sessions = exists
      ? current.sessions.map((item) => (item.id === session.id ? session : item))
      : [...current.sessions, session];
    let placeAliases = current.settings.placeAliases ?? {};
    if (session.address || session.location) {
      placeAliases = withPlaceAlias(placeAliases, [session.address, previous?.address, previous?.location, session.location], session.location);
    }
    if (renameAll && previous) {
      sessions = renamePlaceSessions(
        sessions,
        { location: previous.location, address: previous.address, sessionId: session.id },
        session.location,
        true,
      );
    }
    let settings: Settings = {
      ...current.settings,
      placeAliases,
      ...(session.vehicleId ? { lastVehicleId: session.vehicleId } : {}),
    };
    if (homeRate != null && homeRate >= 0 && session.vehicleId) {
      settings = {
        ...settings,
        vehicles: settings.vehicles.map((vehicle) =>
          vehicle.id === session.vehicleId
            ? { ...vehicle, homeChargingEnabled: true, homeRate }
            : vehicle,
        ),
      };
    }
    if (session.providerName) settings = withCustomProvider(settings, session.providerName).settings;
    persist({ ...current, sessions, settings });
    void hapticLight();
    setScreen(screen.name === "form" && screen.back === "logs" ? { name: "logs" } : { name: "home" });
    show("Saved");
  }

  function deleteSession(id: string) {
    const session = database.sessions.find((item) => item.id === id);
    const name = session ? session.location || providerById(session.provider).name : "This session";
    const cost = session ? formatMoney(session.cost, database.settings.currency) : "";
    ask({
      title: "Delete this session?",
      body: cost ? `${name} · ${cost}. This can't be undone.` : "This can't be undone.",
      confirmLabel: "Delete",
      danger: true,
      onConfirm: () => {
        persist({ ...database, sessions: database.sessions.filter((item) => item.id !== id) });
        setScreen(screen.name === "form" && screen.back === "logs" ? { name: "logs" } : { name: "home" });
        show("Session deleted");
      },
    });
  }

  function loadSample() {
    const run = () => {
      const next = applySample(database.settings, database.sessions.length);
      persist({ sessions: next.sessions, settings: normalizeSettings(next.settings) });
      completeOnboarding();
      setCarSheet(null);
      setScreen({ name: "home" });
      show("Sample sessions loaded");
    };
    if (database.sessions.length === 0) {
      run();
      return;
    }
    ask({
      title: "Replace your sessions?",
      body: "Sample data will replace every session saved on this phone. Settings stay as they are.",
      confirmLabel: "Replace",
      danger: true,
      onConfirm: run,
    });
  }

  function exportCsv() {
    void exportCsvFile(toCsv(database.sessions, database.settings.vehicles));
  }

  async function importCsv(file: File) {
    try {
      const text = await file.text();
      const imported = applyCsvImport(database.settings, text, database.sessions.length);
      const sessions = imported.sessions;
      const settings = imported.settings;
      if (sessions.length === 0) {
        show("No sessions found in that file");
        return;
      }
      const apply = () => {
        persist({ sessions, settings });
        completeOnboarding();
        show(`Imported ${sessions.length} ${sessions.length === 1 ? "session" : "sessions"}`);
      };
      if (database.sessions.length === 0) {
        apply();
        return;
      }
      ask({
        title: "Replace your sessions?",
        body: `This file has ${sessions.length} ${sessions.length === 1 ? "session" : "sessions"}. It will replace the ${database.sessions.length} already saved on this phone.`,
        confirmLabel: "Replace",
        danger: true,
        onConfirm: apply,
      });
    } catch {
      show("Couldn't read that file");
    }
  }

  function clearSessions() {
    ask({
      title: "Delete all sessions?",
      body: "This removes every charging session on this phone. Settings stay.",
      confirmLabel: "Delete",
      danger: true,
      onConfirm: () => {
        persist({ ...database, sessions: [] });
        show("Sessions deleted");
      },
    });
  }

  function updateSettings(patch: Partial<Settings>) {
    const settings = normalizeSettings({ ...database.settings, ...patch });
    const ids = new Set(settings.vehicles.map((vehicle) => vehicle.id));
    const fallback = ids.has(settings.primaryVehicleId) ? settings.primaryVehicleId : (settings.vehicles[0]?.id ?? "");
    const sessions = fallback
      ? database.sessions.map((session) =>
          session.vehicleId && !ids.has(session.vehicleId) ? { ...session, vehicleId: fallback } : session,
        )
      : database.sessions;
    persist({ sessions, settings });
  }

  function openCharge() {
    if (needsCarSetup(database.settings, database.sessions.length)) {
      setCarSheet({ mode: "add", then: "charge" });
      return;
    }
    setScreen({ name: "form", id: null, back: screen.name === "logs" ? "logs" : "home" });
  }

  function withHome(vehicle: NonNullable<ReturnType<typeof applyCarDraft>>, home: HomeChargingDraft) {
    const parsed = parseHomeChargingDraft(home);
    return { ...vehicle, homeChargingEnabled: parsed.homeChargingEnabled, homeRate: parsed.homeRate };
  }

  function addCar(draft: CarDraft, photo: string | null, home: HomeChargingDraft, then: "home" | "charge") {
    const vehicle = applyCarDraft(
      { id: crypto.randomUUID(), name: "", batteryKwh: database.settings.batteryKwh || 60 },
      draft,
      photo,
    );
    if (!vehicle) return;
    const next = withAddedCar(database.settings, withHome(vehicle, home), database.sessions.length);
    updateSettings({
      vehicles: next.vehicles,
      primaryVehicleId: next.primaryVehicleId,
      legacyVehicleId: next.legacyVehicleId,
      lastVehicleId: next.lastVehicleId,
      batteryKwh: next.batteryKwh,
    });
    setCarSheet(null);
    if (then === "charge") setScreen({ name: "form", id: null, back: "home" });
  }

  function saveCar(draft: CarDraft, photo: string | null, makePrimary: boolean, nickname = "", home?: HomeChargingDraft) {
    if (carSheet?.mode !== "edit") return;
    const current = database.settings.vehicles.find((item) => item.id === carSheet.id);
    if (!current) return;
    const vehicle = applyCarDraft({ ...current, nickname: nickname.trim() || undefined }, draft, photo);
    if (!vehicle) return;
    const trimmed = nickname.trim().slice(0, 40);
    if (trimmed) vehicle.nickname = trimmed;
    else delete vehicle.nickname;
    const saved = home ? withHome(vehicle, home) : vehicle;
    updateSettings({
      vehicles: database.settings.vehicles.map((item) => (item.id === current.id ? saved : item)),
      ...(makePrimary ? { primaryVehicleId: current.id } : {}),
    });
    setCarSheet(null);
  }

  function renamePlace(place: PlaceRow, shortName: string, updateAll: boolean) {
    const current = databaseRef.current;
    const sessions = updateAll
      ? renamePlaceSessions(current.sessions, { location: place.shortName, address: place.address }, shortName, true)
      : current.sessions;
    persist({
      sessions,
      settings: {
        ...current.settings,
        placeAliases: withPlaceAlias(current.settings.placeAliases ?? {}, [place.address, place.shortName], shortName),
      },
    });
  }

  function removeVehicle(id: string) {
    const settings = database.settings;
    const vehicle = settings.vehicles.find((item) => item.id === id);
    if (!vehicle) return;
    const next = settingsAfterCarRemoval(settings, id);
    const nextPrimary = next.vehicles.find((item) => item.id === next.primaryVehicleId) ?? next.vehicles[0] ?? null;
    const count = database.sessions.filter((session) => resolveVehicleId(session, settings) === id).length;
    const apply = () => {
      const fallback = next.primaryVehicleId;
      const sessions = fallback
        ? database.sessions.map((session) =>
            resolveVehicleId(session, settings) === id ? { ...session, vehicleId: fallback } : session,
          )
        : database.sessions.map((session) =>
            resolveVehicleId(session, settings) === id ? { ...session, vehicleId: null } : session,
          );
      persist({ sessions, settings: next });
    };
    if (count === 0) {
      apply();
      return;
    }
    ask({
      title: `Remove ${carDisplayName(vehicle)}?`,
      body: nextPrimary
        ? `${count} ${count === 1 ? "session moves" : "sessions move"} to ${carDisplayName(nextPrimary)}.`
        : `${count} ${count === 1 ? "session stays" : "sessions stay"} on this phone.`,
      confirmLabel: "Remove",
      danger: true,
      onConfirm: apply,
    });
  }

  const editing = screen.name === "form" ? database.sessions.find((session) => session.id === screen.id) ?? null : null;
  const editingCar =
    carSheet?.mode === "edit" ? database.settings.vehicles.find((vehicle) => vehicle.id === carSheet.id) ?? null : null;
  const showTabs = screen.name === "home" && !showOnboarding;

  useEffect(() => {
    if (carSheet?.mode === "edit" && !editingCar) setCarSheet(null);
  }, [carSheet, editingCar]);

  return (
    <div className="shell">
      {showOnboarding && (
        <OnboardingScreen
          onSkip={() => {
            completeOnboarding();
            setScreen({ name: "home" });
          }}
          onAddCar={() => {
            completeOnboarding();
            setScreen({ name: "home" });
            setCarSheet({ mode: "add", then: "home" });
          }}
        />
      )}
      {screen.name === "home" && !showOnboarding && (
        <HomeScreen
          sessions={database.sessions}
          settings={database.settings}
          storageWarning={storageWarning}
          onAdd={openCharge}
          onSample={loadSample}
          onSettings={() => openSettings("home")}
          onSetupCar={() => setCarSheet({ mode: "add", then: "home" })}
          onSelectCar={selectCar}
          onLogs={() => setScreen({ name: "logs" })}
          onHomeCharging={() => {
            const active = primaryVehicle(database.settings);
            if (active) setCarSheet({ mode: "edit", id: active.id });
          }}
          onRenamePlace={renamePlace}
        />
      )}
      {screen.name === "logs" && (
        <LogsScreen
          sessions={database.sessions}
          settings={database.settings}
          onBack={() => setScreen({ name: "home" })}
          onAdd={openCharge}
          onEdit={(id) => setScreen({ name: "form", id, back: "logs" })}
        />
      )}
      {screen.name === "insights" && (
        <InsightsScreen
          sessions={database.sessions}
          settings={database.settings}
          onAdd={openCharge}
          onBack={() => setScreen({ name: "home" })}
          onRenamePlace={renamePlace}
        />
      )}
      {screen.name === "settings" && (
        <SettingsScreen
          settings={database.settings}
          sessionCount={database.sessions.length}
          onChange={updateSettings}
          onRemoveVehicle={removeVehicle}
          onClose={() =>
            setScreen(
              screen.back === "insights" ? { name: "insights" } : screen.back === "logs" ? { name: "logs" } : { name: "home" },
            )
          }
          startAdding={screen.addCar === true}
          onExport={exportCsv}
          onImport={(file) => void importCsv(file)}
          onSample={loadSample}
          onClear={clearSessions}
          appearance={appearance}
          onAppearance={(next) => {
            writeAppearance(next);
            setAppearance(next);
          }}
          nudgeCopy={nudgeSettingsCopy(sessionsForActiveCar(database.sessions, database.settings))}
        />
      )}
      {screen.name === "form" && (
        <SessionForm
          key={screen.id ?? "new"}
          session={screen.id ? editing : null}
          currency={database.settings.currency}
          vehicles={database.settings.vehicles}
          customProviders={database.settings.customProviders}
          placeAliases={database.settings.placeAliases}
          initialVehicleId={defaultVehicleId(database.settings, screen.id ? editing : null)}
          onRememberProvider={rememberProvider}
          onClose={(dirty) => {
            const back = screen.back === "logs" ? { name: "logs" as const } : { name: "home" as const };
            if (!dirty) {
              setScreen(back);
              return;
            }
            ask({
              title: "Discard this session?",
              body: "What you've entered won't be saved.",
              confirmLabel: "Discard",
              danger: true,
              onConfirm: () => setScreen(back),
            });
          }}
          onSave={(session, homeRate, renameAll) => saveSession(session, homeRate, renameAll)}
          onDelete={() => {
            if (screen.id) deleteSession(screen.id);
          }}
        />
      )}

      {showTabs && (
        <TabBar
          onLogs={() => setScreen({ name: "logs" })}
          onAdd={openCharge}
          onInsights={() => setScreen({ name: "insights" })}
        />
      )}

      {toast && (
        <div className={showTabs ? "toast" : "toast low"} role="status">
          {toast}
        </div>
      )}

      {carSheet?.mode === "add" && (
        <AddCarSheet onClose={() => setCarSheet(null)} onAdd={(draft, photo, home) => addCar(draft, photo, home, carSheet.then)} />
      )}
      {carSheet?.mode === "edit" && editingCar && (
        <EditCarSheet
          key={editingCar.id}
          vehicle={editingCar}
          primary={editingCar.id === database.settings.primaryVehicleId}
          canRemove={database.settings.vehicles.length >= 1}
          onClose={() => setCarSheet(null)}
          onSave={saveCar}
          onRemove={() => removeVehicle(editingCar.id)}
        />
      )}

      {confirm && (
        <ConfirmSheet
          title={confirm.title}
          body={confirm.body}
          confirmLabel={confirm.confirmLabel}
          danger={confirm.danger}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
