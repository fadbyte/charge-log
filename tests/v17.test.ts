import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CAR_CATALOG } from "../src/cars";
import { STUDIO_RENDER_CARS } from "../src/carVisuals";
import { toCsv, importCsv } from "../src/csv";
import { buildHomeDashboard } from "../src/homeModel";
import { buildPatternNudge } from "../src/nudge";
import { databaseFromUnknown } from "../src/storage";
import { DEFAULT_SETTINGS, type Session, type Vehicle } from "../src/types";
import { sessionsForActiveCar } from "../src/vehicles";

const TOP_SG_EVS = [
  ["Tesla", "Model Y"],
  ["BYD", "Sealion 6"],
  ["BYD", "Sealion 7"],
  ["BYD", "Atto 3"],
  ["BYD", "Seal"],
  ["BYD", "Dolphin"],
  ["BYD", "M6"],
  ["Tesla", "Model 3"],
  ["MG", "MG4"],
  ["MG", "ZS EV"],
  ["Hyundai", "Ioniq 5"],
  ["Hyundai", "Kona Electric"],
  ["Kia", "EV6"],
  ["AION", "Y Plus"],
  ["Volvo", "EX30"],
] as const;

function session(patch: Partial<Session> & Pick<Session, "id" | "startedAt" | "vehicleId">): Session {
  return {
    provider: "tesla",
    location: "Westgate",
    kwh: 10,
    cost: 8,
    rate: 0.8,
    durationMin: 20,
    odometerKm: null,
    batteryBefore: null,
    batteryAfter: null,
    chargeType: "dc",
    costMyr: null,
    createdAt: patch.startedAt,
    updatedAt: patch.startedAt,
    ...patch,
  };
}

