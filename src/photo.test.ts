import { describe, expect, it } from "vitest";
import { CAR_PHOTO_MAX_WIDTH, CAR_PHOTO_QUALITY, PHOTO_EDGE, PHOTO_QUALITY, centerSquare, fitPhotoSize } from "./photo";

describe("car photo crop", () => {
  it("center-crops to a square before the 240px jpeg resize", () => {
    expect(PHOTO_EDGE).toBe(240);
    expect(PHOTO_QUALITY).toBe(0.8);
    expect(centerSquare(800, 400)).toEqual({ sx: 200, sy: 0, side: 400 });
    expect(centerSquare(400, 900)).toEqual({ sx: 0, sy: 250, side: 400 });
    expect(centerSquare(240, 240)).toEqual({ sx: 0, sy: 0, side: 240 });
    expect(centerSquare(0, 240)).toBeNull();
    expect(centerSquare(Number.NaN, 10)).toBeNull();
  });

  it("keeps a car photo within about 800px wide", () => {
    expect(CAR_PHOTO_MAX_WIDTH).toBe(800);
    expect(CAR_PHOTO_QUALITY).toBe(0.82);
    expect(fitPhotoSize(1600, 900)).toEqual({ width: 800, height: 450 });
    expect(fitPhotoSize(640, 360)).toEqual({ width: 640, height: 360 });
    expect(fitPhotoSize(0, 360)).toBeNull();
  });
});
