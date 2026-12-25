import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canSharePlaces,
  copyText,
  exportCsvFile,
  hapticLight,
  isNativePlatform,
  isShareCancel,
  ocrWorkerOptions,
  openExternal,
  sharePlace,
  shouldRestoreNativeBackup,
  statusBarBackground,
  statusBarStyle,
  usesBundledOcr,
} from "./native";
import { hydrateNativeDatabase, loadDatabase, saveDatabase } from "./storage";

const sessionBackup = JSON.stringify({
  sessions: [
    {
      id: "saved-1",
      provider: "tesla",
      location: "City Square Mall",
      startedAt: "2026-12-08T10:00:00+08:00",
      kwh: 10,
      cost: 6.8,
    },
  ],
  settings: { batteryKwh: 75, currency: "SGD", petrolMonthly: null },
});

describe("native platform helpers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("treats Vitest and the web app as a non-native shell", () => {
    expect(isNativePlatform()).toBe(false);
    expect(usesBundledOcr("production")).toBe(false);
    expect(ocrWorkerOptions("production")).toBeUndefined();
  });

  it("points native OCR at the bundled ./ocr files", () => {
    expect(usesBundledOcr("native")).toBe(true);
    expect(ocrWorkerOptions("native")).toEqual({
      workerPath: "./ocr/worker.min.js",
      corePath: "./ocr",
      langPath: "./ocr",
    });
  });

  it("maps Light and Dark appearance onto status bar style and color", () => {
    expect(statusBarStyle("light")).toBe("LIGHT");
    expect(statusBarStyle("dark")).toBe("DARK");
    expect(statusBarBackground("light")).toBe("#FFFFFF");
    expect(statusBarBackground("dark")).toBe("#000000");
  });

  it("offers Share location when the Web Share API exists", () => {
    vi.stubGlobal("navigator", { share: async () => undefined });
    expect(canSharePlaces()).toBe(true);
    vi.stubGlobal("navigator", {});
    expect(canSharePlaces()).toBe(false);
  });

  it("treats a cancelled share sheet as a quiet no-op", () => {
    expect(isShareCancel({ name: "AbortError" })).toBe(true);
    expect(isShareCancel({ message: "Share canceled" })).toBe(true);
    expect(isShareCancel(new Error("network"))).toBe(false);
  });
});

describe("native backup hydration", () => {
  it("restores when localStorage is empty", () => {
    expect(shouldRestoreNativeBackup(null, sessionBackup)).toBe(true);
    expect(shouldRestoreNativeBackup("", sessionBackup)).toBe(true);
    expect(shouldRestoreNativeBackup(null, null)).toBe(false);
  });

  it("restores when Filesystem still has sessions and localStorage has none", () => {
    const emptyLocal = JSON.stringify({ sessions: [], settings: { currency: "SGD" } });
    expect(shouldRestoreNativeBackup(emptyLocal, sessionBackup)).toBe(true);
    expect(shouldRestoreNativeBackup(sessionBackup, sessionBackup)).toBe(false);
  });
});

