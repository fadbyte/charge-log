import { useEffect, useState } from "react";
import { ConfirmSheet } from "./components/ConfirmSheet";
import { HomeScreen } from "./components/HomeScreen";
import { InsightsScreen } from "./components/InsightsScreen";
import { SessionForm } from "./components/SessionForm";
import { SettingsScreen } from "./components/SettingsScreen";
import { TabBar } from "./components/TabBar";
import { importCsv as readCsv, toCsv } from "./csv";
import { formatMoney } from "./format";
import { sampleSessions } from "./sample";
import { isPersistent, loadDatabase, normalizeSettings, saveDatabase } from "./storage";
import { buildInsights, missingHint } from "./stats";
import { providerById, type Database, type Session, type Settings } from "./types";
import { defaultVehicleId, primaryAfterRemoval, resolveVehicleId } from "./vehicles";

type Screen =
  | { name: "home" }
  | { name: "insights" }
  | { name: "settings"; back: "home" | "insights" }
  | { name: "form"; id: string | null };

interface ConfirmState {
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
}

export default function App() {
  const [database, setDatabase] = useState<Database>(() => loadDatabase());
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const [toast, setToast] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const storageWarning = !isPersistent();

  useEffect(() => {
    const titles: Record<Screen["name"], string> = {
      home: "Charge Log",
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
    setDatabase(next);
    saveDatabase(next);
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

  function openSettings(back: "home" | "insights") {
    setScreen({ name: "settings", back });
  }

  function saveSession(session: Session) {
    const exists = database.sessions.some((item) => item.id === session.id);
    const sessions = exists
      ? database.sessions.map((item) => (item.id === session.id ? session : item))
      : [...database.sessions, session];
    const settings = session.vehicleId ? { ...database.settings, lastVehicleId: session.vehicleId } : database.settings;
    persist({ ...database, sessions, settings });
    setScreen({ name: "home" });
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
        setScreen({ name: "home" });
        show("Session deleted");
      },
    });
  }

  function loadSample() {
    const run = () => {
      persist({ ...database, sessions: sampleSessions() });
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
    const blob = new Blob([toCsv(database.sessions, database.settings.vehicles)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "charge-log.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function importCsv(file: File) {
    try {
      const text = await file.text();
      const imported = readCsv(text, database.settings.vehicles);
      const sessions = imported.sessions;
      const settings = normalizeSettings({ ...database.settings, vehicles: imported.vehicles });
      if (sessions.length === 0) {
        show("No sessions found in that file");
        return;
      }
      const apply = () => {
        persist({ sessions, settings });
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
    const fallback = ids.has(settings.primaryVehicleId) ? settings.primaryVehicleId : settings.vehicles[0].id;
    const sessions = database.sessions.map((session) =>
      session.vehicleId && !ids.has(session.vehicleId) ? { ...session, vehicleId: fallback } : session,
    );
    persist({ sessions, settings });
  }

  function removeVehicle(id: string) {
    const settings = database.settings;
    const vehicle = settings.vehicles.find((item) => item.id === id);
    if (!vehicle || settings.vehicles.length < 2) return;
    const remaining = settings.vehicles.filter((item) => item.id !== id);
    const primaryVehicleId = primaryAfterRemoval(settings.vehicles, id, settings.primaryVehicleId);
    const legacyVehicleId = settings.legacyVehicleId === id ? primaryVehicleId : settings.legacyVehicleId;
    const nextPrimary = remaining.find((item) => item.id === primaryVehicleId) ?? remaining[0];
    const count = database.sessions.filter((session) => resolveVehicleId(session, settings) === id).length;
    const apply = () => updateSettings({ vehicles: remaining, primaryVehicleId, legacyVehicleId });
    if (count === 0) {
      apply();
      return;
    }
    ask({
      title: `Remove ${vehicle.name}?`,
      body: `${count} ${count === 1 ? "session moves" : "sessions move"} to ${nextPrimary.name}.`,
      confirmLabel: "Remove",
      danger: true,
      onConfirm: apply,
    });
  }

  const insights = buildInsights(database.sessions, database.settings);
  const hint = missingHint(database.sessions, database.settings, insights);
  const editing = screen.name === "form" ? database.sessions.find((session) => session.id === screen.id) ?? null : null;
  const showTabs = screen.name !== "form";

  return (
    <div className="shell">
      {screen.name === "home" && (
        <HomeScreen
          sessions={database.sessions}
          settings={database.settings}
          storageWarning={storageWarning}
          onEdit={(id) => setScreen({ name: "form", id })}
          onAdd={() => setScreen({ name: "form", id: null })}
          onSample={loadSample}
          onSettings={() => openSettings("home")}
        />
      )}
      {screen.name === "insights" && (
        <InsightsScreen cards={insights} hint={hint} onSettings={() => openSettings("insights")} />
      )}
      {screen.name === "settings" && (
        <SettingsScreen
          settings={database.settings}
          sessionCount={database.sessions.length}
          onChange={updateSettings}
          onRemoveVehicle={removeVehicle}
          onClose={() => setScreen(screen.back === "insights" ? { name: "insights" } : { name: "home" })}
          onExport={exportCsv}
          onImport={(file) => void importCsv(file)}
          onSample={loadSample}
          onClear={clearSessions}
        />
      )}
      {screen.name === "form" && (
        <SessionForm
          key={screen.id ?? "new"}
          session={screen.id ? editing : null}
          currency={database.settings.currency}
          vehicles={database.settings.vehicles}
          initialVehicleId={defaultVehicleId(database.settings, screen.id ? editing : null)}
          onClose={(dirty) => {
            if (!dirty) {
              setScreen({ name: "home" });
              return;
            }
            ask({
              title: "Discard this session?",
              body: "What you've entered won't be saved.",
              confirmLabel: "Discard",
              danger: true,
              onConfirm: () => setScreen({ name: "home" }),
            });
          }}
          onSave={saveSession}
          onDelete={() => {
            if (screen.id) deleteSession(screen.id);
          }}
        />
      )}

      {showTabs && (
        <TabBar
          active={screen.name === "home" || screen.name === "insights" ? screen.name : null}
          onHome={() => setScreen({ name: "home" })}
          onAdd={() => setScreen({ name: "form", id: null })}
          onInsights={() => setScreen({ name: "insights" })}
        />
      )}

      {toast && (
        <div className={showTabs ? "toast" : "toast low"} role="status">
          {toast}
        </div>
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
