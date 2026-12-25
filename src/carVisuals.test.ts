import { describe, expect, it } from "vitest";
import { MODEL_Y_DARK, MODEL_Y_LIGHT, STUDIO_RENDER_CARS, resolveCarVisual, studioRenderSrc } from "./carVisuals";
import { CAR_CATALOG } from "./cars";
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
      slug: "model-y",
    });
    expect(resolveCarVisual(modelY, "light", base)).toEqual({
      kind: "render",
      src: `${base}${MODEL_Y_LIGHT}`,
      theme: "light",
      slug: "model-y",
    });
    expect(resolveCarVisual(modelY, "dark", "./")).toEqual({
      kind: "render",
      src: `./${MODEL_Y_DARK}`,
      theme: "dark",
      slug: "model-y",
    });
  });

  it("maps all 15 top Singapore EVs to studio render slugs", () => {
    expect(STUDIO_RENDER_CARS).toHaveLength(15);
    for (const item of STUDIO_RENDER_CARS) {
      const brand = CAR_CATALOG.find((entry) => entry.name === item.brand);
      expect(brand?.models).toContain(item.model);
      const visual = resolveCarVisual(car({ brand: item.brand, model: item.model, name: `${item.brand} ${item.model}` }), "light", base);
      expect(visual).toEqual({
        kind: "render",
        src: studioRenderSrc(item.slug, "light", base),
        theme: "light",
        slug: item.slug,
      });
      expect(studioRenderSrc(item.slug, "dark", "./")).toBe(`./cars/${item.slug}-dark.webp`);
    }
    expect(STUDIO_RENDER_CARS.map((item) => item.slug)).toEqual([
      "model-y",
      "byd-sealion-6",
      "byd-sealion-7",
      "byd-atto-3",
      "byd-seal",
      "byd-dolphin",
      "byd-m6",
      "tesla-model-3",
      "mg-mg4",
      "mg-zs-ev",
      "hyundai-ioniq-5",
      "hyundai-kona-ev",
      "kia-ev6",
      "aion-y-plus",
      "volvo-ex30",
    ]);
  });

  it("uses the generic silhouette for unlisted cars and My EV", () => {
    expect(resolveCarVisual(car({ brand: "Hyundai", model: "Ioniq 6", name: "Hyundai Ioniq 6" }), "light", base)).toEqual({
      kind: "silhouette",
      id: "generic",
    });
    expect(resolveCarVisual(car({ brand: "Nissan", model: "Leaf", name: "Nissan Leaf" }), "light", base)).toEqual({
      kind: "silhouette",
      id: "generic",
    });
    expect(resolveCarVisual(null, "dark", base)).toEqual({ kind: "silhouette", id: "generic" });
    expect(resolveCarVisual(car({ name: "Car" }), "light", base)).toEqual({ kind: "silhouette", id: "generic" });
  });

  it("lets a custom photo override the default render or silhouette", () => {
    const photo = "data:image/jpeg;base64,abc";
    expect(
      resolveCarVisual(car({ brand: "Tesla", model: "Model Y", name: "Tesla Model Y", photoDataUrl: photo }), "dark", base),
    ).toEqual({ kind: "photo", src: photo });
  });
});