describe("web fallbacks for share, clipboard, maps, haptics, and CSV", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("does not invoke haptics on the web", async () => {
    await expect(hapticLight()).resolves.toBeUndefined();
  });

  it("shares through navigator.share on the web and swallows cancel", async () => {
    const share = vi.fn(async () => {
      throw Object.assign(new Error("Share canceled"), { name: "AbortError" });
    });
    vi.stubGlobal("navigator", { share });
    await expect(sharePlace("Westgate", "3 Gateway Drive", "https://maps.example")).resolves.toBeUndefined();
    expect(share).toHaveBeenCalledWith({
      title: "Westgate",
      text: "3 Gateway Drive",
      url: "https://maps.example",
    });
  });

  it("copies with the web clipboard", async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await expect(copyText("180 Kitchener Rd")).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith("180 Kitchener Rd");
  });

  it("opens maps in a new browser tab on the web", async () => {
    const open = vi.fn();
    vi.stubGlobal("window", { open });
    await openExternal("https://www.google.com/maps/dir/?api=1&destination=Westgate");
    expect(open).toHaveBeenCalledWith(
      "https://www.google.com/maps/dir/?api=1&destination=Westgate",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("downloads a CSV blob on the web", async () => {
    const click = vi.fn();
    const link = { href: "", download: "", click, remove: vi.fn() };
    const createObjectURL = vi.fn(() => "blob:csv");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    vi.stubGlobal("document", {
      createElement: () => link,
      body: { appendChild: vi.fn() },
    });
    vi.stubGlobal("Blob", class {
      parts: unknown;
      constructor(parts: unknown) {
        this.parts = parts;
      }
    });
    await exportCsvFile("id,cost\n", "charge-log.csv");
    expect(link.download).toBe("charge-log.csv");
    expect(click).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:csv");
  });
});

describe("native plugin paths", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.resetModules();
    vi.doUnmock("@capacitor/core");
    vi.doUnmock("@capacitor/share");
    vi.doUnmock("@capacitor/clipboard");
    vi.doUnmock("@capacitor/browser");
    vi.doUnmock("@capacitor/haptics");
    vi.doUnmock("@capacitor/filesystem");
  });

  async function loadNative() {
    vi.resetModules();
    vi.doMock("@capacitor/core", () => ({
      Capacitor: {
        isNativePlatform: () => true,
        getPlatform: () => "ios",
      },
    }));
    return import("./native");
  }

  it("uses Capacitor Share, Clipboard, Browser, and Haptics on native", async () => {
    const share = vi.fn(async () => undefined);
    const write = vi.fn(async () => undefined);
    const open = vi.fn(async () => undefined);
    const impact = vi.fn(async () => undefined);
    vi.doMock("@capacitor/share", () => ({ Share: { share } }));
    vi.doMock("@capacitor/clipboard", () => ({ Clipboard: { write } }));
    vi.doMock("@capacitor/browser", () => ({ Browser: { open } }));
    vi.doMock("@capacitor/haptics", () => ({
      Haptics: { impact },
      ImpactStyle: { Light: "LIGHT" },
    }));
    const native = await loadNative();
    expect(native.isNativePlatform()).toBe(true);
    expect(native.canSharePlaces()).toBe(true);
    await native.sharePlace("Westgate", "3 Gateway Drive", "https://maps.example");
    expect(share).toHaveBeenCalledWith({
      title: "Westgate",
      text: "3 Gateway Drive",
      url: "https://maps.example",
    });
    await expect(native.copyText("3 Gateway Drive")).resolves.toBe(true);
    expect(write).toHaveBeenCalledWith({ string: "3 Gateway Drive" });
    expect(impact).toHaveBeenCalled();
    await native.openExternal("https://maps.example");
    expect(open).toHaveBeenCalledWith({ url: "https://maps.example" });
    await native.hapticLight();
    expect(impact).toHaveBeenCalledTimes(2);
  });

  it("swallows a cancelled native share", async () => {
    vi.doMock("@capacitor/share", () => ({
      Share: {
        share: async () => {
          throw new Error("Share canceled");
        },
      },
    }));
    const native = await loadNative();
    await expect(native.sharePlace("A", "B", "https://maps.example")).resolves.toBeUndefined();
  });

  it("writes CSV to Cache and opens the native share sheet", async () => {
    const writeFile = vi.fn(async () => ({ uri: "file:///cache/charge-log.csv" }));
    const getUri = vi.fn(async () => ({ uri: "file:///cache/charge-log.csv" }));
    const share = vi.fn(async () => undefined);
    vi.doMock("@capacitor/filesystem", () => ({
      Filesystem: { writeFile, getUri, readFile: vi.fn() },
      Directory: { Cache: "CACHE", Documents: "DOCUMENTS" },
      Encoding: { UTF8: "utf8" },
    }));
    vi.doMock("@capacitor/share", () => ({ Share: { share } }));
    const native = await loadNative();
    await native.exportCsvFile("id,cost\n1,2\n");
    expect(writeFile).toHaveBeenCalledWith({
      path: "charge-log.csv",
      data: "id,cost\n1,2\n",
      directory: "CACHE",
      encoding: "utf8",
    });
    expect(share).toHaveBeenCalledWith({
      title: "Charge Log",
      text: "charge-log.csv",
      url: "file:///cache/charge-log.csv",
      files: ["file:///cache/charge-log.csv"],
    });
  });

  it("mirrors saves to Documents and hydrates when localStorage is empty", async () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
    const files = new Map<string, string>();
    vi.doMock("@capacitor/filesystem", () => ({
      Filesystem: {
        writeFile: async ({ path, data }: { path: string; data: string }) => {
          files.set(path, data);
          return { uri: `file:///docs/${path}` };
        },
        readFile: async ({ path }: { path: string }) => {
          const data = files.get(path);
          if (data == null) throw new Error("missing");
          return { data };
        },
        getUri: async () => ({ uri: "file:///docs" }),
      },
      Directory: { Cache: "CACHE", Documents: "DOCUMENTS" },
      Encoding: { UTF8: "utf8" },
    }));
    vi.resetModules();
    vi.doMock("@capacitor/core", () => ({
      Capacitor: { isNativePlatform: () => true, getPlatform: () => "ios" },
    }));
    const storage = await import("./storage");
    const database = storage.databaseFromUnknown(JSON.parse(sessionBackup) as unknown);
    storage.saveDatabase(database);
    await vi.waitFor(() => {
      expect(files.get("charge-log.v1.json")).toBeTruthy();
    });
    store.clear();
    const restored = await storage.hydrateNativeDatabase();
    expect(restored?.sessions).toHaveLength(1);
    expect(restored?.sessions[0].cost).toBe(6.8);
    expect(store.get("charge-log.v1")).toBeTruthy();
  });
});

describe("web storage stays on localStorage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not hydrate from Filesystem on the web", async () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
    expect(await hydrateNativeDatabase()).toBeNull();
    saveDatabase(loadDatabase());
    expect(store.get("charge-log.v1")).toBeTruthy();
  });
});
