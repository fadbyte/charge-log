import { describe, expect, it } from "vitest";
import { MODEL_Y_DARK, MODEL_Y_LIGHT, resolveCarVisual } from "./carVisuals";
import type { Vehicle } from "./types";

const base = "/charge-log/";

function car(patch: Partial<Vehicle> = {}): Vehicle {
  return { id: "car", name: "Car", batteryKwh: 60, ...patch };
}

describe("car visual resolution", () => {
  it("uses the approved Model Y studio renders for light and dark", () => {
    const modelY = car({ name: "Tesla Model Y", brand: "Tesla", model: "Model Y" });
    expect(resolveCarVisual(modelY, "dark", base)).toEqual({
      kind: "render",
      src: `${base}${MODEL_Y_DARK}`,
      theme: "dark",
    });
    expect(resolveCarVisual(modelY, "light", base)).toEqual({
      kind: "render",
      src: `${base}${MODEL_Y_LIGHT}`,
      theme: "light",
    });
    expect(resolveCarVisual(modelY, "dark", "./")).toEqual({
      kind: "render",
      src: `./${MODEL_Y_DARK}`,
      theme: "dark",
    });
  });

  it("picks bundled Singapore EV silhouettes and a generic fallback", () => {
    expect(resolveCarVisual(car({ brand: "Tesla", model: "Model 3", name: "Tesla Model 3" }), "light", base)).toEqual({
      kind: "silhouette",
      id: "tesla-model-3",
    });
    expect(resolveCarVisual(car({ brand: "BYD", model: "Atto 3", name: "BYD Atto 3" }), "dark", base).kind).toBe("silhouette");
    expect(resolveCarVisual(car({ brand: "BYD", model: "Seal", name: "BYD Seal" }), "light", base)).toMatchObject({ id: "byd-seal" });
    expect(resolveCarVisual(car({ brand: "BYD", model: "Dolphin", name: "BYD Dolphin" }), "light", base)).toMatchObject({
      id: "byd-dolphin",
    });
    expect(resolveCarVisual(car({ brand: "BYD", model: "M6", name: "BYD M6" }), "light", base)).toMatchObject({ id: "byd-m6" });
    expect(resolveCarVisual(car({ brand: "Hyundai", model: "Ioniq 5", name: "Hyundai Ioniq 5" }), "light", base)).toMatchObject({
      id: "hyundai-ioniq-5",
    });
    expect(resolveCarVisual(car({ brand: "Hyundai", model: "Ioniq 6", name: "Hyundai Ioniq 6" }), "light", base)).toMatchObject({
      id: "hyundai-ioniq-6",
    });
    expect(resolveCarVisual(car({ brand: "MG", model: "MG4", name: "MG4" }), "light", base)).toMatchObject({ id: "mg-mg4" });
    expect(resolveCarVisual(car({ brand: "Kia", model: "EV6", name: "Kia EV6" }), "light", base)).toMatchObject({ id: "kia-ev6" });
    expect(resolveCarVisual(car({ brand: "Nissan", model: "Leaf", name: "Nissan Leaf" }), "light", base)).toEqual({
      kind: "silhouette",
      id: "generic",
    });
    expect(resolveCarVisual(null, "dark", base)).toEqual({ kind: "silhouette", id: "generic" });
  });

  it("lets a custom photo override the default render or silhouette", () => {
    const photo = "data:image/jpeg;base64,abc";
    expect(
      resolveCarVisual(car({ brand: "Tesla", model: "Model Y", name: "Tesla Model Y", photoDataUrl: photo }), "dark", base),
    ).toEqual({ kind: "photo", src: photo });
  });
});