describe("v17 polish bundle", () => {
  it("keeps all 15 top SG EVs selectable and mapped to studio renders", () => {
    for (const [brand, model] of TOP_SG_EVS) {
      expect(CAR_CATALOG.find((item) => item.name === brand)?.models).toContain(model);
    }
    expect(STUDIO_RENDER_CARS.map((item) => `${item.brand}|${item.model}`)).toEqual(
      TOP_SG_EVS.map(([brand, model]) => `${brand}|${model}`),
    );
  });

  it("falls back to the silhouette when a studio WebP fails, without canvas work", () => {
    const visual = readFileSync("src/components/CarVisual.tsx", "utf8");
    const silhouette = readFileSync("src/components/CarSilhouette.tsx", "utf8");
    const css = readFileSync("src/styles.css", "utf8");
    expect(visual).toContain("onError");
    expect(visual).toContain('decoding="async"');
    expect(visual).toContain('fetchPriority="high"');
    expect(visual).toContain("CarSilhouette");
    expect(visual).not.toMatch(/canvas/i);
    expect(silhouette).toContain("viewBox=\"0 0 320 118\"");
    expect(css).toContain("--garage-silhouette:");
    expect(css).toContain("#EEF3F0");
    expect(css).toContain("#141C19");
  });

  it("bumps the service worker to v17 and caches car WebPs on demand", () => {
    const config = readFileSync("vite.config.ts", "utf8");
    expect(config).toContain('cacheId: "charge-log-v17"');
    expect(config).toContain('globIgnores: ["cars/*.webp"]');
    expect(config).not.toContain("cars/model-y-dark.webp");
    expect(config).toContain("charge-log-v17-cars");
    expect(config).toContain("\\/cars\\/[^/]+\\.webp$/i");
    expect(config).toContain('handler: "CacheFirst"');
    expect(config).toContain("maxEntries: 40");
    expect(config).toContain("maxAgeSeconds: 60 * 60 * 24 * 365");
  });

  it("exports and imports the optional address column", () => {
    const original: Session = session({
      id: "addr",
      startedAt: "2026-12-08T10:00:00+08:00",
      vehicleId: null,
      location: "Office",
      address: "3 Gateway Drive, Westgate, Singapore 608532",
    });
    const csv = toCsv([original]);
    expect(csv.split("\n")[0]).toContain("address");
    expect(csv).toContain("3 Gateway Drive, Westgate, Singapore 608532");
    const imported = importCsv(csv);
    expect(imported.sessions[0].location).toBe("Office");
    expect(imported.sessions[0].address).toBe("3 Gateway Drive, Westgate, Singapore 608532");
    const legacy = importCsv("provider,location,date,kwh,cost\nTesla,Westgate,2026-11-15,12,8.16\n");
    expect(legacy.sessions[0].location).toBe("Westgate");
    expect(legacy.sessions[0].address).toBeUndefined();
  });

  it("migrates a saved home rate onto existing cars and leaves new cars off", () => {
    const migrated = databaseFromUnknown({
      sessions: [
        {
          id: "home-1",
          provider: "home",
          location: "Home",
          startedAt: "2026-12-08T10:00:00+08:00",
          kwh: 10,
          cost: 3,
        },
      ],
      settings: {
        batteryKwh: 60,
        currency: "SGD",
        petrolMonthly: null,
        homeElectricityRate: 0.3,
        vehicles: [{ id: "y", name: "Tesla Model Y", batteryKwh: 60, brand: "Tesla", model: "Model Y" }],
        primaryVehicleId: "y",
        legacyVehicleId: "y",
      },
    });
    expect(migrated.settings.vehicles[0].homeChargingEnabled).toBe(true);
    expect(migrated.settings.vehicles[0].homeRate).toBe(0.3);
    const fresh = databaseFromUnknown({
      sessions: [],
      settings: {
        vehicles: [{ id: "n", name: "BYD Seal", batteryKwh: 60, brand: "BYD", model: "Seal" }],
        primaryVehicleId: "n",
      },
    });
    expect(fresh.settings.vehicles[0].homeChargingEnabled).toBeUndefined();
  });

  it("hides Home Charging until the active car turns it on, including a zero rate", () => {
    const car: Vehicle = { id: "y", name: "Tesla Model Y", batteryKwh: 60, brand: "Tesla", model: "Model Y" };
    const settings = { ...DEFAULT_SETTINGS, vehicles: [car], primaryVehicleId: "y", legacyVehicleId: "y" };
    const sessions = [session({ id: "a", startedAt: "2026-12-08T10:00:00+08:00", vehicleId: "y" })];
    expect(buildHomeDashboard(sessions, settings, new Date("2026-12-10T12:00:00+08:00")).showHomeCharging).toBe(false);
    const on = {
      ...settings,
      vehicles: [{ ...car, homeChargingEnabled: true, homeRate: 0 }],
    };
    const dash = buildHomeDashboard(sessions, on, new Date("2026-12-10T12:00:00+08:00"));
    expect(dash.showHomeCharging).toBe(true);
    expect(dash.homeSubtitle).toBe("S$0.00/kWh · 0 sessions");
    expect(dash.recentPrice).toBe("S$8.00");
    expect(dash.recentSubtitle).toBe("Westgate · Tesla");
  });

  it("scopes Time to charge to the active car so a new car stays quiet", () => {
    const first: Vehicle = { id: "y", name: "Tesla Model Y", batteryKwh: 60 };
    const second: Vehicle = { id: "s", name: "BYD Seal", batteryKwh: 60 };
    const settings = {
      ...DEFAULT_SETTINGS,
      vehicles: [first, second],
      primaryVehicleId: "s",
      legacyVehicleId: "y",
    };
    const sessions = [
      session({ id: "1", startedAt: "2026-12-01T12:00:00+08:00", vehicleId: "y" }),
      session({ id: "2", startedAt: "2026-12-05T12:00:00+08:00", vehicleId: "y" }),
      session({ id: "3", startedAt: "2026-12-09T12:00:00+08:00", vehicleId: "y" }),
    ];
    const now = new Date("2026-12-20T12:00:00+08:00");
    expect(buildPatternNudge(sessions, now, true, null)).not.toBeNull();
    expect(buildPatternNudge(sessionsForActiveCar(sessions, settings), now, true, null)).toBeNull();
    const home = readFileSync("src/components/HomeScreen.tsx", "utf8");
    expect(home).toContain("sessionsForActiveCar(sessions, settings)");
  });

  it("uses Share location on the Place sheet and never says tariff", () => {
    const sheet = readFileSync("src/components/PlaceSheet.tsx", "utf8");
    const support = readFileSync("public/support.html", "utf8");
    const home = readFileSync("src/components/HomeScreen.tsx", "utf8");
    const form = readFileSync("src/components/SessionForm.tsx", "utf8");
    const cars = readFileSync("src/components/CarSheets.tsx", "utf8");
    expect(sheet).toContain("Share location");
    expect(sheet).toContain("Open in Google Maps");
    expect(sheet).toContain("Copy address");
    expect(sheet).toContain("Update all past logs at this place");
    expect(sheet).not.toContain("Send to Tesla");
    expect(support).toContain("Share location");
    expect(support).not.toContain("Send to Tesla");
    expect(home).toContain("Last Charge");
    expect(form).toContain("Full address");
    expect(form).toContain("Short name");
    expect(cars).toContain("Home charging");
    expect(cars).toContain("Home electricity rate (S$/kWh)");
    expect(readFileSync("src/styles.css", "utf8")).toContain(".home-rate-row");
    for (const text of [sheet, support, home, form, cars]) {
      expect(text).not.toMatch(/tariff/i);
    }
  });
});
