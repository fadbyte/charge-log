import type { Session } from "./types";

interface SampleInput {
  id: string;
  provider: Session["provider"];
  location: string;
  startedAt: string;
  kwh: number;
  cost: number;
  durationMin: number;
  rate?: number;
}

function session(input: SampleInput): Session {
  return {
    id: input.id,
    provider: input.provider,
    location: input.location,
    startedAt: input.startedAt,
    kwh: input.kwh,
    cost: input.cost,
    rate: input.rate ?? null,
    durationMin: input.durationMin,
    odometerKm: null,
    batteryBefore: null,
    batteryAfter: null,
    vehicleId: null,
    chargeType: null,
    costMyr: null,
    createdAt: input.startedAt,
    updatedAt: input.startedAt,
  };
}

/** Real Singapore sessions, used only when the owner taps Load sample data. */
export function sampleSessions(): Session[] {
  return [
    session({
      id: "tesla-20261130-1837",
      provider: "tesla",
      location: "City Square Mall",
      startedAt: "2026-11-30T18:37:00+08:00",
      kwh: 16.6946,
      cost: 11.35,
      durationMin: 29,
      rate: 0.68,
    }),
    session({
      id: "tesla-20261203-1808",
      provider: "tesla",
      location: "City Square Mall",
      startedAt: "2026-12-03T18:08:00+08:00",
      kwh: 9.7669,
      cost: 6.64,
      durationMin: 8,
      rate: 0.68,
    }),
    session({
      id: "tesla-20261203-1817",
      provider: "tesla",
      location: "City Square Mall",
      startedAt: "2026-12-03T18:17:00+08:00",
      kwh: 16.609,
      cost: 11.29,
      durationMin: 31,
      rate: 0.68,
    }),
    session({
      id: "tesla-20261206-2046",
      provider: "tesla",
      location: "City Square Mall",
      startedAt: "2026-12-06T20:46:00+08:00",
      kwh: 15.1276,
      cost: 10.28,
      durationMin: 12,
      rate: 0.68,
    }),
    session({
      id: "tesla-20261207-2003",
      provider: "tesla",
      location: "City Square Mall",
      startedAt: "2026-12-07T20:03:00+08:00",
      kwh: 17.4417,
      cost: 11.86,
      durationMin: 30,
      rate: 0.68,
    }),
    session({
      id: "cdg-20261129-1715",
      provider: "cdg",
      location: "Jurong West St 41",
      startedAt: "2026-11-29T17:15:00+08:00",
      kwh: 9.15,
      cost: 6.35,
      durationMin: 73,
    }),
    session({
      id: "cdg-20261129-1832",
      provider: "cdg",
      location: "Jurong West St 41",
      startedAt: "2026-11-29T18:32:00+08:00",
      kwh: 0.83,
      cost: 0.58,
      durationMin: 20,
    }),
    session({
      id: "cdg-20261129-1900",
      provider: "cdg",
      location: "Jurong West St 41",
      startedAt: "2026-11-29T19:00:00+08:00",
      kwh: 2.21,
      cost: 1.54,
      durationMin: 48,
    }),
    session({
      id: "cdg-20261206-1504",
      provider: "cdg",
      location: "Jurong West St 41",
      startedAt: "2026-12-06T15:04:00+08:00",
      kwh: 14.71,
      cost: 10.22,
      durationMin: 189,
    }),
    session({
      id: "sp-20261202-1422",
      provider: "sp",
      location: "330A Tampines St 32",
      startedAt: "2026-12-02T14:22:00+08:00",
      kwh: 19.9,
      cost: 13.89,
      durationMin: 317,
      rate: 0.698,
    }),
  ];
}
