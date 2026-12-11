import { chromium, devices } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const base = "http://127.0.0.1:4173/charge-log/";
const shots = "/opt/cursor/artifacts";
await mkdir(shots, { recursive: true });

function todaySG() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Singapore",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function fail(message) {
  throw new Error(message);
}

const browser = await chromium.launch();
const context = await browser.newContext({
  ...devices["iPhone 13"],
  viewport: { width: 390, height: 844 },
  screen: { width: 390, height: 844 },
  locale: "en-SG",
  timezoneId: "Asia/Singapore",
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error)));
await page.route("https://open.er-api.com/**", (route) => route.abort());

const viewport = page.viewportSize();
if (!viewport || viewport.width !== 390 || viewport.height !== 844) {
  fail(`expected a 390×844 viewport, got ${viewport?.width}×${viewport?.height}`);
}

await page.addInitScript(() => {
  localStorage.setItem(
    "charge-log.v1",
    JSON.stringify({
      sessions: [
        {
          id: "old-1",
          provider: "tesla",
          location: "City Square Mall",
          startedAt: "2026-12-08T10:00:00+08:00",
          kwh: 10,
          cost: 6.8,
          rate: 0.68,
          durationMin: 20,
          odometerKm: null,
          batteryBefore: null,
          batteryAfter: null,
          createdAt: "2026-12-08T10:00:00+08:00",
          updatedAt: "2026-12-08T10:00:00+08:00",
        },
      ],
      settings: { batteryKwh: 75, currency: "SGD", petrolMonthly: null },
    }),
  );
});

const manifest = await page.request.get(new URL("manifest.webmanifest", base).href);
const worker = await page.request.get(new URL("sw.js", base).href);
if (!manifest.ok() || !worker.ok()) fail(`PWA files missing manifest=${manifest.status()} sw=${worker.status()}`);
const workerText = await worker.text();
if (!workerText.includes("charge-log-v3")) fail("service worker is not on the v3 cache");
if (!workerText.includes("skipWaiting")) fail("service worker does not skip waiting");
if (!workerText.includes("clientsClaim")) fail("service worker does not claim clients");

await page.goto(base);
await page.getByText("S$6.80").first().waitFor();
await page.getByText("10 kWh · 1 session").waitFor();
if ((await page.getByRole("button", { name: "All", exact: true }).count()) !== 0) fail("1-car home shows a car filter");
if ((await page.locator(".mini-badge").count()) !== 0) fail("1-car home shows a car badge");
const migrated = await page.evaluate(() => JSON.parse(localStorage.getItem("charge-log.v1")));
if (migrated.settings.batteryKwh !== 75) fail("migrated pack size was not kept");
if (migrated.settings.currency !== "SGD") fail(`currency changed to ${migrated.settings.currency}`);
if (migrated.sessions[0].kwh !== 10 || migrated.sessions[0].cost !== 6.8) fail("migrated session changed");
await page.screenshot({ path: `${shots}/phase2-home-one-car.png` });

