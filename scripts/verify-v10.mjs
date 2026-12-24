import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const base = process.env.BASE_URL ?? "http://127.0.0.1:4173/charge-log/";
await mkdir("screenshots", { recursive: true });

const browser = await chromium.launch();
const failures = [];

function near(actual, expected, tolerance, label) {
  if (Math.abs(actual - expected) > tolerance) {
    failures.push(`${label}: ${actual} expected ${expected} ±${tolerance}`);
  }
}

const worker = await (await browser.newContext()).request.get(new URL("sw.js", base).href);
const workerText = await worker.text();
if (!worker.ok()) failures.push(`service worker status ${worker.status()}`);
if (!workerText.includes("charge-log-v16")) failures.push("service worker is missing charge-log-v16");
if (workerText.includes(["charge-log", "v9"].join("-"))) failures.push("service worker still mentions the retired cache");

for (const theme of ["light", "dark"]) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "en-SG",
    timezoneId: "Asia/Singapore",
    // Opposite of the in-app setting, so a media query cannot fake the theme.
    colorScheme: theme === "dark" ? "light" : "dark",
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
  await page.getByRole("heading", { name: "Charge Log", exact: true }).waitFor();
  await measure(page, theme, "home-empty");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("heading", { name: "Add a car" }).waitFor();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("heading", { name: "Add a car" }).waitFor({ state: "hidden" });

  await page.getByRole("button", { name: "Load sample data" }).click();
  await page.getByText("S$64.18").waitFor();

  const screens = [
    ["home", async () => page.getByRole("heading", { name: "Charge Log", exact: true }).waitFor()],
    ["insights", async () => {
      await page.getByRole("button", { name: "Insights", exact: true }).click();
      await page.getByText("Spend by provider").waitFor();
      await page.getByText("AC vs DC").waitFor();
    }],
    ["settings", async () => {
      await page.getByRole("button", { name: "Settings" }).click();
      await page.getByRole("heading", { name: "Settings" }).waitFor();
    }],
    ["add", async () => {
      await page.getByRole("button", { name: "Back" }).click();
      await page.getByRole("button", { name: "Add", exact: true }).click();
      await page.getByRole("heading", { name: "Add a charge" }).waitFor();
      await page.getByText("Upload receipt or PDF invoice").waitFor();
    }],
  ];

  for (const [name, open] of screens) {
    await open();
    await overflow(page, theme, name);
    if (name === "add") {
      const tabs = await page.locator(".tabbar").count();
      if (tabs !== 0) failures.push(`${theme} add: tab bar should stay off the charge form`);
      const pad = await page.locator(".page-form").evaluate((el) => getComputedStyle(el).paddingBottom);
      if (parseFloat(pad) < 28) failures.push(`${theme} add: form padding ${pad}`);
      continue;
    }
    await measure(page, theme, name);
    await cleared(page, theme, name);
  }

  if (theme === "light") {
    await page.screenshot({ path: "screenshots/v10-add-light.png", fullPage: false });
  }
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Insights", exact: true }).click();
  await page.getByText("AC vs DC").waitFor();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.screenshot({ path: `screenshots/v10-tabbar-${theme}.png` });

  if (errors.length) failures.push(`${theme}: ${errors.join(" | ")}`);
  await context.close();
}

await browser.close();
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("v10 light and dark checks passed");

