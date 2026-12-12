import { describe, expect, it } from "vitest";
import {
  CAR_CATALOG,
  OTHER_CHOICE,
  addCarLabel,
  applyCarDraft,
  canSaveCar,
  carNameFromDraft,
  composeCarName,
  draftFromVehicle,
  selectBrand,
  selectModel,
} from "./cars";
import type { Vehicle } from "./types";

const CATALOG: Record<string, readonly string[]> = {
  Tesla: ["Model Y", "Model 3", "Model S", "Model X"],
  BYD: ["Atto 3", "Seal", "Dolphin", "M6", "Sealion 7"],
  Hyundai: ["Ioniq 5", "Ioniq 6", "Kona Electric"],
  Kia: ["EV6", "EV9", "Niro EV", "EV5"],
  MG: ["MG4", "ZS EV", "MG5"],
  BMW: ["iX1", "iX3", "i4", "i5", "iX"],
  Mercedes: ["EQA", "EQB", "EQE", "EQS"],
  Volvo: ["EX30", "XC40 Recharge", "EX40", "C40"],
  Polestar: ["Polestar 2", "Polestar 3", "Polestar 4"],
};

describe("car catalog", () => {
  it("lists every brand and model from the picker", () => {
    expect(CAR_CATALOG.map((brand) => brand.name)).toEqual(Object.keys(CATALOG));
    for (const brand of CAR_CATALOG) {
      expect(brand.models).toEqual(CATALOG[brand.name]);
    }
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

  it("disables the add button only when brand and model are both empty", () => {
    const empty = { brandChoice: "", customBrand: "", modelChoice: "", customModel: "" };
    expect(canSaveCar(empty)).toBe(false);
    expect(addCarLabel(empty)).toBe("Add a car");
    const tesla = selectModel(selectBrand(empty, "Tesla"), "Model Y");
    expect(canSaveCar(tesla)).toBe(true);
    expect(addCarLabel(tesla)).toBe("Add Tesla Model Y");
    expect(carNameFromDraft(tesla)).toBe("Tesla Model Y");
    const brandOnly = selectBrand(empty, "Kia");
    expect(canSaveCar(brandOnly)).toBe(true);
    expect(addCarLabel(brandOnly)).toBe("Add Kia");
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
