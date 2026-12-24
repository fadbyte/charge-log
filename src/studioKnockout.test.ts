import { describe, expect, it } from "vitest";
import { knockoutStudioBackdrop } from "./studioKnockout";

function fill(width: number, height: number, rgba: [number, number, number, number]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = rgba[0];
    data[i * 4 + 1] = rgba[1];
    data[i * 4 + 2] = rgba[2];
    data[i * 4 + 3] = rgba[3];
  }
  return data;
}

describe("studio backdrop knockout", () => {
  it("clears edge-connected backdrop pixels and keeps an enclosed car body", () => {
    const width = 7;
    const height = 5;
    const data = fill(width, height, [230, 230, 230, 255]);
    for (let y = 1; y <= 3; y += 1) {
      for (let x = 2; x <= 4; x += 1) {
        const i = (y * width + x) * 4;
        data[i] = 250;
        data[i + 1] = 250;
        data[i + 2] = 250;
      }
    }
    knockoutStudioBackdrop(data, width, height, 20);
    expect(data[3]).toBe(0);
    const body = (2 * width + 3) * 4;
    expect(data[body + 3]).toBe(255);
    expect(data[body]).toBe(250);
  });
});