await page.getByRole("button", { name: "Add", exact: true }).click();
await page.getByRole("heading", { name: "Add a charge" }).waitFor();
if ((await page.getByRole("group", { name: "Car" }).count()) !== 0) fail("1-car add form shows a car picker");
if ((await page.locator("#field-date").inputValue()) !== todaySG()) fail(`date default was ${await page.locator("#field-date").inputValue()}`);
if ((await page.getByRole("button", { name: "AC", exact: true }).getAttribute("aria-pressed")) !== "false") fail("AC started selected");
if ((await page.getByRole("button", { name: "DC", exact: true }).getAttribute("aria-pressed")) !== "false") fail("DC started selected");
await page.getByRole("button", { name: "AC", exact: true }).click();
if ((await page.getByRole("button", { name: "AC", exact: true }).getAttribute("aria-pressed")) !== "true") fail("AC did not toggle on");
await page.getByRole("button", { name: "AC", exact: true }).click();
if ((await page.getByRole("button", { name: "AC", exact: true }).getAttribute("aria-pressed")) !== "false") fail("AC did not toggle off");
await page.getByRole("button", { name: "Tesla Supercharger" }).click();
if ((await page.getByRole("button", { name: "DC", exact: true }).getAttribute("aria-pressed")) !== "true") {
  fail("Tesla Supercharger did not select DC");
}
await page.getByRole("button", { name: "Volt" }).click();
if ((await page.getByRole("button", { name: "DC", exact: true }).getAttribute("aria-pressed")) !== "false") {
  fail("leaving Tesla kept an unconfirmed DC");
}
await page.getByRole("button", { name: "Tesla Supercharger" }).click();
if ((await page.getByRole("button", { name: "DC", exact: true }).getAttribute("aria-pressed")) !== "true") {
  fail("Tesla Supercharger did not select DC again");
}
await page.getByRole("button", { name: "AC", exact: true }).click();
if ((await page.getByRole("button", { name: "AC", exact: true }).getAttribute("aria-pressed")) !== "true") {
  fail("AC did not override the Tesla suggestion");
}
await page.getByRole("button", { name: "SP Mobility" }).click();
if ((await page.getByRole("button", { name: "AC", exact: true }).getAttribute("aria-pressed")) !== "true") {
  fail("leaving Tesla cleared a manual AC choice");
}
await page.getByRole("button", { name: "AC", exact: true }).click();
if ((await page.getByRole("button", { name: "DC", exact: true }).getAttribute("aria-pressed")) !== "false") {
  fail("DC was selected after clearing AC");
}
await page.getByRole("button", { name: "Tesla Supercharger" }).click();
if ((await page.getByRole("button", { name: "DC", exact: true }).getAttribute("aria-pressed")) !== "false") {
  fail("Tesla put DC back after it was cleared");
}
await page.getByRole("button", { name: "DC", exact: true }).click();
if ((await page.getByRole("button", { name: "DC", exact: true }).getAttribute("aria-pressed")) !== "true") fail("DC did not toggle back on");
await page.getByRole("button", { name: "DC", exact: true }).click();
await page.screenshot({ path: `${shots}/phase2-add-one-car.png`, fullPage: true });
await page.getByRole("button", { name: "SP Mobility" }).click();
await page.locator("#field-cost").fill("12.50");
await page.getByRole("button", { name: "Save session" }).click();
await page.getByText("10 kWh · 2 sessions").waitFor();
await page.getByText("S$19.30").first().waitFor();
const cashText = await page.getByRole("button", { name: /SP Mobility/ }).innerText();
if (cashText.includes("kWh") || cashText.includes("NaN") || cashText.includes("Infinity")) {
  fail(`dollar-only row looked wrong: ${cashText}`);
}

await page.getByRole("button", { name: "Insights", exact: true }).click();
await page.getByText("S$0.680/kWh").waitFor();
await page.getByText("Across 1 session.").waitFor();
const earlyInsights = await page.locator("body").innerText();
if (earlyInsights.includes("NaN") || earlyInsights.includes("Infinity")) fail("insights produced NaN before a second car");
if (earlyInsights.includes("By car") || earlyInsights.includes("fast DC")) fail("1-car insights showed multi-car or AC/DC copy");

await page.getByRole("button", { name: "Settings" }).click();
await page.getByRole("heading", { name: "Cars" }).waitFor();
const currency = page.getByLabel("Default currency");
if ((await currency.inputValue()) !== "SGD") fail(`default currency was ${await currency.inputValue()}`);
if ((await currency.locator("option").allTextContents()).join(",") !== "SGD,USD,MYR,EUR,GBP,AUD") {
  fail("currency dropdown is not the native list");
}
if ((await page.getByRole("radiogroup", { name: "Currency" }).count()) !== 0) fail("currency is still a row of pills");
const addCar = page.getByRole("button", { name: "Add a car" });
const addCarBox = await addCar.boundingBox();
if (!addCarBox || addCarBox.y > 360 || addCarBox.y + addCarBox.height > 844) {
  fail(`Add a car is not at the top of the phone screen: ${JSON.stringify(addCarBox)}`);
}
const pack = page.getByLabel("Battery capacity in kilowatt hours");
if ((await pack.inputValue()) !== "75") fail(`pack size after migration was ${await pack.inputValue()}`);
if ((await page.getByRole("button", { name: "Primary" }).count()) !== 0) fail("single car shows a Primary control");
if ((await page.getByRole("button", { name: "Remove" }).count()) !== 0) fail("single car shows Remove");
const carName = page.getByLabel("Car name");
await carName.fill("Model Y");
await carName.blur();
await page.getByRole("button", { name: "Add a car" }).click();
const secondName = page.getByLabel("Name for Car 2");
await secondName.fill("BYD Atto 3");
await secondName.blur();
const secondPack = page.getByLabel("Battery capacity for BYD Atto 3", { exact: true });
await secondPack.fill("60.5");
await secondPack.blur();
await page.getByRole("button", { name: "Back" }).click();
await page.getByRole("button", { name: "Home", exact: true }).click();

