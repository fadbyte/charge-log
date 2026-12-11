import type { ChargeType, ProviderId } from "./types";

/**
 * AC/DC pill on Add. A Tesla Supercharger tap can fill DC, and a later pill
 * tap is the user's choice: changing provider must not undo it.
 */
export interface ChargeChoice {
  chargeType: ChargeType | null;
  /** True after the user taps AC or DC. */
  chosen: boolean;
  /** DC is selected only because Tesla Supercharger was tapped. */
  suggestedByTesla: boolean;
}

export function initialChargeChoice(): ChargeChoice {
  return { chargeType: null, chosen: false, suggestedByTesla: false };
}

export function chargeChoiceAfterProvider(choice: ChargeChoice, provider: ProviderId): ChargeChoice {
  if (choice.chosen) return choice;
  if (provider === "tesla") {
    if (choice.chargeType != null) return choice;
    return { chargeType: "dc", chosen: false, suggestedByTesla: true };
  }
  if (choice.suggestedByTesla) return initialChargeChoice();
  return choice;
}

/** One tap selects that type. Tapping the selected type clears it. */
export function chargeChoiceAfterPill(choice: ChargeChoice, type: ChargeType): ChargeChoice {
  return {
    chargeType: choice.chargeType === type ? null : type,
    chosen: true,
    suggestedByTesla: false,
  };
}

/** A receipt may fill the pill until the user has tapped it. */
export function chargeChoiceAfterReceipt(choice: ChargeChoice, detected: ChargeType | null): ChargeChoice {
  if (choice.chosen || detected == null) return choice;
  return { chargeType: detected, chosen: false, suggestedByTesla: false };
}
