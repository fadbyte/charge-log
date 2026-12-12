import { describe, expect, it } from "vitest";
import type { Vehicle } from "./types";
import { primaryAfterRemoval } from "./vehicles";

const cars: Vehicle[] = [
  { id: "a", name: "A", batteryKwh: 60 },
  { id: "b", name: "B", batteryKwh: 60 },
  { id: "c", name: "C", batteryKwh: 60 },
];

describe("primary after removal", () => {
  it("promotes the next car when the primary is removed", () => {
    expect(primaryAfterRemoval(cars, "a", "a")).toBe("b");
    expect(primaryAfterRemoval(cars, "b", "b")).toBe("c");
    expect(primaryAfterRemoval(cars, "c", "c")).toBe("a");
  });

  it("leaves a different primary in place", () => {
    expect(primaryAfterRemoval(cars, "a", "b")).toBe("b");
  });
});
