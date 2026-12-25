import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const base = process.env.BASE_URL ?? "http://127.0.0.1:4173/charge-log/";
await mkdir("screenshots", { recursive: true });

const browser = await chromium.launch();
const failures = [];

const worker = await (await browser.newContext()).request.get(new URL("sw.js", base).href);
const workerText = await worker.text();
if (!worker.ok()) failures.push(`service worker status ${worker.status()}`);
if (!workerText.includes("charge-log-v17")) failures.push("service worker is missing charge-log-v17");

const longStreet = "123 An Extraordinarily Long Street Name That Should Ellipsize, West Coast Plaza, Singapore 127371";
const mall = "City Square Mall, 180 Kitchener Rd, Singapore 208539";
const westgate = "3 Gateway Drive, Westgate, Singapore 608532";

function session(patch) {
  return {
    rate: null,
    durationMin: 30,
    odometerKm: null,
    batteryBefore: null,
    batteryAfter: null,
    vehicleId: "car-1",
    chargeType: null,
    costMyr: null,
    providerName: null,
    createdAt: patch.startedAt,
    updatedAt: patch.startedAt,
    ...patch,
  };
}

const seeded = {
  sessions: [
    session({
      id: "mall-1",
      provider: "cdg",
      location: mall,
      startedAt: "2026-12-01T10:00:00+08:00",
      kwh: 20,
      cost: 10,
      durationMin: 40,
      chargeType: "ac",
    }),
    session({
      id: "mall-2",
      provider: "cdg",
      location: mall,
      startedAt: "2026-12-03T10:00:00+08:00",
      kwh: 10,
      cost: 5,
      durationMin: 20,
      chargeType: "ac",
    }),
    session({
      id: "west",
      provider: "tesla",
      location: westgate,
      startedAt: "2026-12-08T18:00:00+08:00",
      kwh: 40,
      cost: 32,
      durationMin: 25,
    }),
    session({
      id: "home",
      provider: "home",
      location: "Home",
      startedAt: "2026-12-09T01:00:00+08:00",
      kwh: 12,
      cost: 3.6,
      durationMin: 180,
    }),
    session({
      id: "long",
      provider: "other",
      providerName: "Shell Recharge",
      location: longStreet,
      startedAt: "2026-12-10T12:00:00+08:00",
      kwh: 8,
      cost: 6,
      durationMin: 50,
      chargeType: "ac",
    }),
  ],
  settings: {
    batteryKwh: 75,
    currency: "SGD",
    petrolMonthly: null,
    vehicles: [{ id: "car-1", name: "Tesla Model Y", batteryKwh: 75, brand: "Tesla", model: "Model Y" }],
    primaryVehicleId: "car-1",
    legacyVehicleId: "car-1",
    lastVehicleId: "car-1",
    homeElectricityRate: 0.3,
    patternNudge: false,
    customProviders: ["Shell Recharge"],
  },
};

