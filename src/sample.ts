import { daysInMonth, monthKeyOf, shiftMonth, singaporeDate } from "./format";
import type { Session, Settings, Vehicle } from "./types";
import { isPlaceholderCar } from "./vehicles";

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

/** Demo car created when sample data is loaded before any real car exists. */
export const SAMPLE_CAR_NAME = "Tesla Model Y";

/**
 * Sample sessions, plus a real demo car when the garage is empty or still the
 * untouched "Car" placeholder. Existing cars, and any install that already has
 * sessions, stay as they are.
 */
export function applySample(settings: Settings, sessionCount: number): { sessions: Session[]; settings: Settings } {
  const sessions = sampleSessions();
  if (sessionCount > 0 || settings.vehicles.some((vehicle) => !isPlaceholderCar(vehicle))) {
    return { sessions, settings };
  }
  const car: Vehicle = {
    id: crypto.randomUUID(),
    name: SAMPLE_CAR_NAME,
    brand: "Tesla",
    model: "Model Y",
    batteryKwh: settings.batteryKwh > 0 ? settings.batteryKwh : 60,
  };
  return {
    sessions: sessions.map((session) => ({ ...session, vehicleId: car.id })),
    settings: {
      ...settings,
      vehicles: [car],
      primaryVehicleId: car.id,
      legacyVehicleId: car.id,
      lastVehicleId: car.id,
      batteryKwh: car.batteryKwh,
    },
  };
}

function stampMonth(month: string, day: number, time: string, capDay?: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const maxDay = daysInMonth(year, monthNumber);
  let useDay = Math.min(Math.max(1, day), maxDay);
  if (capDay != null) useDay = Math.min(useDay, Math.max(1, capDay));
  return `${month}-${String(useDay).padStart(2, "0")}T${time}+08:00`;
}

/**
 * Real Singapore sessions, used only when the owner taps Load sample data.
 * Dates follow the current calendar so Last Month and This Month both have logs.
 */
export function sampleSessions(now = new Date()): Session[] {
  const thisMonth = monthKeyOf(now);
  const lastMonth = shiftMonth(thisMonth, -1);
  const today = Number(singaporeDate(now).slice(8, 10));
  const last = (day: number, time: string) => stampMonth(lastMonth, day, time);
  const current = (day: number, time: string) => stampMonth(thisMonth, day, time, today);

  return [
    session({
      id: "tesla-20261130-1837",
      provider: "tesla",
      location: "City Square Mall",
      startedAt: last(30, "18:37:00"),
      kwh: 16.6946,
      cost: 11.35,
      durationMin: 29,
      rate: 0.68,
    }),
    session({
      id: "tesla-20261203-1808",
      provider: "tesla",
      location: "City Square Mall",
      startedAt: current(3, "18:08:00"),
      kwh: 9.7669,
      cost: 6.64,
      durationMin: 8,
      rate: 0.68,
    }),
    session({
      id: "tesla-20261203-1817",
      provider: "tesla",
      location: "City Square Mall",
      startedAt: current(3, "18:17:00"),
      kwh: 16.609,
      cost: 11.29,
      durationMin: 31,
      rate: 0.68,
    }),
    session({
      id: "tesla-20261206-2046",
      provider: "tesla",
      location: "City Square Mall",
      startedAt: current(6, "20:46:00"),
      kwh: 15.1276,
      cost: 10.28,
      durationMin: 12,
      rate: 0.68,
    }),
    session({
      id: "tesla-20261207-2003",
      provider: "tesla",
      location: "City Square Mall",
      startedAt: current(7, "20:03:00"),
      kwh: 17.4417,
      cost: 11.86,
      durationMin: 30,
      rate: 0.68,
    }),
    session({
      id: "cdg-20261129-1715",
      provider: "cdg",
      location: "Jurong West St 41",
      startedAt: last(29, "17:15:00"),
      kwh: 9.15,
      cost: 6.35,
      durationMin: 73,
    }),
    session({
      id: "cdg-20261129-1832",
      provider: "cdg",
      location: "Jurong West St 41",
      startedAt: last(29, "18:32:00"),
      kwh: 0.83,
      cost: 0.58,
      durationMin: 20,
    }),
    session({
      id: "cdg-20261129-1900",
      provider: "cdg",
      location: "Jurong West St 41",
      startedAt: last(29, "19:00:00"),
      kwh: 2.21,
      cost: 1.54,
      durationMin: 48,
    }),
    session({
      id: "cdg-20261206-1504",
      provider: "cdg",
      location: "Jurong West St 41",
      startedAt: current(6, "15:04:00"),
      kwh: 14.71,
      cost: 10.22,
      durationMin: 189,
    }),
    session({
      id: "sp-20261202-1422",
      provider: "sp",
      location: "330A Tampines St 32",
      startedAt: current(2, "14:22:00"),
      kwh: 19.9,
      cost: 13.89,
      durationMin: 317,
      rate: 0.698,
    }),
  ];
}
