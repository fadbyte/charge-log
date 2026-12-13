import { describe, expect, it } from "vitest";
import { formatPackKwh, usableBatteryKwh } from "./battery";

describe("usable battery", () => {
  it("uses the catalog pack for known models", () => {
    expect(usableBatteryKwh({ brand: "Tesla", model: "Model Y", batteryKwh: 75 })).toBe(60);
    expect(usableBatteryKwh({ brand: "Tesla", model: "Model 3", batteryKwh: 60 })).toBe(60);
    expect(usableBatteryKwh({ brand: "Tesla", model: "Model S", batteryKwh: 60 })).toBe(95);
    expect(usableBatteryKwh({ brand: "Tesla", model: "Model X", batteryKwh: 60 })).toBe(95);
    expect(usableBatteryKwh({ brand: "BYD", model: "Atto 3", batteryKwh: 60 })).toBe(60.5);
    expect(usableBatteryKwh({ brand: "BYD", model: "Seal", batteryKwh: 60 })).toBe(82.5);
    expect(usableBatteryKwh({ brand: "BYD", model: "Dolphin", batteryKwh: 60 })).toBe(44.9);
    expect(usableBatteryKwh({ brand: "BYD", model: "M6", batteryKwh: 60 })).toBe(71.8);
    expect(usableBatteryKwh({ brand: "BYD", model: "Sealion 7", batteryKwh: 60 })).toBe(82.5);
    expect(usableBatteryKwh({ brand: "Hyundai", model: "Ioniq 5", batteryKwh: 60 })).toBe(77.4);
    expect(usableBatteryKwh({ brand: "Hyundai", model: "Ioniq 6", batteryKwh: 60 })).toBe(77.4);
    expect(usableBatteryKwh({ brand: "Hyundai", model: "Kona Electric", batteryKwh: 60 })).toBe(64.8);
    expect(usableBatteryKwh({ brand: "Kia", model: "EV6", batteryKwh: 60 })).toBe(77.4);
    expect(usableBatteryKwh({ brand: "Kia", model: "EV9", batteryKwh: 60 })).toBe(99.8);
    expect(usableBatteryKwh({ brand: "Kia", model: "Niro EV", batteryKwh: 60 })).toBe(64.8);
    expect(usableBatteryKwh({ brand: "MG", model: "MG4", batteryKwh: 60 })).toBe(64);
    expect(usableBatteryKwh({ brand: "MG", model: "ZS EV", batteryKwh: 60 })).toBe(51.1);
    expect(usableBatteryKwh({ brand: "Polestar", model: "Polestar 2", batteryKwh: 60 })).toBe(78);
    expect(usableBatteryKwh({ brand: "Volvo", model: "EX30", batteryKwh: 60 })).toBe(69);
    expect(usableBatteryKwh({ brand: "Volvo", model: "EX40", batteryKwh: 60 })).toBe(78);
    expect(usableBatteryKwh({ brand: "Volvo", model: "XC40 Recharge", batteryKwh: 60 })).toBe(78);
    expect(usableBatteryKwh({ brand: "BMW", model: "iX1", batteryKwh: 60 })).toBe(64.7);
    expect(usableBatteryKwh({ brand: "BMW", model: "i4", batteryKwh: 60 })).toBe(81.3);
    expect(usableBatteryKwh({ brand: "Mercedes-Benz", model: "EQA", batteryKwh: 60 })).toBe(66.5);
    expect(usableBatteryKwh({ brand: "Mercedes", model: "EQB", batteryKwh: 60 })).toBe(66.5);
    expect(usableBatteryKwh({ brand: "Ora", model: "Good Cat", batteryKwh: 60 })).toBe(63.1);
  });

  it("falls back to the saved pack, then 60", () => {
    expect(usableBatteryKwh({ brand: "Nissan", model: "Leaf", batteryKwh: 40 })).toBe(40);
    expect(usableBatteryKwh({ batteryKwh: 75 })).toBe(75);
    expect(usableBatteryKwh(null)).toBe(60);
    expect(usableBatteryKwh({ batteryKwh: 0 })).toBe(60);
    expect(formatPackKwh(60)).toBe("60");
    expect(formatPackKwh(60.5)).toBe("60.5");
    expect(formatPackKwh(77.4)).toBe("77.4");
  });
});