await page.getByRole("button", { name: "All", exact: true }).waitFor();
await page.getByRole("button", { name: "Model Y", exact: true }).waitFor();
await page.getByRole("button", { name: "BYD Atto 3", exact: true }).waitFor();
if ((await page.locator(".mini-badge").count()) < 2) fail("car badges missing on a 2-car home");
await page.screenshot({ path: `${shots}/phase2-home-two-cars.png`, fullPage: true });

await page.getByRole("button", { name: "Add", exact: true }).click();
await page.getByRole("group", { name: "Car" }).waitFor();
if ((await page.getByRole("button", { name: "Model Y", exact: true }).getAttribute("aria-pressed")) !== "true") {
  fail("new charge did not default to the last-used car");
}
await page.getByRole("button", { name: "BYD Atto 3", exact: true }).click();
await page.getByRole("button", { name: "DC", exact: true }).click();
await page.getByRole("button", { name: "AC", exact: true }).click();
if ((await page.getByRole("button", { name: "DC", exact: true }).getAttribute("aria-pressed")) !== "false") fail("DC override failed");
await page.getByRole("button", { name: "DC", exact: true }).click();
await page.locator("#field-date").fill("2026-12-01");
await page.getByRole("button", { name: "Other", exact: true }).click();
await page.locator("#field-kwh").fill("40");
await page.getByRole("button", { name: "MYR", exact: true }).click();
await page.getByText("offline estimate").waitFor();
await page.locator("#field-myr").fill("65");
await page.locator("#field-myr").blur();
if ((await page.locator("#field-cost").inputValue()) !== "20.15") {
  fail(`SGD preview was ${await page.locator("#field-cost").inputValue()}`);
}
await page.locator("#field-cost").fill("19.90");
await page.locator("#field-location").fill("Johor Bahru");
await page.screenshot({ path: `${shots}/phase2-add-myr.png`, fullPage: true });
await page.getByRole("button", { name: "Save session" }).click();

await page.getByText("S$39.20").first().waitFor();
await page.getByText("50 kWh · 3 sessions").waitFor();
const jb = await page.getByRole("button", { name: /Johor Bahru/ }).innerText();
if (!jb.includes("RM 65.00") || !jb.includes("DC") || !jb.includes("1 Dec") || !jb.includes("BYD Atto 3")) {
  fail(`MYR row looked wrong: ${jb}`);
}
const homeText = await page.locator("body").innerText();
if (homeText.includes("NaN") || homeText.includes("Infinity")) fail("home produced NaN");

await page.getByRole("button", { name: "BYD Atto 3", exact: true }).click();
await page.getByText("S$19.90").first().waitFor();
await page.getByText("40 kWh · 1 session").waitFor();
if ((await page.locator(".session").count()) !== 1) fail("car filter did not narrow the list");
await page.getByRole("button", { name: "Model Y", exact: true }).click();
await page.getByText("S$19.30").first().waitFor();
await page.getByText("10 kWh · 2 sessions").waitFor();
if (await page.getByRole("button", { name: /Johor Bahru/ }).count()) fail("Model Y filter included the other car");
await page.getByRole("button", { name: "All", exact: true }).click();
await page.getByText("S$39.20").first().waitFor();

