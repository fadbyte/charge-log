import { describe, expect, it } from "vitest";
import {
  CAR_CATALOG,
  EMPTY_CAR_DRAFT,
  OTHER_CHOICE,
  addCarLabel,
  applyCarDraft,
  canAddCar,
  canSaveCar,
  carNameFromDraft,
  composeCarName,
  customBrandOffer,
  draftFromVehicle,
  lockCustomBrand,
  modelCountLabel,
  searchBrands,
  selectBrand,
  selectModel,
} from "./cars";
import type { Vehicle } from "./types";

const CATALOG: Record<string, readonly string[]> = {
  Tesla: ["Model Y", "Model 3", "Model S", "Model X"],
  BYD: ["Atto 3", "Seal", "Dolphin", "M6", "Sealion 7", "e6", "Sealion 6"],
  AION: ["Y Plus", "ES", "V", "Hyptec HT"],
  Xpeng: ["G6", "G9", "X9"],
  Zeekr: ["X", "009", "7X"],
  Hyundai: ["Ioniq 5", "Ioniq 6", "Kona Electric"],
  Kia: ["EV6", "EV9", "EV5", "Niro EV"],
  MG: ["MG4", "ZS EV", "MGS5 EV", "Cyberster", "MG5"],
  BMW: ["iX1", "iX2", "iX3", "i4", "i5", "i7", "iX"],
  "Mercedes-Benz": ["EQA", "EQB", "EQE", "EQE SUV", "EQS", "EQS SUV", "G 580 EQ"],
  Volvo: ["EX30", "EX40", "EC40", "EX90", "XC40 Recharge", "C40 Recharge"],
  Polestar: ["Polestar 2", "Polestar 3", "Polestar 4"],
  Ora: ["Good Cat", "07"],
  Smart: ["#1", "#3", "#5"],
  Omoda: ["E5"],
  Jaecoo: ["J6"],
  Deepal: ["S07"],
  Dongfeng: ["Box"],
  Leapmotor: ["C10", "T03"],
  Neta: ["X", "V-II"],
  Seres: ["3"],
  Chery: ["EQ7"],
  Geely: ["EX5"],
  Audi: ["Q4 e-tron", "Q6 e-tron", "Q8 e-tron", "e-tron GT", "A6 e-tron"],
  Porsche: ["Taycan", "Macan Electric"],
  Mini: ["Cooper Electric", "Aceman", "Countryman Electric"],
  Nissan: ["Leaf", "Ariya"],
  Lexus: ["RZ", "UX 300e"],
  Toyota: ["bZ4X"],
  Subaru: ["Solterra"],
  Peugeot: ["e-2008", "e-208", "e-3008"],
  Renault: ["Megane E-Tech", "Scenic E-Tech"],
  Volkswagen: ["ID.4", "ID.5", "ID. Buzz"],
  Lotus: ["Eletre", "Emeya"],
  "Rolls-Royce": ["Spectre"],
  Maxus: ["MIFA 9", "MIFA 7", "eDeliver 3"],
};

describe("car catalog", () => {
  it("lists all 36 Singapore EV brands and their models", () => {
    expect(CAR_CATALOG).toHaveLength(36);
    expect(CAR_CATALOG.map((brand) => brand.name)).toEqual(Object.keys(CATALOG));
    for (const brand of CAR_CATALOG) {
      expect(brand.models).toEqual(CATALOG[brand.name]);
      expect(brand.models.length).toBeGreaterThan(0);
    }
  });
});