async function overflow(page, theme, name) {
  const hit = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > width + 1) {
      return `document ${document.documentElement.scrollWidth}>${width}`;
    }
    for (const el of document.querySelectorAll("body *")) {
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

async function measure(page, theme, name) {
  const measured = await page.evaluate(() => {
    const bar = document.querySelector(".tabbar");
    const tab = document.querySelector(".tab-add");
    const mark = document.querySelector(".tab-mark");
    const svg = mark?.querySelector("svg");
    const path = svg?.querySelector("path");
    const label = [...(tab?.children ?? [])].find((el) => el.classList?.contains("tab-mark") === false);
    if (!bar || !tab || !mark || !svg || !path || !label) return { missing: true };
    const markBox = mark.getBoundingClientRect();
    const tabBox = tab.getBoundingClientRect();
    const barBox = bar.getBoundingClientRect();
    const svgBox = svg.getBoundingClientRect();
    const cx = markBox.left + markBox.width / 2;
    const probes = [markBox.top + 3, markBox.top + markBox.height / 2, markBox.bottom - 3].map((y) => {
      const el = document.elementFromPoint(cx, y);
      return Boolean(el && (el === tab || tab.contains(el)));
    });
    const labels = [...document.querySelectorAll(".tab")].map((button) => {
      const span = [...button.querySelectorAll("span")].find((el) => !el.classList.contains("tab-mark"));
      const range = document.createRange();
      range.selectNodeContents(span);
      return { text: span.textContent.trim(), bottom: range.getBoundingClientRect().bottom };
    });
    const before = getComputedStyle(bar, "::before");
    const markStyle = getComputedStyle(mark);
    const labelStyle = getComputedStyle(label);
    const pageStyle = getComputedStyle(document.querySelector(".page"));
    return {
      missing: false,
      theme: document.documentElement.dataset.theme,
      mark: { w: markBox.width, h: markBox.height, top: markBox.top, right: markBox.right, left: markBox.left },
      raise: tabBox.top - markBox.top,
      centerDelta: cx - (tabBox.left + tabBox.width / 2),
      aboveHairline: barBox.top - markBox.top,
      svg: {
        w: svgBox.width,
        h: svgBox.height,
        viewBox: svg.getAttribute("viewBox"),
        d: path.getAttribute("d"),
        stroke: getComputedStyle(path).strokeWidth,
        cap: getComputedStyle(path).strokeLinecap,
      },
      probes,
      overflow: getComputedStyle(bar).overflow,
      blur: before.backdropFilter,
      barBg: before.backgroundColor,
      fill: markStyle.backgroundColor,
      ink: markStyle.color,
      shadow: markStyle.boxShadow,
      label: { size: labelStyle.fontSize, weight: String(labelStyle.fontWeight), color: labelStyle.color },
      labels,
      pad: parseFloat(pageStyle.paddingBottom),
      width: document.documentElement.clientWidth,
    };
  });

  const where = `${theme} ${name}`;
  if (measured.missing) {
    failures.push(`${where}: Add button is missing`);
    return;
  }
  if (measured.theme !== theme) failures.push(`${where}: data-theme is ${measured.theme}`);
  near(measured.mark.w, 54, 0.6, `${where} button width`);
  near(measured.mark.h, 54, 0.6, `${where} button height`);
  near(measured.raise, 33, 0.6, `${where} raise`);
  near(measured.centerDelta, 0, 0.6, `${where} center`);
  near(measured.aboveHairline, 26.5, 1.5, `${where} above hairline`);
  near(measured.svg.w, 26, 0.6, `${where} icon width`);
  near(measured.svg.h, 26, 0.6, `${where} icon height`);
  if (measured.svg.viewBox !== "0 0 24 24") failures.push(`${where}: viewBox ${measured.svg.viewBox}`);
  if (measured.svg.d !== "M12 5v14M5 12h14") failures.push(`${where}: path ${measured.svg.d}`);
  if (measured.svg.stroke !== "2.5px") failures.push(`${where}: stroke ${measured.svg.stroke}`);
  if (measured.svg.cap !== "round") failures.push(`${where}: linecap ${measured.svg.cap}`);
  if (measured.probes.some((hit) => !hit)) failures.push(`${where}: raised button is clipped or not hittable`);
  if (measured.overflow !== "visible") failures.push(`${where}: tab bar overflow ${measured.overflow}`);
  if (!String(measured.blur).includes("blur")) failures.push(`${where}: missing backdrop blur (${measured.blur})`);
  if (measured.mark.left < -1 || measured.mark.right > measured.width + 1) {
    failures.push(`${where}: button outside viewport`);
  }
  if (measured.label.size !== "11px" || measured.label.weight !== "500") {
    failures.push(`${where}: label ${measured.label.size} / ${measured.label.weight}`);
  }
  const muted = theme === "dark" ? "rgb(152, 152, 157)" : "rgb(110, 110, 115)";
  if (measured.label.color !== muted) failures.push(`${where}: label color ${measured.label.color}`);
  const bottoms = measured.labels.map((item) => item.bottom);
  if (Math.max(...bottoms) - Math.min(...bottoms) > 1) {
    failures.push(`${where}: label baselines ${JSON.stringify(measured.labels)}`);
  }
  if (measured.pad < 112) failures.push(`${where}: page padding ${measured.pad}`);
  const fill = theme === "dark" ? "rgb(34, 197, 139)" : "rgb(12, 107, 77)";
  const ink = theme === "dark" ? "rgb(6, 32, 22)" : "rgb(255, 255, 255)";
  const ring = theme === "dark" ? "rgb(0, 0, 0)" : "rgb(245, 245, 247)";
  const bar = theme === "dark" ? "rgba(28, 28, 30, 0.94)" : "rgba(255, 255, 255, 0.94)";
  if (measured.fill !== fill) failures.push(`${where}: fill ${measured.fill}`);
  if (measured.ink !== ink) failures.push(`${where}: icon ${measured.ink}`);
  if (measured.barBg !== bar) failures.push(`${where}: tab bar ${measured.barBg}`);
  if (!measured.shadow.includes(ring) || !measured.shadow.includes("3px")) {
    failures.push(`${where}: ring shadow ${measured.shadow}`);
  }
  const shadowBits = theme === "dark" ? ["rgba(34, 197, 139, 0.26)", "20px"] : ["rgba(12, 107, 77, 0.28)", "18px"];
  if (!measured.shadow.includes(shadowBits[0]) || !measured.shadow.includes(shadowBits[1])) {
    failures.push(`${where}: drop shadow ${measured.shadow}`);
  }
}

async function cleared(page, theme, name) {
  const gap = await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    const mark = document.querySelector(".tab-mark").getBoundingClientRect();
    const pageEl = document.querySelector(".page");
    let lowest = null;
    for (const el of pageEl.querySelectorAll("*")) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (style.position === "fixed" || style.position === "absolute") continue;
      const box = el.getBoundingClientRect();
      if (box.width < 1 || box.height < 1) continue;
      if (!lowest || box.bottom > lowest.bottom) {
        const label = el.className && typeof el.className === "string" ? el.className : el.tagName;
        lowest = { bottom: box.bottom, label };
      }
    }
    return { gap: mark.top - lowest.bottom, label: lowest.label, markTop: mark.top, bottom: lowest.bottom };
  });
  if (gap.gap < -1) failures.push(`${theme} ${name}: last content overlaps the Add button (${gap.label}, gap ${gap.gap.toFixed(1)})`);
}
