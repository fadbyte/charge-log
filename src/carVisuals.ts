import { carMakeModel } from "./vehicles";
import type { Vehicle } from "./types";

export const MODEL_Y_DARK = "cars/model-y-dark.webp";
export const MODEL_Y_LIGHT = "cars/model-y-light.webp";

export const SILHOUETTE_IDS = [
  "tesla-model-3",
  "byd-atto-3",
  "byd-seal",
  "byd-dolphin",
  "byd-m6",
  "hyundai-ioniq-5",
  "hyundai-ioniq-6",
  "mg-mg4",
  "kia-ev6",
  "generic",
] as const;

export type SilhouetteId = (typeof SILHOUETTE_IDS)[number];

export type CarVisual =
  | { kind: "photo"; src: string }
  | { kind: "render"; src: string; theme: "light" | "dark" }
  | { kind: "silhouette"; id: SilhouetteId };

const SILHOUETTE_BY_KEY: Readonly<Record<string, SilhouetteId>> = {
  "tesla|model 3": "tesla-model-3",
  "byd|atto 3": "byd-atto-3",
  "byd|seal": "byd-seal",
  "byd|dolphin": "byd-dolphin",
  "byd|m6": "byd-m6",
  "hyundai|ioniq 5": "hyundai-ioniq-5",
  "hyundai|ioniq 6": "hyundai-ioniq-6",
  "mg|mg4": "mg-mg4",
  "kia|ev6": "kia-ev6",
};

function catalogKey(vehicle: Vehicle | null | undefined): string {
  if (!vehicle) return "";
  const brand = (vehicle.brand ?? "").trim().toLowerCase();
  const model = (vehicle.model ?? "").trim().toLowerCase();
  if (brand && model) return `${brand}|${model}`;
  const makeModel = carMakeModel(vehicle).toLowerCase();
  if (makeModel === "tesla model y" || makeModel === "model y") return "tesla|model y";
  if (makeModel === "tesla model 3" || makeModel === "model 3") return "tesla|model 3";
  if (makeModel === "byd atto 3" || makeModel === "atto 3") return "byd|atto 3";
  if (makeModel === "byd seal" || makeModel === "seal") return "byd|seal";
  if (makeModel === "byd dolphin" || makeModel === "dolphin") return "byd|dolphin";
  if (makeModel === "byd m6" || makeModel === "m6") return "byd|m6";
  if (makeModel === "hyundai ioniq 5" || makeModel === "ioniq 5") return "hyundai|ioniq 5";
  if (makeModel === "hyundai ioniq 6" || makeModel === "ioniq 6") return "hyundai|ioniq 6";
  if (makeModel === "mg4" || makeModel === "mg mg4") return "mg|mg4";
  if (makeModel === "kia ev6" || makeModel === "ev6") return "kia|ev6";
  return brand && model ? `${brand}|${model}` : "";
}

export function modelYRenderSrc(theme: "light" | "dark", baseUrl = import.meta.env.BASE_URL): string {
  const file = theme === "dark" ? MODEL_Y_DARK : MODEL_Y_LIGHT;
  return `${baseUrl}${file}`;
}

/** Photo override, then Model Y studio render, then a bundled silhouette, then the generic EV. */
export function resolveCarVisual(
  vehicle: Vehicle | null | undefined,
  theme: "light" | "dark",
  baseUrl = import.meta.env.BASE_URL,
): CarVisual {
  const photo = vehicle?.photoDataUrl?.trim();
  if (photo) return { kind: "photo", src: photo };
  const key = catalogKey(vehicle);
  if (key === "tesla|model y") return { kind: "render", src: modelYRenderSrc(theme, baseUrl), theme };
  const silhouette = SILHOUETTE_BY_KEY[key];
  if (silhouette) return { kind: "silhouette", id: silhouette };
  return { kind: "silhouette", id: "generic" };
}