describe("brand autocomplete", () => {
  it("ranks a case-insensitive prefix match ahead of a substring match", () => {
    expect(searchBrands("b").map((match) => match.name)).toEqual(["BYD", "BMW", "Mercedes-Benz", "Subaru"]);
    expect(searchBrands("B").map((match) => match.name)).toEqual(["BYD", "BMW", "Mercedes-Benz", "Subaru"]);
    const names = searchBrands("s").map((match) => match.name);
    expect(names.slice(0, 3)).toEqual(["Smart", "Seres", "Subaru"]);
    expect(names.indexOf("Subaru")).toBeLessThan(names.indexOf("Tesla"));
  });

  it("bolds the matched span and counts models from the brand list", () => {
    const [byd] = searchBrands("yd");
    expect(byd).toMatchObject({ name: "BYD", matchStart: 1, matchEnd: 3, modelCount: 7 });
    expect(modelCountLabel(byd.modelCount)).toBe("7 models");
    const [bmw] = searchBrands("BMW");
    expect(bmw.modelCount).toBe(7);
    expect(modelCountLabel(bmw.modelCount)).toBe("7 models");
    const [omoda] = searchBrands("omoda");
    expect(omoda).toMatchObject({ name: "Omoda", matchStart: 0, modelCount: 1 });
    expect(modelCountLabel(omoda.modelCount)).toBe("1 model");
    const [benz] = searchBrands("benz");
    expect(benz.name).toBe("Mercedes-Benz");
    expect(benz.matchStart).toBe("Mercedes-Benz".toLowerCase().indexOf("benz"));
    expect(benz.modelCount).toBe(CAR_CATALOG.find((brand) => brand.name === "Mercedes-Benz")?.models.length);
  });

  it("offers a custom brand only when the query is not an exact catalog name", () => {
    expect(customBrandOffer("")).toBeNull();
    expect(customBrandOffer("   ")).toBeNull();
    expect(customBrandOffer("BYD")).toBeNull();
    expect(customBrandOffer("  byd  ")).toBeNull();
    expect(customBrandOffer("B")).toBe("B");
    expect(customBrandOffer("Mitsubishi")).toBe("Mitsubishi");
    expect(searchBrands("Mitsubishi")).toEqual([]);
  });

  it("locks a custom brand until a model is typed", () => {
    const locked = lockCustomBrand("  Mitsubishi  ");
    expect(locked).toEqual({
      brandChoice: OTHER_CHOICE,
      customBrand: "Mitsubishi",
      modelChoice: "",
      customModel: "",
    });
    expect(canAddCar(locked)).toBe(false);
    expect(addCarLabel(locked)).toBe("Add car");
    const ready = { ...locked, customModel: "Outlander" };
    expect(canAddCar(ready)).toBe(true);
    expect(carNameFromDraft(ready)).toBe("Mitsubishi Outlander");
    expect(addCarLabel(ready)).toBe("Add Mitsubishi Outlander");
  });
});

describe("car names", () => {
  it("composes brand and model, and keeps a blank brand as the model alone", () => {
    expect(composeCarName("Tesla", "Model Y")).toBe("Tesla Model Y");
    expect(composeCarName("BYD", "Sealion 7")).toBe("BYD Sealion 7");
    expect(composeCarName("Volvo", "XC40 Recharge")).toBe("Volvo XC40 Recharge");
    expect(composeCarName("", "Outlander")).toBe("Outlander");
    expect(composeCarName("Tesla", "")).toBe("Tesla");
    expect(composeCarName("  ", "  ")).toBe("");
    expect(composeCarName("Mitsubishi", "Outlander")).toBe("Mitsubishi Outlander");
  });

  it("does not repeat a brand the model already starts with", () => {
    expect(composeCarName("Polestar", "Polestar 2")).toBe("Polestar 2");
    expect(composeCarName("MG", "MG4")).toBe("MG4");
    expect(composeCarName("MG", "ZS EV")).toBe("MG ZS EV");
  });

  it("keeps Add car disabled until both brand and model are chosen", () => {
    const empty = { ...EMPTY_CAR_DRAFT };
    expect(canAddCar(empty)).toBe(false);
    expect(canSaveCar(empty)).toBe(false);
    expect(addCarLabel(empty)).toBe("Add car");
    const brandOnly = selectBrand(empty, "Kia");
    expect(canAddCar(brandOnly)).toBe(false);
    expect(addCarLabel(brandOnly)).toBe("Add car");
    expect(canSaveCar(brandOnly)).toBe(true);
    const tesla = selectModel(selectBrand(empty, "Tesla"), "Model Y");
    expect(canAddCar(tesla)).toBe(true);
    expect(canSaveCar(tesla)).toBe(true);
    expect(addCarLabel(tesla)).toBe("Add Tesla Model Y");
    expect(carNameFromDraft(tesla)).toBe("Tesla Model Y");
    const other = selectModel(selectBrand(empty, "BYD"), OTHER_CHOICE);
    expect(canAddCar(other)).toBe(false);
    expect(addCarLabel(other)).toBe("Add car");
    const typed = { ...other, customModel: "Tang" };
    expect(canAddCar(typed)).toBe(true);
    expect(carNameFromDraft(typed)).toBe("BYD Tang");
    expect(addCarLabel(typed)).toBe("Add BYD Tang");
  });

  it("uses typed brand and model when Other is chosen", () => {
    const custom = {
      brandChoice: OTHER_CHOICE,
      customBrand: "Mitsubishi",
      modelChoice: "",
      customModel: "Outlander",
    };
    expect(carNameFromDraft(custom)).toBe("Mitsubishi Outlander");
    expect(addCarLabel(custom)).toBe("Add Mitsubishi Outlander");
    const modelOnly = selectModel(selectBrand({ ...custom, brandChoice: "Tesla", customBrand: "", customModel: "" }, "Tesla"), OTHER_CHOICE);
    const typed = { ...modelOnly, customModel: "Cybertruck" };
    expect(carNameFromDraft(typed)).toBe("Tesla Cybertruck");
  });
});

