import type { Vehicle } from "./types";

/** Catalog chip that reveals a free-text brand or model. */
export const OTHER_CHOICE = "Other…";

export interface CarCatalogBrand {
  name: string;
  models: readonly string[];
}

export const CAR_CATALOG: readonly CarCatalogBrand[] = [
  { name: "Tesla", models: ["Model Y", "Model 3", "Model S", "Model X"] },
  { name: "BYD", models: ["Atto 3", "Seal", "Dolphin", "M6", "Sealion 7", "e6", "Sealion 6"] },
  { name: "AION", models: ["Y Plus", "ES", "V", "Hyptec HT"] },
  { name: "Xpeng", models: ["G6", "G9", "X9"] },
  { name: "Zeekr", models: ["X", "009", "7X"] },
  { name: "Hyundai", models: ["Ioniq 5", "Ioniq 6", "Kona Electric"] },
  { name: "Kia", models: ["EV6", "EV9", "EV5", "Niro EV"] },
  { name: "MG", models: ["MG4", "ZS EV", "MGS5 EV", "Cyberster", "MG5"] },
  { name: "BMW", models: ["iX1", "iX2", "iX3", "i4", "i5", "i7", "iX"] },
  { name: "Mercedes-Benz", models: ["EQA", "EQB", "EQE", "EQE SUV", "EQS", "EQS SUV", "G 580 EQ"] },
  { name: "Volvo", models: ["EX30", "EX40", "EC40", "EX90", "XC40 Recharge", "C40 Recharge"] },
  { name: "Polestar", models: ["Polestar 2", "Polestar 3", "Polestar 4"] },
  { name: "Ora", models: ["Good Cat", "07"] },
  { name: "Smart", models: ["#1", "#3", "#5"] },
  { name: "Omoda", models: ["E5"] },
  { name: "Jaecoo", models: ["J6"] },
  { name: "Deepal", models: ["S07"] },
  { name: "Dongfeng", models: ["Box"] },
  { name: "Leapmotor", models: ["C10", "T03"] },
  { name: "Neta", models: ["X", "V-II"] },
  { name: "Seres", models: ["3"] },
  { name: "Chery", models: ["EQ7"] },
  { name: "Geely", models: ["EX5"] },
  { name: "Audi", models: ["Q4 e-tron", "Q6 e-tron", "Q8 e-tron", "e-tron GT", "A6 e-tron"] },
  { name: "Porsche", models: ["Taycan", "Macan Electric"] },
  { name: "Mini", models: ["Cooper Electric", "Aceman", "Countryman Electric"] },
  { name: "Nissan", models: ["Leaf", "Ariya"] },
  { name: "Lexus", models: ["RZ", "UX 300e"] },
  { name: "Toyota", models: ["bZ4X"] },
  { name: "Subaru", models: ["Solterra"] },
  { name: "Peugeot", models: ["e-2008", "e-208", "e-3008"] },
  { name: "Renault", models: ["Megane E-Tech", "Scenic E-Tech"] },
  { name: "Volkswagen", models: ["ID.4", "ID.5", "ID. Buzz"] },
  { name: "Lotus", models: ["Eletre", "Emeya"] },
  { name: "Rolls-Royce", models: ["Spectre"] },
  { name: "Maxus", models: ["MIFA 9", "MIFA 7", "eDeliver 3"] },
];

/** Cars saved before the catalog used Mercedes-Benz. */
const LEGACY_BRANDS: Readonly<Record<string, string>> = {
  mercedes: "Mercedes-Benz",
};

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

export interface BrandMatch {
  name: string;
  modelCount: number;
  matchStart: number;
  matchEnd: number;
}

/** Prefix matches first (catalog order), then substring matches. */
export function searchBrands(query: string): BrandMatch[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const prefix: BrandMatch[] = [];
  const substring: BrandMatch[] = [];
  for (const brand of CAR_CATALOG) {
    const index = brand.name.toLowerCase().indexOf(q);
    if (index < 0) continue;
    const match: BrandMatch = {
      name: brand.name,
      modelCount: brand.models.length,
      matchStart: index,
      matchEnd: index + q.length,
    };
    if (index === 0) prefix.push(match);
    else substring.push(match);
  }
  return [...prefix, ...substring];
}

/** Trimmed query when it is not an exact catalog brand, otherwise null. */
export function customBrandOffer(query: string): string | null {
  const trimmed = query.trim();
  if (!trimmed) return null;
  const exact = CAR_CATALOG.some((brand) => brand.name.toLowerCase() === trimmed.toLowerCase());
  return exact ? null : trimmed;
}

export function modelCountLabel(count: number): string {
  return count === 1 ? "1 model" : `${count} models`;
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

/** Add car stays off until both a brand and a model are chosen. */
export function canAddCar(draft: CarDraft): boolean {
  return resolvedBrand(draft).length > 0 && resolvedModel(draft).length > 0;
}

export function addCarLabel(draft: CarDraft): string {
  if (!canAddCar(draft)) return "Add car";
  return `Add ${carNameFromDraft(draft)}`;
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

export function lockCustomBrand(name: string): CarDraft {
  return {
    brandChoice: OTHER_CHOICE,
    customBrand: name.trim().slice(0, 40),
    modelChoice: "",
    customModel: "",
  };
}

function canonicalBrand(brand: string): string {
  const trimmed = brand.trim().replace(/\s+/g, " ");
  const alias = LEGACY_BRANDS[trimmed.toLowerCase()];
  if (alias) return alias;
  const known = CAR_CATALOG.find((item) => item.name.toLowerCase() === trimmed.toLowerCase());
  return known?.name ?? trimmed;
}

function expandLegacyCarName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (/^mercedes$/i.test(trimmed)) return "Mercedes-Benz";
  if (/^mercedes\s+/i.test(trimmed) && !/^mercedes-benz\b/i.test(trimmed)) {
    return `Mercedes-Benz ${trimmed.replace(/^mercedes\s+/i, "")}`;
  }
  return trimmed;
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
  const nickname = vehicle.nickname?.trim();
  if (nickname) next.nickname = nickname.slice(0, 40);
  if (photo) next.photoDataUrl = photo;
  if (vehicle.homeChargingEnabled === true) next.homeChargingEnabled = true;
  if (vehicle.homeChargingEnabled === false) next.homeChargingEnabled = false;
  if (vehicle.homeRate != null && Number.isFinite(vehicle.homeRate) && vehicle.homeRate >= 0) {
    next.homeRate = Math.round(vehicle.homeRate * 1000) / 1000;
  }
  return next;
}

export function draftFromVehicle(vehicle: { name: string; brand?: string; model?: string }): CarDraft {
  const brand = vehicle.brand?.trim() ?? "";
  const model = vehicle.model?.trim() ?? "";
  if (brand || model) return draftFromParts(brand, model);
  return draftFromName(vehicle.name);
}

function draftFromParts(brand: string, model: string): CarDraft {
  const canonical = canonicalBrand(brand);
  const known = CAR_CATALOG.find((item) => item.name.toLowerCase() === canonical.toLowerCase());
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
  const trimmed = expandLegacyCarName(name);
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
