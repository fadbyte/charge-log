import { Capacitor } from "@capacitor/core";

export const NATIVE_BACKUP_FILE = "charge-log.v1.json";
export const NATIVE_CSV_FILE = "charge-log.csv";

export interface OcrAssetPaths {
  workerPath: string;
  corePath: string;
  langPath: string;
}

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function nativePlatform(): string {
  try {
    return Capacitor.getPlatform();
  } catch {
    return "web";
  }
}

/** Native builds load Tesseract from ./ocr/. Web keeps the CDN + Workbox cache. */
export function usesBundledOcr(mode = import.meta.env.MODE): boolean {
  return mode === "native" || isNativePlatform();
}

export function ocrWorkerOptions(mode = import.meta.env.MODE): OcrAssetPaths | undefined {
  if (!usesBundledOcr(mode)) return undefined;
  return {
    workerPath: "./ocr/worker.min.js",
    corePath: "./ocr",
    langPath: "./ocr",
  };
}

export function canSharePlaces(): boolean {
  if (isNativePlatform()) return true;
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

export function isShareCancel(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? String(error.name) : "";
  const message = "message" in error ? String(error.message).toLowerCase() : "";
  return name === "AbortError" || message.includes("cancel") || message.includes("abort") || message.includes("dismiss");
}

/**
 * Restore the Filesystem backup when localStorage is empty, or when the backup
 * still has sessions after localStorage was wiped.
 */
export function shouldRestoreNativeBackup(localRaw: string | null, backupRaw: string | null): boolean {
  if (!backupRaw) return false;
  if (localRaw == null || localRaw === "") return true;
  try {
    const local = JSON.parse(localRaw) as { sessions?: unknown };
    const backup = JSON.parse(backupRaw) as { sessions?: unknown };
    const localCount = Array.isArray(local.sessions) ? local.sessions.length : 0;
    const backupCount = Array.isArray(backup.sessions) ? backup.sessions.length : 0;
    return localCount === 0 && backupCount > 0;
  } catch {
    return true;
  }
}

export function statusBarStyle(theme: "light" | "dark"): "LIGHT" | "DARK" {
  // Capacitor: LIGHT = dark text on a light bar, DARK = light text on a dark bar.
  return theme === "dark" ? "DARK" : "LIGHT";
}

export function statusBarBackground(theme: "light" | "dark"): "#FFFFFF" | "#000000" {
  return theme === "dark" ? "#000000" : "#FFFFFF";
}

export async function hapticLight(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Haptics are optional. A missing motor must not block the tap.
  }
}

export async function syncStatusBar(theme: "light" | "dark"): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    await StatusBar.setStyle({ style: theme === "dark" ? Style.Dark : Style.Light });
    if (nativePlatform() === "android") {
      try {
        await StatusBar.setBackgroundColor({ color: statusBarBackground(theme) });
      } catch {
        // Android 15+ ignores status bar color under edge-to-edge.
      }
    }
  } catch {
    // Status bar APIs can be missing in a plain WebView preview.
  }
}

export async function hideSplash(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const { SplashScreen } = await import("@capacitor/splash-screen");
    await SplashScreen.hide();
  } catch {
    // Auto-hide still covers launch if the plugin call fails.
  }
}

export async function sharePlace(title: string, text: string, url: string): Promise<void> {
  if (isNativePlatform()) {
    try {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title, text, url });
    } catch (error) {
      if (isShareCancel(error)) return;
    }
    return;
  }
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") return;
  try {
    await navigator.share({ title, text, url });
  } catch (error) {
    if (isShareCancel(error)) return;
  }
}

export async function copyText(text: string): Promise<boolean> {
  if (isNativePlatform()) {
    try {
      const { Clipboard } = await import("@capacitor/clipboard");
      await Clipboard.write({ string: text });
      await hapticLight();
      return true;
    } catch {
      // Fall through to the web clipboard path.
    }
  }
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the textarea path.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "0";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    const wrote = document.execCommand("copy");
    area.remove();
    return wrote;
  } catch {
    return false;
  }
}

export async function openExternal(url: string): Promise<void> {
  if (isNativePlatform()) {
    try {
      const { Browser } = await import("@capacitor/browser");
      await Browser.open({ url });
      return;
    } catch {
      // Fall through to window.open.
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function exportCsvFile(csv: string, filename = NATIVE_CSV_FILE): Promise<void> {
  if (isNativePlatform()) {
    const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    await Filesystem.writeFile({
      path: filename,
      data: csv,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    const { uri } = await Filesystem.getUri({ path: filename, directory: Directory.Cache });
    try {
      await Share.share({ title: "Charge Log", text: filename, url: uri, files: [uri] });
    } catch (error) {
      if (isShareCancel(error)) return;
      throw error;
    }
    return;
  }
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function mirrorNativeBackup(raw: string): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
    await Filesystem.writeFile({
      path: NATIVE_BACKUP_FILE,
      data: raw,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
    });
  } catch {
    // localStorage remains the fast cache if the backup write fails.
  }
}

export async function readNativeBackup(): Promise<string | null> {
  if (!isNativePlatform()) return null;
  try {
    const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
    const result = await Filesystem.readFile({
      path: NATIVE_BACKUP_FILE,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
    });
    return typeof result.data === "string" ? result.data : null;
  } catch {
    return null;
  }
}
