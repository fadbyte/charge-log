import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const base = process.env.BASE_URL ?? "http://127.0.0.1:4173/charge-log/";
await mkdir("screenshots", { recursive: true });

const browser = await chromium.launch();
const failures = [];

for (const theme of ["light", "dark"]) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "en-SG",
    timezoneId: "Asia/Singapore",
    colorScheme: theme,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });

  await page.addInitScript((mode) => {
    localStorage.setItem("charge-log.appearance", mode);
  }, theme);

  await page.goto(base);
  await page.getByRole("button", { name: "Load sample data" }).click();
  await page.getByText("S$64.18").waitFor();

  const screens = [
    async () => {
      await page.getByRole("heading", { name: "Charge Log", exact: true }).waitFor();
    },
    async () => {
      await page.getByRole("button", { name: "Insights", exact: true }).click();
      await page.getByText("Spend by provider", { exact: false }).waitFor();
      await page.getByText("AC vs DC", { exact: false }).waitFor();
      await page.getByText("Charging habits", { exact: false }).waitFor();
      await page.getByText("Highlights", { exact: false }).waitFor();
      await page.getByRole("button", { name: "Log Start → End %" }).waitFor();
    },
    async () => {
      await page.getByRole("button", { name: "Add", exact: true }).click();
      await page.getByText("Upload receipt or PDF invoice").waitFor();
      const accept = await page.locator("input[type=file]").first().getAttribute("accept");
      if (accept !== "image/*,application/pdf") failures.push(`${theme}: file accept is ${accept}`);
      await page.getByRole("button", { name: "Home", exact: true }).click();
      await page.getByText("Home electricity rate (S$/kWh)").waitFor();
      await page.getByLabel("Charger type").getByRole("button", { name: "AC", pressed: true }).waitFor();
      await page.getByText("Battery %", { exact: false }).waitFor();
      await page.locator("#field-location").waitFor();
      if ((await page.locator("#field-location").inputValue()) !== "Home") {
        failures.push(`${theme}: Home did not fill the location`);
      }
    },
    async () => {
      await page.getByRole("button", { name: "Back" }).click();
      await page.getByRole("button", { name: "Discard" }).click();
      await page.getByRole("button", { name: "Settings" }).click();
      await page.getByRole("heading", { name: "Settings" }).waitFor();
      await page.getByText("System follows your phone's Light or Dark setting.").waitFor();
      await page.getByRole("button", { name: theme === "dark" ? "Dark" : "Light", pressed: true }).waitFor();
      await page.getByRole("switch", { name: "Pattern nudge" }).waitFor();
      await page.getByLabel("Home electricity rate").waitFor();
      const body = await page.locator("body").innerText();
      if (/tariff/i.test(body)) failures.push(`${theme}: tariff appeared in the settings copy`);
    },
  ];

  for (const step of screens) {
    await step();
    const overflow = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth > width + 1) {
        return `document ${document.documentElement.scrollWidth}>${width}`;
      }
      const nodes = [...document.querySelectorAll("body *")];
      for (const el of nodes) {
        const box = el.getBoundingClientRect();
        if (box.width > 0 && box.right > width + 1) {
          const name = el.className && typeof el.className === "string" ? el.className : el.tagName;
          return `${name} right ${Math.round(box.right)}`;
        }
      }
      return "";
    });
    if (overflow) failures.push(`${theme}: horizontal overflow ${overflow}`);
    const themeState = await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      color: document.querySelector('meta[name="theme-color"]')?.getAttribute("content"),
    }));
    if (themeState.theme !== theme) failures.push(`${theme}: data-theme is ${themeState.theme}`);
    if (themeState.color !== (theme === "dark" ? "#000000" : "#FFFFFF")) {
      failures.push(`${theme}: theme-color is ${themeState.color}`);
    }
  }

  await page.screenshot({ path: `screenshots/v9-${theme}-settings.png`, fullPage: true });
  if (errors.length) failures.push(`${theme}: ${errors.join(" | ")}`);
  await context.close();
}

await browser.close();
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("v9 light and dark checks passed");
