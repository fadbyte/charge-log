import { chromium, devices } from "playwright";
import { mkdir } from "node:fs/promises";

const base = "http://127.0.0.1:4173/charge-log/";
await mkdir("screenshots", { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  ...devices["iPhone 13"],
  locale: "en-SG",
  timezoneId: "Asia/Singapore",
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error)));

const manifest = await page.request.get(new URL("manifest.webmanifest", base).href);
const worker = await page.request.get(new URL("sw.js", base).href);
if (!manifest.ok() || !worker.ok()) {
  throw new Error(`PWA files missing manifest=${manifest.status()} sw=${worker.status()}`);
}
const manifestJson = await manifest.json();
if (manifestJson.display !== "standalone" || !manifestJson.icons?.length) {
  throw new Error("Manifest is not installable");
}

await page.goto(base);
await page.getByRole("heading", { name: "No charges yet" }).waitFor();
await page.getByRole("button", { name: "Load sample data" }).click();
await page.getByText("S$64.18").waitFor();
await page.getByText("93.6 kWh · 6 sessions").waitFor();
await page.getByText("By month").waitFor();
await page.getByRole("button", { name: /City Square Mall/ }).first().waitFor();
await page.screenshot({ path: "screenshots/home.png" });
await page.screenshot({ path: "screenshots/home-full.png", fullPage: true });

await page.reload();
await page.getByText("S$64.18").waitFor();

await page.getByRole("button", { name: "Insights", exact: true }).click();
await page.getByText("S$0.686/kWh").waitFor();
await page.getByText("Tesla Supercharger is the cheapest of the three.").waitFor();
await page.getByText("S$44.36 more").waitFor();
await page.getByText("224% more").waitFor();
await page.screenshot({ path: "screenshots/insights.png" });
await page.screenshot({ path: "screenshots/insights-full.png", fullPage: true });

await page.getByRole("button", { name: "Add", exact: true }).click();
await page.getByRole("heading", { name: "Add a charge" }).waitFor();
await page.screenshot({ path: "screenshots/add.png" });
await page.screenshot({ path: "screenshots/add-full.png", fullPage: true });

await page.locator("input[type=file]").setInputFiles("scripts/fixtures/tesla-receipt.png");
await page.getByText("Filled in what I could. Give it a quick check.").waitFor({ timeout: 90000 });
await page.getByRole("button", { name: "Tesla Supercharger", pressed: true }).waitFor();
if ((await page.locator("#field-kwh").inputValue()) !== "16.6946") {
  throw new Error(`kWh prefill was ${await page.locator("#field-kwh").inputValue()}`);
}
if ((await page.locator("#field-cost").inputValue()) !== "11.35") {
  throw new Error(`cost prefill was ${await page.locator("#field-cost").inputValue()}`);
}
if ((await page.locator("#field-date").inputValue()) !== "2026-11-30") {
  throw new Error(`date prefill was ${await page.locator("#field-date").inputValue()}`);
}
if ((await page.locator("#field-time").inputValue()) !== "18:37") {
  throw new Error(`time prefill was ${await page.locator("#field-time").inputValue()}`);
}
if ((await page.locator("#field-location").inputValue()) !== "City Square Mall") {
  throw new Error(`location prefill was ${await page.locator("#field-location").inputValue()}`);
}
await page.screenshot({ path: "screenshots/add-filled.png" });

await page.getByRole("button", { name: "Back" }).click();
await page.getByRole("button", { name: "Discard" }).click();
await page.getByText("S$64.18").waitFor();

await page.getByRole("button", { name: "Add", exact: true }).click();
await page.getByRole("button", { name: "Volt", exact: true }).click();
await page.locator("#field-kwh").fill("33");
await page.locator("#field-cost").fill("8.40");
await page.locator("#field-location").fill("Home");
await page.getByRole("button", { name: "Odometer and battery" }).click();
await page.locator("#field-odometer").fill("25000");
await page.locator("#field-batteryBefore").fill("20");
await page.locator("#field-batteryAfter").fill("70");
await page.getByRole("button", { name: "Save session" }).click();
await page.getByRole("button", { name: /Home/ }).first().waitFor();
await page.getByText("S$72.58").waitFor();

await page.getByRole("button", { name: "Insights", exact: true }).click();
await page.getByText("9% loss").waitFor();
await page.getByRole("button", { name: "Home", exact: true }).click();
await page.getByRole("button", { name: /Edit Home/ }).click();
await page.getByRole("button", { name: "Delete session" }).click();
await page.getByRole("button", { name: "Delete", exact: true }).click();
await page.getByText("S$64.18").waitFor();

await page.getByRole("button", { name: "Settings" }).click();
await page.getByRole("heading", { name: "Settings" }).waitFor();
await page.getByLabel("Battery capacity in kilowatt hours").fill("75");
await page.getByLabel("Battery capacity in kilowatt hours").blur();
await page.getByRole("radio", { name: "US$ USD" }).click();
await page.getByRole("button", { name: "Back" }).click();
await page.getByText("US$64.18").waitFor();
await page.getByRole("button", { name: "Settings" }).click();
await page.getByRole("radio", { name: "S$ SGD" }).click();
await page.getByLabel("Battery capacity in kilowatt hours").fill("60");
await page.getByLabel("Battery capacity in kilowatt hours").blur();
await page.getByLabel("Monthly fuel spend").fill("280");
await page.getByLabel("Monthly fuel spend").blur();
await page.getByRole("button", { name: "Insights", exact: true }).click();
await page.getByText("Vs petrol / diesel").waitFor();
await page.getByText("S$215.82 saved").waitFor();

if (errors.length) throw new Error(errors.join("\n"));
await browser.close();
console.log("verified");