await page.getByRole("button", { name: "Insights", exact: true }).click();
await page.getByText("51% fast DC").waitFor();
await page.getByText("Fast DC was S$19.90 of December's S$39.20.").waitFor();
await page.getByText("2 sessions aren't tagged.").waitFor();
await page.getByText("2 cars").waitFor();
await page.getByText("December spend for each car.").waitFor();
const insights = await page.locator("body").innerText();
if (!insights.includes("Model Y") || !insights.includes("S$19.30") || !insights.includes("S$0.680/kWh")) {
  fail("per-car comparison missing Model Y figures");
}
if (!insights.includes("BYD Atto 3") || !insights.includes("S$19.90") || !insights.includes("S$0.497/kWh")) {
  fail(`per-car comparison missing Atto figures:\n${insights}`);
}
if (insights.includes("/km")) fail("cost per km appeared without odometer readings");
if (insights.includes("NaN") || insights.includes("Infinity")) fail("insights produced NaN");
await page.screenshot({ path: `${shots}/phase2-insights.png`, fullPage: true });

await page.getByRole("button", { name: "Add", exact: true }).click();
await page.locator("input[type=file]").setInputFiles("scripts/fixtures/tesla-receipt.png");
await page.getByText("Filled in what I could. Give it a quick check.").waitFor({ timeout: 90000 });
await page.getByRole("button", { name: "DC", pressed: true }).waitFor();
if ((await page.getByRole("button", { name: "AC", exact: true }).getAttribute("aria-pressed")) !== "false") {
  fail("Tesla receipt also selected AC");
}
if ((await page.locator("#field-kwh").inputValue()) !== "16.6946") fail("Tesla OCR missed kWh");
await page.getByRole("button", { name: "AC", exact: true }).click();
if ((await page.getByRole("button", { name: "AC", exact: true }).getAttribute("aria-pressed")) !== "true") fail("manual AC override failed");
await page.getByRole("button", { name: "Back" }).click();
await page.getByRole("button", { name: "Discard" }).click();

await page.getByRole("button", { name: "Settings" }).click();
const [download] = await Promise.all([
  page.waitForEvent("download"),
  page.getByRole("button", { name: "Export CSV" }).click(),
]);
const csv = await readFile(await download.path(), "utf8");
if (!csv.includes("vehicle") || !csv.includes("charge_type") || !csv.includes("cost_myr")) fail(`CSV header missing new columns:\n${csv.slice(0, 200)}`);
if (!csv.includes("Model Y") || !csv.includes("BYD Atto 3") || !csv.includes("65.00")) fail("CSV dropped car or ringgit");
await writeFile(`${shots}/phase2-export.csv`, csv);

await page.locator('input[type="file"]').setInputFiles({
  name: "legacy.csv",
  mimeType: "text/csv",
  buffer: Buffer.from("provider,location,date,kwh,cost\nTesla,Old Site,2026-11-02,8,5.44\nVolt,Cash Stop,2026-11-03,,3.20\n"),
});
await page.getByRole("button", { name: "Replace", exact: true }).click();
await page.getByText("Imported 2 sessions").waitFor();
await page.getByRole("button", { name: "Back" }).click();
await page.getByText("No sessions yet this month").waitFor();
await page.getByRole("button", { name: /Old Site/ }).waitFor();
const legacyCash = await page.getByRole("button", { name: /Cash Stop/ }).innerText();
if (legacyCash.includes("kWh") || !legacyCash.includes("Model Y") || !legacyCash.includes("S$3.20")) {
  fail(`legacy import row looked wrong: ${legacyCash}`);
}
await page.getByRole("button", { name: "BYD Atto 3", exact: true }).click();
await page.getByText("No sessions for this car yet.").waitFor();
const afterImport = await page.locator("body").innerText();
if (afterImport.includes("NaN") || afterImport.includes("Infinity")) fail("legacy import produced NaN");

await page.getByRole("button", { name: "Insights", exact: true }).click();
await page.getByText("S$0.680/kWh").first().waitFor();
const finalInsights = await page.locator("body").innerText();
if (finalInsights.includes("NaN") || finalInsights.includes("Infinity")) fail("insights NaN after a legacy import");

if (errors.length) fail(errors.join("\n"));
await browser.close();
console.log("phase 2 verified");