describe("legacy car identity", () => {
  it("infers a known brand and model from a name-only car", () => {
    const draft = draftFromVehicle({ name: "Tesla Model Y" });
    expect(carNameFromDraft(draft)).toBe("Tesla Model Y");
    expect(draft.brandChoice).toBe("Tesla");
    expect(draft.modelChoice).toBe("Model Y");
  });

  it("infers a model that already includes its brand", () => {
    const draft = draftFromVehicle({ name: "Polestar 2" });
    expect(draft.brandChoice).toBe("Polestar");
    expect(draft.modelChoice).toBe("Polestar 2");
    expect(carNameFromDraft(draft)).toBe("Polestar 2");
    expect(carNameFromDraft(draftFromVehicle({ name: "MG4" }))).toBe("MG4");
  });

  it("falls back to custom brand and model for an unknown name", () => {
    const draft = draftFromVehicle({ name: "Mitsubishi Outlander" });
    expect(draft.brandChoice).toBe(OTHER_CHOICE);
    expect(draft.customBrand).toBe("Mitsubishi");
    expect(draft.customModel).toBe("Outlander");
    expect(carNameFromDraft(draft)).toBe("Mitsubishi Outlander");
    const single = draftFromVehicle({ name: "Car" });
    expect(carNameFromDraft(single)).toBe("Car");
  });

  it("maps a saved Mercedes brand onto Mercedes-Benz", () => {
    const stored = draftFromVehicle({ name: "Mercedes EQA", brand: "Mercedes", model: "EQA" });
    expect(stored.brandChoice).toBe("Mercedes-Benz");
    expect(stored.modelChoice).toBe("EQA");
    expect(carNameFromDraft(stored)).toBe("Mercedes-Benz EQA");
    const named = draftFromVehicle({ name: "Mercedes EQS" });
    expect(named.brandChoice).toBe("Mercedes-Benz");
    expect(named.modelChoice).toBe("EQS");
    expect(carNameFromDraft(named)).toBe("Mercedes-Benz EQS");
    expect(draftFromVehicle({ name: "Mercedes" }).brandChoice).toBe("Mercedes-Benz");
    const suv = draftFromVehicle({ name: "Mercedes EQE SUV", brand: "mercedes", model: "EQE SUV" });
    expect(suv.brandChoice).toBe("Mercedes-Benz");
    expect(suv.modelChoice).toBe("EQE SUV");
  });

  it("keeps an older model that left the catalog as a custom model", () => {
    const draft = draftFromVehicle({ name: "Volvo C40", brand: "Volvo", model: "C40" });
    expect(draft.brandChoice).toBe("Volvo");
    expect(draft.modelChoice).toBe(OTHER_CHOICE);
    expect(draft.customModel).toBe("C40");
    expect(carNameFromDraft(draft)).toBe("Volvo C40");
  });

  it("prefers stored brand and model over the display name", () => {
    const draft = draftFromVehicle({ name: "Car", brand: "Hyundai", model: "Ioniq 5" });
    expect(draft.brandChoice).toBe("Hyundai");
    expect(draft.modelChoice).toBe("Ioniq 5");
    expect(carNameFromDraft(draft)).toBe("Hyundai Ioniq 5");
  });

  it("round-trips every catalog car and keeps the silent pack size", () => {
    for (const brand of CAR_CATALOG) {
      for (const model of brand.models) {
        const name = composeCarName(brand.name, model);
        const fromName = draftFromVehicle({ name });
        expect(carNameFromDraft(fromName)).toBe(name);
        const vehicle: Vehicle = { id: "car", name, batteryKwh: 75, brand: brand.name, model };
        const saved = applyCarDraft(vehicle, draftFromVehicle(vehicle), "data:image/jpeg;base64,abc");
        expect(saved).toMatchObject({ id: "car", name, batteryKwh: 75, brand: brand.name, model, photoDataUrl: "data:image/jpeg;base64,abc" });
        const cleared = applyCarDraft(vehicle, draftFromVehicle(vehicle), null);
        expect(cleared?.photoDataUrl).toBeUndefined();
        expect(cleared?.batteryKwh).toBe(75);
      }
    }
  });
});
