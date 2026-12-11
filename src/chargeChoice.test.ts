import { describe, expect, it } from "vitest";
import {
  chargeChoiceAfterPill,
  chargeChoiceAfterProvider,
  chargeChoiceAfterReceipt,
  initialChargeChoice,
  type ChargeChoice,
} from "./chargeChoice";

function choice(patch: Partial<ChargeChoice> = {}): ChargeChoice {
  return { ...initialChargeChoice(), ...patch };
}

describe("Tesla Supercharger tap", () => {
  it("selects DC when the pill is empty", () => {
    expect(chargeChoiceAfterProvider(initialChargeChoice(), "tesla")).toEqual({
      chargeType: "dc",
      chosen: false,
      suggestedByTesla: true,
    });
  });

  it("stays one tap to AC, and that choice survives leaving Tesla", () => {
    const suggested = chargeChoiceAfterProvider(initialChargeChoice(), "tesla");
    const ac = chargeChoiceAfterPill(suggested, "ac");
    expect(ac).toEqual({ chargeType: "ac", chosen: true, suggestedByTesla: false });
    expect(chargeChoiceAfterProvider(ac, "sp")).toEqual(ac);
    expect(chargeChoiceAfterProvider(ac, "tesla")).toEqual(ac);
  });

  it("clears DC with one more tap, and tapping Tesla again does not put it back", () => {
    const suggested = chargeChoiceAfterProvider(initialChargeChoice(), "tesla");
    const cleared = chargeChoiceAfterPill(suggested, "dc");
    expect(cleared).toEqual({ chargeType: null, chosen: true, suggestedByTesla: false });
    expect(chargeChoiceAfterProvider(cleared, "tesla")).toEqual(cleared);
    expect(chargeChoiceAfterProvider(cleared, "volt")).toEqual(cleared);
  });

  it("drops an unconfirmed DC suggestion when the provider changes, and can apply it again", () => {
    const suggested = chargeChoiceAfterProvider(initialChargeChoice(), "tesla");
    const left = chargeChoiceAfterProvider(suggested, "sp");
    expect(left).toEqual(initialChargeChoice());
    expect(chargeChoiceAfterProvider(left, "tesla").chargeType).toBe("dc");
  });

  it("does not replace a charge type the user or a receipt already set", () => {
    const manualAc = choice({ chargeType: "ac", chosen: true });
    expect(chargeChoiceAfterProvider(manualAc, "tesla")).toEqual(manualAc);

    const receiptAc = chargeChoiceAfterReceipt(initialChargeChoice(), "ac");
    expect(chargeChoiceAfterProvider(receiptAc, "tesla")).toEqual(receiptAc);
    expect(chargeChoiceAfterProvider(receiptAc, "cdg")).toEqual(receiptAc);

    const receiptDc = chargeChoiceAfterReceipt(initialChargeChoice(), "dc");
    expect(chargeChoiceAfterProvider(receiptDc, "tesla")).toEqual(receiptDc);
    expect(chargeChoiceAfterProvider(receiptDc, "other")).toEqual(receiptDc);
  });

  it("lets a receipt replace an unconfirmed Tesla suggestion", () => {
    const suggested = chargeChoiceAfterProvider(initialChargeChoice(), "tesla");
    expect(chargeChoiceAfterReceipt(suggested, "ac")).toEqual({
      chargeType: "ac",
      chosen: false,
      suggestedByTesla: false,
    });
    expect(chargeChoiceAfterReceipt(suggested, null)).toEqual(suggested);
  });

  it("does not suggest DC for another provider on an empty pill", () => {
    expect(chargeChoiceAfterProvider(initialChargeChoice(), "sp")).toEqual(initialChargeChoice());
  });
});
