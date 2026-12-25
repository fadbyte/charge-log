import { carMakeModel } from "./vehicles";
import type { Vehicle } from "./types";

export const MODEL_Y_DARK = "cars/model-y-dark.webp";
export const MODEL_Y_LIGHT = "cars/model-y-light.webp";

/** Top Singapore EVs with studio renders at `cars/<slug>-${theme}.webp`. */
export const STUDIO_RENDER_CARS = [
  { brand: "Tesla", model: "Model Y", slug: "model-y" },
  { brand: "BYD", model: "Sealion 6", slug: "byd-sealion-6" },
  { brand: "BYD", model: "Sealion 7", slug: "byd-sealion-7" },
  { brand: "BYD", model: "Atto 3", slug: "byd-atto-3" },
  { brand: "BYD", model: "Seal", slug: "byd-seal" },
  { brand: "BYD", model: "Dolphin", slug: "byd-dolphin" },
  { brand: "BYD", model: "M6", slug: "byd-m6" },
  { brand: "Tesla", model: "Model 3", slug: "tesla-model-3" },
  { brand: "MG", model: "MG4", slug: "mg-mg4" },
  { brand: "MG", model: "ZS EV", slug: "mg-zs-ev" },
  { brand: "Hyundai", model: "Ioniq 5", slug: "hyundai-ioniq-5" },
  { brand: "Hyundai", model: "Kona Electric", slug: "hyundai-kona-ev" },
  { brand: "Kia", model: "EV6", slug: "kia-ev6" },
  { brand: "AION", model: "Y Plus", slug: "aion-y-plus" },
  { brand: "Volvo", model: "EX30", slug: "volvo-ex30" },
] as const;

export type StudioRenderSlug = (typeof STUDIO_RENDER_CARS)[number]["slug"];

export const SILHOUETTE_IDS = ["generic"] as const;

export type SilhouetteId = (typeof SILHOUETTE_IDS)[number];

export type CarVisual =
  | { kind: "photo"; src: string }
  | { kind: "render"; src: string; theme: "light" | "dark"; slug: StudioRenderSlug }
  | { kind: "silhouette"; id: SilhouetteId };

const SLUG_BY_KEY: Readonly<Record<string, StudioRenderSlug>> = Object.fromEntries(
  STUDIO_RENDER_CARS.map((car) => [`${car.brand.toLowerCase()}|${car.model.toLowerCase()}`, car.slug]),
);

const NAME_ALIASES: Readonly<Record<string, string>> = {
  "tesla model y": "tesla|model y",
  "model y": "tesla|model y",
  "tesla model 3": "tesla|model 3",
  "model 3": "tesla|model 3",
  "byd sealion 6": "byd|sealion 6",
  "sealion 6": "byd|sealion 6",
  "byd sealion 7": "byd|sealion 7",
  "sealion 7": "byd|sealion 7",
  "byd atto 3": "byd|atto 3",
  "atto 3": "byd|atto 3",
  "byd seal": "byd|seal",
  seal: "byd|seal",
  "byd dolphin": "byd|dolphin",
  dolphin: "byd|dolphin",
  "byd m6": "byd|m6",
  m6: "byd|m6",
  mg4: "mg|mg4",
  "mg mg4": "mg|mg4",
  "mg zs ev": "mg|zs ev",
  "zs ev": "mg|zs ev",
  "hyundai ioniq 5": "hyundai|ioniq 5",
  "ioniq 5": "hyundai|ioniq 5",
  "hyundai kona electric": "hyundai|kona electric",
  "kona electric": "hyundai|kona electric",
  "kia ev6": "kia|ev6",
  ev6: "kia|ev6",
  "aion y plus": "aion|y plus",
  "y plus": "aion|y plus",
  "volvo ex30": "volvo|ex30",
  ex30: "volvo|ex30",
};

function catalogKey(vehicle: Vehicle | null | undefined): string {
  if (!vehicle) return "";
  const brand = (vehicle.brand ?? "").trim().toLowerCase();
  const model = (vehicle.model ?? "").trim().toLowerCase();
  if (brand && model) return `${brand}|${model}`;
  const makeModel = carMakeModel(vehicle).toLowerCase();
  return NAME_ALIASES[makeModel] ?? (brand && model ? `${brand}|${model}` : "");
}

export function studioRenderSrc(
  slug: StudioRenderSlug,
  theme: "light" | "dark",
  baseUrl = import.meta.env.BASE_URL,
): string {
  return `${baseUrl}cars/${slug}-${theme}.webp`;
}

export function modelYRenderSrc(theme: "light" | "dark", baseUrl = import.meta.env.BASE_URL): string {
  return studioRenderSrc("model-y", theme, baseUrl);
}

/** Photo override, then a studio render for a listed SG EV, then the generic EV silhouette. */
export function resolveCarVisual(
  vehicle: Vehicle | null | undefined,
  theme: "light" | "dark",
  baseUrl = import.meta.env.BASE_URL,
): CarVisual {
  const photo = vehicle?.photoDataUrl?.trim();
  if (photo) return { kind: "photo", src: photo };
  const slug = SLUG_BY_KEY[catalogKey(vehicle)];
  if (slug) return { kind: "render", src: studioRenderSrc(slug, theme, baseUrl), theme, slug };
  return { kind: "silhouette", id: "generic" };
}
