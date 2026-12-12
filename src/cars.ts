import type { Vehicle } from "./types";

/** Catalog chip that reveals a free-text brand or model. */
export const OTHER_CHOICE = "Other…";

export interface CarCatalogBrand {
  name: string;
  models: readonly string[];
}

export const CAR_CATALOG: readonly CarCatalogBrand[] = [
  { name: "Tesla", models: ["Model Y", "Model 3", "Model S", "Model X"] },
  { name: "BYD", models: ["Atto 3", "Seal", "Dolphin", "M6", "Sealion 7"] },
  { name: "Hyundai", models: ["Ioniq 5", "Ioniq 6", "Kona Electric"] },
  { name: "Kia", models: ["EV6", "EV9", "Niro EV", "EV5"] },
  { name: "MG", models: ["MG4", "ZS EV", "MG5"] },
  { name: "BMW", models: ["iX1", "iX3", "i4", "i5", "iX"] },
  { name: "Mercedes", models: ["EQA", "EQB", "EQE", "EQS"] },
  { name: "Volvo", models: ["EX30", "XC40 Recharge", "EX40", "C40"] },
  { name: "Polestar", models: ["Polestar 2", "Polestar 3", "Polestar 4"] },
];

export interface CarDraft {
  /** Catalog brand, `Other…`, or "" when unset. */
  brandChoice: string;
  customBrand: string;
  /** Catalog model, `Other…`, or "" when unset. */
  modelChoice: string;
  customModel: string;
}

export const EMPTY_CAR_DRAFT: CarDraft = {
  brandChoice: "",
  customBrand: "",
  modelChoice: "",
  customModel: "",
};

export function catalogBrandNames(): string[] {
  return CAR_CATALOG.map((brand) => brand.name);
}

export function catalogModels(brandChoice: string): readonly string[] {
  return CAR_CATALOG.find((brand) => brand.name === brandChoice)?.models ?? [];
}

export function isCatalogBrand(choice: string): boolean {
  return CAR_CATALOG.some((brand) => brand.name === choice);
}

export function resolvedBrand(draft: CarDraft): string {
  if (draft.brandChoice === OTHER_CHOICE) return draft.customBrand.trim();
  return draft.brandChoice.trim();
}

export function resolvedModel(draft: CarDraft): string {
  if (draft.brandChoice === OTHER_CHOICE || draft.modelChoice === OTHER_CHOICE) return draft.customModel.trim();
  return draft.modelChoice.trim();
}

/**
 * Display name stored on the car. A model that already begins with the brand
 * ("Polestar 2", "MG4") is not repeated.
 */
export function composeCarName(brand: string, model: string): string {
  const b = brand.trim();
  const m = model.trim();
  if (!b && !m) return "";
  if (!m) return b.slice(0, 40);
  if (!b) return m.slice(0, 40);
  if (m.toLowerCase().startsWith(b.toLowerCase())) return m.slice(0, 40);
  return `${b} ${m}`.slice(0, 40);
}

export function carNameFromDraft(draft: CarDraft): string {
  return composeCarName(resolvedBrand(draft), resolvedModel(draft));
}

export function canSaveCar(draft: CarDraft): boolean {
  return carNameFromDraft(draft).length > 0;
}

export function addCarLabel(draft: CarDraft): string {
  const name = carNameFromDraft(draft);
  return name ? `Add ${name}` : "Add a car";
}

export function brandLabel(draft: CarDraft): string {
  if (draft.brandChoice === OTHER_CHOICE) return draft.customBrand.trim();
  return draft.brandChoice.trim();
}

export function modelLabel(draft: CarDraft): string {
  if (draft.brandChoice === OTHER_CHOICE || draft.modelChoice === OTHER_CHOICE) return draft.customModel.trim();
  return draft.modelChoice.trim();
}

export function selectBrand(draft: CarDraft, choice: string): CarDraft {
  if (choice === draft.brandChoice) return draft;
  return {
    brandChoice: choice,
    customBrand: choice === OTHER_CHOICE ? draft.customBrand : "",
    modelChoice: "",
    customModel: "",
  };
}

export function selectModel(draft: CarDraft, choice: string): CarDraft {
  return {
    ...draft,
    modelChoice: choice,
    customModel: choice === OTHER_CHOICE ? draft.customModel : "",
  };
}

/** Build the stored car from a draft. Photo is omitted when cleared. Pack size is left untouched. */
export function applyCarDraft(vehicle: Vehicle, draft: CarDraft, photo: string | null): Vehicle | null {
  const name = carNameFromDraft(draft);
  if (!name) return null;
  const brand = resolvedBrand(draft);
  const model = resolvedModel(draft);
  const next: Vehicle = { id: vehicle.id, name, batteryKwh: vehicle.batteryKwh };
  if (brand) next.brand = brand;
  if (model) next.model = model;
  if (photo) next.photoDataUrl = photo;
  return next;
}

export function draftFromVehicle(vehicle: { name: string; brand?: string; model?: string }): CarDraft {
  const brand = vehicle.brand?.trim() ?? "";
  const model = vehicle.model?.trim() ?? "";
  if (brand || model) return draftFromParts(brand, model);
  return draftFromName(vehicle.name);
}

function draftFromParts(brand: string, model: string): CarDraft {
  const known = CAR_CATALOG.find((item) => item.name.toLowerCase() === brand.toLowerCase());
  if (!known) {
    return {
      brandChoice: brand ? OTHER_CHOICE : "",
      customBrand: brand,
      modelChoice: model ? OTHER_CHOICE : "",
      customModel: model,
    };
  }
  const knownModel = known.models.find((item) => item.toLowerCase() === model.toLowerCase());
  if (knownModel) {
    return { brandChoice: known.name, customBrand: "", modelChoice: knownModel, customModel: "" };
  }
  if (!model) return { brandChoice: known.name, customBrand: "", modelChoice: "", customModel: "" };
  return { brandChoice: known.name, customBrand: "", modelChoice: OTHER_CHOICE, customModel: model };
}

function draftFromName(name: string): CarDraft {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed) return { ...EMPTY_CAR_DRAFT };
  for (const brand of CAR_CATALOG) {
    const model = brand.models.find((item) => item.toLowerCase() === trimmed.toLowerCase());
    if (model) return { brandChoice: brand.name, customBrand: "", modelChoice: model, customModel: "" };
  }
  const brands = [...CAR_CATALOG].sort((a, b) => b.name.length - a.name.length);
  for (const brand of brands) {
    const lower = trimmed.toLowerCase();
    const prefix = brand.name.toLowerCase();
    if (lower === prefix) {
      return { brandChoice: brand.name, customBrand: "", modelChoice: "", customModel: "" };
    }
    if (lower.startsWith(`${prefix} `)) {
      const rest = trimmed.slice(brand.name.length).trim();
      const model = brand.models.find((item) => item.toLowerCase() === rest.toLowerCase());
      if (model) return { brandChoice: brand.name, customBrand: "", modelChoice: model, customModel: "" };
      return { brandChoice: brand.name, customBrand: "", modelChoice: OTHER_CHOICE, customModel: rest };
    }
  }
  const space = trimmed.indexOf(" ");
  if (space > 0) {
    return {
      brandChoice: OTHER_CHOICE,
      customBrand: trimmed.slice(0, space),
      modelChoice: OTHER_CHOICE,
      customModel: trimmed.slice(space + 1).trim(),
    };
  }
  return { brandChoice: "", customBrand: "", modelChoice: OTHER_CHOICE, customModel: trimmed };
}