for (const theme of ["light", "dark"]) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "en-SG",
    timezoneId: "Asia/Singapore",
    colorScheme: theme === "dark" ? "light" : "dark",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  await page.addInitScript(
    ({ mode, database }) => {
      localStorage.setItem("charge-log.appearance", mode);
      localStorage.setItem("charge-log.v1", JSON.stringify(database));
    },
    { mode: theme, database: seeded },
  );

  await page.goto(base);
  await page.getByRole("heading", { name: "Charge Log", exact: true }).waitFor();
  await page.getByRole("button", { name: /City Square Mall/ }).first().waitFor();
  const recentText = await page.locator(".sessions").innerText();
  if (/Kitchener|208539|608532|127371/.test(recentText)) {
    failures.push(`${theme} recent: full address is on a card (${recentText.replace(/\n/g, " | ")})`);
  }
  if (!recentText.includes("City Square Mall")) failures.push(`${theme} recent: missing short name`);
  if (!recentText.includes("3 Gateway Drive Westgate")) failures.push(`${theme} recent: street-number address was not shortened`);
  await overflow(page, theme, "home");

  await page.getByRole("button", { name: "Insights", exact: true }).click();
  await page.getByText("Spend by provider").waitFor();
  await page.getByRole("button", { name: /Most frequent, City Square Mall, CDG Energy, 2 visits/ }).waitFor();
  await page.getByRole("button", { name: /Cheapest charger/ }).waitFor();
  await page.getByRole("button", { name: /Most expensive/ }).waitFor();
  const footer = await page.locator(".acdc-foot").count();
  if (footer !== 0) failures.push(`${theme} insights: AC/DC footer sentence is still rendered`);
  if ((await page.locator(".mix-bar").count()) !== 1) failures.push(`${theme} insights: missing spend bar`);
  if ((await page.locator(".brand-bar").count()) < 2) failures.push(`${theme} insights: missing per-brand bars`);
  const bodyText = await page.locator("body").innerText();
  if (/tariff/i.test(bodyText)) failures.push(`${theme} insights: tariff is visible`);
  if (bodyText.includes("of charging time")) failures.push(`${theme} insights: old AC/DC sentence is visible`);
  if (!bodyText.includes("Home")) failures.push(`${theme} insights: Home is missing from the totals`);
  await overflow(page, theme, "insights");
  await page.screenshot({ path: `screenshots/v11-insights-${theme}.png`, fullPage: true });

  await page.getByRole("button", { name: /Most frequent, City Square Mall/ }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("heading", { name: "City Square Mall" }).waitFor();
  await sheet.getByText("CDG Energy").waitFor();
  await sheet.getByText(mall).waitFor();
  const maps = sheet.getByRole("link", { name: "Open in Google Maps" });
  const href = await maps.getAttribute("href");
  const expected = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mall)}`;
  if (href !== expected) failures.push(`${theme} maps href ${href}`);
  const target = await maps.getAttribute("target");
  const rel = await maps.getAttribute("rel");
  if (target !== "_blank") failures.push(`${theme} maps target ${target}`);
  if (!rel?.includes("noopener")) failures.push(`${theme} maps rel ${rel}`);
  await sheet.getByRole("button", { name: "Copy address" }).click();
  await page.getByRole("status").filter({ hasText: "Copied" }).waitFor();
  await page.screenshot({ path: `screenshots/v11-place-${theme}.png` });
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden" });

  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: () => Promise.reject(new DOMException("Share canceled", "AbortError")),
    });
  });
  await page.getByRole("button", { name: /Most expensive/ }).click();
  const shareSheet = page.getByRole("dialog");
  await shareSheet.getByRole("button", { name: "Share location" }).click();
  await shareSheet.getByRole("heading", { name: "3 Gateway Drive Westgate" }).waitFor();
  await page.keyboard.press("Escape");
  await shareSheet.waitFor({ state: "hidden" });

  await page.getByRole("button", { name: /Cheapest charger/ }).click();
  await page.getByRole("dialog").waitFor();
  await page.locator(".sheet-backdrop").click({ position: { x: 8, y: 8 } });
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await overflow(page, theme, "insights-after-sheet");

  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("heading", { name: "Add a charge" }).waitFor();
  const other = await page.getByRole("button", { name: "Other", exact: true }).count();
  if (other !== 0) failures.push(`${theme} add: Other chip is still shown`);
  await page.getByRole("button", { name: "Shell Recharge" }).waitFor();
  await page.getByRole("button", { name: "+ Add" }).click();
  const field = page.getByRole("combobox", { name: "Provider name" });
  await field.waitFor();
  const fontSize = await field.evaluate((el) => getComputedStyle(el).fontSize);
  if (fontSize !== "16px") failures.push(`${theme} add: provider field is ${fontSize}`);
  await field.fill("Ze");
  await page.getByRole("option", { name: "Zeekr" }).waitFor();
  await field.fill("Harbour Charge");
  await page.getByRole("option", { name: "Add “Harbour Charge”" }).click();
  await page.getByRole("button", { name: "Harbour Charge" }).waitFor();
  await overflow(page, theme, "add");
  await page.screenshot({ path: `screenshots/v11-add-${theme}.png`, fullPage: true });

  if (errors.length) failures.push(`${theme}: ${errors.join(" | ")}`);
  await context.close();
}

for (const theme of ["light", "dark"]) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "en-SG",
    timezoneId: "Asia/Singapore",
    colorScheme: theme === "dark" ? "light" : "dark",
  });
  const page = await context.newPage();
  await page.addInitScript((mode) => {
    localStorage.setItem("charge-log.appearance", mode);
  }, theme);
  await page.goto(base);
  await page.getByRole("button", { name: "Load sample data" }).click();
  await page.getByText("S$64.18").waitFor();
  await page.getByRole("button", { name: "Insights", exact: true }).click();
  await page.getByRole("button", { name: /Most frequent, City Square Mall, Tesla, 5 visits/ }).waitFor();
  await page.getByRole("button", { name: /Cheapest charger, S\$0\.680\/kWh, City Square Mall · Tesla · 5 sessions/ }).waitFor();
  await page.getByRole("button", { name: /Most expensive.*S\$13\.89/ }).waitFor();
  const sampleText = await page.locator("body").innerText();
  if (sampleText.includes("of charging time")) failures.push(`${theme} sample: old AC/DC sentence is visible`);
  if (/tariff/i.test(sampleText)) failures.push(`${theme} sample: tariff is visible`);
  await overflow(page, theme, "sample-insights");
  if (theme === "light") await page.screenshot({ path: "screenshots/v11-sample-insights-light.png", fullPage: true });
  await context.close();
}

await browser.close();
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("v11 light and dark checks passed");

async function overflow(page, theme, name) {
  const hit = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > width + 1) {
      return `document ${document.documentElement.scrollWidth}>${width}`;
    }
    for (const el of document.querySelectorAll("body *")) {
      const style = getComputedStyle(el);
      if (style.position === "fixed") continue;
      const box = el.getBoundingClientRect();
      if (box.width > 0 && box.right > width + 1) {
        const label = el.className && typeof el.className === "string" ? el.className : el.tagName;
        return `${label} right ${Math.round(box.right)}`;
      }
    }
    return "";
  });
  if (hit) failures.push(`${theme} ${name}: horizontal overflow ${hit}`);
}
